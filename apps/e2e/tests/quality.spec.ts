import { expect, test } from "@playwright/test";

test("static portfolio, Arabic and privacy work with scripts off", async ({ browser, baseURL }) => {
  if (!baseURL) throw Error("Test origin is required");
  const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await ctx.newPage();
  const unexpected: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.origin !== baseURL || url.pathname.startsWith("/api/") || r.resourceType() === "script")
      unexpected.push(url.pathname);
  });
  try {
    for (const path of ["/profile/", "/ar/", "/privacy/", "/ar/privacy/"]) {
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      if (path.startsWith("/ar/")) await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      if (!path.endsWith("/privacy/")) await expect(page.locator("ol.paper-list a[href*='/work/']")).toHaveCount(5);
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 850 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }
    }
    expect(unexpected).toEqual([]);
  } finally {
    await ctx.close();
  }
});
test("data saver makes no background API or 3D requests and local questions stay local", async ({ page, baseURL }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
  const api: string[] = [];
  const third: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/") || /three[.-]|scene\./.test(u.pathname)) api.push(u.pathname);
    if (u.protocol.startsWith("http") && u.origin !== baseURL) third.push(u.hostname);
  });
  await page.route("**/api/session/config", (r) => r.fulfill({ json: { ai: true, turnstileSiteKey: "test" } }));
  await page.goto("/");
  await expect(page.locator("body.no-gl.ready")).toBeAttached();
  expect(api).toEqual([]);
  await page.locator("#askBtn").click();
  const choice = page.getByRole("checkbox", { name: /online AI/ });
  await expect(choice).not.toBeChecked();
  await page.getByRole("button", { name: "What is Parallax?" }).click();
  await expect(page.locator("#alog .ai").last()).toContainText("cyber range");
  expect(api).toEqual(["/api/session/config"]);
  expect(third).toEqual([]);
});
test("static headers apply to HTML, errors, PDF and immutable build assets", async ({ request }) => {
  for (const path of ["/", "/profile/", "/privacy/", "/ar/", "/missing-page/"]) {
    const res = await request.get(path);
    expect(res.status()).toBe(path === "/missing-page/" ? 404 : 200);
    expect(res.headers()["content-security-policy"]).toContain("default-src 'none'");
    expect(res.headers()["referrer-policy"]).toBe("no-referrer");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
  }
  const html = await (await request.get("/")).text();
  const css = html.match(/href="(\/_astro\/[^"]+\.css)"/)?.[1];
  expect(css).toBeTruthy();
  const asset = await request.get(css ?? "/");
  expect(asset.headers()["cache-control"]).toContain("immutable");
  const signature = await request.get("/signature.svg");
  expect(signature.headers()["cache-control"]).toContain("max-age=86400");
  expect(signature.headers()["content-type"]).toContain("image/svg+xml");
  const cv = await request.get("/cv.pdf");
  expect(cv.headers()["cache-control"]).toContain("private");
  expect(cv.headers()["x-robots-tag"]).toContain("noindex");
});

test("the hosted guide sends only opted-in turns and recovers when the online stream fails", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
  await page.route("**/api/session/config", (r) => r.fulfill({ json: { ai: true, turnstileSiteKey: "local-test" } }));
  await page.route("https://challenges.cloudflare.com/**", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: "window.turnstile={render(_,opts){this.callback=opts.callback;return 'widget'},execute(){this.callback('fixture')},remove(){}}",
    }),
  );
  await page.route("**/api/session", (r) => r.fulfill({ json: { ok: true } }));
  const sent: unknown[] = [];
  await page.route("**/api/ask", (r) => {
    sent.push(r.request().postDataJSON());
    return r.fulfill({
      contentType: "text/event-stream",
      body: 'event: text\ndata: {"t":"Example answer"}\n\nevent: done\ndata: {}\n\n',
    });
  });
  await page.goto("/");
  await page.locator("#askBtn").click();
  const ask = async (text: string) => {
    await page.locator("#ain").fill(text);
    await page.locator("#ain").press("Enter");
    await expect(page.locator("#aform")).not.toHaveClass(/busy/);
  };
  await ask("local question");
  expect(sent).toEqual([]);
  const consent = page.getByRole("checkbox", { name: /online AI/ });
  await consent.check();
  await ask("What is Parallax?");
  await expect(page.locator("#alog .ai").last()).toHaveText("Example answer");
  expect(sent).toEqual([{ messages: [{ role: "user", content: "What is Parallax?" }] }]);
  await page.route("**/api/ask", (r) =>
    r.fulfill({ contentType: "text/event-stream", body: 'event: text\ndata: {"t":"Incomplete"}\n\n' }),
  );
  await ask("What is Parallax?");
  await expect(page.locator("#alog .ai").last()).toContainText("cyber range");
  await consent.uncheck();
  await ask("What is Parallax?");
  await expect(page.locator("#alog .ai").last()).toContainText("cyber range");
  await expect(page.locator(".ts-box")).toHaveCount(0);
});
