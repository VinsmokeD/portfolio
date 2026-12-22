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
 * Counts a request for a path only a bot would ask for, then answers 404.
 * Keeps the time, what was looked for and the country, never the address.
 * At most one event per source per minute (rate-limit binding, no storage), to stay inside free D1 writes.
 */
export async function recordProbe(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const path = new URL(req.url).pathname;
  const cf = (req as Request & { cf?: IncomingRequestCfProperties }).cf;
  ctx.waitUntil(
    (async () => {
      const bucket = await ipBucket(env.SESSION_SECRET, req.headers.get("cf-connecting-ip") ?? undefined);
      if (!(await env.PROBE_RL.limit({ key: bucket })).success) return;
      await env.DB.prepare("INSERT INTO probes (kind, country) VALUES (?, ?)")
        .bind(kindOf(path), cf?.country ?? null)
        .run();
    })().catch(() => {
      // Recording is best effort: a full free quota must never turn a probe into a 500.
    }),
  );
  return new Response("Nothing here.\n", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

const WEEK = "at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-7 days')";

/** Totals for the last seven days. Single events never leave the database. */
export const probes = new Hono<AppEnv>().get("/", async (c) => {
  const [kinds, total] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT kind, COUNT(*) AS count FROM probes WHERE ${WEEK} GROUP BY kind ORDER BY count DESC`),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS count, COUNT(DISTINCT country) AS countries, MAX(at) AS last FROM probes WHERE ${WEEK}`,
    ),
  ]);
  const sum = total?.results[0] as { count: number; countries: number; last: string | null } | undefined;
  return c.json(
    {
      count: sum?.count ?? 0,
      countries: sum?.countries ?? 0,
      last: sum?.last ?? null,
      kinds: (kinds?.results ?? []) as { kind: string; count: number }[],
    },
    200,
    { "cache-control": "public, max-age=60" },
  );
});

export async function pruneProbes(env: Env): Promise<void> {
  await env.DB.prepare("DELETE FROM probes WHERE at < strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-30 days')").run();
}
