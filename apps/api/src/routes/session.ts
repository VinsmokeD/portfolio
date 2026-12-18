import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env.ts";
import { ipBucket } from "../lib/crypto.ts";
import { issueSession } from "../lib/session.ts";
import { configured, verifyTurnstile } from "../lib/turnstile.ts";

export const session = new Hono<AppEnv>()
  .get("/config", (c) => {
    const enabled = configured(c.env, new URL(c.req.url));
    const ai =
      enabled &&
      (c.env.AI_PROVIDER === "workers-ai" || (c.env.AI_PROVIDER === "anthropic" && !!c.env.ANTHROPIC_API_KEY));
    return c.json({ turnstileSiteKey: enabled ? c.env.TURNSTILE_SITE_KEY : "", ai });
  })
  .post(
    "/",
    zValidator("json", z.strictObject({ token: z.string().min(1).max(2048) }), (r, c) => {
      if (!r.success) return c.json({ error: "invalid_request" }, 400);
    }),
    async (c) => {
      const origin = new URL(c.req.url);
      if (!configured(c.env, origin)) return c.json({ error: "unavailable" }, 503);
      const ipRaw = c.req.header("cf-connecting-ip");
      if (!(await c.env.SESSION_RL.limit({ key: await ipBucket(c.env.SESSION_SECRET, ipRaw) })).success) {
        return c.json({ error: "rate_limited" }, 429);
      }
      if (!(await verifyTurnstile(c.env.TURNSTILE_SECRET, c.req.valid("json").token, origin.hostname))) {
        return c.json({ error: "challenge_failed" }, 403);
      }
      await issueSession(c);
      return c.json({ ok: true });
    },
  );
