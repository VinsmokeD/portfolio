import { profile } from "@allabadi/content";
import { Hono } from "hono";
import type { AppEnv, Env } from "../env.ts";
import { readSnapshot, writeSnapshot, writeSnapshotIfAbsent } from "../lib/snapshot.ts";

export interface Star {
  name: string;
  label: string;
  public: boolean;
  url: string | null;
  language: string | null;
  created: string | null;
  pushed: string | null;
  size: number | null;
}

interface GhRepo {
  name: string;
  language: string | null;
  created_at: string;
  pushed_at: string;
  size: number;
}

/**
 * Live GitHub "sky". Only repositories on the allow-list in @allabadi/content are returned.
 * Private ones expose dates, size and language only: never a link.
 * Stored in D1 and refreshed hourly by the cron, so visitors never trigger GitHub calls.
 */
export async function buildSky(env: Env): Promise<Star[]> {
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "user-agent": "allabadi-portfolio",
    "x-github-api-version": "2022-11-28",
  };
  if (env.GITHUB_TOKEN) headers.authorization = `Bearer ${env.GITHUB_TOKEN}`;
  // With a token, /user/repos includes the private ones; without, only public repos are visible.
  const url = env.GITHUB_TOKEN
    ? "https://api.github.com/user/repos?per_page=100&affiliation=owner"
    : `https://api.github.com/users/${profile.githubUser}/repos?per_page=100`;
  let repos: GhRepo[] = [];
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(3000) });
    if (res.ok) repos = (await res.json()) as GhRepo[];
  } catch {
    repos = [];
  }
  const byName = new Map(repos.map((r) => [r.name, r]));
  return profile.sky.map((s) => {
    const r = byName.get(s.name);
    return {
      name: s.name,
      label: s.label,
      public: s.public,
      url: s.public ? `${profile.links.github}/${s.name}` : (s.site ?? null),
      language: r?.language ?? null,
      created: r?.created_at ?? null,
      pushed: r?.pushed_at ?? null,
      size: r?.size ?? null,
    };
  });
}

/**
 * Refreshes the stored sky. A good answer always replaces the snapshot; an empty one (GitHub down or rate
 * limited) is stored only when there is no snapshot at all, so visitors never wait on GitHub twice and the
 * last good snapshot is never overwritten.
 */
export async function refreshSky(env: Env, opts: { firstRun?: boolean } = {}): Promise<Star[]> {
  const stars = await buildSky(env);
  if (stars.some((s) => s.created)) await writeSnapshot(env.DB, "sky", stars);
  else if (opts.firstRun) await writeSnapshotIfAbsent(env.DB, "sky", stars);
  return stars;
}

export const sky = new Hono<AppEnv>().get("/", async (c) => {
  let snap = await readSnapshot<Star[]>(c.env.DB, "sky");
  if (!snap) {
    // First request after a fresh deploy, before the cron has run. Stored even if GitHub fails,
    // so the next visitor reads D1 instead of calling GitHub again; the hourly cron fills it in.
    await refreshSky(c.env, { firstRun: true });
    snap = await readSnapshot<Star[]>(c.env.DB, "sky");
  }
  const stars =
    snap?.value ??
    profile.sky.map((s) => ({
      ...s,
      url: s.public ? `${profile.links.github}/${s.name}` : (s.site ?? null),
      language: null,
      created: null,
      pushed: null,
      size: null,
    }));
  return c.json({ stars, at: snap ? new Date(snap.updatedAt).toISOString() : null }, 200, {
    "cache-control": "public, max-age=300",
  });
});
