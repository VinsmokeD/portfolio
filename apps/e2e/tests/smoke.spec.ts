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

test("home renders under strict style-src 'self' CSP with no violations", async ({ page }) => {
  const problems = await watch(page);
  const res = await page.goto("/?lockq");
  const csp = res?.headers()["content-security-policy"] ?? "";
  expect(csp).toContain("default-src");
  expect(csp).toContain("style-src 'self'");
  expect(csp).not.toContain("'unsafe-inline'");
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 20_000 });
  await expect(page).toHaveTitle(/offensive security and detection engineering/i);
  expect(problems).toEqual([]);
});

test("dialogs use showModal(), restore focus on Escape, and raise zero CSP errors", async ({ page }) => {
  const problems = await watch(page);
  await page.goto("/?lockq");
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 20_000 });

  await expect(page.locator("#ask")).toHaveAttribute("aria-modal", "true");

  const rangeTrigger = page.locator(".hero [data-range]");
  await rangeTrigger.focus();
  await rangeTrigger.click();
  await expect(page.locator("dialog#range:modal")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog#range")).not.toHaveAttribute("open", "");
  await expect(rangeTrigger).toBeFocused();

  const caseTrigger = page.locator("#steps [data-case]").first();
  await caseTrigger.scrollIntoViewIfNeeded();
  await caseTrigger.focus();
  await caseTrigger.click();
  await expect(page.locator("dialog#case:modal")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog#case")).not.toHaveAttribute("open", "");
  await expect(caseTrigger).toBeFocused();

  const termTrigger = page.locator("[data-term]");
  await termTrigger.scrollIntoViewIfNeeded();
  await termTrigger.click();
  await expect(page.locator("#term.open")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#term")).not.toHaveClass(/\bopen\b/);

  expect(problems).toEqual([]);
});

test("recruiter ?cv path skips three.js and /cv.pdf serves a valid static PDF", async ({ page, request }) => {
  const problems = await watch(page);
  const scene: string[] = [];
  page.on("request", (r) => {
    if (/three|scene/i.test(r.url())) scene.push(r.url());
  });
  await page.goto("/?cv");
  await expect(page.locator("body.flat")).toBeAttached();
  await expect(page.locator("#cv h1")).toBeVisible();
  expect(scene, "recruiter CV mode must not download three.js").toEqual([]);
  expect(problems).toEqual([]);

  const pdfRes = await request.get("/cv.pdf");
  expect(pdfRes.status()).toBe(200);
  expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
  const bytes = await pdfRes.body();
  expect(bytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
});

test("webglcontextlost falls back cleanly to no-gl", async ({ page }) => {
  const problems = await watch(page);
  await page.goto("/?lockq");
  await expect(page.locator("#gl.on")).toBeAttached({ timeout: 20_000 });
  await page.evaluate(() => {
    document.getElementById("gl")?.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
  });
  await expect(page.locator("body.no-gl")).toBeAttached();
  await expect(page.locator("html.no-gl")).toBeAttached();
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
