// @ts-check
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

// The public URL. Free *.workers.dev today; set SITE_URL when a custom domain is added.
const site = process.env.SITE_URL ?? "https://allabadi.workers.dev";

export default defineConfig({
  site,
  output: "static",
  trailingSlash: "ignore",
  i18n: {
    locales: ["en", "ar"],
    defaultLocale: "en",
    routing: { prefixDefaultLocale: false },
  },
  integrations: [sitemap({ i18n: { defaultLocale: "en", locales: { en: "en", ar: "ar" } } })],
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
