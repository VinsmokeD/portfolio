import { expect, test } from "@playwright/test";

test.describe("Portfolio panels", () => {
  test.use({ reducedMotion: "reduce" });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
    });
    await page.goto("/#about");
  });

  test("a lab example changes both descriptions and opens the matching project", async ({ page }) => {
    const about = page.locator("#about");
    const range = about.getByRole("button", { name: "Cyber range" });
    const ai = about.getByRole("button", { name: "AI security" });
    const open = about.locator("#exampleCase");
    await expect(range).toHaveAttribute("aria-pressed", "true");
    await expect(about.locator("#detectionText")).toContainText("Elasticsearch");
    await ai.focus();
    await page.keyboard.press("Enter");
    await expect(ai).toHaveAttribute("aria-pressed", "true");
    await expect(range).toHaveAttribute("aria-pressed", "false");
    await expect(about.locator("#exerciseText")).toContainText("language model");
    await expect(about.locator("#detectionText")).toContainText("guardrail");
    await open.click();
    await expect(page.locator("#caseTitle")).toHaveText("OWASP LLM Top 10 lab");
    await page.locator(".caseNav button").last().click();
    await expect(page.locator("#caseTitle")).toHaveText("Tfaddal");
    await expect(page.locator('#case a[href*="github.com"]')).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
    await range.click();
    await open.click();
    await expect(page.locator("#caseTitle")).toHaveText("Parallax");
  });

  test("filters keep stable project identities and public repository links", async ({ page }) => {
    const work = page.locator("#work");
    const items = work.locator(".projectLink");
    await expect(items).toHaveCount(5);
    await work.getByRole("button", { name: "Products", exact: true }).click();
    await expect(items).toHaveCount(2);
    await items.last().click();
    await expect(page.locator("#caseTitle")).toHaveText("CDR Radio");
    await page.keyboard.press("Escape");
    await work.getByRole("button", { name: "Security", exact: true }).click();
    await expect(items).toHaveCount(3);
    await expect(page.locator("#archGrid .acard")).toHaveCount(4);
    const repos = page.locator("#publicRepos a");
    await expect(repos).toHaveCount(3);
    for (const [index, slug] of ["JUTerminal1", "mysupernove", "OWASP-LLM"].entries()) {
      await expect(repos.nth(index)).toHaveAttribute("href", `https://github.com/VinsmokeD/${slug}`);
    }
  });

  test("panels fit phone and desktop widths", async ({ page }) => {
    const panels = page.locator(".practice, .indexPanel, .step .card, #archive .wrap, #sky .card");
    await expect(panels).toHaveCount(9);
    for (const width of [320, 390, 560, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => document.fonts.ready);
      const overflow = await panels.evaluateAll((nodes) =>
        nodes.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className),
      );
      expect(overflow).toEqual([]);
      const row = page.locator(".practicePair");
      const columns = await row.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
      expect(columns).toBe(width <= 560 ? 1 : 2);
    }
  });
});
