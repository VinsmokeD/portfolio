// Fixed local comparison for this portfolio. Run against wrangler dev --local with test data.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const port = Number(process.env.PORTFOLIO_TEST_PORT || 8787);
assert(Number.isInteger(port) && port >= 1024 && port <= 65535, "Invalid local port");
const origin = `http://127.0.0.1:${port}`;
const requests = [];
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
  args: ["--disable-gpu", "--disable-webgl"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const unexpected = [];
  page.on("pageerror", (error) => unexpected.push(error.name));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin && /^https?:$/.test(url.protocol)) {
      unexpected.push("off-site request");
      return route.abort();
    }
    if (url.origin === origin) requests.push(url.pathname);
    return route.continue();
  });
  await page.goto(origin, { timeout: 10000 });
  await page.locator("body.ready #projectIndex").waitFor({ state: "attached", timeout: 10000 });
  // Fixed measurement window starts when the static fallback is ready.
  await page.waitForTimeout(2800);
  const feeds = () => requests.filter((path) => path.startsWith("/api/"));
  console.log("Opening screen", { requests: requests.length, api: feeds() });
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await page.locator('#liveBar [data-live="score"]').waitFor({ timeout: 10000 });
  console.log("Cumulative API paths after reaching contact", feeds());
  assert.deepEqual(unexpected, []);
} finally {
  await browser.close();
}

const routes = ["/", "/profile/", "/ar/", "/privacy/", "/cv.pdf", "/api/sky", "/api/training", "/api/presence"];
async function read(path) {
  const start = performance.now();
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(8000), redirect: "error" });
  assert.equal(response.status, 200, path);
  assert.ok((await response.arrayBuffer()).byteLength > 0, path);
  return performance.now() - start;
}
for (const path of routes) await read(path);
const sample = [];
for (let round = 0; round < 10; round++) sample.push(...(await Promise.all(routes.map(read))));
sample.sort((a, b) => a - b);
const percentile = (fraction) => Math.round(sample[Math.ceil(fraction * sample.length) - 1]);
console.log("Local read sample", {
  completed: sample.length,
  concurrency: routes.length,
  medianMs: percentile(0.5),
  p95Ms: percentile(0.95),
});
