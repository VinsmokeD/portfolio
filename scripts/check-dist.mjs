// Checks the built site before it ships: head tags present, no inline scripts or styles, links that lead
// somewhere, page weight inside its budget, robots.txt and 404 right, the CV file up to date, and /writeups
// kept out of the sitemap while every write-up is a draft.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { cvHash, HASH_FILE } from "./cv-hash.mjs";

const dist = process.argv[2] ?? "apps/web/dist";
const fail = [];
const html = readFileSync(join(dist, "index.html"), "utf8");

const required = {
  title: /<title>[^<]*Offensive security and detection engineering/i,
  description: /<meta name="description" content="[^"]+"/,
  canonical: /<link rel="canonical" href="https:\/\//,
  icon: /<link rel="icon"[^>]+\.svg"/,
  manifest: /<link rel="manifest"/,
  "og:image": /<meta property="og:image" content="https:\/\/[^"]+\/og\.jpg"/,
  "twitter:card": /<meta name="twitter:card" content="summary_large_image"/,
  "json-ld": /<script type="application\/ld\+json">/,
  "font preload": /<link rel="preload" href="[^"]+\.woff2" as="font" type="font\/woff2" crossorigin/,
  "hreflang x-default": /<link rel="alternate" hreflang="x-default" href="https:\/\//,
};
for (const [name, re] of Object.entries(required)) if (!re.test(html)) fail.push(`index.html is missing ${name}`);

const walk = (d) =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(dist);
const served = new Set(files.map((f) => `/${f.slice(dist.length + 1)}`));
for (const f of files.filter((f) => f.endsWith(".html"))) {
  const page = readFileSync(f, "utf8");
  // Every link inside the site leads to a page that exists, and every #name to an element on it.
  for (const [, href] of page.matchAll(/<a\b[^>]*\shref="([/#][^"]*)"/g)) {
    const [path = "", id] = href.split("#");
    const target = !path ? f : path.endsWith("/") ? join(dist, path, "index.html") : join(dist, path);
    if (path && !served.has(target.slice(dist.length))) fail.push(`${f} links to ${path}, which does not exist`);
    else if (id && !readFileSync(target, "utf8").includes(` id="${id}"`))
      fail.push(`${f} links to ${href}, but nothing has that id`);
  }
  // JSON-LD is data, not script, and the CSP does not run it.
  const inline = page.match(/<script(?![^>]*\b(src=|type="application\/ld\+json"))[^>]*>/g);
  if (inline) fail.push(`${f} has an inline script: the CSP would block it`);
  // Strict style-src 'self' forbids inline <style> blocks and style= attributes.
  if (/<style\b/i.test(page)) fail.push(`${f} has an inline <style> tag: the CSP would block it`);
  if (/\sstyle\s*=/i.test(page)) fail.push(`${f} has an inline style= attribute: the CSP would block it`);
}

// robots.txt names the sitemap on the same host as the canonical links (both come from SITE_URL).
const host = (re, text) => {
  const url = re.exec(text)?.[1];
  return url && URL.canParse(url) ? new URL(url).host : null;
};
let robots = null;
try {
  robots = readFileSync(join(dist, "robots.txt"), "utf8");
} catch {
  fail.push("robots.txt is missing from dist");
}
if (robots !== null) {
  const sitemapHost = host(/^Sitemap: (\S+)$/m, robots);
  const canonicalHost = host(/<link rel="canonical" href="([^"]+)"/, html);
  if (!sitemapHost) fail.push("robots.txt has no valid Sitemap line");
  else if (sitemapHost !== canonicalHost)
    fail.push("robots.txt names a sitemap on another host than the canonical links");
}
try {
  if (!/<meta name="robots" content="noindex"/.test(readFileSync(join(dist, "404.html"), "utf8")))
    fail.push("404.html is indexable");
} catch {
  fail.push("404.html is missing from dist");
}

try {
  const pdf = readFileSync(join(dist, "cv.pdf"));
  if (!pdf.subarray(0, 5).equals(Buffer.from("%PDF-"))) fail.push("cv.pdf is not a valid PDF");
} catch {
  fail.push("cv.pdf is missing from dist");
}

if (readFileSync(HASH_FILE, "utf8").trim() !== cvHash(resolve("."), resolve(dist)))
  fail.push("cv.pdf is out of date: run `pnpm build:cv` and commit the result");

// What a page costs. The first number is what every visitor pays: the page's own scripts with all they import, and its
// styles. The 3D worlds come after that, and only to devices with a graphics card. Sizes are after gzip.
const size = (file) => gzipSync(readFileSync(file)).length;
const sum = (list) => [...list].reduce((n, file) => n + size(file), 0);
const within = (what, bytes, budget) => {
  if (bytes > budget) fail.push(`${what}: ${bytes} bytes, over the budget of ${budget}`);
};
/** A script and everything it imports before it runs. `import()` comes later, so it does not count. */
function needs(file, found = new Set()) {
  if (found.has(file)) return found;
  found.add(file);
  for (const [, next] of readFileSync(file, "utf8").matchAll(/\b(?:from|import)\s*["'`](\.[^"'`]+\.js)["'`]/g))
    needs(join(dirname(file), next), found);
  return found;
}
let heaviest = 0;
for (const f of files.filter((f) => f.endsWith(".html"))) {
  const page = readFileSync(f, "utf8");
  const linked = (re) => [...page.matchAll(re)].map(([, path]) => join(dist, path));
  const scripts = new Set(linked(/<script\b[^>]*\ssrc="(\/[^"]+)"/g).flatMap((entry) => [...needs(entry)]));
  heaviest = Math.max(heaviest, sum(scripts));
  within(`${f}, scripts`, sum(scripts), 9_000);
  within(`${f}, styles`, sum(linked(/<link rel="stylesheet" href="(\/[^"]+)"/g)), 9_000);
}
within("all scripts with the 3D worlds", sum(files.filter((f) => f.endsWith(".js"))), 205_000);
for (const f of files.filter((f) => /\.(avif|bin)$/.test(f)))
  within(f, statSync(f).size, /-(wide|tall|small)\./.test(f) ? 125_000 : 490_000);

const sitemaps = readdirSync(dist).filter((f) => /^sitemap-\d+\.xml$/.test(f));
const writeupsLive = walk(join(dist, "writeups")).some(
  (f) => f.endsWith(".html") && !f.endsWith(join("writeups", "index.html")),
);
for (const s of sitemaps)
  if (!writeupsLive && readFileSync(join(dist, s), "utf8").includes("/writeups"))
    fail.push(`${s} lists /writeups but no write-up is published`);

if (fail.length) {
  console.error(fail.map((f) => `✗ ${f}`).join("\n"));
  process.exit(1);
}
console.log(`✓ ${dist}: at most ${heaviest} bytes of script before the 3D, links and CV good`);
