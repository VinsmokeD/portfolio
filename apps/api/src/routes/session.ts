import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { limit } from "../do/limiter.ts";
import type { AppEnv } from "../env.ts";
import { ipBucket } from "../lib/crypto.ts";
import { issueSession } from "../lib/session.ts";
import { verifyTurnstile } from "../lib/turnstile.ts";

export const session = new Hono<AppEnv>()
  .get("/config", (c) => c.json({ turnstileSiteKey: c.env.TURNSTILE_SITE_KEY, ai: c.env.AI_PROVIDER !== "off" }))
  .post("/", zValidator("json", z.object({ token: z.string().min(1).max(4096) })), async (c) => {
    const ipRaw = c.req.header("cf-connecting-ip");
    if (!(await limit(c.env.LIMITER, `session:${await ipBucket(c.env.SESSION_SECRET, ipRaw)}`, 10, 600))) {
      return c.json({ error: "rate_limited" }, 429);
    }
    if (!(await verifyTurnstile(c.env.TURNSTILE_SECRET, c.req.valid("json").token, ipRaw))) {
      return c.json({ error: "challenge_failed" }, 403);
    }
    await issueSession(c);
    return c.json({ ok: true });
  });
