import { profile } from "@allabadi/content";
import { Hono } from "hono";
import type { AppEnv, Env } from "../env.ts";
import { readSnapshot, writeSnapshot } from "../lib/snapshot.ts";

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
    const res = await fetch(url, { headers, redirect: "error", signal: AbortSignal.timeout(3000) });
    if (res.ok) repos = (await res.json()) as GhRepo[];
  } catch {
    repos = [];
  }
  if (!Array.isArray(repos)) return [];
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

export async function refreshSky(env: Env): Promise<Star[]> {
  const stars = await buildSky(env);
  // Keep the last good snapshot if GitHub returned nothing usable.
  if (stars.some((s) => s.created)) await writeSnapshot(env.DB, "sky", stars);
  return stars;
}

export const sky = new Hono<AppEnv>().get("/", async (c) => {
  const snap = await readSnapshot<Star[]>(c.env.DB, "sky");
  // Reapply the current allow-list on reads, even if a snapshot predates a visibility change.
  const previous = new Map((Array.isArray(snap?.value) ? snap.value : []).map((r) => [r.name, r]));
  const stars = profile.sky.map((s) => {
    const r = previous.get(s.name);
    return {
      name: s.name,
      label: s.label,
      public: s.public,
      url: s.public ? `${profile.links.github}/${s.name}` : (s.site ?? null),
      language: r?.language ?? null,
      created: r?.created ?? null,
      pushed: r?.pushed ?? null,
      size: r?.size ?? null,
    };
  });
  return c.json({ stars, at: snap ? new Date(snap.updatedAt).toISOString() : null }, 200, {
    "cache-control": "public, max-age=300",
  });
});
