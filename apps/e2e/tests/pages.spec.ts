import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "./page.ts";

const PAGES = [
  "/",
  "/ar/",
  "/work/parallax/",
  "/work/supernova/",
  "/work/owasp/",
  "/maze/",
  "/cv/",
  "/privacy/",
  "/writeups/",
  "/nothing-here",
];
const THEMES = ["dark", "light"] as const;

for (const [path, theme] of PAGES.flatMap((path) => THEMES.map((theme) => [path, theme] as const))) {
  test(`${path} in the ${theme} theme is accessible, fits every width and obeys the CSP`, async ({ page }) => {
    // The guide's box and the menu are checked in their own tests.
    await page.emulateMedia({ colorScheme: theme });
    const res = await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    expect(res?.status()).toBe(path === "/nothing-here" ? 404 : 200);
    const csp = res?.headers()["content-security-policy"] ?? "";
    expect(csp).toContain("style-src 'self'");
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);
    await expect(page.locator("h1")).toHaveCount(1);

    for (const width of [1440, 820, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(over, `sideways scroll at ${width} px`).toBeLessThanOrEqual(0);
      if (width !== 1440 && width !== 390) continue;
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      expect(
        violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
        `axe at ${width} px`,
      ).toEqual([]);
    }
  });
}

test("the menu opens on a phone, goes to a section and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Background" })).toBeHidden();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Background" }).click();
  await expect(page.locator("#menu")).toBeHidden();
  await expect(page.locator("#background-title")).toBeInViewport();
});

test("the theme follows the system until the visitor picks one, and is remembered", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Use the dark theme" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("meta[name=theme-color]")).toHaveAttribute("content", "#070a10");
  await page.goto("/work/parallax/");
  await expect(root).toHaveAttribute("data-theme", "dark");
  // Also when the visitor leaves before the pictures of the other theme have come.
  const pictures = "**/*-light-*.avif";
  await page.route(pictures, () => {});
  await page.getByRole("button", { name: "Use the light theme" }).click();
  await page.unroute(pictures);
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
});

test("changing the theme keeps the visitor at the same part", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#background");
  await expect(page.locator("#background-title")).toBeInViewport();
  await page.getByRole("button", { name: "Use the light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("#background")).toBeInViewport({ ratio: 0.3 });
});

for (const when of ["right after it", "on the way"]) {
  test(`a link still arrives when the theme changes ${when}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    // Pressed from inside the page, so the switch surely comes before the page is there.
    await page.evaluate((gliding) => {
      const change = () => document.querySelector<HTMLElement>("[data-switch]")?.click();
      document.querySelector<HTMLElement>('a[href="#background"]')?.click();
      if (gliding) addEventListener("scroll", change, { once: true });
      else change();
    }, when === "on the way");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    // How far the part is from the place where a link alone would bring it.
    const off = () =>
      page.locator("#background").evaluate((part) => {
        const place = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        return Math.abs(part.getBoundingClientRect().top - place);
      });
    await expect.poll(off).toBeLessThan(30);
  });
}

test("the CV is a page and a PDF", async ({ page, request }) => {
  await page.goto("/cv/");
  await expect(page.locator("h1")).toContainText("Allabadi");
  const pdf = await request.get("/cv.pdf");
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("everything on the home page reads without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? "" });
  const page = await context.newPage();
  await page.goto("/");
  for (const id of ["work", "background", "contact"]) await expect(page.locator(`#${id} h2`)).toBeVisible();
  await expect(page.locator("#work article")).toHaveCount(5);
  await expect(page.getByRole("link", { name: /@gmail\.com/ })).toBeVisible();
  await context.close();
});
