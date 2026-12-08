import { describe, expect, it } from "vitest";
import { formatSkyCaption, mergeSkyRepos, type RepoTuple, type SkyStar } from "./sky.ts";

const fallback: RepoTuple[] = [
  ["JUTerminal1", "Python", "2026-04-04", "2026-12-05", 53302, "Parallax", 1],
  [
    "cyber-portfolio",
    "TypeScript",
    "2025-11-25",
    "2026-10-24",
    33105,
    "First portfolio",
    0,
    "https://example.vercel.app",
  ],
  ["tfaddal", "TypeScript", "2026-10-15", "2026-10-17", 909, "Tfaddal", 0],
];

const star = (o: Partial<SkyStar> & Pick<SkyStar, "name" | "label" | "public">): SkyStar => ({
  url: null,
  language: null,
  created: null,
  pushed: null,
  size: null,
  ...o,
});

describe("mergeSkyRepos", () => {
  it("preserves fallback metadata when live fields are null", () => {
    const { repos, hasLiveData } = mergeSkyRepos(
      [star({ name: "JUTerminal1", label: "Parallax", public: true, url: "https://github.com/VinsmokeD/JUTerminal1" })],
      fallback,
    );
    expect(hasLiveData).toBe(false);
    expect(repos[0]).toEqual(["JUTerminal1", "Python", "2026-04-04", "2026-12-05", 53302, "Parallax", 1]);
  });

  it("overrides dates, language, and size when live GitHub data is present", () => {
    const { repos, hasLiveData } = mergeSkyRepos(
      [
        star({
          name: "JUTerminal1",
          label: "Parallax, updated",
          public: true,
          url: "https://github.com/VinsmokeD/JUTerminal1",
          language: "TypeScript",
          created: "2026-04-04T09:12:00Z",
          pushed: "2026-12-08T15:00:00Z",
          size: 61200,
        }),
      ],
      fallback,
    );
    expect(hasLiveData).toBe(true);
    expect(repos[0]).toEqual(["JUTerminal1", "TypeScript", "2026-04-04", "2026-12-08", 61200, "Parallax, updated", 1]);
  });

  it("keeps live https site URLs for private repos and strips unsafe URLs", () => {
    const { repos } = mergeSkyRepos(
      [
        star({
          name: "cyber-portfolio",
          label: "First portfolio",
          public: false,
          url: "https://cyber-portfolio-mu.vercel.app",
        }),
        star({ name: "tfaddal", label: "Tfaddal", public: false, url: "javascript:alert(1)" }),
      ],
      fallback,
    );
    expect(repos[0]?.[7]).toBe("https://cyber-portfolio-mu.vercel.app");
    expect(repos[1]?.[7]).toBeUndefined();
  });
});

describe("formatSkyCaption", () => {
  it("formats a live UTC date caption when live data exists", () => {
    expect(formatSkyCaption("2026-12-08T15:00:00.000Z", true)).toBe(
      "Live snapshot of github.com/VinsmokeD, 8 December 2026.",
    );
  });

  it("returns null when there is no live data or timestamp is invalid", () => {
    expect(formatSkyCaption("2026-12-08T15:00:00.000Z", false)).toBeNull();
    expect(formatSkyCaption(null, true)).toBeNull();
    expect(formatSkyCaption("not-a-date", true)).toBeNull();
  });
});
