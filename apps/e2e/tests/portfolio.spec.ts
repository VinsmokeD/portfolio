import { expect, test } from "@playwright/test";

test.describe("Portfolio navigation and offline content", () => {
  test.use({ reducedMotion: "reduce" });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null;
        return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
  });

  test("the hero makes no feed requests and contact loads its data once", async ({ page }) => {
    const calls: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/")) calls.push(path);
    });
    await page.goto("/");
    await page.waitForFunction(() =>
      performance.getEntriesByType("resource").some((entry) => entry.name.includes("/_astro/live.")),
    );
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(calls).toEqual([]);
    await page.locator("#contact").scrollIntoViewIfNeeded();
    await expect(page.locator('#liveBar [data-live="score"]')).toBeVisible();
    await page.locator(".hero").scrollIntoViewIfNeeded();
    await page.locator("#contact").scrollIntoViewIfNeeded();
    for (const endpoint of ["/api/presence", "/api/security/score", "/api/attacks", "/api/ctf/hall"]) {
      expect(calls.filter((path) => path === endpoint)).toHaveLength(1);
    }
  });

  test("case history keeps the right project and shares a clean URL", async ({ page }) => {
    await page.goto("/?ref=sample#work");
    const trigger = page.locator("#projectIndex button").first();
    await trigger.click();
    await expect(page.locator("#case .caseRead")).toHaveAttribute("href", "/work/parallax/");
    await expect(page.locator("#case [data-copy]")).toHaveAttribute(
      "data-copy",
      new URL("/work/parallax/", page.url()).href,
    );
    await page.locator(".caseNav button").last().click();
    await page.goBack();
    await expect(page.locator("#case")).toBeHidden();
    await expect(trigger).toBeFocused();
    await page.goForward();
    await expect(page.locator("#caseTitle")).toHaveText("SUPERNOVA");
    await page.locator("#case .caseRead").click();
    await expect(page.locator("h1")).toHaveText("SUPERNOVA");
  });

  test("keyboard navigation stays in the terminal and returns to its opener", async ({ page }) => {
    await page.goto("/#contact");
    const trigger = page.locator("[data-term]");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("dialog#term:modal")).toBeVisible();
    await expect(page.locator("#tin")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator("#term :focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });

  test("filter projects, open adjacent case studies and restore keyboard focus", async ({ page }) => {
    await page.goto("/#work");
    const cards = page.locator("#projectIndex button");
    await expect(cards).toHaveCount(5);
    await page.getByRole("button", { name: "Products", exact: true }).click();
    await expect(cards).toHaveCount(2);
    await page.getByRole("button", { name: "Security", exact: true }).click();
    await expect(cards).toHaveCount(3);
    await cards.first().click();
    await expect(page.locator("#caseTitle")).toHaveText("Parallax");
    await expect(page).toHaveURL(/project=parallax/);
    await page.locator(".caseNav button").last().click();
    await expect(page.locator("#caseTitle")).toHaveText("SUPERNOVA");
    await page.keyboard.press("Escape");
    await expect(cards.first()).toBeFocused();
    await expect(page).not.toHaveURL(/project=/);
  });

  test("project URLs open the correct case and private repositories stay private", async ({ page }) => {
    await page.goto("/?project=cdr");
    await expect(page.locator("#caseTitle")).toHaveText("CDR Radio");
    await expect(page.locator("#case a[href*='github.com']")).toHaveCount(0);
    await expect(page.locator("#publicRepos a")).toHaveCount(3);
  });

  test("CV links and browser history do not lock future visits into CV mode", async ({ page }) => {
    await page.goto("/#cv");
    await expect(page.locator("#cv h1")).toBeVisible();
    await page.locator("#cvBack").click();
    await expect(page.locator(".hero h1")).toBeVisible();
    await page.goBack();
    await expect(page.locator("#cv h1")).toBeVisible();
    await page.goto("/");
    await expect(page.locator(".hero h1")).toBeVisible();
    await expect(page.locator("#cv h1")).toBeHidden();
  });

  test("profile guide answers locally when AI is unavailable", async ({ page }) => {
    await page.route("**/api/session/config", (r) => r.fulfill({ json: { ai: false } }));
    await page.goto("/");
    await page.locator("#askBtn").click();
    await expect(page.locator("dialog#ask:modal")).toBeVisible();
    await page.getByRole("button", { name: "What is Parallax?" }).click();
    await expect(page.locator("#alog .ai").last()).toContainText("cyber range");
    await page.keyboard.press("Escape");
    await expect(page.locator("#askBtn")).toBeFocused();
  });

  test("compact navigation fits phones and takes the visitor to work", async ({ page }) => {
    await page.goto("/");
    for (const width of [320, 360, 390, 430, 768, 1024]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await page.locator(".nav").evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator("#menuBtn").click();
    await page.locator("#mobileMenu a").first().click();
    await expect(page).toHaveURL(/#work$/);
    await expect(page.locator("#projectIndex")).toBeInViewport();
    await expect(page.locator("#mobileMenu")).not.toBeVisible();
  });
});

test.describe("Static project pages", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  const projects = ["parallax", "supernova", "owasp", "tfaddal", "cdr"];
  const repos = ["JUTerminal1", "mysupernove", "OWASP-LLM"];
  for (const ar of [false, true]) {
    test(`${ar ? "Arabic" : "English"} projects work without JavaScript or third-party requests`, async ({
      page,
      baseURL,
    }) => {
      const unexpected: string[] = [];
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.origin !== new URL(baseURL ?? page.url()).origin || url.pathname.startsWith("/api/"))
          unexpected.push(url.pathname);
      });
      const prefix = ar ? "/ar/work/" : "/work/";
      await page.goto(ar ? "/ar/" : "/profile/");
      const links = await page
        .locator("ol.paper-list a")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
      expect(links).toEqual(projects.map((id) => `${prefix + id}/`));
      for (const [index, id] of projects.entries()) {
        const route = `${prefix + id}/`;
        expect((await page.goto(route))?.status()).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
        await expect(page.locator("h1")).toBeVisible();
        await expect(page.locator(".case-stack li").first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
        const other = `${(ar ? "/work/" : "/ar/work/") + id}/`;
        await expect(page.locator("nav a[lang]")).toHaveAttribute("href", other);
        await expect(page.locator(".case-end a").last()).toHaveAttribute(
          "href",
          `${prefix + projects[(index + 1) % projects.length]}/`,
        );
        const code = page.locator('a[href*="github.com"]');
        if (repos[index]) await expect(code).toHaveAttribute("href", `https://github.com/VinsmokeD/${repos[index]}`);
        else await expect(code).toHaveCount(0);
        await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(id === "tfaddal" ? 1 : 0);
      }
      expect(unexpected).toEqual([]);
    });
  }
});
