import { KEYWORDS, PLACES } from "./places.ts";
import { profile } from "./profile.ts";

export interface LocalAnswer {
  words: readonly string[];
  text: string;
  /** A link to the part of the site that says more. */
  at: string;
}

const list = (items: readonly string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/**
 * Ready-made answers for when the AI guide is off, busy or out of its free daily allowance.
 * Every sentence comes from the profile, so they can't drift from it.
 */
export function localAnswers(): LocalAnswer[] {
  const p = profile;
  const [main, more] = [p.projects.filter((x) => !x.small), p.projects.filter((x) => x.small)];
  const intern = p.experience.filter((e) => !e.unconfirmed);
  const text: Record<string, string> = {
    ...Object.fromEntries(p.projects.map((x) => [x.id, `${x.name}: ${x.line} ${x.details} ${x.role}`])),
    contact: `You can email him at ${p.email}. He is also on LinkedIn and GitHub.`,
    maze: "The maze is his logo. Lead the light from the top left corner to the gap at the bottom without setting off an alert.",
    builds: `Besides the security work he has built ${list([...main.slice(3), ...more].map((x) => x.name))}.`,
    background: [
      ...p.education.map((e) => `${e.title}, ${e.where}. ${e.summary}`),
      ...intern.map((e) => `${e.title}, ${e.where}. ${e.summary}`),
    ].join(" "),
    work: `His main projects are ${list(main.map((x) => x.name))}.`,
  };
  const open: LocalAnswer = {
    words: ["open to", "available", "availability", "hiring", "job", "remote", "relocate", "on-site"],
    text: `${p.availability} He is based in ${p.based}. Email him at ${p.email}.`,
    at: "#contact",
  };
  const skills: LocalAnswer = {
    words: ["skill", "tools", "stack", "languages", "good at"],
    text: `${p.skills.map((g) => `${g.name}: ${g.items.join(", ")}.`).join(" ")} He speaks ${list(p.languages)}.`,
    at: "#background",
  };
  return [
    open,
    skills,
    ...KEYWORDS.flatMap(([place, words]) =>
      text[place] ? [{ words, text: text[place], at: PLACES[place] ?? "#top" }] : [],
    ),
  ];
}
