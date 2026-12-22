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
 * The browser sends only the visitor's own words. The system prompt and the facts live here,
 * so this endpoint can never be used as a general-purpose free chatbot proxy.
 */
const Body = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1200),
      }),
    )
    .min(1)
    .max(10)
    .refine((m) => m.at(-1)?.role === "user", "last message must be from the visitor"),
});

const SYSTEM = guidePrompt();
const ANSWER_MS = 25_000;
const day = () => new Date().toISOString().slice(0, 10);

export const ask = new Hono<AppEnv>().post("/", zValidator("json", Body), async (c) => {
  const session = await readSession(c);
  if (!session) return c.json({ error: "session_required" }, 401);
  if (c.env.AI_PROVIDER === "off") return c.json({ error: "unavailable" }, 503);

  const ip = await ipBucket(c.env.SESSION_SECRET, c.req.header("cf-connecting-ip"));
  if (!(await c.env.ASK_RL.limit({ key: ip })).success) return c.json({ error: "rate_limited" }, 429);
  if (!(await limit(c.env.LIMITER, `ask:s:${session}`, 6, 60))) return c.json({ error: "rate_limited" }, 429);
  // Global daily cap keeps usage inside the free AI allowance.
  if (!(await limit(c.env.LIMITER, `ask:day:${day()}`, Number(c.env.AI_DAILY_QUESTIONS), 86400))) {
    return c.json({ error: "daily_limit" }, 429);
  }

  const { messages } = c.req.valid("json");
  const question = messages.at(-1)?.content ?? "";
  const place = placeFor(question);

  return streamSSE(c, async (sse) => {
    if (place && PLACES[place]) await sse.writeSSE({ event: "action", data: JSON.stringify({ go_to: PLACES[place] }) });
    const ctl = new AbortController();
    // A stuck model must not hold the connection, or keep spending the free allowance.
    const timer = setTimeout(() => ctl.abort(), ANSWER_MS);
    sse.onAbort(() => ctl.abort());
    try {
      for await (const t of streamAnswer(c.env, SYSTEM, messages as Turn[], ctl.signal)) {
        await sse.writeSSE({ event: "text", data: JSON.stringify({ t }) });
      }
      await sse.writeSSE({ event: "done", data: "{}" });
    } catch (err) {
      console.error("ask failed", err);
      await sse.writeSSE({ event: "error", data: JSON.stringify({ error: "upstream" }) });
    } finally {
      clearTimeout(timer);
    }
  });
});
