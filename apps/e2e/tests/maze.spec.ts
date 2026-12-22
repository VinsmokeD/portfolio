import { route } from "@allabadi/range/maze";
import { expect, test } from "./page.ts";

test("the maze can be solved with the keyboard, and the server agrees", async ({ page }) => {
  await page.goto("/maze/");
  await page.locator("[data-field]").focus();
  const sent = page.waitForResponse((r) => r.url().endsWith("/api/runs") && r.request().method() === "POST");
  for (let i = 1; i < route.length; i++) {
    // The server throws out runs no hand could make, so take a person's time.
    await page.waitForTimeout(45);
    const [[ax, ay], [bx, by]] = [route[i - 1], route[i]] as [readonly [number, number], readonly [number, number]];
    await page.keyboard.press(bx > ax ? "ArrowRight" : bx < ax ? "ArrowLeft" : by > ay ? "ArrowDown" : "ArrowUp");
  }
  await expect(page.locator("[data-maze-status]")).toContainText("Out in");
  expect((await sent).status()).toBe(200);
  await expect(page.locator("[data-totals]")).toContainText(/of [\d,]+ runs? got out unseen/);
});

test("the way out is drawn for visitors who prefer less motion, and goes with the first move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/maze/");
  await page.getByRole("button", { name: "Show the way" }).click();
  await expect(page.locator(".plan-way")).toBeVisible();
  await expect(page.locator("[data-maze-status]")).toHaveText("This is the way out.");
  await page.getByRole("button", { name: "Right" }).click();
  await expect(page.locator(".plan-way")).toBeHidden();
});

test("the light can be dragged", async ({ page }) => {
  await page.goto("/maze/");
  const at = await page.locator("[data-plan-light]").boundingBox();
  if (!at) throw new Error("no light");
  const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 3 * at.width, y, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator("[data-maze-status]")).toContainText("They are watching");
  expect((await page.locator("[data-plan-light]").boundingBox())?.x).toBeGreaterThan(at.x + at.width / 2);
});
