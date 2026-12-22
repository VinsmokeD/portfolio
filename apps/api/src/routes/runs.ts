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

interface Totals {
  runs: number;
  unseen: number;
  best: number | null;
}
const NONE: Totals = { runs: 0, unseen: 0, best: null };
const totals = async (env: Env) =>
  (await env.DB.prepare("SELECT runs, unseen, best FROM maze").first<Totals>()) ?? NONE;

/** Adds one run to the totals. Only an unseen run can be the fastest. */
const add = async (env: Env, ms: number, unseen: boolean) =>
  (await env.DB.prepare(
    "UPDATE maze SET runs = runs + 1, unseen = unseen + ?1, best = CASE WHEN ?1 THEN MIN(COALESCE(best, ?2), ?2) ELSE best END RETURNING runs, unseen, best",
  )
    .bind(unseen ? 1 : 0, ms)
    .first<Totals>()) ?? NONE;

/**
 * Finished runs of the maze. The browser sends its moves, never a score: the Worker plays them again
 * with the same rules and adds the result to the totals. No single run is stored.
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
    const all = await add(c.env, run.ms, run.alerts.length === 0);
    return c.json({ ms: run.ms, steps: run.steps, alerts: run.alerts.length, ...all });
  });
