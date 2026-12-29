import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { embedded, schema, grants } from "./database";
import { createApi } from "./api";
import { texasTime, addDays, type ReservationRecord } from "../app/booking";

test("database and reservation API", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "pk-db-"));
  const password = randomUUID();
  let engine = new PGlite(directory);
  const service = () => createApi(embedded(engine), async () => password);
  let api = service();
  await engine.exec(schema);
  await engine.exec("CREATE ROLE pk_service LOGIN");
  await engine.exec(grants);
  await engine.exec("SET ROLE pk_service");
  const base = "https://restaurant.invalid";
  const date = addDays(texasTime().date, 2);
  const path = "/api/admin?date=" + date;
  const call = (path: string, data?: unknown, cookie?: string, origin = base) =>
    api({
      url: new URL(path, base),
      method: data ? "POST" : "GET",
      contentType: "application/json",
      cookie,
      body: JSON.stringify(data) || "",
      client: "test",
      origin,
    });
  const book = (extras = {}) =>
    call("/api/reservations", {
      requestId: randomUUID(),
      date,
      time: "19:00",
      guests: 4,
      tableId: "W1",
      name: "Robin",
      phone: "512 555 0123",
      items: [{ id: "seafood-king", quantity: 2, unitCents: 1 }],
      totalCents: 1,
      ...extras,
    });
  const availability = async (time: string) =>
    (await call("/api/availability?date=" + date + "&time=" + time)).body;
  let session = "",
    code = "";
  try {
    await t.test("privacy, input validation, prices and capacity", async () => {
      assert.equal((await call(path)).status, 401);
      assert.equal(
        (await call("/api/admin/update", { code: "unknown", status: "seated" }))
          .status,
        401,
      );
      assert.equal(
        (
          await call(
            "/api/admin/login",
            { password },
            "",
            "https://unrelated.invalid",
          )
        ).status,
        403,
      );
      assert.equal(
        (await call("/api/admin/login", { password: "wrong" })).status,
        401,
      );
      for (const invalid of [
        { guests: 5 },
        { guests: 0 },
        { tableId: "X5" },
        { time: "17:22" },
        { phone: "none" },
        { date: "2001-01-01" },
        { date: "2027-02-29" },
        { date: addDays(date, 61) },
        { items: [{ id: "test", quantity: 1 }] },
        { items: [{ id: "chicken-king", quantity: -1 }] },
        { name: " " },
      ])
        assert.equal((await book(invalid)).status, 400);
      assert.deepEqual(await availability("19:00"), { busy: [] });
    });
    await t.test("overlapping requests cannot both hold a table", async () => {
      const requestId = randomUUID();
      const [a, b] = await Promise.all([
        book({ requestId }),
        book({ time: "19:30" }),
      ]);
      assert.deepEqual([a.status, b.status].sort(), [201, 409]);
      const one = a.status === 201 ? a : b;
      const record = one.body as ReservationRecord;
      code = record.code;
      assert.equal(record.totalCents, 2500);
      assert.equal(record.orderStatus, "received");
      if (a.status === 201) {
        assert.deepEqual(await book({ requestId }), a);
        assert.equal((await book({ requestId, name: "Other" })).status, 400);
      }
      assert.deepEqual(await availability("19:00"), { busy: ["W1"] });
      assert.deepEqual(await availability("19:30"), { busy: ["W1"] });
      assert.equal((await book({ time: "20:00" })).status, 409);
      assert.deepEqual(await availability("21:00"), { busy: [] });
    });
    await t.test(
      "persistence after restart, staff access and order workflow",
      async () => {
        await engine.close();
        engine = new PGlite(directory);
        await engine.exec(schema);
        await engine.exec("SET ROLE pk_service");
        api = service();
        const login = await call("/api/admin/login", { password });
        assert.equal(login.status, 200);
        assert.match(login.cookie!, /HttpOnly; SameSite=Strict;.*; Secure/);
        session = login.cookie!.split(";")[0];
        const list = await call(path, undefined, session);
        assert.equal(list.status, 200);
        assert.equal(
          (list.body as { reservations: ReservationRecord[] }).reservations
            .length,
          1,
        );
        const update = (change: object) =>
          call("/api/admin/update", { code, ...change }, session);
        assert.equal((await update({ orderStatus: "served" })).status, 409);
        for (const orderStatus of ["preparing", "ready", "served"]) {
          const changed = await update({ orderStatus });
          assert.equal(
            (changed.body as ReservationRecord).orderStatus,
            orderStatus,
          );
        }
        assert.equal((await update({ status: "seated" })).status, 200);
        assert.equal((await update({ status: "cancelled" })).status, 409);
        assert.equal((await update({ status: "completed" })).status, 200);
        assert.deepEqual(await availability("19:00"), { busy: [] });
      },
    );
    await t.test(
      "retries, cancellation, table-only reservations and sign out",
      async () => {
        const requestId = randomUUID();
        const booked = await book({ requestId });
        assert.equal(booked.status, 201);
        assert.deepEqual(await book({ requestId }), booked);
        const cancelled = await call(
          "/api/admin/update",
          {
            code: (booked.body as ReservationRecord).code,
            status: "cancelled",
          },
          session,
        );
        assert.equal(
          (cancelled.body as ReservationRecord).orderStatus,
          "cancelled",
        );
        assert.deepEqual(await availability("19:00"), { busy: [] });
        const plain = await book({ items: [] });
        assert.equal((plain.body as ReservationRecord).orderStatus, "none");
        assert.equal((await book({ time: "20:30" })).status, 201);
        await call("/api/admin/logout", {}, session);
        assert.equal((await call(path, undefined, session)).status, 401);
      },
    );
  } finally {
    await engine.close();
    await rm(directory, { recursive: true, force: true });
  }
});
