import { profile } from "@allabadi/content";
import type { APIRoute } from "astro";

/** Where to report a security problem (RFC 9116). It expires a year after the site was last built. */
export const GET: APIRoute = ({ site }) => {
  const expires = new Date();
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);
  return new Response(
    [
      `Contact: mailto:${profile.email}`,
      `Expires: ${expires.toISOString().slice(0, 10)}T00:00:00Z`,
      "Preferred-Languages: en, ar",
      `Canonical: ${new URL("/.well-known/security.txt", site)}`,
      `Policy: ${profile.links.github}/portfolio/blob/main/SECURITY.md`,
      "",
    ].join("\n"),
  );
};
