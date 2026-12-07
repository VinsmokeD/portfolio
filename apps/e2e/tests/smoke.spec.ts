import { expect, type Page, test } from "@playwright/test";

// Records every CSP violation and uncaught error the page raises.
async function watch(page: Page) {
  const problems: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy|CSP violation/i.test(m.text())) problems.push(m.text());
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

test("home renders under the production CSP with no violations", async ({ page }) => {
  const problems = await watch(page);
  const res = await page.goto("/?lockq");
  expect(res?.headers()["content-security-policy"]).toContain("default-src");
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 20_000 });
  await expect(page).toHaveTitle(/offensive security and detection engineering/i);
  expect(problems).toEqual([]);
});

test("without WebGL the page falls back to html.no-gl and still becomes ready", async ({ page }) => {
  const problems = await watch(page);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (/webgl/i.test(type)) return null;
      return (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  const scene: string[] = [];
  page.on("request", (r) => {
    if (/three|scene/i.test(r.url())) scene.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator("html.no-gl")).toBeAttached();
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 10_000 });
  expect(scene, "the 3D scene must not be downloaded without WebGL").toEqual([]);
  expect(problems).toEqual([]);
});

test("/api/training answers with valid JSON from storage", async ({ request }) => {
  const res = await request.get("/api/training");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/json");
  const body = await res.json();
  expect(Array.isArray(body.profiles)).toBe(true);
  expect(body).toHaveProperty("at");
});

test("the security headers grade A+", async ({ request }) => {
  const res = await request.get("/api/security/score");
  expect(res.status()).toBe(200);
  expect((await res.json()).grade).toBe("A+");
});
