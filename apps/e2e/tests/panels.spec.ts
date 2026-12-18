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

  test("the phone menu keeps the guide accessible without covering project links", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const menu = page.locator("#menuBtn");
    await menu.click();
    await page.locator('#mobileMenu a[href="#work"]').click();
    await expect(page.locator("#askBtn")).toBeHidden();
    const archive = page.locator(".indexFoot a");
    await archive.click();
    await expect(page).toHaveURL(/#archive$/);
    await menu.click();
    await expect(page.locator("#mobileMenu #sndBtn")).toBeVisible();
    await page.locator("#menuAsk").click();
    await expect(page.locator("#ask")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await page.locator("#contact").scrollIntoViewIfNeeded();
    const signature = page.locator("#contact img.sig");
    await expect.poll(() => signature.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });

  test("panels fit phone and desktop widths", async ({ page }) => {
    const panels = page.locator(".practice, .indexPanel, .step .card, #archive .wrap, #sky .card, #contact > div");
    await expect(panels).toHaveCount(10);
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

test("verified practice stats stay visible across example changes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/training", (route) =>
    route.fulfill({
      json: {
        profiles: [
          {
            platform: "tryhackme",
            handle: "fixture",
            url: "https://tryhackme.com/p/fixture",
            solved: 2,
            points: null,
            rank: null,
            topPercent: null,
            badges: null,
          },
        ],
      },
    }),
  );
  await page.goto("/#about");
  const stats = page.locator("#practicePair + .proof");
  await expect(stats.getByRole("link", { name: "TryHackMe: 2 rooms" })).toBeVisible();
  await page.locator('#about [data-example="owasp"]').click();
  await expect(page.locator("#about .proof")).toHaveCount(1);
  await expect(stats).toBeVisible();
  await expect(page.locator("#cv .cvproof")).toHaveText("TryHackMe: 2 rooms");
});
