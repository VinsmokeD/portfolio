import { judge, replay, scan, scenarios } from "@allabadi/range";
import { route } from "@allabadi/range/maze";
import { describe, expect, it } from "vitest";
import { find } from "./ask.ts";
import { plural, span } from "./dom.ts";
import { events, recentTurns } from "./guide.ts";
import { type Lab, labFacts, type Presence, presenceLine } from "./live.ts";
import { outcome, steer } from "./maze.ts";
import { verdict } from "./parallax.ts";
import { steady } from "./steady.ts";
import { pace, reading } from "./supernova.ts";

describe("words for numbers", () => {
  it.each([
    [0.64, "0.6 s"],
    [9.96, "10 s"],
    [42.4, "42 s"],
    [60, "1 min"],
    [119.6, "2 min"],
    [125, "2 min 5 s"],
    [3599.7, "1 h"],
    [3600, "1 h"],
    [5400, "1 h 30 min"],
    [86_400, "24 h"],
  ])("says %d seconds as %s", (seconds, words) => {
    expect(span(seconds)).toBe(words);
  });

  it("knows one from many", () => {
    expect(plural(1, "room")).toBe("1 room");
    expect(plural(1200, "country", "countries")).toBe("1,200 countries");
  });
});

describe("the Parallax demo", () => {
  it("has a sentence for every ending", () => {
    expect(verdict({ alerts: [], caughtAfter: null, falseAlarms: 0 })).toBe(
      "Missed. The attack stayed under the rule.",
    );
    expect(verdict({ alerts: [], caughtAfter: null, falseAlarms: 2 })).toMatch(/^Missed, with 2 false alarms/);
    expect(verdict({ alerts: [], caughtAfter: 3, falseAlarms: 1 })).toBe(
      "Caught 3 s after the first move, with 1 false alarm.",
    );
  });

  it("lets the visitor tune each rule until it catches the attack and nothing else", () => {
    for (const s of scenarios) {
      let clean = false;
      for (let count = 2; count <= 30; count++) {
        for (let window = 5; window <= 60; window += 5) {
          const o = judge(s.events, { ...s.rule, count, window });
          clean ||= o.caughtAfter !== null && o.falseAlarms === 0;
        }
      }
      expect(clean, s.id).toBe(true);
    }
  });
});

describe("the SUPERNOVA demo", () => {
  it("reads out the scan the way it went", () => {
    expect(reading(scan(25))).toMatch(/^Too loud/);
    expect(reading({ takes: 9000, fast: null, slow: 900 })).toMatch(/fires after 15 min/);
    expect(reading({ takes: 90_000, fast: null, slow: null })).toBe("Neither rule fires.");
  });

  it("puts slow speeds in seconds per connection", () => {
    expect(pace(0.05)).toBe("1 connection every 20 seconds");
    expect(pace(1)).toBe("1 connection a second");
    expect(pace(25)).toBe("25 connections a second");
  });
});

describe("the maze", () => {
  it("steers along the longer side, and around a wall when it can", () => {
    expect(steer([0, 0], 0.2, 0.3)).toBeNull();
    const [a, b] = route;
    if (!a || !b) throw new Error("no route");
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const forward = dx ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u";
    expect(steer(a, dx * 2, dy * 2)).toBe(forward);
  });

  it("says how the run went", () => {
    const run = { ...replay([]), ms: 61_000 };
    expect(outcome(run)).toBe("Out in 1 min 1 s, unseen.");
    expect(outcome({ ...run, alerts: [{ at: 1, rule: "walls" }] as never })).toBe(
      "Out in 1 min 1 s. You were seen 1 time.",
    );
  });
});

describe("the guide", () => {
  const turn = (role: "user" | "assistant", content = "x") => ({ role, content });

  it("keeps the latest turns and starts them with the visitor", () => {
    const long = Array.from({ length: 13 }, (_, i) => turn(i % 2 ? "assistant" : "user", String(i)));
    const kept = recentTurns(long);
    expect(kept.length).toBeLessThanOrEqual(10);
    expect(kept[0]?.role).toBe("user");
    expect(kept.at(-1)?.content).toBe("12");
  });

  it("reads events however the network cuts them", async () => {
    const wire =
      'event: text\ndata: {"t":"Hel"}\n\nevent: text\ndata: {"t":"lo"}\n\nevent: x\ndata: {bad\n\nevent: done\ndata: {}\n\n';
    const bytes = new TextEncoder().encode(wire);
    const stream = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(c) {
        for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7));
        c.close();
      },
    });
    const got: string[] = [];
    for await (const e of events(stream)) got.push(`${e.name}:${e.data.t ?? ""}`);
    expect(got).toEqual(["text:Hel", "text:lo", "done:"]);
  });

  it("finds a ready answer by its words, or none", () => {
    const ready = { unsure: "?", answers: [{ words: ["intern"], text: "Two.", at: "#background" }] };
    expect(find(ready, "Any INTERNSHIPS?")?.text).toBe("Two.");
    expect(find(ready, "weather")).toBeNull();
  });
});

describe("live parts", () => {
  const lab: Lab = {
    platform: "tryhackme",
    url: "",
    rank: null,
    points: null,
    solved: null,
    badges: null,
    topPercent: null,
  };

  it("shows a lab only when there is something to say", () => {
    expect(labFacts(lab)).toEqual([]);
    expect(labFacts({ ...lab, topPercent: 40, solved: 12, badges: 3 })).toEqual(["12 rooms done", "3 badges"]);
    expect(labFacts({ ...lab, topPercent: 5, solved: 1, badges: 3 })).toEqual(["Top 5%", "1 room done"]);
    expect(labFacts({ ...lab, platform: "hackthebox", rank: "Hacker", solved: 1 })).toEqual([
      "Hacker",
      "1 machine or flag owned",
    ]);
  });

  it("shows presence only when there is something true to show", () => {
    const base: Presence = { status: "online", doing: null, listening: null };
    expect(presenceLine(null)).toBeNull();
    expect(presenceLine({ ...base, status: "hidden", doing: "x" })).toBeNull();
    expect(presenceLine({ ...base, status: "offline" })).toBeNull();
    expect(presenceLine(base)?.status).toBe("Online now");
    const song = { title: "A", artist: "B", source: "spotify" };
    const good = "https://open.spotify.com/track/1";
    expect(presenceLine({ ...base, listening: { ...song, url: good } })?.track).toEqual({ text: "A by B", url: good });
    expect(presenceLine({ ...base, listening: { ...song, url: "javascript:alert(1)" } })?.track?.url).toBeNull();
  });
});

describe("whether the light movement runs smoothly", () => {
  /** How many seconds it goes on when each picture takes this long, up to a minute. */
  const lasts = (...steps: number[]) => {
    const smooth = steady();
    let time = 0;
    for (let i = 0; time < 60_000; i++) {
      const step = steps[i % steps.length] ?? 16;
      time += step;
      if (!smooth(step)) break;
    }
    return time / 1000;
  };

  it.each([
    ["60 a second", [16.7]],
    ["144 a second", [6.9]],
    ["one picture in three missed", [16.7, 16.7, 33.3]],
    ["a hitch of a second now and then", [1000, ...Array(60).fill(16.7)]],
  ])("goes on with %s", (_, steps) => {
    expect(lasts(...steps)).toBeGreaterThanOrEqual(60);
  });

  it.each([
    ["2 a second", [500], 1.5],
    ["10 a second", [100], 1],
    ["30 a second", [33.3], 1],
    ["every second picture missed", [16.7, 33.3], 3],
  ])("ends soon with %s", (_, steps, seconds) => {
    expect(lasts(...steps)).toBeLessThanOrEqual(seconds);
  });
});
