import { Hono } from "hono";
import type { AppEnv, Env } from "../env.ts";
import { ipBucket } from "../lib/crypto.ts";

const KINDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^\/(wp-|xmlrpc)/, "wordpress"],
  [/^\/\.env/, "secrets"],
  [/^\/\.git/, "source"],
  [/^\/(phpmyadmin|vendor\/phpunit)/, "php"],
  [/^\/(admin|server-status|actuator)/, "admin"],
  [/^\/cgi-bin/, "cgi"],
];

export function kindOf(path: string): string {
  return KINDS.find(([re]) => re.test(path))?.[1] ?? "other";
}

/**
 * Records a probe of a honeypot path for the attack map, then answers 404.
 * Keeps only category and UTC hour. No location, network, request URL or IP is saved.
 * At most one event per source per minute (rate-limit binding, no storage), to stay inside free D1 writes.
 */
export async function recordProbe(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const path = new URL(req.url).pathname;

  ctx.waitUntil(
    (async () => {
      const bucket = await ipBucket(env.SESSION_SECRET, req.headers.get("cf-connecting-ip") ?? undefined);
      if (!(await env.PROBE_RL.limit({ key: bucket })).success) return;
      // One location-wide write budget in addition to per-source throttling.
      if (!(await env.EVENT_RL.limit({ key: "events" })).success) return;
      await env.DB.prepare("INSERT INTO attack_events (kind, at) VALUES (?, strftime('%Y-%m-%dT%H:00:00Z','now'))")
        .bind(kindOf(path))
        .run();
    })().catch(() => {
      // Recording is best effort: a full free quota must never turn a probe into a 500.
    }),
  );
  return new Response("Nothing here. The blue team saw that.\n", {
    status: 404,
    headers: {
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex",
      "referrer-policy": "no-referrer",
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export const attacks = new Hono<AppEnv>().get("/", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT strftime('%Y-%m-%dT%H:00:00Z', at) AS at, kind, NULL AS country, NULL AS colo, NULL AS lat, NULL AS lon FROM attack_events WHERE attack_events.at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 day') ORDER BY attack_events.at DESC LIMIT 300",
  ).all();
  return c.json({ events: results }, 200, { "cache-control": "public, max-age=30" });
});

export async function pruneAttacks(env: Env): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM attack_events WHERE at < strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 day')"),
    env.DB.prepare("DELETE FROM snapshots WHERE key IN ('presence','presence:v2') AND updated_at < ?").bind(
      Date.now() - 60000,
    ),
  ]);
}
