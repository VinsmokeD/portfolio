import { describe, expect, it } from "vitest";
import { type PresencePayload, presentState } from "./presence.ts";

const base = (o: Partial<PresencePayload> = {}): PresencePayload => ({
  status: "offline",
  doing: null,
  listening: null,
  at: "2026-12-08T15:00:00.000Z",
  ...o,
});

describe("presentState", () => {
  it("renders nothing when hidden or offline without activity", () => {
    expect(presentState(null)).toBeNull();
    expect(presentState({} as PresencePayload)).toBeNull();
    expect(presentState(base({ status: "hidden", doing: "Writing code" }))).toBeNull();
    expect(presentState(base({ status: "offline" }))).toBeNull();
  });

  it("renders online status with activity", () => {
    expect(presentState(base({ status: "online", doing: "Writing code" }))).toEqual({
      tone: "online",
      label: "Online",
      doing: "Writing code",
      track: null,
    });
  });

  it("renders Spotify track with validated art and URL", () => {
    const v = presentState(
      base({
        status: "idle",
        listening: {
          title: "Nightfall",
          artist: "Signal",
          album: "Watch",
          art: "https://i.scdn.co/image/ab67616d0000b2731234",
          url: "https://open.spotify.com/track/1234567890ab",
          source: "spotify",
        },
      }),
    );
    expect(v).toEqual({
      tone: "idle",
      label: "Idle",
      doing: null,
      track: {
        text: "Nightfall — Signal",
        source: "Spotify",
        art: "https://i.scdn.co/image/ab67616d0000b2731234",
        url: "https://open.spotify.com/track/1234567890ab",
      },
    });
  });

  it("renders Apple Music track even when Discord is offline, and drops untrusted URLs", () => {
    const v = presentState(
      base({
        status: "offline",
        listening: {
          title: "Desert Rain",
          artist: "Oud",
          album: null,
          art: "https://evil.example/a.png",
          url: "javascript:alert(1)",
          source: "apple-music",
        },
      }),
    );
    expect(v).toEqual({
      tone: "offline",
      label: "Listening",
      doing: null,
      track: {
        text: "Desert Rain — Oud",
        source: "Apple Music",
        art: null,
        url: null,
      },
    });
  });
});
