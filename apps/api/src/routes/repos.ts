import { profile } from "@allabadi/content";
import { Hono } from "hono";
import type { AppEnv, Env } from "../env.ts";
import { readSnapshot, writeSnapshot, writeSnapshotIfAbsent } from "../lib/snapshot.ts";

export interface Repo {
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
 * Live GitHub "repos". Only repositories on the allow-list in @allabadi/content are returned.
 * Private ones expose dates, size and language only: never a link.
 * Stored in D1 and refreshed hourly by the cron, so visitors never trigger GitHub calls.
 */
export async function buildRepos(env: Env): Promise<Repo[]> {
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
  let found: GhRepo[] = [];
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(3000) });
    if (res.ok) found = (await res.json()) as GhRepo[];
  } catch {
    found = [];
  }
  const byName = new Map(found.map((r) => [r.name, r]));
  return profile.repos.map((s) => {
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
 * Refreshes the stored list. A good answer always replaces the snapshot; an empty one (GitHub down or rate
 * limited) is stored only when there is no snapshot at all, so visitors never wait on GitHub twice and the
 * last good snapshot is never overwritten.
 */
export async function refreshRepos(env: Env, opts: { firstRun?: boolean } = {}): Promise<Repo[]> {
  const list = await buildRepos(env);
  if (list.some((s) => s.created)) await writeSnapshot(env.DB, "repos", list);
  else if (opts.firstRun) await writeSnapshotIfAbsent(env.DB, "repos", list);
  return list;
}

export const repos = new Hono<AppEnv>().get("/", async (c) => {
  let snap = await readSnapshot<Repo[]>(c.env.DB, "repos");
  if (!snap) {
    // First request after a fresh deploy, before the cron has run. Stored even if GitHub fails,
    // so the next visitor reads D1 instead of calling GitHub again; the hourly cron fills it in.
    await refreshRepos(c.env, { firstRun: true });
    snap = await readSnapshot<Repo[]>(c.env.DB, "repos");
  }
  const list =
    snap?.value ??
    profile.repos.map((s) => ({
      ...s,
      url: s.public ? `${profile.links.github}/${s.name}` : (s.site ?? null),
      language: null,
      created: null,
      pushed: null,
      size: null,
    }));
  return c.json({ repos: list, at: snap ? new Date(snap.updatedAt).toISOString() : null }, 200, {
    "cache-control": "public, max-age=300",
  });
});
