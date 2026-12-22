import { MAX_MOVES, MAX_MS, type Move, replay } from "@allabadi/range";
import { route } from "@allabadi/range/maze";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv, Env } from "../env.ts";
import { ipBucket } from "../lib/crypto.ts";

const Body = z.object({
  moves: z
    .array(z.tuple([z.number().int().min(0).max(MAX_MS), z.enum(["u", "d", "l", "r"])]))
    .min(route.length - 1)
    .max(MAX_MOVES),
});

/** Nobody steers through 75 cells faster than this. A quicker log was written, not played. */
const FASTEST_MS = 3000;

async function totals(env: Env) {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS runs, SUM(alerts = 0) AS unseen, MIN(CASE WHEN alerts = 0 THEN ms END) AS best FROM runs",
  ).first<{ runs: number; unseen: number | null; best: number | null }>();
  return { runs: row?.runs ?? 0, unseen: row?.unseen ?? 0, best: row?.best ?? null };
}

/**
 * Finished runs of the maze. The browser sends its moves, never a score: the Worker plays them again
 * with the same rules and keeps the result.
 */
export const runs = new Hono<AppEnv>()
  .get("/", async (c) => c.json(await totals(c.env), 200, { "cache-control": "public, max-age=30" }))
  .post("/", zValidator("json", Body), async (c) => {
    const ip = await ipBucket(c.env.SESSION_SECRET, c.req.header("cf-connecting-ip"));
    if (!(await c.env.RUN_RL.limit({ key: ip })).success) return c.json({ error: "rate_limited" }, 429);
    let run: ReturnType<typeof replay>;
    try {
      run = replay(c.req.valid("json").moves as Move[]);
    } catch {
      return c.json({ error: "bad_run" }, 422);
    }
    if (!run.out || run.ms < FASTEST_MS) return c.json({ error: "bad_run" }, 422);
    await c.env.DB.prepare("INSERT INTO runs (ms, steps, alerts) VALUES (?, ?, ?)")
      .bind(run.ms, run.steps, run.alerts.length)
      .run();
    return c.json({ ms: run.ms, steps: run.steps, alerts: run.alerts.length, ...(await totals(c.env)) });
  });
