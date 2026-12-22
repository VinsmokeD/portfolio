import tokens from "../tokens.json" with { type: "json" };

/** Written out, because TypeScript reads a name in a JSON file as any string. The test keeps it in step. */
export const COLORS = ["ink", "room", "rail", "bone", "mist", "dusk", "attack", "detect", "walnut", "poppy"] as const;
export type ColorName = (typeof COLORS)[number];

/** Brand colours by name, e.g. color.bone === "#f2ead8". */
export const color = Object.fromEntries(tokens.color.map((c) => [c.name, c.value])) as Record<ColorName, string>;
export const type = tokens.type;
export const motion = tokens.motion;
export default tokens;
