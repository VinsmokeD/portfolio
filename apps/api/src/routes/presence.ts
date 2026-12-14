import { Hono } from "hono";
import type { AppEnv, Env } from "../env.ts";
import { claimSnapshot, readSnapshot, writeSnapshot } from "../lib/snapshot.ts";

/**
 * Live presence: Discord status and activity, and what he is listening to.
 *
 * Sources, all free and with no secret on the visitor's side:
 * - Discord + Spotify: Lanyard (api.lanyard.rest). He joins the Lanyard Discord server once;
 *   Spotify comes through Discord's own Spotify connection, so no Spotify developer app is needed
 *   (those now require Premium).
 * - Apple Music (and anything else): Last.fm recent tracks. Apple Music has no now-playing API,
 *   so a scrobbler app sends plays to Last.fm. Needs a free Last.fm API key (server-side secret).
 *
 * Only an allow-listed shape leaves this Worker: no user ids, no custom status text, no
 * raw activity payloads. He can go dark instantly by setting Lanyard KV "hide" to "true" from Discord.
 */

export interface Track {
  title: string;
  artist: string;
  album: string | null;
  art: string | null;
  url: string | null;
  source: "spotify" | "apple-music" | "last.fm";
}

export interface Presence {
  status: "online" | "idle" | "dnd" | "offline" | "hidden";
  doing: string | null;
  listening: Track | null;
  at: string;
}

interface LanyardActivity {
  type: number;
  name: string;
  details?: string;
  state?: string;
}
interface LanyardData {
  discord_status?: string;
  activities?: LanyardActivity[];
  listening_to_spotify?: boolean;
  spotify?: {
    song: string;
    artist: string;
    album: string;
    album_art_url: string | null;
    track_id: string | null;
  } | null;
  kv?: Record<string, string>;
}
interface LastFmTrack {
  name: string;
  artist: { "#text": string };
  album?: { "#text": string };
  image?: { "#text": string; size: string }[];
  url?: string;
  "@attr"?: { nowplaying?: string };
}

const STATUSES = new Set(["online", "idle", "dnd", "offline"]);
// Discord activity types: 0 playing, 2 listening, 3 watching, 4 custom status (never shown), 5 competing.
const VERB: Record<number, string> = { 0: "Playing", 3: "Watching", 5: "Competing in" };
// Rich-presence apps whose details are safe to show as "what he's doing".
const CODING_APPS = new Set(["Visual Studio Code", "Code", "Cursor", "Zed", "Neovim", "JetBrains IDE"]);
const ART_HOSTS = new Set(["i.scdn.co", "lastfm.freetls.fastly.net"]);

const clip = (s: string | null | undefined, n = 80) => (s ? s.replace(/[\u0000-\u001f]/g, "").slice(0, n) : null);
function safeArt(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const url = new URL(u);
    return url.protocol === "https:" && ART_HOSTS.has(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

/** Pure: turns raw upstream payloads into the public shape. Tested without network. */
export function shapePresence(lanyard: LanyardData | null, lastfm: LastFmTrack | null, now = new Date()): Presence {
  const at = now.toISOString();
  if (lanyard?.kv?.hide === "true") return { status: "hidden", doing: null, listening: null, at };

  const status = (
    STATUSES.has(lanyard?.discord_status ?? "") ? lanyard?.discord_status : "offline"
  ) as Presence["status"];
  let doing: string | null = null;
  for (const a of lanyard?.activities ?? []) {
    if (CODING_APPS.has(a.name)) {
      doing = "Writing code";
      break;
    }
    const verb = VERB[a.type];
    if (verb) {
      doing = `${verb} ${clip(a.name, 60)}`;
      break;
    }
  }

  let listening: Track | null = null;
  if (lanyard?.listening_to_spotify && lanyard.spotify) {
    const s = lanyard.spotify;
    listening = {
      title: clip(s.song) ?? "",
      artist: clip(s.artist?.replaceAll(";", ",")) ?? "",
      album: clip(s.album),
      art: safeArt(s.album_art_url),
      url:
        s.track_id && /^[A-Za-z0-9]{10,40}$/.test(s.track_id) ? `https://open.spotify.com/track/${s.track_id}` : null,
      source: "spotify",
    };
  } else if (lastfm?.["@attr"]?.nowplaying === "true") {
    const art = lastfm.image?.find((i) => i.size === "large")?.["#text"];
    const url = lastfm.url?.startsWith("https://www.last.fm/") ? lastfm.url : null;
    listening = {
      title: clip(lastfm.name) ?? "",
      artist: clip(lastfm.artist["#text"]) ?? "",
      album: clip(lastfm.album?.["#text"]),
      art: safeArt(art),
      url,
      // Spotify plays already arrive through Discord, so a live Last.fm play is most likely Apple Music.
      source: "apple-music",
    };
  }
  return { status, doing, listening, at };
}

async function getJson<T>(url: string, ms = 2500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "allabadi-portfolio", accept: "application/json" },
      signal: AbortSignal.timeout(ms),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function loadPresence(env: Env): Promise<Presence> {
  const [lanyard, lastfm] = await Promise.all([
    env.DISCORD_USER_ID
      ? getJson<{ success: boolean; data: LanyardData }>(`https://api.lanyard.rest/v1/users/${env.DISCORD_USER_ID}`)
      : null,
    env.LASTFM_USER && env.LASTFM_API_KEY
      ? getJson<{ recenttracks?: { track?: LastFmTrack[] } }>(
          `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&limit=1&format=json&user=${encodeURIComponent(env.LASTFM_USER)}&api_key=${encodeURIComponent(env.LASTFM_API_KEY)}`,
        )
      : null,
  ]);
  return shapePresence(lanyard?.success ? lanyard.data : null, lastfm?.recenttracks?.track?.[0] ?? null);
}

const FRESH_MS = 20_000;
// Older than this, a snapshot may show music that stopped long ago: fetch before answering.
const MAX_STALE_MS = 120_000;

/**
 * Upstreams are called about once per 20 seconds, whatever the traffic. A snapshot up to two minutes old is
 * served at once and refreshed in the background by the one request that claims it, so requests in the
 * meantime don't all call Lanyard and Last.fm too. Anything older is fetched before answering.
 */
export const presence = new Hono<AppEnv>().get("/", async (c) => {
  const snap = await readSnapshot<Presence>(c.env.DB, "presence");
  if (!snap || Date.now() - snap.updatedAt > MAX_STALE_MS) {
    const value = await loadPresence(c.env);
    c.executionCtx.waitUntil(writeSnapshot(c.env.DB, "presence", value));
    return c.json(value, 200, { "cache-control": "public, max-age=20" });
  }
  if (Date.now() - snap.updatedAt > FRESH_MS) {
    c.executionCtx.waitUntil(
      (async () => {
        // Only the request that wins the claim calls upstream; it never writes back an old value.
        if (await claimSnapshot(c.env.DB, "presence", snap.updatedAt)) {
          await writeSnapshot(c.env.DB, "presence", await loadPresence(c.env));
        }
      })(),
    );
  }
  return c.json(snap.value, 200, { "cache-control": "public, max-age=20" });
});
