// Offline preflight for the production deployment. Never reads or prints secrets.
import { readFileSync } from "node:fs";

const cfg = readFileSync(new URL("../apps/api/wrangler.jsonc", import.meta.url), "utf8");
const vars = JSON.parse(
  cfg
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join("\n"),
).vars;
const issues = [];
const site = process.env.SITE_URL;
if (!site || !/^https:\/\/[a-z0-9.-]+\/?$/i.test(site) || new URL(site).origin !== vars.SITE_URL)
  issues.push("Set the same HTTPS origin in SITE_URL and the public Worker configuration.");
if (!vars.TURNSTILE_SITE_KEY || /^[123]x0{8}/.test(vars.TURNSTILE_SITE_KEY))
  issues.push("Replace the Turnstile test widget before publishing.");
if (!["workers-ai", "off"].includes(vars.AI_PROVIDER))
  issues.push("Production is restricted to the free or offline guide.");
if (issues.length) {
  console.error(issues.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Production origin, widget and provider checks passed.");
}
