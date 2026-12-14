// @ts-check

import { readdirSync, readFileSync } from "node:fs";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

// The public URL: the GitHub variable SITE_URL (allabadi.<subdomain>.workers.dev today, a custom domain later).
// Canonical links, Open Graph, the sitemap and robots.txt are built from it. The fallback is only for local builds.
const site = process.env.SITE_URL || "https://allabadi.workers.dev";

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
      filter: (page) => hasPublishedWriteup || !new URL(page).pathname.startsWith("/writeups"),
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
