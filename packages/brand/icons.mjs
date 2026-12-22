/**
 * Draws the browser and app icons from the logo: `pnpm icons`, then commit the result.
 * Needs a Chromium: the one Playwright installs, or PW_CHROMIUM_PATH.
 */
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { color } from "./src/index.ts";
import { MARK, markBars } from "./src/mark.ts";

const { chromium } = createRequire(new URL("../../apps/e2e/package.json", import.meta.url))("@playwright/test");
const out = (f) => new URL(`../../apps/web/public/${f}`, import.meta.url);

/** The mark on a square of the dark theme's ground. `size` is how much of the square's height the mark takes. */
const tile = (size, radius, stroke = 3.7) => {
  const k = (64 * size) / (MARK.height - 2.4);
  const [x, y] = [32 - (13.7 + 53.8) * 0.5 * k, 32 - (MARK.y + 0.2 + 59.6 + 1.4) * 0.5 * k].map((n) => n.toFixed(2));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><title>Mahmoud Allabadi</title><rect width="64" height="64" rx="${radius}" fill="${color.dark.ground}"/><g transform="translate(${x} ${y}) scale(${k.toFixed(4)})" fill="none"><path d="${MARK.way}" stroke="${color.dark.way}" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/><path d="${markBars}" stroke="${color.dark.ink}" stroke-width="${stroke}"/></g></svg>`;
};

const browser = await chromium.launch(
  process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
);
const png = async (svg, px) => {
  const page = await browser.newPage({ viewport: { width: px, height: px } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`);
  const bytes = await page.screenshot({ omitBackground: true });
  await page.close();
  return bytes;
};

/** An .ico is a small table of contents in front of ordinary PNG files. */
const ico = (images) => {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ px, bytes }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(px, at);
    head.writeUInt8(px, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(bytes.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += bytes.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.bytes)]);
};

const app = tile(0.76, 14);
writeFileSync(out("icons/favicon.svg"), `${app}\n`);
writeFileSync(out("icons/icon-192.png"), await png(app, 192));
writeFileSync(out("icons/icon-512.png"), await png(app, 512));
writeFileSync(out("icons/apple-touch-icon.png"), await png(tile(0.7, 0), 180));
writeFileSync(out("icons/icon-maskable-512.png"), await png(tile(0.56, 0), 512));
const small = [];
for (const px of [16, 32, 48]) small.push({ px, bytes: await png(tile(0.86, 12, 5), px) });
writeFileSync(out("favicon.ico"), ico(small));
await browser.close();
