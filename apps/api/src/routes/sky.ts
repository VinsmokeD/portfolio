import { profile } from "@allabadi/content";
import { Hono } from "hono";
import type { AppEnv, Env } from "../env.ts";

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

const CACHE_KEY = "https://cache.internal/sky/v1";

/**
 * Live GitHub "sky". Only repositories on the allow-list in @allabadi/content are returned.
 * Private ones expose dates, size and language only: never a link.
 * Cached in the free Cache API and refreshed hourly by the cron trigger.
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
  const res = await fetch(url, { headers });
  const repos = res.ok ? ((await res.json()) as GhRepo[]) : [];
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
  const res = new Response(JSON.stringify({ stars, at: new Date().toISOString() }), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" },
  });
  await caches.default.put(CACHE_KEY, res);
  return stars;
}

export const sky = new Hono<AppEnv>().get("/", async (c) => {
  const hit = await caches.default.match(CACHE_KEY);
  if (hit) return new Response(hit.body, hit);
  const stars = await refreshSky(c.env);
  return c.json({ stars, at: new Date().toISOString() }, 200, { "cache-control": "public, max-age=300" });
});
