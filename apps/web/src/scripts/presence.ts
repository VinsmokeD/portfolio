import { fetchJson } from "./publicData.ts";
/**
 * Live presence line in #contact backed by GET /api/presence.
 * Hidden or offline-with-no-activity renders nothing, respecting Lanyard's hide kill-switch.
 */

export interface PresenceTrack {
  title: string;
  artist: string;
  album: string | null;
  art: string | null;
  url: string | null;
  source: "spotify" | "apple-music" | "last.fm";
}

export interface PresencePayload {
  status: "online" | "idle" | "dnd" | "offline" | "hidden";
  doing: string | null;
  listening: PresenceTrack | null;
  at: string;
}

export interface PresenceView {
  tone: "online" | "idle" | "dnd" | "offline";
  label: string;
  doing: string | null;
  track: {
    text: string;
    source: string;
    url: string | null;
    art: string | null;
  } | null;
}

const ART_OK = /^https:\/\/(i\.scdn\.co|lastfm\.freetls\.fastly\.net)\//;
const TRACK_URL_OK = /^https:\/\/(open\.spotify\.com\/track\/|www\.last\.fm\/)/;
const clean = (s: string | null | undefined, max = 80): string | null => {
  if (typeof s !== "string" || !s) return null;
  const v = s.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return v ? v.slice(0, max) : null;
};

const STATUS_LABEL: Record<PresenceView["tone"], string> = {
  online: "Online",
  idle: "Idle",
  dnd: "Busy",
  offline: "Listening",
};

const SOURCE_LABEL: Record<PresenceTrack["source"], string> = {
  spotify: "Spotify",
  "apple-music": "Apple Music",
  "last.fm": "Last.fm",
};

export function presentState(p: PresencePayload | null): PresenceView | null {
  if (!p || !Object.hasOwn(STATUS_LABEL, p.status)) return null;
  if (p.status === "hidden") return null;
  const doing = clean(p.doing, 70);
  const title = clean(p.listening?.title, 70);
  const artist = clean(p.listening?.artist, 70);
  const track =
    p.listening && title
      ? {
          text: artist ? `${title} — ${artist}` : title,
          source: SOURCE_LABEL[p.listening.source] ?? "Music",
          url: p.listening.url && TRACK_URL_OK.test(p.listening.url) ? p.listening.url : null,
          art: p.listening.art && ART_OK.test(p.listening.art) ? p.listening.art : null,
        }
      : null;

  if (p.status === "offline" && !doing && !track) return null;
  const tone: PresenceView["tone"] =
    p.status === "online" || p.status === "idle" || p.status === "dnd" ? p.status : "offline";
  return {
    tone,
    label: STATUS_LABEL[tone],
    doing,
    track,
  };
}

let lastFetchedAt = 0;
let visBound = false;

function mountPresence(view: PresenceView | null): void {
  const existing = document.querySelector(".presence-line");
  if (!view) {
    existing?.remove();
    return;
  }
  const host = document.querySelector("#contact > div");
  if (!host) return;

  const line = document.createElement("p");
  line.className = "presence-line";
  line.setAttribute("aria-label", "Live status");

  const dot = document.createElement("i");
  dot.className = `p-dot p-dot-${view.tone}`;
  dot.setAttribute("aria-hidden", "true");
  line.append(dot);

  const statusText = document.createElement("span");
  statusText.className = "p-status";
  statusText.textContent = view.doing ? `${view.label} · ${view.doing}` : view.label;
  line.append(statusText);

  if (view.track) {
    const sep = document.createElement("span");
    sep.className = "p-sep";
    sep.setAttribute("aria-hidden", "true");
    sep.textContent = "·";
    line.append(sep);

    if (view.track.url) {
      const a = document.createElement("a");
      a.className = "p-track";
      a.href = view.track.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = view.track.text;
      a.setAttribute("aria-label", `Listening on ${view.track.source}: ${view.track.text}`);
      line.append(a);
    } else {
      const span = document.createElement("span");
      span.className = "p-track";
      span.textContent = view.track.text;
      line.append(span);
    }
  }

  if (existing) {
    existing.replaceWith(line);
  } else {
    const sigwrap = host.querySelector(".sigwrap");
    if (sigwrap) sigwrap.before(line);
    else host.append(line);
  }
}

async function fetchAndRender(): Promise<void> {
  lastFetchedAt = Date.now();
  try {
    const body = await fetchJson<PresencePayload>("/api/presence");
    if (!body || document.hidden) return mountPresence(null);
    mountPresence(presentState(body));
  } catch {
    mountPresence(null);
  }
}

// A hidden tab cannot keep displaying an indefinitely stale activity. Refresh only
// on return to a visible contact section. Never start a background polling loop.
export async function renderPresence(): Promise<void> {
  if (visBound) return;
  visBound = true;
  const contact = document.getElementById("contact");
  const visible = () => {
    if (!contact || document.hidden || document.body.classList.contains("flat")) return false;
    const box = contact.getBoundingClientRect();
    return box.top < innerHeight && box.bottom > 0;
  };
  const refresh = () => {
    if (visible() && Date.now() - lastFetchedAt >= 20000) void fetchAndRender();
  };
  const watch = "IntersectionObserver" in window ? new IntersectionObserver(refresh) : null;
  if (contact) watch?.observe(contact);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      mountPresence(null);
      lastFetchedAt = 0;
    } else refresh();
  });
  await fetchAndRender();
}
