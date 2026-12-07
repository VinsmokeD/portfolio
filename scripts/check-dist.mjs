// Checks the built site before it ships: brand head tags present, no inline scripts,
// and /writeups kept out of the sitemap while every write-up is a draft.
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
};
for (const [name, re] of Object.entries(required)) if (!re.test(html)) fail.push(`index.html is missing ${name}`);

const walk = (d) =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
for (const f of walk(dist).filter((f) => f.endsWith(".html"))) {
  // JSON-LD is data, not script, and the CSP does not run it.
  const inline = readFileSync(f, "utf8").match(/<script(?![^>]*\b(src=|type="application\/ld\+json"))[^>]*>/g);
  if (inline) fail.push(`${f} has an inline script: the CSP would block it`);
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
