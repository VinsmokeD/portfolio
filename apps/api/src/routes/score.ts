import { Hono } from "hono";
import type { AppEnv } from "../env.ts";
import { gradeHeaders } from "../lib/headers.ts";

/** The site grades its own security headers, live, so the badge can't lie. */
export const score = new Hono<AppEnv>().get("/", async (c) => {
  const res = await c.env.ASSETS.fetch(new Request(new URL("/", c.env.SITE_URL), { method: "HEAD" }));
  if (!res.ok) return c.json({ error: "unavailable" }, 503);
  return c.json({ ...gradeHeaders(res.headers), at: new Date().toISOString() }, 200, {
    "cache-control": "public, max-age=3600",
  });
});
