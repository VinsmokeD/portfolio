import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../env.ts";

// Public data routes explicitly set a lifetime. All other responses stay private.
export const requestPolicy: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  c.header("X-Robots-Tag", "noindex, nofollow");
  c.header("X-Frame-Options", "DENY");
  const method = c.req.method;
  if (method !== "HEAD" && method !== "GET") {
    if (method !== "POST") {
      c.header("Allow", "GET, HEAD, POST");
      return c.json({ error: "method_not_allowed" }, 405);
    }
    const origin = new URL(c.req.url).origin;
    const site = c.req.header("sec-fetch-site");
    if (c.req.header("origin") !== origin || (site && site !== "same-origin")) {
      return c.json({ error: "forbidden_origin" }, 403);
    }
    const media = c.req.header("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
    if (media !== "application/json" || c.req.header("content-encoding")) {
      return c.json({ error: "json_only" }, 415);
    }
  }
  await next();
  if (method === "POST" || c.res.status >= 400 || c.res.headers.has("set-cookie")) {
    c.header("Cache-Control", "private, no-store");
  }
  if (c.res.status === 429 && !c.res.headers.has("retry-after")) c.header("Retry-After", "60");
};
