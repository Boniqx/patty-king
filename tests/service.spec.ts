import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("reserve from a burger, manage the ticket and complete service", async ({
  page,
}, info) => {
  const day =
    15 + info.config.projects.findIndex((p) => p.name === info.project.name);
  const date = new Date(Date.now() + day * 86400000).toISOString().slice(0, 10);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await expect(page.locator(".street")).toHaveAttribute("style", /--zoom/);
  await button("Menu").click();
  await page
    .locator(".sign")
    .getByRole("button", { name: /seafood king/i })
    .click();
  await button("Explore layers").click();
  await expect(page.locator(".burger-story")).toHaveAttribute("data-step", "1");
  await page.locator(".item-book").click();
  const booking = page.locator(".reservation-dialog");
  await booking.getByLabel("Date").fill(date);
  await booking.getByLabel("Time (Central)").selectOption("18:30");
  await booking.locator('[data-table="T1"]').click();
  await button("Continue").click();
  await booking.getByLabel("Name").fill("Taylor Finch");
  await booking.getByLabel("Phone number").fill("(512) 555-0138");
  await expect(button("Remove Seafood King")).toBeEnabled();
  await button("Add Cherry cola").click();
  await button("Review visit").click();
  await expect(booking).toContainText("$15.50");
  await button("Confirm reservation").click();
  const receipt = booking.locator(".pk-code b");
  await expect(receipt).toBeVisible();
  const code = await receipt.innerText();
  await button("Done").click();
  await expect(page.locator(".burger-story")).toHaveAttribute("data-step", "1");
  await page.locator(".story-logo").click();
  await expect(page.locator("main")).toHaveClass("walk step-0");
  await expect(page.locator("#stop-0")).toBeInViewport();

  const query = "/api/availability?date=" + date + "&time=19:30";
  expect(await (await page.request.get(query)).json()).toEqual({
    busy: ["T1"],
  });
  expect((await page.request.get("/api/admin?date=" + date)).status()).toBe(
    401,
  );
  await page.goto("/admin");
  await page
    .locator("#staff-password")
    .fill(
      readFileSync(
        join(process.env.PK_TEST_DIRECTORY!, "staff-password.txt"),
        "utf8",
      ).trim(),
    );
  await button("Sign in").click();
  await page.getByLabel("Service date").fill(date);
  const ticket = page.locator('[data-code="' + code + '"]');
  await expect(ticket).toContainText("Taylor Finch");
  await ticket.getByRole("button", { name: "Seat party" }).click();
  await expect(ticket.getByRole("button", { name: "Finish" })).toBeEnabled();
  await button("Kitchen orders").click();
  await expect(ticket).toContainText("Cherry cola");
  await expect(ticket).toContainText("Seafood King");
  for (const name of ["Start prep", "Mark ready", "Mark served"])
    await ticket.getByRole("button", { name }).click();
  await expect(ticket).toContainText(/served/i);
  await button("Reservations").click();
  await ticket.getByRole("button", { name: "Finish" }).click();
  await expect(ticket).toContainText(/completed/i);
  expect(await (await page.request.get(query)).json()).toEqual({ busy: [] });
  await button("Sign out").click();
  await expect(page.locator("#staff-password")).toBeVisible();
  expect((await page.request.get("/api/admin?date=" + date)).status()).toBe(
    401,
  );
});

test("soda booking carries the selected flavor and the logo returns home", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".street")).toHaveAttribute("style", /--zoom/);
  await page.locator(".menu-link").click();
  await page
    .locator(".sign")
    .getByRole("button", { name: /fountain soda/i })
    .click();
  const reserve = page.locator(".drink-actions .pill");
  for (const name of ["Classic cola", "Cherry cola", "Lemon-lime"]) {
    await page.getByRole("button", { name }).click();
    await expect(reserve).toBeInViewport({ ratio: 0.99 });
  }
  await reserve.click();
  const form = page.locator(".pk-book");
  await form.locator('[data-table="W3"]').click();
  await form.getByRole("button", { name: "Continue" }).click();
  await expect(
    form.getByRole("button", { name: "Remove Lemon-lime" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Close reservation" }).click();
  await page.locator(".drink-logo").click();
  await expect(page.locator("main")).toHaveClass("walk step-0");
});

test("keep the order if another guest books the table during review", async ({
  page,
}, info) => {
  const day =
    26 + info.config.projects.findIndex((p) => p.name === info.project.name);
  const date = new Date(Date.now() + day * 86400000).toISOString().slice(0, 10);
  await page.goto("/");
  await expect(page.locator(".street")).toHaveAttribute("style", /--zoom/);
  await page.locator("header .pill").click();
  const form = page.locator(".reservation-dialog");
  const press = (name: string) =>
    form.getByRole("button", { name, exact: true }).click();
  await form.getByLabel("Date").fill(date);
  await form.getByLabel("Time (Central)").selectOption("19:00");
  await form.locator('[data-table="B1"]').click();
  await press("Continue");
  await form.getByLabel("Name").fill("Robin");
  await form.getByLabel("Phone number").fill("512-555-0178");
  await press("Add Chicken King");
  await press("Review visit");
  const rival = await page.request.post("/api/reservations", {
    data: {
      requestId: crypto.randomUUID(),
      name: "Avery",
      phone: "512-555-0123",
      guests: 3,
      date,
      time: "18:30",
      tableId: "B1",
      items: [],
    },
  });
  expect(rival.status()).toBe(201);
  await press("Confirm reservation");
  await expect(form.getByRole("alert")).toContainText("Someone just booked");
  await expect(form.locator('[data-table="B1"]')).toContainText("Booked");
  await expect(form.locator('[data-table="B1"]')).toBeDisabled();
  await form.locator('[data-table="B2"]').click();
  await press("Continue");
  await expect(form.getByLabel("Name")).toHaveValue("Robin");
  await press("Review visit");
  await press("Confirm reservation");
  await expect(form.locator(".pk-code")).toBeVisible();
  await expect(form).toContainText("Wall booth B2");
  await expect(form).toContainText("Chicken King");
});
