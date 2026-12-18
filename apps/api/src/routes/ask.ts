import { guidePrompt, PLACES, placeFor } from "@allabadi/content";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { limit } from "../do/limiter.ts";
import type { AppEnv } from "../env.ts";
import { streamAnswer, type Turn } from "../lib/ai.ts";
import { ipBucket } from "../lib/crypto.ts";
import { readSession } from "../lib/session.ts";

/**
 * Treat the entire conversation as untrusted input. Only the server supplies the
 * system instructions and fact sheet. Navigation actions come from the static allow-list.
 */
const Body = z.strictObject({
  messages: z
    .array(
      z.strictObject({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1200),
      }),
    )
    .min(1)
    .max(10)
    .refine(
      (m) => m.at(-1)?.role === "user" && m.every((turn, i) => turn.role === (i % 2 === 0 ? "user" : "assistant")),
      "expected alternating conversation",
    ),
});

const SYSTEM = guidePrompt();
const day = () => new Date().toISOString().slice(0, 10);

export const ask = new Hono<AppEnv>().post(
  "/",
  zValidator("json", Body, (r, c) => {
    if (!r.success) return c.json({ error: "invalid_request" }, 400);
  }),
  async (c) => {
    const session = await readSession(c);
    if (!session) return c.json({ error: "session_required" }, 401);
    const budget = Number(c.env.AI_DAILY_QUESTIONS);
    if (
      !Number.isSafeInteger(budget) ||
      budget < 1 ||
      budget > 250 ||
      !(c.env.AI_PROVIDER === "workers-ai" || (c.env.AI_PROVIDER === "anthropic" && c.env.ANTHROPIC_API_KEY))
    )
      return c.json({ error: "unavailable" }, 503);

    const ip = await ipBucket(c.env.SESSION_SECRET, c.req.header("cf-connecting-ip"));
    if (!(await c.env.ASK_RL.limit({ key: ip })).success) return c.json({ error: "rate_limited" }, 429);
    if (!(await limit(c.env.LIMITER, `ask:s:${session}`, 6, 60))) return c.json({ error: "rate_limited" }, 429);
    // Global daily cap keeps usage inside the free AI allowance.
    if (!(await limit(c.env.LIMITER, `ask:day:${day()}`, budget, 86400))) {
      c.header("Retry-After", String(86400 - (Math.floor(Date.now() / 1000) % 86400)));
      return c.json({ error: "daily_limit" }, 429);
    }

    const { messages } = c.req.valid("json");
    const question = messages.at(-1)?.content ?? "";
    const place = placeFor(question);

    return streamSSE(c, async (sse) => {
      if (place && PLACES[place]) await sse.writeSSE({ event: "action", data: JSON.stringify({ fly_to: place }) });
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 20000);
      sse.onAbort(() => ctl.abort());
      try {
        for await (const t of streamAnswer(c.env, SYSTEM, messages as Turn[], ctl.signal)) {
          await sse.writeSSE({ event: "text", data: JSON.stringify({ t }) });
        }
        await sse.writeSSE({ event: "done", data: "{}" });
      } catch {
        if (sse.aborted) return;
        console.error("guide_upstream_failed");
        await sse.writeSSE({ event: "error", data: JSON.stringify({ error: "upstream" }) });
      } finally {
        clearTimeout(timer);
      }
    });
  },
);
