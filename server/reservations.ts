import { createHash, randomBytes } from "node:crypto";
import {
  addDays,
  catalog,
  hours,
  tables,
  texasTime,
  type ReservationRecord,
} from "../app/booking";
import type { Database, Sql } from "./database";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export type JsonObject = Record<string, unknown>;
export function object(value: unknown): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ApiError(400, "Expected a JSON object.");
  return value as JsonObject;
}
function invalid(message: string): never {
  throw new ApiError(400, message);
}
export function validDate(input: unknown) {
  if (
    typeof input !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(input) ||
    !Number.isFinite(Date.parse(input)) ||
    addDays(input, 0) !== input
  )
    invalid("Choose a valid date.");
  return input;
}
function seating(day: unknown, start: unknown) {
  const date = validDate(day),
    now = texasTime();
  if (typeof start !== "string" || !hours.includes(start))
    invalid("Choose an available time.");
  if (
    date < now.date ||
    date > addDays(now.date, 60) ||
    (date === now.date && start <= now.time)
  )
    invalid("Choose a future visit in the next 60 days.");
  return { date, time: start, slot: hours.indexOf(start) };
}
function buildBooking(data: JsonObject) {
  const { requestId, tableId, guests, items } = data;
  const { date, time, slot } = seating(data.date, data.time);
  if (
    typeof requestId !== "string" ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId)
  )
    invalid("Missing booking reference. Reopen the reservation form.");
  const table = tables.find((t) => t.id === tableId);
  if (
    !table ||
    typeof guests !== "number" ||
    !Number.isInteger(guests) ||
    guests < 1 ||
    guests > table.seats
  )
    invalid("Choose a table that fits your party.");
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const phone = typeof data.phone === "string" ? data.phone.trim() : "";
  if (!name || name.length > 60 || /[\x00-\x1f]/.test(name))
    invalid("Enter a name up to 60 characters.");
  const digits = phone.replace(/\D/g, "");
  if (
    !/^[0-9+(). -]{7,32}$/.test(phone) ||
    digits.length < 7 ||
    digits.length > 15
  )
    invalid("Enter a valid phone number.");
  if (!Array.isArray(items) || items.length > catalog.length)
    invalid("Check your preorder.");
  const seen = new Set<string>();
  // Freeze the kitchen ticket at server-side menu prices, including the display name.
  const ticket = items.map((entry) => {
    const { id, quantity } = object(entry);
    const item = catalog.find((it) => it.id === id);
    if (
      !item ||
      seen.has(item.id) ||
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 12
    )
      invalid("Check your order quantities and menu items.");
    seen.add(item.id);
    return {
      id: item.id,
      name: item.name,
      quantity,
      unitCents: Math.round(item.price * 100),
    };
  });
  if (ticket.reduce((n, it) => n + it.quantity, 0) > 32)
    invalid("Choose at most 32 items.");
  const total = ticket.reduce((n, it) => n + it.quantity * it.unitCents, 0);
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        table.id,
        date,
        time,
        guests,
        name,
        phone,
        ticket.map((i) => [i.id, i.quantity]),
      ]),
    )
    .digest("hex");
  return {
    tableId: table.id,
    date,
    time,
    slot,
    guests,
    name,
    phone,
    ticket,
    total,
    requestId,
    digest,
  };
}

const columns = `code, to_char(service_date,'YYYY-MM-DD') AS date,
 to_char(start_time,'HH24:MI') AS time, table_id AS "tableId", guests,
 guest_name AS name, phone, items, total_cents AS "totalCents", status, order_status AS "orderStatus"`;

export async function availability(db: Sql, params: URLSearchParams) {
  const { date, slot } = seating(params.get("date"), params.get("time"));
  const { rows } = await db.query<{ id: string }>(
    "SELECT DISTINCT table_id AS id FROM table_slots WHERE service_date=$1 AND slot BETWEEN $2 AND $3 ORDER BY id",
    [date, slot, slot + 2],
  );
  return { busy: rows.map((r) => r.id) };
}

export async function reserve(db: Database, data: JsonObject) {
  const b = buildBooking(data);
  const code = "PK-" + randomBytes(6).toString("hex").toUpperCase();
  try {
    return await db.transaction(async (tx) => {
      const { rows } = await tx.query<ReservationRecord>(
        `INSERT INTO bookings(code,request_id,request_hash,service_date,start_time,table_id,guests,guest_name,phone,items,total_cents,order_status)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT(request_id) DO NOTHING RETURNING ${columns}`,
        [
          code,
          b.requestId,
          b.digest,
          b.date,
          b.time,
          b.tableId,
          b.guests,
          b.name,
          b.phone,
          JSON.stringify(b.ticket),
          b.total,
          b.ticket.length ? "received" : "none",
        ],
      );
      if (!rows.length) {
        const replay = await tx.query<ReservationRecord>(
          `SELECT ${columns} FROM bookings WHERE request_id=$1 AND request_hash=$2`,
          [b.requestId, b.digest],
        );
        if (!replay.rows.length)
          invalid("Booking details have changed. Please submit a new request.");
        return replay.rows[0];
      }
      await tx.query(
        `INSERT INTO table_slots(service_date,slot,table_id,code)
      VALUES ($1,$2,$5,$6),($1,$3,$5,$6),($1,$4,$5,$6)`,
        [b.date, b.slot, b.slot + 1, b.slot + 2, b.tableId, code],
      );
      return rows[0];
    });
  } catch (err) {
    if ((err as { code?: string }).code === "23505")
      throw new ApiError(409, "This table is already reserved for that time.");
    throw err;
  }
}
export async function bookingsForDay(db: Sql, params: URLSearchParams) {
  const date = validDate(params.get("date"));
  const { rows } = await db.query<ReservationRecord>(
    `SELECT ${columns} FROM bookings WHERE service_date=$1 ORDER BY start_time,table_id`,
    [date],
  );
  return { reservations: rows };
}

export async function updateBooking(db: Database, data: JsonObject) {
  const { code, status, orderStatus } = data;
  if (
    typeof code !== "string" ||
    (status === undefined) === (orderStatus === undefined)
  )
    invalid("Select one reservation or ticket change.");
  return db.transaction(async (tx) => {
    const current = (
      await tx.query<ReservationRecord>(
        `SELECT ${columns} FROM bookings WHERE code=$1 FOR UPDATE`,
        [code],
      )
    ).rows[0];
    if (!current) throw new ApiError(404, "Reservation not found.");
    const stale = () =>
      new ApiError(
        409,
        "The ticket has changed. Refresh to see its latest status.",
      );
    if (current.status !== "confirmed" && current.status !== "seated")
      throw stale();
    let nextStatus: ReservationRecord["status"] = current.status,
      nextOrder = current.orderStatus;
    if (status !== undefined) {
      if (
        current.status === "confirmed" &&
        (status === "seated" || status === "cancelled")
      )
        nextStatus = status;
      else if (current.status === "seated" && status === "completed")
        nextStatus = status;
      else throw stale();
      if (status === "cancelled" || status === "completed") {
        if (nextOrder !== "none")
          nextOrder = status === "cancelled" ? "cancelled" : "served";
        await tx.query("DELETE FROM table_slots WHERE code=$1", [code]);
      }
    } else {
      const next: Partial<
        Record<
          ReservationRecord["orderStatus"],
          ReservationRecord["orderStatus"]
        >
      > = { received: "preparing", preparing: "ready", ready: "served" };
      const target = next[current.orderStatus];
      if (!target || target !== orderStatus) throw stale();
      nextOrder = target;
    }
    return (
      await tx.query<ReservationRecord>(
        `UPDATE bookings SET status=$2, order_status=$3, updated_at=now() WHERE code=$1 RETURNING ${columns}`,
        [code, nextStatus, nextOrder],
      )
    ).rows[0];
  });
}
