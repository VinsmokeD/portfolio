// Checks the built site before it ships: brand head tags present, no inline scripts,
// and /writeups kept out of the sitemap while every write-up is a draft.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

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
  const page = readFileSync(f, "utf8");
  // JSON-LD is data, not script, and the CSP does not run it.
  const inline = page.match(/<script(?![^>]*\b(src=|type="application\/ld\+json"))[^>]*>/g);
  if (inline) fail.push(`${f} has an inline script: the CSP would block it`);
  // Strict style-src 'self' forbids inline <style> blocks and style= attributes.
  if (/<style\b/i.test(page)) fail.push(`${f} has an inline <style> tag: the CSP would block it`);
  if (/\sstyle\s*=/i.test(page)) fail.push(`${f} has an inline style= attribute: the CSP would block it`);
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

// Stable byte budgets provide an early warning without relying on the speed of the CI runner.
const files = walk(dist);
const scripts = files.filter((f) => f.endsWith(".js"));
const bytes = (f) => statSync(f).size;
const compressed = (f) => gzipSync(readFileSync(f), { level: 9 }).length;
const total = (paths, measure) => paths.reduce((sum, f) => sum + measure(f), 0);
const critical = [...html.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.(?:js|css))"/g)].map((m) => join(dist, m[1]));
const budget = (name, actual, max) => {
  console.log(name, actual, "bytes /", max);
  if (actual > max) fail.push(`${name} exceeds its release budget`);
};
budget("Production output", total(files, bytes), 2200000);
budget("All JavaScript, gzip", total(scripts, compressed), 280000);
budget(
  "HTML and directly linked JS/CSS, gzip",
  compressed(join(dist, "index.html")) + total(critical, compressed),
  48000,
);
if (files.some((f) => /(\.map$|\.dev\.vars|\.env$|jspdf|html2canvas)/i.test(f)))
  fail.push("Unexpected development, PDF generator or source-map asset in output");
for (const dir of ["profile", "ar", "privacy", "ar/privacy"]) {
  const page = readFileSync(join(dist, dir, "index.html"), "utf8");
  if (/<script\b(?![^>]*type="application\/ld\+json")/i.test(page))
    fail.push(`${dir} must work without a runtime script`);
  if (!page.includes('href="/cv.pdf"') && !dir.endsWith("privacy")) fail.push(`${dir} needs a direct CV download`);
  if (dir.endsWith("privacy")) {
    const other = dir === "privacy" ? "/ar/privacy/" : "/privacy/";
    if (!page.includes(`href="${other}"`)) fail.push(`${dir} needs a language switch`);
  }
  if (dir.startsWith("ar") && (!page.includes('dir="rtl"') || !/\p{Script=Arabic}/u.test(page)))
    fail.push("Arabic page must use Arabic text and RTL");
}
const origin = new URL(/<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? "https://invalid.local").origin;
const mapXml = sitemaps.map((name) => readFileSync(join(dist, name), "utf8")).join("");
const projectIds = readdirSync(join(dist, "work"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
if (projectIds.length < 5) fail.push("Missing featured project routes");
for (const prefix of ["", "ar/"]) {
  const listing = readFileSync(join(dist, prefix || "profile", "index.html"), "utf8");
  const actual = readdirSync(join(dist, prefix, "work"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  if (actual.join() !== projectIds.join()) fail.push("Project translations are out of sync");
  for (const id of projectIds) {
    const route = `/${prefix}work/${id}/`;
    const page = readFileSync(join(dist, route, "index.html"), "utf8");
    const noIndex = page.includes('name="robots" content="noindex"');
    if (noIndex === mapXml.includes(`<loc>${origin}${route}</loc>`))
      fail.push(`${route} has inconsistent indexing rules`);
    if (!listing.includes(`href="${route}"`)) fail.push(`${route} missing in profile`);
    if (/<script\b(?![^>]*type="application\/ld\+json")/i.test(page)) fail.push(`${route} needs to work script-free`);
    if (prefix && (!page.includes('dir="rtl"') || !/\p{Script=Arabic}/u.test(page)))
      fail.push(`${route} needs RTL and Arabic`);
    for (const [language, path] of [
      ["en", "/work/"],
      ["ar", "/ar/work/"],
    ]) {
      if (!page.includes(`hreflang="${language}" href="${origin}${path}${id}/"`))
        fail.push(`${route} has incorrect language links`);
    }
    if (!page.includes(`rel="canonical" href="${origin}${route}"`)) fail.push(`${route} has incorrect canonical`);
  }
}
const policy = readFileSync(join(dist, "_headers"), "utf8");
for (const item of [
  "default-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "Referrer-Policy: no-referrer",
  "X-Frame-Options: DENY",
  "script-src-attr 'none'",
  "private, no-cache",
]) {
  if (!policy.includes(item)) fail.push(`Static policy missing ${item}`);
}
if (/unsafe-inline|unsafe-eval|cloudflareinsights/i.test(policy))
  fail.push("Unexpected script or analytics permission");
for (const [file, target] of [
  ["robots.txt", "/sitemap-index.xml"],
  [".well-known/security.txt", "/.well-known/security.txt"],
]) {
  if (!readFileSync(join(dist, file), "utf8").includes(origin + target)) fail.push(`Origin mismatch in ${file}`);
}
if (fail.length) {
  console.error(fail.map((f) => `✗ ${f}`).join("\n"));
  process.exit(1);
}
console.log(`✓ ${dist}: brand head tags, no inline scripts, sitemap clean`);
