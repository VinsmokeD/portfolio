import { Hono } from "hono";
import type { AppEnv, Env } from "../env.ts";

/**
 * Hack The Box and TryHackMe stats, public data only, cached for six hours and refreshed by the cron.
 *
 * - TryHackMe: the public profile endpoint, no key. tryhackme.com/api/v2/public-profile?username=…
 * - Hack The Box: the v4 profile endpoint needs a personal App Token (free, HTB account settings),
 *   kept as the HTB_APP_TOKEN secret. Without it, only the profile link is shown.
 *
 * Both upstreams are unofficial and change without notice, so every field is optional, numbers are
 * checked, and the last good result is kept when an upstream fails.
 */

export interface Training {
  platform: "hackthebox" | "tryhackme";
  handle: string;
  url: string;
  rank: string | null;
  points: number | null;
  /** HTB: user + system owns. THM: rooms completed. */
  solved: number | null;
  badges: number | null;
  topPercent: number | null;
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
};
const str = (v: unknown, max = 40): string | null =>
  typeof v === "string" && v.trim()
    ? v
        .replace(/[\u0000-\u001f<>]/g, "")
        .trim()
        .slice(0, max)
    : null;

export function shapeThm(username: string, raw: unknown): Training {
  const r = (raw ?? {}) as Record<string, unknown>;
  const d = ((r.data as Record<string, unknown> | undefined) ?? r) as Record<string, unknown>;
  const raw0 = num(d.topPercentage ?? d.topPercent);
  // Never show a zero rank or "Top 0%": treat it as unknown.
  const top = raw0 && raw0 <= 100 ? raw0 : null;
  return {
    platform: "tryhackme",
    handle: username,
    url: `https://tryhackme.com/p/${encodeURIComponent(username)}`,
    rank: (str(d.rank) !== "0" ? str(d.rank) : null) ?? (top ? `Top ${top}%` : null),
    points: num(d.totalPoints ?? d.points),
    solved: num(d.completedRoomsNumber ?? d.completedRooms ?? d.rooms),
    badges: num(d.badgesNumber ?? d.badges),
    topPercent: top,
  };
}

export function shapeHtb(userId: string, raw: unknown): Training {
  const p = ((raw as { profile?: Record<string, unknown> } | null)?.profile ?? {}) as Record<string, unknown>;
  const userOwns = num(p.user_owns);
  const systemOwns = num(p.system_owns);
  return {
    platform: "hackthebox",
    handle: str(p.name) ?? userId,
    url: `https://app.hackthebox.com/profile/${encodeURIComponent(userId)}`,
    rank: str(p.rank) !== "0" ? str(p.rank) : null,
    points: num(p.points) || null,
    solved: userOwns != null || systemOwns != null ? (userOwns ?? 0) + (systemOwns ?? 0) : null,
    badges: null,
    topPercent: null,
  };
}

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "allabadi-portfolio", ...headers },
      signal: AbortSignal.timeout(4000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export async function loadTraining(env: Env): Promise<Training[]> {
  const out: Promise<Training | null>[] = [];
  if (env.THM_USERNAME) {
    const u = env.THM_USERNAME;
    out.push(
      getJson(`https://tryhackme.com/api/v2/public-profile?username=${encodeURIComponent(u)}`).then((raw) =>
        shapeThm(u, raw),
      ),
    );
  }
  if (env.HTB_USER_ID && /^\d{1,10}$/.test(env.HTB_USER_ID)) {
    const id = env.HTB_USER_ID;
    out.push(
      (env.HTB_APP_TOKEN
        ? getJson(`https://labs.hackthebox.com/api/v4/user/profile/basic/${id}`, {
            authorization: `Bearer ${env.HTB_APP_TOKEN}`,
          })
        : Promise.resolve(null)
      ).then((raw) => shapeHtb(id, raw)),
    );
  }
  return (await Promise.all(out)).filter((t): t is Training => t !== null);
}

const CACHE_KEY = "https://cache.internal/training/v1";

/** Keeps the previous value for any platform whose upstream returned nothing useful this time. */
function merge(fresh: Training[], previous: Training[]): Training[] {
  return fresh.map((t) => {
    const empty = t.points == null && t.rank == null && t.solved == null;
    return empty ? (previous.find((p) => p.platform === t.platform && p.handle === t.handle) ?? t) : t;
  });
}

export async function refreshTraining(env: Env): Promise<Training[]> {
  const prev = await caches.default.match(CACHE_KEY);
  const previous = prev ? ((await prev.json()) as { profiles: Training[] }).profiles : [];
  const profiles = merge(await loadTraining(env), previous);
  await caches.default.put(
    CACHE_KEY,
    new Response(JSON.stringify({ profiles, at: new Date().toISOString() }), {
      headers: { "content-type": "application/json", "cache-control": "public, max-age=21600" },
    }),
  );
  return profiles;
}

export const training = new Hono<AppEnv>().get("/", async (c) => {
  const hit = await caches.default.match(CACHE_KEY);
  if (hit) return new Response(hit.body, hit);
  const profiles = await refreshTraining(c.env);
  return c.json({ profiles, at: new Date().toISOString() }, 200, { "cache-control": "public, max-age=600" });
});
