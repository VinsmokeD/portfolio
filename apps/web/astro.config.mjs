// @ts-check

import { readdirSync, readFileSync } from "node:fs";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

// The public URL. Free *.workers.dev today; set SITE_URL when a custom domain is added.
const origin = new URL(process.env.SITE_URL || "https://allabadi.workers.dev");
if (
  origin.protocol !== "https:" ||
  origin.pathname !== "/" ||
  origin.username ||
  origin.password ||
  origin.search ||
  origin.hash
)
  throw new Error("SITE_URL must be a bare HTTPS origin");
const site = origin.origin;

// Keep /writeups out of the sitemap until at least one write-up is published (not a draft).
const writeupsDir = new URL("./src/content/writeups/", import.meta.url);
const hasPublishedWriteup = readdirSync(writeupsDir)
  .filter((f) => f.endsWith(".md"))
  .some((f) => !/^draft:\s*true\s*$/m.test(readFileSync(new URL(f, writeupsDir), "utf8")));

export default defineConfig({
  site,
  output: "static",
  trailingSlash: "ignore",
  i18n: {
    locales: ["en", "ar"],
    defaultLocale: "en",
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    sitemap({
      i18n: { defaultLocale: "en", locales: { en: "en", ar: "ar" } },
      filter: (page) => {
        const path = new URL(page).pathname;
        if (/^\/(?:ar\/)?work\/tfaddal\/?$/.test(path)) return false;
        return hasPublishedWriteup || !path.startsWith("/writeups");
      },
    }),
  ],
  build: {
    // Keep CSS in files so the CSP never needs inline styles for our own sheets.
    inlineStylesheets: "never",
  },
  vite: {
    build: {
      // Never inline scripts as data: URLs; the CSP allows scripts from this origin only.
      assetsInlineLimit: 0,
    },
  },
});
