// Rasterise icons and the social card with headless Chrome (Playwright). Usage: node src/render.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // npm i -D playwright, or NODE_PATH to a global install
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const A = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
async function svgPng(src, out, px) {
  const p = await b.newPage({ viewport: { width: px, height: px } });
  const svg = readFileSync(join(A, src), 'utf8');
  await p.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${px}px;height:${px}px;display:block}</style>${svg}`);
  await p.screenshot({ path: join(A, out), omitBackground: true }); await p.close();
}
for (const [s, o, px] of [['icons/favicon-micro-tile.svg','icons/favicon-16.png',16],['icons/favicon-micro-tile.svg','icons/favicon-32.png',32],
  ['icons/favicon-micro-tile.svg','icons/favicon-48.png',48],['icons/tile-square.svg','icons/apple-touch-icon.png',180],
  ['icons/tile.svg','icons/icon-192.png',192],['icons/tile.svg','icons/icon-512.png',512],['icons/tile-maskable.svg','icons/icon-maskable-512.png',512]])
  await svgPng(s, o, px);
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto('file://' + join(A, '..', 'src', 'og.html')); await p.waitForTimeout(500);
await p.screenshot({ path: join(A, 'social', 'og-card.jpg'), type: 'jpeg', quality: 88 });
await p.screenshot({ path: join(A, 'social', 'og-card.png') });
await b.close(); console.log('rendered');
