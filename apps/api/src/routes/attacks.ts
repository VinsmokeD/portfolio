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
 * Keeps only coarse location (rounded to whole degrees) and the network, never the IP.
 * At most one event per source per minute (rate-limit binding, no storage), to stay inside free D1 writes.
 */
export async function recordProbe(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const path = new URL(req.url).pathname;
  const cf = (req as Request & { cf?: IncomingRequestCfProperties }).cf;
  ctx.waitUntil(
    (async () => {
      const bucket = await ipBucket(env.SESSION_SECRET, req.headers.get("cf-connecting-ip") ?? undefined);
      if (!(await env.PROBE_RL.limit({ key: bucket })).success) return;
      const round = (v: unknown) => (v == null ? null : Math.round(Number(v)));
      await env.DB.prepare("INSERT INTO attack_events (kind, country, colo, asn, lat, lon) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(
          kindOf(path),
          cf?.country ?? null,
          cf?.colo ?? null,
          cf?.asn ?? null,
          round(cf?.latitude),
          round(cf?.longitude),
        )
        .run();
    })().catch(() => {
      // Recording is best effort: a full free quota must never turn a probe into a 500.
    }),
  );
  return new Response("Nothing here. The blue team saw that.\n", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

export const attacks = new Hono<AppEnv>().get("/", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT at, kind, country, colo, lat, lon FROM attack_events WHERE at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 day') ORDER BY at DESC LIMIT 300",
  ).all();
  return c.json({ events: results }, 200, { "cache-control": "public, max-age=30" });
});

export async function pruneAttacks(env: Env): Promise<void> {
  await env.DB.prepare("DELETE FROM attack_events WHERE at < strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-30 days')").run();
}
