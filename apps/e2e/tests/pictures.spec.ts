import type { Page } from "@playwright/test";
import { expect, test } from "./page.ts";

// CI has no graphics card. ?motion=on moves the picture in software anyway: slowly, but with the same code.
const moving = (page: Page) => page.locator("canvas.moving");
/** Every picture file the page asks for. */
const downloads = (page: Page) => {
  const got: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes(".avif")) got.push(r.url());
  });
  return got;
};
/** The dots of a part of the screen, to see whether they change. */
const shot = async (page: Page) => (await page.locator(".hero").screenshot()).toString("base64");

for (const theme of ["dark", "light"] as const) {
  for (const [device, viewport] of [
    ["a computer", { width: 1440, height: 900 }],
    ["a phone", { width: 390, height: 844 }],
  ] as const) {
    test(`every picture is there and sharp on ${device} in the ${theme} theme`, async ({ page }) => {
      const got = downloads(page);
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: theme });
      for (const path of ["/", "/work/parallax/"]) {
        await page.goto(path);
        const pictures = page.locator("img:visible");
        expect(await pictures.count()).toBeGreaterThan(path === "/" ? 6 : 2);
        for (const picture of await pictures.all()) {
          await picture.scrollIntoViewIfNeeded();
          await expect
            .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
            .toBeTruthy();
          const { file, drawn } = await picture.evaluate((img: HTMLImageElement) => {
            const { width, height } = img.getBoundingClientRect();
            const ratio = img.naturalWidth / img.naturalHeight;
            return {
              file: Number(/-(\d+)\.[^.]+\.avif$/.exec(img.currentSrc)?.[1]),
              drawn: Math.max(width, height * ratio),
            };
          });
          expect(file).toBeGreaterThanOrEqual(Math.floor(drawn));
        }
      }
      const other = theme === "dark" ? "light" : "dark";
      expect(got.filter((url) => url.includes(`-${other}-`))).toEqual([]);
      expect(got.filter((url) => /-(sky|map)\./.test(url))).toEqual([]);
    });
  }
}

test("changing the theme brings the other picture without a gap", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("button", { name: "Use the light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  // It was fetched and decoded before the switch.
  const ready = await page
    .locator(".hero img:visible")
    .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth);
  expect(ready).toBeGreaterThan(0);
});

/** Where the person and the tree start and end in their pictures, from the top. */
const subject = {
  dark: { wide: [0.584, 0.825], tall: [0.58, 0.78] },
  light: { wide: [0.585, 0.875], tall: [0.595, 0.82] },
} as const;

for (const [width, height, whole] of [
  // What a browser leaves of a usual screen: computers first, then phones.
  [1920, 1080, true],
  [1920, 945, true],
  [1536, 730, true],
  [1366, 641, true],
  [2560, 1080, true],
  [390, 844, true],
  [390, 664, true],
  [360, 672, true],
  // Too low for all of it. The rest is a short way down.
  [844, 390, false],
  [375, 548, false],
] as const) {
  test(`the words leave the person and the tree free at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const theme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/");
      const buttons = await page.locator(".hero .buttons").boundingBox();
      const [top, foot] = await page.locator(".hero img:visible").evaluate(
        (img: HTMLImageElement, places) => {
          const box = img.getBoundingClientRect();
          const drawn = Math.max(box.height, (box.width * img.naturalHeight) / img.naturalWidth);
          const cut = Number.parseFloat(getComputedStyle(img).objectPosition.split(" ")[1] ?? "50") / 100;
          return places.map((place) => box.top + (box.height - drawn) * cut + drawn * place);
        },
        subject[theme][height > width ? "tall" : "wide"],
      );
      expect(buttons && buttons.y + buttons.height, theme).toBeLessThan(top ?? 0);
      if (whole) expect(foot, theme).toBeLessThan(height);
    }
  });
}

test.describe("the light movement", () => {
  test("runs, can be paused, and goes on", async ({ page }) => {
    test.slow();
    await page.goto("/?motion=on");
    await expect(moving(page)).toBeVisible({ timeout: 30_000 });
    const pause = page.getByRole("button", { name: "Pause motion" });
    await page.waitForTimeout(1600);
    const first = await shot(page);
    await expect.poll(async () => (await shot(page)) === first).toBe(false);
    await pause.click();
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(300);
    const still = await shot(page);
    await page.waitForTimeout(700);
    expect((await shot(page)) === still).toBe(true);
    await pause.click();
    await expect.poll(async () => (await shot(page)) === still).toBe(false);
  });

  test("changes with the theme, one picture at a time", async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/?motion=on");
    await expect(moving(page)).toBeVisible({ timeout: 30_000 });
    const storm = await moving(page).elementHandle();
    await page.getByRole("button", { name: "Use the light theme" }).click();
    await expect.poll(() => storm?.evaluate((canvas) => canvas.isConnected)).toBe(false);
    await expect(moving(page)).toBeVisible({ timeout: 30_000 });
    await expect(moving(page)).toHaveCount(1);
  });

  test("leaves the still picture when the graphics card goes away", async ({ page }) => {
    test.slow();
    await page.goto("/?motion=on");
    await expect(moving(page)).toBeVisible({ timeout: 30_000 });
    await moving(page).evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(),
    );
    await expect(moving(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pause motion" })).toBeHidden();
    await expect(page.locator(".hero img:visible")).toHaveCount(1);
  });

  for (const [why, path, prepare] of [
    ["without a graphics card", "/", async () => {}],
    [
      "for people who prefer less motion",
      "/?motion=on",
      (page: Page) => page.emulateMedia({ reducedMotion: "reduce" }),
    ],
  ] as const) {
    test(`never starts ${why}`, async ({ page }) => {
      const got = downloads(page);
      await prepare(page);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(moving(page)).toHaveCount(0);
      expect(got.filter((url) => /-(sky|map)\./.test(url))).toEqual([]);
    });
  }
});
