/** The parts of the page that change by themselves. Each one stays hidden unless it has something true to show. */
import { h, plural } from "./dom.ts";

export interface Lab {
  platform: "hackthebox" | "tryhackme";
  url: string;
  rank: string | null;
  points: number | null;
  solved: number | null;
  badges: number | null;
  topPercent: number | null;
}

/** The numbers worth showing for a practice lab. None means the line stays hidden. */
export function labFacts(p: Lab): string[] {
  const facts: string[] = [];
  if (p.platform === "hackthebox") {
    if (p.rank) facts.push(p.rank);
    if (p.solved) facts.push(plural(p.solved, "machine or flag owned", "machines and flags owned"));
    if (!facts.length && p.points) facts.push(plural(p.points, "point"));
    return facts;
  }
  // A top-percent rank only says something when it is strong; otherwise rooms say more.
  if (p.topPercent && p.topPercent <= 10) facts.push(`Top ${p.topPercent}%`);
  if (p.solved) facts.push(plural(p.solved, "room done", "rooms done"));
  if (p.badges && facts.length < 2) facts.push(plural(p.badges, "badge"));
  return facts;
}

export interface Presence {
  status: "online" | "idle" | "dnd" | "offline" | "hidden";
  doing: string | null;
  listening: { title: string; artist: string; url: string | null; source: string } | null;
}

const STATUS = { online: "Online now", idle: "Away", dnd: "Busy" } as const;
const TRACK = /^https:\/\/(open\.spotify\.com\/track\/|www\.last\.fm\/)/;

export function presenceLine(p: Presence | null) {
  if (!p || p.status === "hidden") return null;
  const status = p.status === "offline" ? null : STATUS[p.status];
  const track = p.listening?.title
    ? {
        text: p.listening.artist ? `${p.listening.title} by ${p.listening.artist}` : p.listening.title,
        url: p.listening.url && TRACK.test(p.listening.url) ? p.listening.url : null,
      }
    : null;
  if (!status && !p.doing && !track) return null;
  return { tone: p.status, status, doing: p.doing, track };
}

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path, { headers: { accept: "application/json" } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

async function labs() {
  const body = await get<{ profiles?: Lab[] }>("/api/training");
  const lines: string[] = [];
  for (const p of body?.profiles ?? []) {
    const facts = labFacts(p).join(", ");
    const line = document.querySelector<HTMLElement>(`[data-lab=${p.platform}]`);
    if (!facts || !line) continue;
    line.textContent = facts;
    line.hidden = false;
    lines.push(`${p.platform === "hackthebox" ? "Hack The Box" : "TryHackMe"}: ${facts}`);
  }
  const top = document.querySelector<HTMLElement>("[data-labs]");
  if (!top || !lines.length) return;
  top.textContent = lines.join(". ");
  top.hidden = false;
}

async function presence() {
  const line = document.querySelector<HTMLElement>("[data-presence]");
  if (!line) return;
  const now = presenceLine(await get<Presence>("/api/presence"));
  line.hidden = !now;
  if (!now) return;
  const dot = h("i", { class: now.tone });
  dot.setAttribute("aria-hidden", "true");
  const parts: (Node | string)[] = [dot];
  const words = [now.status, now.doing].filter(Boolean).join(", ");
  if (words) parts.push(h("span", {}, words));
  if (now.track) {
    const name = now.track.url ? h("a", { href: now.track.url }, now.track.text) : now.track.text;
    parts.push(h("span", {}, "Listening to ", name));
  }
  line.replaceChildren(...parts);
}

async function repos() {
  const body = await get<{ repos?: { name: string; pushed: string | null }[] }>("/api/repos");
  for (const r of body?.repos ?? []) {
    const line = document.querySelector<HTMLElement>(`[data-repo="${CSS.escape(r.name)}"]`);
    if (!line || !r.pushed) continue;
    const day = new Date(r.pushed).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    line.textContent = `Last updated ${day}`;
    line.hidden = false;
  }
}

const KINDS: Record<string, string> = {
  wordpress: "WordPress logins",
  secrets: "secret files",
  source: "source code",
  php: "PHP tools",
  admin: "admin pages",
  cgi: "old CGI scripts",
};

async function self() {
  const [score, probes] = await Promise.all([
    get<{ grade: string; checks: unknown[] }>("/api/security/score"),
    get<{ count: number; countries: number; kinds: { kind: string }[] }>("/api/probes"),
  ]);
  const say = (name: string, text: string) => {
    const box = document.querySelector<HTMLElement>(`[data-${name}]`);
    const line = box?.querySelector("p");
    if (!box || !line) return;
    line.textContent = text;
    box.hidden = false;
  };
  if (score?.grade) say("grade", `${score.grade}, checked just now by the site itself.`);
  if (probes?.count) {
    const wanted = KINDS[probes.kinds[0]?.kind ?? ""];
    say(
      "probes",
      `${plural(probes.count, "break-in attempt")} in the last 7 days, from ${plural(probes.countries, "country", "countries")}${wanted ? `. Most look for ${wanted}` : ""}.`,
    );
  }
}

/** Asks for each part only when the visitor gets close to it. */
export function live() {
  const near = (id: string, load: () => Promise<void>) => {
    const el = document.getElementById(id);
    if (!el) return;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        void load();
      },
      { rootMargin: "400px" },
    );
    seen.observe(el);
  };
  void labs();
  near("builds", repos);
  near("background", self);
  near("contact", async () => {
    await presence();
    let last = Date.now();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden || Date.now() - last < 60_000) return;
      last = Date.now();
      void presence();
    });
  });
}
