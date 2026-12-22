#!/usr/bin/env node
/**
 * Prints the built CV page to apps/web/public/cv.pdf, so the page and the file can never say different things.
 * Run `pnpm build:cv` after a change to the CV. `pnpm check:dist` fails while the file is out of date.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cvHash, HASH_FILE } from "./cv-hash.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "apps/web/dist");
const { chromium } = createRequire(resolve(root, "apps/e2e/package.json"))("@playwright/test");

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2" };
const browser = await chromium.launch(
  process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
);
const page = await browser.newPage();
// The page is read from disk. Nothing goes over the network.
await page.route("**/*", (route) => {
  let file = resolve(dist, `.${new URL(route.request().url()).pathname}`);
  if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, "index.html");
  if (!file.startsWith(dist) || !existsSync(file)) return route.abort();
  return route.fulfill({ contentType: TYPES[extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
});
await page.goto("http://cv.invalid/cv/", { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: false, tagged: true });
await browser.close();

writeFileSync(resolve(root, "apps/web/public/cv.pdf"), pdf);
writeFileSync(resolve(root, HASH_FILE), `${cvHash(root)}\n`);
console.log(`cv.pdf: ${Math.round(pdf.length / 1024)} KB`);
