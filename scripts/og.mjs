#!/usr/bin/env node
/**
 * Takes the picture that other sites show beside a link to this one: the first screen of the built home page, 1200 by
 * 630, without the bar and the buttons. Build the site first, then run `pnpm og` after a change to the first screen.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "apps/web/dist");
const { chromium } = createRequire(resolve(root, "apps/e2e/package.json"))("@playwright/test");

const TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};
const browser = await chromium.launch(
  process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
);
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  colorScheme: "dark",
  reducedMotion: "reduce",
});
// The page is read from disk. Nothing goes over the network.
await page.route("**/*", (route) => {
  let file = resolve(dist, `.${new URL(route.request().url()).pathname}`);
  if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, "index.html");
  if (!file.startsWith(dist) || !existsSync(file)) return route.abort();
  return route.fulfill({ contentType: TYPES[extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
});
await page.goto("http://og.invalid/", { waitUntil: "load" });
await page.addStyleTag({
  content: `.top, .skip, .hero .buttons { display: none !important }
    .hero { min-height: 0 !important; height: 630px }
    .hero .words { padding-top: 52px !important }
    .what { font-size: 82px !important }`,
});
await page.evaluate(() => document.fonts.ready);
await page.locator(".hero img:visible").evaluate((img) => img.decode());
await page.screenshot({ path: resolve(root, "apps/web/public/og.jpg"), type: "jpeg", quality: 88 });
await browser.close();
console.log("apps/web/public/og.jpg is new");
