import { profile } from "./profile.ts";

/** Places the 3D camera can fly to. Keys are what the guide may emit; values are DOM ids. */
export const PLACES: Readonly<Record<string, string>> = Object.freeze({
  hero: "top",
  about: "about",
  work: "work",
  archive: "archive",
  sky: "sky",
  contact: "contact",
  ...Object.fromEntries(profile.projects.map((p) => [p.id, p.small ? "archive" : `w-${p.id}`])),
});

const KEYWORDS: ReadonlyArray<readonly [place: string, words: readonly string[]]> = [
  ...profile.projects.map((p) => [p.id, [p.id, p.name.toLowerCase(), p.repo.toLowerCase()]] as const),
  ["parallax", ["cyber range", "range", "graduation"]],
  ["supernova", ["scanner", "vulnerability scan"]],
  ["owasp", ["llm", "prompt injection", "ai security"]],
  ["cdr", ["radio", "restaurant", "music"]],
  ["contact", ["contact", "email", "hire", "reach", "linkedin"]],
  ["sky", ["github", "repositories", "repos"]],
  ["about", ["who is", "about", "background", "education", "study", "university"]],
  ["work", ["projects", "work", "portfolio"]],
];

/**
 * Picks where the camera should fly for a visitor question. Deterministic on purpose:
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
