import type { Page } from "@playwright/test";
import { expect, test } from "./page.ts";

// CI has no graphics card. ?scene=on draws the world in software anyway: small and slow, but the same code.
const live = (page: Page) => expect(page.locator("html.live")).toBeAttached({ timeout: 60_000 });
const still = (page: Page) => expect(page.locator("html.live")).toHaveCount(0);
/** The scripts, shapes and textures of the 3D worlds. */
const WORLD = /\/(world|storm|day|rope|path|plaster)\.[^/]+\.js$|\.bin$|\/(cloud-noise|storm-density|plaster|stone)\./;
const downloads = (page: Page) => {
  const got: string[] = [];
  page.on("request", (r) => {
    if (WORLD.test(r.url())) got.push(r.url());
  });
  return got;
};
/** How many different colours a part of the window shows. A black or empty canvas has one. */
const colours = async (page: Page) => {
  const shot = await page.locator(".stage canvas").screenshot();
  return page.evaluate(
    async (bytes) => {
      const picture = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
      const ctx = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
      ctx?.drawImage(picture, 0, 0);
      const { data } = ctx?.getImageData(0, 0, picture.width, picture.height) ?? { data: [] };
      const seen = new Set<number>();
      for (let i = 0; i < data.length; i += 4 * 97)
        seen.add((((data[i] ?? 0) >> 4) << 8) | (((data[i + 1] ?? 0) >> 4) << 4) | ((data[i + 2] ?? 0) >> 4));
      return seen.size;
    },
    [...shot],
  );
};

for (const theme of ["dark", "light"] as const) {
  for (const path of ["/", "/work/parallax/"]) {
    test(`the world behind ${path} draws in the ${theme} theme`, async ({ page }) => {
      test.slow();
      const got = downloads(page);
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`${path}?scene=on`);
      await live(page);
      expect(await colours(page)).toBeGreaterThan(12);
      // So the tests at the end, that expect no downloads, look for the right names.
      expect(got.length).toBeGreaterThan(1);
    });
  }
}

test("a wall in the street can be read and used", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/?scene=on");
  await live(page);
  await page.locator("#supernova").evaluate((el) => el.scrollIntoView());
  const link = page.getByRole("link", { name: /^Try the demo.*SUPERNOVA$/ });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(page.getByRole("heading", { level: 1, name: "SUPERNOVA" })).toBeVisible();
});

test("changing the theme changes the world", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/?scene=on");
  await live(page);
  // The new world can be there before the click returns. So look for the old canvas to go, not for a moment without one.
  const storm = await page.locator(".stage canvas").elementHandle();
  await page.getByRole("button", { name: "Use the light theme" }).click();
  await expect.poll(() => storm?.evaluate((canvas) => canvas.isConnected)).toBe(false);
  await live(page);
  await expect(page.locator(".stage canvas")).toHaveCount(1);
});

test("a window that is too low for the world gets the pictures, and every word and button", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/?scene=on");
  await live(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await still(page);
  await expect(page.locator(".stage canvas")).toHaveCount(0);
  const hero = await page.locator("#top").boundingBox();
  const button = await page.locator("#top").getByRole("link", { name: "Get in touch" }).boundingBox();
  expect(hero && button && button.y + button.height).toBeLessThan(hero ? hero.y + hero.height : 0);
  await page.setViewportSize({ width: 1280, height: 720 });
  await live(page);
});

test("the motion can be paused", async ({ page }) => {
  test.slow();
  await page.goto("/work/owasp/?scene=on");
  const pause = page.getByRole("button", { name: "Pause motion" });
  await expect(pause).toBeHidden();
  await live(page);
  await pause.click();
  await expect(pause).toHaveAttribute("aria-pressed", "true");
  await pause.click();
  await expect(pause).toHaveAttribute("aria-pressed", "false");
});

test("the page hands back to the pictures when the graphics card goes away, and tries again", async ({ page }) => {
  test.slow();
  await page.goto("/work/parallax/?scene=on");
  await live(page);
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>(".stage canvas")?.getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await still(page);
  await live(page);
});

test("a device without a graphics card keeps the pictures and downloads nothing of the world", async ({ page }) => {
  const got = downloads(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await still(page);
  expect(got).toEqual([]);
  await expect(page.locator(".stage img:visible")).toHaveCount(1);
});

test("without WebGL everything still works", async ({ page }) => {
  const got = downloads(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "WebGL2RenderingContext");
  });
  await page.goto("/work/parallax/?scene=on");
  await page.waitForLoadState("networkidle");
  expect(got).toEqual([]);
  await expect(page.locator("[data-verdict]")).toContainText("Caught");
});
