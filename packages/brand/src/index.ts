import tokens from "../tokens.json" with { type: "json" };

/** Storm is the dark theme, Daylight the light one. */
export const THEMES = ["dark", "light"] as const;
export type Theme = (typeof THEMES)[number];

/** Written out, because TypeScript reads a name in a JSON file as any string. The test keeps it in step. */
export const COLORS = [
  "ground",
  "panel",
  "line",
  "ink",
  "text",
  "quiet",
  "accent",
  "attack",
  "detect",
  "button",
  "on",
  "way",
] as const;
export type ColorName = (typeof COLORS)[number];

const colors = (theme: Theme) =>
  Object.fromEntries(tokens.color.map((c) => [c.name, c[theme]])) as Record<ColorName, string>;

/** Colours by theme and name, e.g. color.dark.ink === "#f4f2ed". The page itself reads them from tokens.css. */
export const color: Record<Theme, Record<ColorName, string>> = { dark: colors("dark"), light: colors("light") };
/** The painted walls of the light theme, one for each project: their colour, the words on them, and the wall in the sun. */
export const walls = tokens.walls;
export const type = tokens.type;
export const motion = tokens.motion;
export default tokens;
