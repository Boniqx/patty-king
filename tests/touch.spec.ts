import { expect, test } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});

test("swipe through a burger story and rotate without moving the street", async ({
  browserName,
  page,
}) => {
  test.skip(
    browserName !== "chromium",
    "Simulated touch movement uses Chrome DevTools Protocol.",
  );
  await page.goto("/");
  await expect(page.locator(".street")).toHaveAttribute("style", /--zoom/);
  const touch = await page.context().newCDPSession(page);
  const swipe = async (x: number, y: number, dx: number, dy: number) => {
    for (let i = 0; i <= 10; i++) {
      await touch.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x: x + (i * dx) / 10, y: y + (i * dy) / 10 }],
      });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
          ),
      );
    }
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  };
  const at = async (index: number) => {
    await expect
      .poll(() =>
        page
          .locator("#stop-" + index)
          .evaluate((stop) => Math.abs(stop.getBoundingClientRect().top)),
      )
      .toBeLessThan(2);
    // The underlying main landmark is inert while a dialog is open.
    await expect(page.locator("main")).toHaveClass("walk step-" + index);
  };
  await swipe(185, 730, 0, -495);
  await at(1);
  await swipe(307, 533, -218, 0);
  await at(2);
  await page.getByRole("button", { name: "Explore Chicken King" }).tap();
  const dialog = page.getByRole("dialog", { name: /chicken king/i });
  const story = dialog.locator(".burger-story");
  const art = dialog.locator(".story-art");
  await expect(story).toHaveAttribute("data-step", "0");
  await expect(art).toBeInViewport();
  const swipeStory = async (step: number, dy: number) => {
    const bounds = (await art.boundingBox())!;
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height * (dy < 0 ? 0.8 : 0.35);
    await swipe(x, y, 0, dy);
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
    await at(2);
  };
  for (let step = 1; step <= 7; step++) {
    await swipeStory(step, step % 2 === 0 ? -118 : -178);
  }
  await swipeStory(6, 145);
  await page.setViewportSize({ width: 844, height: 390 });
  await at(2);
  await expect(story).toHaveAttribute("data-step", "6");
  await dialog.getByRole("button", { name: "Close", exact: true }).tap();
  await expect(dialog).not.toBeVisible();
  await at(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await at(2);
});
