// Checks the built site before it ships: brand head tags present, no inline scripts, robots.txt and 404
// right, and /writeups kept out of the sitemap while every write-up is a draft.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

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
for (const f of walk(dist).filter((f) => f.endsWith(".html"))) {
  const page = readFileSync(f, "utf8");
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
console.log(`✓ ${dist}: brand head tags, no inline scripts, sitemap clean`);
