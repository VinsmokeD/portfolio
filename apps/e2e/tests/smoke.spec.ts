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

test("security headers badge opens live dialog and restores focus on Escape", async ({ page }) => {
  const problems = await watch(page);
  await page.goto("/?lockq#contact");
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 20_000 });

  const scoreBtn = page.locator('#liveBar [data-live="score"]');
  await expect(scoreBtn).toContainText("A+", { timeout: 10_000 });
  await scoreBtn.scrollIntoViewIfNeeded();
  await scoreBtn.focus();
  await scoreBtn.click();

  const dlg = page.locator("dialog#scoreDlg:modal");
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText("Content-Security-Policy");
  await expect(dlg.locator('a[href="/api/security/score"]')).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.locator("dialog#scoreDlg")).not.toHaveAttribute("open", "");
  await expect(scoreBtn).toBeFocused();
  expect(problems).toEqual([]);
});

test("live probes dialog renders horizon arc canvas and events cleanly", async ({ page }) => {
  const problems = await watch(page);
  await page.route("**/api/attacks", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        events: [
          { at: "2026-12-08T14:10:00Z", kind: "secrets", country: "DE", colo: "FRA", lat: 50, lon: 9 },
          { at: "2026-12-08T14:05:00Z", kind: "wordpress", country: "US", colo: "IAD", lat: 39, lon: -77 },
          { at: "2026-12-08T14:00:00Z", kind: "admin", country: null, colo: null, lat: null, lon: null },
        ],
      }),
    }),
  );

  await page.goto("/?lockq#contact");
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 20_000 });

  const btn = page.locator('#liveBar [data-live="attacks"]');
  await expect(btn).toContainText("3", { timeout: 10_000 });
  await btn.scrollIntoViewIfNeeded();
  await btn.click();

  const dlg = page.locator("dialog#attacksDlg:modal");
  await expect(dlg).toBeVisible();
  const box = await dlg.locator("canvas.arc-cv").boundingBox();
  expect(box && box.width > 200 && box.height >= 120).toBe(true);
  await expect(dlg).toContainText("secrets · 1");
  await expect(dlg).toContainText("DE · FRA");

  await page.keyboard.press("Escape");
  await expect(page.locator("dialog#attacksDlg")).not.toHaveAttribute("open", "");
  expect(problems).toEqual([]);
});

test("live presence renders active status and hides when status is hidden", async ({ page }) => {
  const problems = await watch(page);
  await page.route("**/api/presence", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "online",
        doing: "Writing code",
        listening: {
          title: "Nightfall",
          artist: "Signal",
          album: null,
          art: null,
          url: "https://open.spotify.com/track/1234567890ab",
          source: "spotify",
        },
        at: "2026-12-08T15:00:00Z",
      }),
    }),
  );

  await page.goto("/?lockq#contact");
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 20_000 });
  const line = page.locator(".presence-line");
  await expect(line).toContainText("Writing code", { timeout: 10_000 });
  await expect(line).toContainText("Nightfall — Signal");
  expect(problems).toEqual([]);

  await page.unroute("**/api/presence");
  await page.route("**/api/presence", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "hidden", doing: null, listening: null, at: "2026-12-08T15:01:00Z" }),
    }),
  );
  // Repeating a hash URL can be a same-document navigation. Exercise both
  // tab visibility and a fresh page load, waiting for the new feed each time.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(line).toHaveCount(0);
  const resumed = page.waitForResponse("**/api/presence");
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await resumed;
  await expect(line).toHaveCount(0);
  const reloaded = page.waitForResponse("**/api/presence");
  await page.reload();
  await reloaded;
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 20_000 });
  await expect(page.locator("#liveBar")).toBeAttached({ timeout: 10_000 });
  await expect(page.locator(".presence-line")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("CTF dialog validates input and shell commands inspect live endpoints", async ({ page }) => {
  const problems = await watch(page);
  await page.goto("/?lockq#contact");
  await expect(page.locator("body.ready")).toBeAttached({ timeout: 20_000 });

  const ctfBtn = page.locator('#liveBar [data-live="ctf"]');
  await expect(ctfBtn).toBeVisible({ timeout: 10_000 });
  await ctfBtn.scrollIntoViewIfNeeded();
  await ctfBtn.click();

  const dlg = page.locator("dialog#ctfDlg:modal");
  await expect(dlg).toBeVisible();
  await dlg.locator('input[name="handle"]').fill("a");
  await dlg.locator('input[name="flag"]').fill("flag{test}");
  await dlg.locator('button[type="submit"]').click();
  await expect(dlg.locator(".ctf-msg")).toContainText("2-24 characters");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog#ctfDlg")).not.toHaveAttribute("open", "");

  const termBtn = page.locator("[data-term]");
  await termBtn.scrollIntoViewIfNeeded();
  await termBtn.click();
  await expect(page.locator("#term.open")).toBeVisible();

  const runCmd = async (cmd: string) => {
    await page.locator("#tin").fill(cmd);
    await page.locator("#tin").press("Enter");
  };
  await runCmd("ls -a");
  await expect(page.locator("#out")).toContainText(".ctf");
  await runCmd("cat .ctf");
  await expect(page.locator("#out")).toContainText("SHA-256");
  await runCmd("headers");
  await expect(page.locator("#out")).toContainText("Security headers: A+", { timeout: 10_000 });
  await runCmd("probes");
  await expect(page.locator("#out")).toContainText(/honeypot probes|probes \(24h\)/i, { timeout: 10_000 });
  await runCmd("hall");
  await expect(page.locator("#out")).toContainText(/hall of fame|flag #/i, { timeout: 10_000 });

  await page.keyboard.press("Escape");
  expect(problems).toEqual([]);
});

test("Phase 4 API endpoints return valid JSON shapes", async ({ request }) => {
  const sky = await request.get("/api/sky");
  expect(sky.status()).toBe(200);
  expect(Array.isArray((await sky.json()).stars)).toBe(true);

  const attacks = await request.get("/api/attacks");
  expect(attacks.status()).toBe(200);
  expect(Array.isArray((await attacks.json()).events)).toBe(true);

  const hall = await request.get("/api/ctf/hall");
  expect(hall.status()).toBe(200);
  expect(Array.isArray((await hall.json()).hall)).toBe(true);

  const presence = await request.get("/api/presence");
  expect(presence.status()).toBe(200);
  expect(await presence.json()).toHaveProperty("status");
});
