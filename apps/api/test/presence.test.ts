import { describe, expect, it } from "vitest";
import { shapePresence } from "../src/routes/presence.ts";

const now = new Date("2026-12-07T10:00:00Z");

describe("shapePresence", () => {
  it("shows Spotify from Discord and a safe activity, nothing else", () => {
    const p = shapePresence(
      {
        discord_status: "online",
        activities: [
          { type: 4, name: "Custom Status", state: "my private note" },
          { type: 0, name: "Visual Studio Code", details: "Editing secrets.ts" },
        ],
        listening_to_spotify: true,
        spotify: {
          song: "Song",
          artist: "A; B",
          album: "LP",
          album_art_url: "https://i.scdn.co/image/abc",
          track_id: "4uLU6hMCjMI75M1A2tKUQC",
        },
      },
      null,
      now,
    );
    expect(p.status).toBe("online");
    expect(p.doing).toBe("Writing code");
    expect(p.listening?.artist).toBe("A, B");
    expect(p.listening?.url).toBe("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC");
    expect(JSON.stringify(p)).not.toContain("private note");
    expect(JSON.stringify(p)).not.toContain("secrets.ts");
  });

  it("falls back to a live Last.fm scrobble as Apple Music", () => {
    const p = shapePresence(
      { discord_status: "idle" },
      {
        name: "Track",
        artist: { "#text": "Artist" },
        image: [{ size: "large", "#text": "https://lastfm.freetls.fastly.net/i/u/174s/x.png" }],
        url: "https://www.last.fm/music/Artist/_/Track",
        "@attr": { nowplaying: "true" },
      },
      now,
    );
    expect(p.listening?.source).toBe("apple-music");
    expect(p.listening?.art).toContain("lastfm.freetls.fastly.net");
  });

  it("ignores finished scrobbles, unknown art hosts and junk statuses", () => {
    const p = shapePresence(
      {
        discord_status: "hacked",
        listening_to_spotify: true,
        spotify: {
          song: "x",
          artist: "y",
          album: "z",
          album_art_url: "https://evil.example/a.png",
          track_id: "../../x",
        },
      },
      { name: "Old", artist: { "#text": "Gone" } },
      now,
    );
    expect(p.status).toBe("offline");
    expect(p.listening?.art).toBeNull();
    expect(p.listening?.url).toBeNull();
  });

  it("goes dark when he sets the hide switch", () => {
    const p = shapePresence({ discord_status: "online", kv: { hide: "true" } }, null, now);
    expect(p).toEqual({ status: "hidden", doing: null, listening: null, at: now.toISOString() });
  });
});
