export function getStaticPaths() {
  return [{ params: { directory: ".well-known" } }];
}

import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  if (!site) throw Error("Missing public origin");
  return new Response(
    "Contact: mailto:mahmoudmallabadi@gmail.com\nExpires: 2027-12-31T23:59:59Z\nPreferred-Languages: en, ar\nCanonical: " +
      site.origin +
      "/.well-known/security.txt\n",
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
};
