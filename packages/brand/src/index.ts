import tokens from "../tokens.json" with { type: "json" };

export type ColorName = (typeof tokens.color)[number]["name"];

/** Brand colours by name, e.g. color.poppy === "#e5364b". */
export const color = Object.fromEntries(tokens.color.map((c) => [c.name, c.value])) as Record<ColorName, string>;
export const type = tokens.type;
export const motion = tokens.motion;
export default tokens;
