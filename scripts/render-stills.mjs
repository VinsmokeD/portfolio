#!/usr/bin/env node
/**
 * Draws the still pictures that a page shows before, or instead of, its 3D world, and the picture for shared links.
 * Run `pnpm stills` after a change to apps/web/src/scene and commit the result, or `pnpm stills home-dark og` for some of
 * them. There is no graphics card behind it: one picture takes about a minute.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SHAPES } from "../apps/web/src/stills.ts";
import { color } from "../packages/brand/src/index.ts";
import { profile } from "../packages/content/src/profile.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const web = resolve(root, "apps/web");
const from = (pkg) => createRequire(resolve(root, pkg, "package.json"));
const { chromium } = from("apps/e2e")("@playwright/test");
const astro = createRequire(from("apps/web").resolve("astro"));
const sharp = astro("sharp");
const { build } = await import(pathToFileURL(astro.resolve("vite")).href);

/** Which stop of which world each picture shows. A page asks for them by name: apps/web/src/stills.ts. */
const PICTURES = {
  "home-dark": ["storm", 0],
  "home-light": ["day", 0],
  "about-dark": ["storm", 2],
  "about-light": ["day", 6],
  "contact-dark": ["storm", 3],
  "contact-light": ["day", 9],
  "work-dark": ["rope", 0],
  "work-light": ["rope-day", 0],
  // Close by beside the text, which only wide screens have room for.
  "near-dark": ["rope", 3, ["wide"]],
  "near-light": ["rope-day", 3, ["wide"]],
  "end-dark": ["rope", 4],
  "end-light": ["rope-day", 4],
  // The painted walls of the projects, in page order.
  "wall1-light": ["day", 1],
  "wall2-light": ["day", 2],
  "wall3-light": ["day", 3],
  "wall4-light": ["day", 4],
  "wall5-light": ["day", 5],
};
const wanted = process.argv.slice(2);
const want = (...names) => !wanted.length || names.some((name) => wanted.includes(name));

const built = [
  await build({
    root: web,
    configFile: false,
    logLevel: "error",
    build: {
      write: false,
      assetsInlineLimit: 0,
      rollupOptions: {
        input: resolve(web, "src/scene/still.ts"),
        preserveEntrySignatures: "strict",
        output: { entryFileNames: "still.js" },
      },
    },
  }),
].flat();
const files = new Map(built.flatMap((b) => b.output).map((f) => [`/${f.fileName}`, f.code ?? f.source]));
const TYPES = { js: "text/javascript", avif: "image/avif", bin: "application/octet-stream" };
const EMPTY =
  "<!doctype html><style>*{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas></canvas>";
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const body = pathname === "/" ? EMPTY : files.get(pathname);
  const type = pathname === "/" ? "text/html" : TYPES[pathname.split(".").pop() ?? ""];
  response.writeHead(body ? 200 : 404, { "content-type": type ?? "text/plain" }).end(body);
}).listen(0);
const address = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch({
  ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

/** Draws at twice the size: the extra pixels smooth what is thinner than one. */
async function draw(world, stop, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto(address);
  const url = await page.evaluate(
    async ([world, stop]) => (await import("/still.js")).draw(world, stop ?? undefined),
    [world, stop],
  );
  await page.close();
  return sharp(Buffer.from(url.split(",")[1], "base64"))
    .resize(width, height, { kernel: "lanczos3" })
    .removeAlpha();
}

const out = resolve(web, "src/assets/stills");
mkdirSync(out, { recursive: true });
async function save(name, picture) {
  const bytes = await picture.avif({ quality: 58, effort: 7, chromaSubsampling: "4:4:4" }).toBuffer();
  writeFileSync(resolve(out, `${name}.avif`), bytes);
  console.log(`${name}: ${Math.round(bytes.length / 1024)} KB`);
}

for (const [name, [world, stop, only]] of Object.entries(PICTURES)) {
  for (const { shape, width, height } of SHAPES) {
    if (only && !only.includes(shape)) continue;
    if (want(name, `${name}-${shape}`)) await save(`${name}-${shape}`, await draw(world, stop, width, height));
  }
}
// The piece of rope that repeats between the two columns of a project page. It is 0.62 m thick and 5.6 m long.
for (const [name, world] of Object.entries({ "rope-dark": "rope", "rope-light": "rope-day" })) {
  if (want(name)) await save(name, await draw(world, null, 264, 1344));
}

if (want("og")) {
  const sky = await (await draw("storm", 0, 1200, 630)).png().toBuffer();
  const font = (pkg, file) =>
    pathToFileURL(resolve(dirname(from("apps/web").resolve(`${pkg}/package.json`)), "files", file)).href;
  const card = resolve(web, "node_modules/.og.html");
  writeFileSync(
    card,
    `<!doctype html><meta charset="utf-8"><style>
      @font-face { font-family: D; src: url(${font("@fontsource-variable/libre-caslon-condensed", "libre-caslon-condensed-latin-wght-normal.woff2")}); font-weight: 400 700 }
      body { margin: 0; width: 1200px; height: 630px; display: grid; align-content: start; justify-items: center; gap: 22px; text-align: center; color: ${color.dark.ink}; background: radial-gradient(700px 260px at 50% 40%, rgb(10 16 24 / 0.6), transparent), url(data:image/png;base64,${sky.toString("base64")}) }
      h1 { margin: 74px 0 0; width: 1000px; font: 400 88px/1.02 D; letter-spacing: -.012em; text-wrap: balance } p { margin: 0; font: 400 36px/1.1 D }
    </style><h1>${profile.headline}</h1><p>${profile.name}</p>`,
  );
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(pathToFileURL(card).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(web, "public/og.jpg"), type: "jpeg", quality: 88 });
  console.log("og.jpg");
}
await browser.close();
server.close();
