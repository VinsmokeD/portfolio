/**
 * Live GitHub code sky: hydrates window.REPOS and the 3D constellation from GET /api/sky,
 * merging with the static fallback so nulls before the first cron never erase metadata.
 */

export interface SkyStar {
  name: string;
  label: string;
  public: boolean;
  url: string | null;
  language: string | null;
  created: string | null;
  pushed: string | null;
  size: number | null;
}

export type RepoTuple = [string, string | null, string, string, number, string, 0 | 1, string?];

declare global {
  interface Window {
    REPOS?: RepoTuple[];
    __updateSky?: (repos: RepoTuple[], atLabel: string | null) => void;
  }
}

const dayOf = (iso: string | null | undefined, fallback: string): string => {
  if (!iso) return fallback;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(iso);
  return m?.[1] ?? fallback;
};

const safeHttps = (u: string | null | undefined): string | undefined =>
  typeof u === "string" && /^https:\/\//.test(u) ? u : undefined;

export function mergeSkyRepos(
  stars: readonly SkyStar[],
  fallback: readonly RepoTuple[],
): { repos: RepoTuple[]; hasLiveData: boolean } {
  const byName = new Map(fallback.map((r) => [r[0], r]));
  let hasLiveData = false;
  const repos: RepoTuple[] = stars.map((s) => {
    const fb = byName.get(s.name);
    if (s.created || s.pushed || typeof s.size === "number") hasLiveData = true;
    const lang = s.language ?? fb?.[1] ?? null;
    const created = dayOf(s.created, fb?.[2] ?? "");
    const pushed = dayOf(s.pushed, fb?.[3] ?? created);
    const size = typeof s.size === "number" && Number.isFinite(s.size) ? Math.max(0, s.size) : (fb?.[4] ?? 100);
    const pub: 0 | 1 = s.public ? 1 : 0;
    const site = !s.public ? (safeHttps(s.url) ?? safeHttps(fb?.[7])) : undefined;
    const tuple: RepoTuple = site
      ? [s.name, lang, created, pushed, size, s.label, pub, site]
      : [s.name, lang, created, pushed, size, s.label, pub];
    return tuple;
  });
  return { repos, hasLiveData };
}

export function formatSkyCaption(at: string | null, hasLiveData: boolean): string | null {
  if (!at || !hasLiveData) return null;
  const ms = Date.parse(at);
  if (!Number.isFinite(ms)) return null;
  const formatted = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
  return `Live snapshot of github.com/VinsmokeD, ${formatted}.`;
}

export async function syncLiveSky(): Promise<void> {
  try {
    const res = await fetch("/api/sky", { headers: { accept: "application/json" } });
    if (!res.ok) return;
    const body = (await res.json()) as { stars?: SkyStar[]; at?: string | null };
    if (!Array.isArray(body.stars) || !body.stars.length) return;
    const fallback = Array.isArray(window.REPOS) ? window.REPOS : [];
    const { repos, hasLiveData } = mergeSkyRepos(body.stars, fallback);
    const caption = formatSkyCaption(typeof body.at === "string" ? body.at : null, hasLiveData);
    window.REPOS = repos;
    if (caption) {
      const roleEl = document.querySelector("#sky .card .role");
      if (roleEl) roleEl.textContent = caption;
    }
    window.__updateSky?.(repos, caption);
  } catch {
    // Keep static fallback silently when offline or served without the API.
  }
}
