import { profile } from "./profile.ts";

/** The three projects shown from both sides, each with its own part of the page. The rest share a list. */
export const SECURITY = ["parallax", "supernova", "owasp"] as const;
export const isSecurity = (id: string): boolean => (SECURITY as readonly string[]).includes(id);

/** Places on the page the guide can point to. Keys are what it may emit; values are element ids. */
export const PLACES: Readonly<Record<string, string>> = Object.freeze({
  top: "top",
  work: "work",
  builds: "builds",
  maze: "maze",
  background: "background",
  contact: "contact",
  ...Object.fromEntries(profile.projects.map((p) => [p.id, isSecurity(p.id) ? p.id : "builds"])),
});

export const KEYWORDS: ReadonlyArray<readonly [place: string, words: readonly string[]]> = [
  ...profile.projects.map((p) => [p.id, [p.id, p.name.toLowerCase(), p.repo.toLowerCase()]] as const),
  ["parallax", ["cyber range", "range", "graduation"]],
  ["supernova", ["scanner", "vulnerability scan"]],
  ["owasp", ["llm", "prompt injection", "ai security"]],
  ["cdr", ["radio", "restaurant", "music"]],
  ["contact", ["contact", "email", "hire", "reach", "linkedin"]],
  ["maze", ["maze", "game"]],
  ["builds", ["github", "repositories", "repos", "other projects"]],
  [
    "background",
    [
      "who is",
      "about",
      "background",
      "education",
      "study",
      "studied",
      "degree",
      "university",
      "intern",
      "skill",
      "experience",
    ],
  ],
  ["work", ["projects", "work", "portfolio", "built", "build", "made"]],
];

/**
 * Picks the part of the page that answers a visitor's question. Deterministic on purpose:
 * it works with any model (or none), costs nothing, and cannot be steered by prompt injection
 * into anything other than a known place.
 */
export function placeFor(question: string): string | null {
  const q = question.toLowerCase();
  for (const [place, words] of KEYWORDS) {
    if (words.some((w) => q.includes(w))) return place;
  }
  return null;
}
