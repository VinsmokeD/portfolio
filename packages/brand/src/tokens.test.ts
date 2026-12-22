import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import tokens, { COLORS, color, THEMES, walls } from "./index.ts";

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
    const [dark = "", light = ""] = css.split(':root[data-theme="light"]');
    for (const c of tokens.color) {
      expect(dark).toContain(`--${c.name}: ${c.dark};`);
      expect(light).toContain(`--${c.name}: ${c.light};`);
    }
    walls.forEach((w, i) => {
      expect(css).toContain(`--wall-${i + 1}: ${w.wall};`);
      expect(css).toContain(`--words-${i + 1}: ${w.words};`);
      expect(css).toContain(`--lit-${i + 1}: ${w.lit};`);
    });
    for (const [k, v] of Object.entries(tokens.motion)) expect(css).toContain(`--${k}: ${v};`);
  });
});

describe.each(THEMES)("the %s theme", (theme) => {
  const { ground, panel, button, on, way, ...rest } = color[theme];

  it.each(["ink", "text", "quiet", "accent", "attack", "detect"] as const)("%s is readable as text", (name) => {
    expect(contrast(rest[name], ground)).toBeGreaterThan(4.5);
    expect(contrast(rest[name], panel)).toBeGreaterThan(4.5);
  });

  it("has a readable button, and a logo that stands out", () => {
    expect(contrast(on, button)).toBeGreaterThan(4.5);
    expect(contrast(way, ground)).toBeGreaterThan(3);
  });
});

describe("the painted walls", () => {
  it.each(walls)("$words is readable on $wall", ({ wall, words, lit }) => {
    expect(contrast(words, wall)).toBeGreaterThan(4.5);
    expect(contrast(words, lit)).toBeGreaterThan(4.5);
  });
});
