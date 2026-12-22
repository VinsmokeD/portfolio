import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "./page.ts";

const PAGES = ["/", "/cv/", "/privacy/", "/ar/", "/writeups/", "/nothing-here"];

for (const path of PAGES) {
  test(`${path} is accessible, fits every width and obeys the CSP`, async ({ page }) => {
    // The guide's box and the menu are checked in their own tests.
    const res = await page.goto(path);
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
  for (const id of ["work", "builds", "background", "contact"]) await expect(page.locator(`#${id} h2`)).toBeVisible();
  await expect(page.getByRole("link", { name: /@gmail\.com/ })).toBeVisible();
  await context.close();
});
