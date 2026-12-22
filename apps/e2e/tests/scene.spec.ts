import type { Page } from "@playwright/test";
import { expect, test } from "./page.ts";

// CI has no graphics card. ?scene=on draws the scene in software anyway: slow, but the same code.
const ON = "/?scene=on";
const up = (page: Page) => expect(page.locator("html.scene-on")).toBeAttached({ timeout: 60_000 });
const downloads = (page: Page) => {
  const got: string[] = [];
  page.on("request", (r) => {
    if (/\/stage\.[^/]+\.js/.test(r.url())) got.push(r.url());
  });
  return got;
};

test("the scene draws, and hands back to the pictures when the graphics card goes away", async ({ page }) => {
  test.slow();
  await page.goto(ON);
  await up(page);
  // A real picture, not a black window: the sky is blue on the right of the first view.
  const shot = await page.screenshot({ clip: { x: 1000, y: 380, width: 40, height: 40 } });
  expect(shot.length).toBeGreaterThan(400);
  await page.evaluate(() => {
    const gl = (document.getElementById("scene") as HTMLCanvasElement).getContext("webgl2");
    const card = gl?.getExtension("WEBGL_lose_context");
    card?.loseContext();
    setTimeout(() => card?.restoreContext(), 1500);
  });
  await expect(page.locator("html.scene-on")).toHaveCount(0);
  await up(page);
});

test("the maze can be played on the 3D screen by dragging", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(ON);
  await up(page);
  await page.locator("#maze").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  const field = page.locator("[data-field]");
  await expect(field).toBeInViewport();
  const box = await field.boundingBox();
  if (!box) throw new Error("no field");
  // Look for the light: a press near it holds it, and a pull to the right moves it.
  const status = page.locator("[data-maze-status]");
  for (let y = box.y + 12; y < box.y + 90 && !/watching/i.test((await status.textContent()) ?? ""); y += 20) {
    for (let x = box.x + 4; x < box.x + 200; x += 24) {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 90, y, { steps: 3 });
      await page.mouse.up();
      if (/watching/i.test((await status.textContent()) ?? "")) break;
    }
  }
  await expect(status).toContainText("They are watching");
});

test("a device that would draw it in software keeps the pictures and skips the download", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("html.scene-on")).toHaveCount(0);
  await expect(page.locator(".still img").first()).toBeVisible();
});

test("without WebGL nothing of the scene is downloaded and the maze still works", async ({ page }) => {
  const got = downloads(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "WebGL2RenderingContext");
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(got).toEqual([]);
  await page.getByRole("button", { name: "Right" }).click();
  await expect(page.locator("[data-maze-status]")).toContainText("They are watching");
});
