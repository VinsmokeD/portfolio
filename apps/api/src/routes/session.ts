import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env.ts";
import { ipBucket } from "../lib/crypto.ts";
import { issueSession } from "../lib/session.ts";
import { verifyTurnstile } from "../lib/turnstile.ts";

export const session = new Hono<AppEnv>()
  .get("/config", (c) => c.json({ turnstileSiteKey: c.env.TURNSTILE_SITE_KEY, ai: c.env.AI_PROVIDER !== "off" }))
  .post("/", zValidator("json", z.object({ token: z.string().min(1).max(4096) })), async (c) => {
    const ipRaw = c.req.header("cf-connecting-ip");
    if (!(await c.env.SESSION_RL.limit({ key: await ipBucket(c.env.SESSION_SECRET, ipRaw) })).success) {
      return c.json({ error: "rate_limited" }, 429);
    }
    const hostname = new URL(c.req.url).hostname;
    if (!(await verifyTurnstile(c.env.TURNSTILE_SECRET, c.req.valid("json").token, { ip: ipRaw, hostname }))) {
      return c.json({ error: "challenge_failed" }, 403);
    }
    await issueSession(c);
    return c.json({ ok: true });
  });
