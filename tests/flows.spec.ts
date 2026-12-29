import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".street")).toHaveAttribute("style", /--zoom/);
});

async function walkTo(page: Page, index: number) {
  await page.keyboard.press("ArrowDown");
  // The active burger changes midway through a scroll. Wait for the landing.
  await expect
    .poll(() =>
      page
        .locator("#stop-" + index)
        .evaluate((stop) => Math.abs(stop.getBoundingClientRect().top)),
    )
    .toBeLessThan(2);
}

test("walk from the roadside to a booth and book an available booth", async ({
  page,
}, testInfo) => {
  const dialog = page.getByRole("dialog");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const closeDialog = async () => {
    await button("Close").click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator("dialog #popup-title")).toHaveCount(0);
  };

  await button("Explore Quarter Pound King").click();
  await expect(dialog).toHaveAccessibleName(/quarter pound king/i);
  const story = dialog.locator(".burger-story");
  const at = async (step: number) => {
    await expect(story).toHaveAttribute("data-step", String(step));
    await expect
      .poll(() =>
        story.evaluate(
          (el, i) =>
            el.scrollTop /
              el.querySelector(".story-track > div")!.getBoundingClientRect()
                .height -
            i,
          step,
        ),
      )
      .toBeCloseTo(0, 2);
  };
  await at(0);
  if (testInfo.project.use.hasTouch) {
    await page.keyboard.press("ArrowDown");
  } else {
    await story.locator(".story-art").hover();
    await page.mouse.wheel(0, 160);
  }
  await at(1);
  await page.keyboard.press("ArrowDown");
  await at(2);
  await expect(story.locator(".story-copy h2")).toContainText(/brioche/i);
  await page.keyboard.press("ArrowUp");
  await at(1);
  await page.keyboard.press("End");
  await at(7);
  await expect(story.locator(".story-art")).toHaveAttribute(
    "data-mode",
    "whole",
  );
  await page.keyboard.press("Home");
  await at(0);
  await dialog.getByRole("button", { name: /next item/i }).click();
  await expect(dialog).toHaveAccessibleName(/seafood king/i);
  await at(0);
  await closeDialog();

  await expect(button("Explore Quarter Pound King")).toBeInViewport();
  const remaining = ["Seafood King", "Chicken King", "Overloaded Wagyu"];
  for (const [i, burger] of remaining.entries()) {
    await walkTo(page, i + 1);
    await expect(button("Explore " + burger)).toBeInViewport();
  }
  await walkTo(page, 4);
  const menu = page.getByRole("region", { name: "Menu" });
  await expect(
    menu.getByRole("heading", { name: /on the menu/i }),
  ).toBeVisible();
  await menu.getByRole("button", { name: /fountain soda/i }).click();
  await button("Cherry cola").click();
  await expect(button("Cherry cola")).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByText(/tart cherry syrup/i)).toBeVisible();
  await closeDialog();

  await walkTo(page, 5);
  await expect(
    page.getByRole("heading", { name: /enjoy.*your meal/i }),
  ).toBeInViewport();
  await page
    .locator(".farewell")
    .getByRole("button", { name: /reserve a table/i })
    .click();
  const day =
    7 +
    testInfo.config.projects.findIndex((p) => p.name === testInfo.project.name);
  const nextWeek = new Date(Date.now() + day * 86400000);
  await dialog.getByLabel("Guests").selectOption("3");
  await dialog.getByLabel("Date").fill(nextWeek.toISOString().slice(0, 10));
  await dialog.getByLabel("Time (Central)").selectOption("19:00");
  await expect(dialog.locator('[data-table="T1"]')).toBeDisabled();
  await dialog.locator('[data-table="W1"]').click();
  await button("Continue").click();
  await dialog.getByLabel("Name").fill("Taylor");
  await dialog.getByLabel("Phone number").fill("512 555 0123");
  await button("Review visit").click();
  await expect(dialog.getByText(/7:00 PM CT/)).toBeVisible();
  await button("Confirm reservation").click();
  await expect(dialog.locator(".pk-code b")).toHaveText(/^PK-[0-9A-F]{12}$/);
  await button("Done").click();
  await expect(dialog).not.toBeVisible();
});

test("open every burger from the menu and inspect its cooking story", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const board = page.getByRole("region", { name: "Menu" });
  const dialog = page.getByRole("dialog");
  const story = dialog.locator(".burger-story");
  const reserve = story.locator(".story-footer .story-reserve");
  const checkStep = async (step: number) => {
    await expect(story).toHaveAttribute("data-step", String(step));
    await expect(reserve).toBeVisible();
    await expect(reserve).toHaveText("Reserve a table", { useInnerText: true });
    await expect(reserve).toBeInViewport({ ratio: 0.99 });
    expect(
      await reserve.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  };
  const items = [
    { burger: /quarter pound king/i, index: 2, title: /flame-grilled\s*beef/i },
    { burger: /seafood king/i, index: 2, title: /panko-crusted\s*shrimp/i },
    { burger: /chicken king/i, index: 2, title: /buttermilk\s*chicken/i },
    { burger: /overloaded wagyu/i, index: 3, title: /fire-seared\s*wagyu/i },
  ];
  for (const { burger, index, title } of items) {
    await board.getByRole("button", { name: burger }).click();
    await expect(dialog).toHaveAccessibleName(burger);
    await checkStep(0);
    await dialog.getByRole("button", { name: /explore layers/i }).click();
    await checkStep(1);
    const labels = dialog.locator("button.callout");
    await expect(labels).toHaveCount(5);
    await labels.nth(index).click();
    await checkStep(index + 2);
    await expect(dialog).toHaveAccessibleName(burger);
    await expect(
      dialog.locator(".story-copy h2").filter({ hasText: title }),
    ).toBeInViewport();
    // Reduced-motion settings and browser codecs may leave the poster displayed.
    await expect(dialog.locator(".story-art video")).toBeVisible();
    for (let step = 2; step < 8; step++) {
      if (step === index + 2) continue;
      await story.locator(".timeline button").nth(step).click();
      await checkStep(step);
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog .burger-story")).toHaveCount(0);
    await expect(board).toBeVisible();
  }
});
