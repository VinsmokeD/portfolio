#!/usr/bin/env node
/**
 * Draws the scene once per view and shape, and saves the pictures the page shows before (or instead of) it,
 * plus the share card. Run `pnpm stills` after any change to apps/web/src/scene, and commit the result.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { profile } from "../packages/content/src/profile.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const from = (pkg) => createRequire(resolve(root, pkg, "package.json"));
const { chromium } = from("apps/e2e")("@playwright/test");
const astro = createRequire(from("apps/web").resolve("astro"));
const { build } = await import(pathToFileURL(astro.resolve("vite")).href);

const [bundle] = [
  await build({
    root: resolve(root, "apps/web"),
    configFile: false,
    logLevel: "error",
    build: { write: false, lib: { entry: "src/scene/still.ts", formats: ["iife"], name: "lab" } },
  }),
].flat();
const code = bundle.output[0].code;

const browser = await chromium.launch({
  ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent("<!doctype html><canvas></canvas>");
await page.addScriptTag({ content: code });

const out = resolve(root, "apps/web/src/assets/stills");
mkdirSync(out, { recursive: true });
const SHAPES = { wide: [1920, 1200], small: [1080, 675], tall: [828, 1792] };
const only = process.argv.slice(2);
for (const name of ["hero", "split", "floor"]) {
  for (const [shape, [w, h]] of Object.entries(SHAPES)) {
    if (only.length && !only.includes(name)) continue;
    const url = await page.evaluate(([n, w, h]) => lab.still(n, w, h), [name, w, h]);
    const bytes = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(resolve(out, `${name}-${shape}.webp`), bytes);
    console.log(`${name}-${shape}: ${Math.round(bytes.length / 1024)} KB`);
  }
}

// The share card: the same picture with his name on it.
if (!only.length || only.includes("og")) {
  const scene = await page.evaluate(() => lab.still("hero", 1200, 630));
  const font = (pkg, file) =>
    pathToFileURL(resolve(dirname(from("apps/web").resolve(`${pkg}/package.json`)), "files", file)).href;
  const card = resolve(root, "apps/web/node_modules/.og.html");
  writeFileSync(
    card,
    `<!doctype html><meta charset="utf-8"><style>
      @font-face { font-family: K; src: url(${font("@fontsource-variable/kufam", "kufam-latin-wght-normal.woff2")}); font-weight: 400 900 }
      @font-face { font-family: H; src: url(${font("@fontsource-variable/hanken-grotesk", "hanken-grotesk-latin-wght-normal.woff2")}); font-weight: 100 900 }
      body { margin: 0; width: 1200px; height: 630px; color: #f2ead8; background: linear-gradient(90deg, rgb(4 10 20 / .8) 15%, transparent 55%), url(${scene}) 0 0 / cover }
      div { position: absolute; left: 64px; top: 0; height: 630px; width: 470px; display: grid; align-content: center; gap: 26px }
      h1 { margin: 0; font: 600 82px/1 K; letter-spacing: -.03em } p { margin: 0; font: 500 29px/1.35 H }
    </style><div><h1>${profile.name}</h1><p>${profile.headline}</p></div>`,
  );
  await page.goto(pathToFileURL(card).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(root, "apps/web/public/og.jpg"), type: "jpeg", quality: 86 });
  console.log("og.jpg");
}
await browser.close();
