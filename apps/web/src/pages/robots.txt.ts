import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  if (!site) throw Error("Missing public origin");
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap-index.xml\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
