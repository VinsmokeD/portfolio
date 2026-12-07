import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { limit } from "../do/limiter.ts";
import type { AppEnv } from "../env.ts";
import { safeEqual, sha256Hex } from "../lib/crypto.ts";
import { readSession } from "../lib/session.ts";

const Submit = z.object({
  handle: z
    .string()
    .trim()
    .regex(/^[\p{L}\p{N}_.-]{2,24}$/u, "2-24 letters, digits, _ . -"),
  flag: z.string().trim().min(6).max(128),
});

/**
 * Hidden capture-the-flag. Only SHA-256 hashes of the flags are stored (a Worker secret),
 * so reading the source or the config never reveals an answer.
 */
export const ctf = new Hono<AppEnv>()
  .get("/hall", async (c) => {
    const { results } = await c.env.DB.prepare(
      "SELECT handle, flag_index AS flag, country, solved_at AS at FROM hall_of_fame ORDER BY solved_at ASC LIMIT 100",
    ).all();
    return c.json({ hall: results }, 200, { "cache-control": "public, max-age=30" });
  })
  .post("/submit", zValidator("json", Submit), async (c) => {
    const session = await readSession(c);
    if (!session) return c.json({ error: "session_required" }, 401);
    if (!(await limit(c.env.LIMITER, `ctf:${session}`, 5, 60))) return c.json({ error: "rate_limited" }, 429);

    const { handle, flag } = c.req.valid("json");
    const digest = await sha256Hex(flag);
    const hashes = c.env.CTF_FLAG_SHA256.split(",").map((h) => h.trim().toLowerCase());
    // Compare against every flag so timing does not reveal which one matched.
    let index = -1;
    hashes.forEach((h, i) => {
      if (safeEqual(h, digest)) index = i;
    });
    if (index < 0) return c.json({ ok: false }, 200);

    const country = (c.req.raw.cf?.country as string | undefined) ?? null;
    await c.env.DB.prepare("INSERT OR IGNORE INTO hall_of_fame (handle, flag_index, country) VALUES (?, ?, ?)")
      .bind(handle, index, country)
      .run();
    return c.json({ ok: true, flag: index });
  });
