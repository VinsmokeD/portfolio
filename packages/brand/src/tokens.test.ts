import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import tokens, { COLORS, color, THEMES } from "./index.ts";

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
    for (const [k, v] of Object.entries(tokens.motion)) expect(css).toContain(`--${k}: ${v};`);
  });
});

describe.each(THEMES)("the %s theme", (theme) => {
  const { ground, panel, button, on, way, sky, haze, ...rest } = color[theme];

  it.each(["ink", "text", "quiet", "accent", "attack", "detect"] as const)("%s is readable as text", (name) => {
    expect(contrast(rest[name], ground)).toBeGreaterThan(4.5);
    expect(contrast(rest[name], panel)).toBeGreaterThan(4.5);
  });

  it("has a readable button, and a logo that stands out", () => {
    expect(contrast(on, button)).toBeGreaterThan(4.5);
    expect(contrast(way, ground)).toBeGreaterThan(3);
  });

  it("shows the white words of a large picture before the picture is there", () => {
    expect(contrast("#ffffff", sky)).toBeGreaterThan(4.5);
    expect(contrast("#ffffff", haze)).toBeGreaterThan(3);
  });
});
