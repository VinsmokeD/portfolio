import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import tokens, { COLORS, color } from "./index.ts";

/** WCAG contrast ratio of two hex colours. */
function contrast(a: string, b: string) {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("brand tokens", () => {
  it("names every colour in the type", () => {
    expect(tokens.color.map((c) => c.name)).toEqual([...COLORS]);
  });

  it("keeps tokens.css in step with tokens.json", () => {
    const css = readFileSync(new URL("../tokens.css", import.meta.url), "utf8");
    for (const c of tokens.color) expect(css).toContain(`--${c.name}: ${c.value};`);
    for (const [k, v] of Object.entries(tokens.motion)) expect(css).toContain(`--${k}: ${v};`);
  });

  it.each(["bone", "mist", "dusk", "attack", "detect"] as const)("%s is readable on the page and on panels", (name) => {
    expect(contrast(color[name], color.ink)).toBeGreaterThan(4.5);
    expect(contrast(color[name], color.room)).toBeGreaterThan(4.5);
  });
});
