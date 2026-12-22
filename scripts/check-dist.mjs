// Checks the built site before it ships: head tags present, no inline scripts or styles, links that lead
// somewhere, page weight inside its budget, robots.txt and 404 right, the CV file up to date, and /writeups
// kept out of the sitemap while every write-up is a draft.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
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

// The whole point of drawing the scene by hand is that it stays light. Sizes are after gzip.
const weigh = (ext) => files.filter((f) => f.endsWith(ext)).reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0);
for (const [ext, budget] of [
  [".js", 40_000],
  [".css", 12_000],
])
  if (weigh(ext) > budget) fail.push(`${ext} files weigh ${weigh(ext)} bytes, over the budget of ${budget}`);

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
console.log(`✓ ${dist}: ${weigh(".js")} bytes of script, ${weigh(".css")} of style, links and CV good`);
