/** Faults that drawing on a processor forgives, and a real graphics card does not. */
import { describe, expect, it } from "vitest";
import * as day from "./day/shaders.ts";
import * as rope from "./rope/shaders.ts";
import * as shared from "./shaders.ts";
import * as storm from "./storm/shaders.ts";

const all = Object.entries({ shared: { ...shared, develop: shared.develop("agx", "") }, day, rope, storm });
const shaders = all.flatMap(([world, parts]) =>
  Object.entries(parts).map(([name, code]) => [`${world} ${name}`, code] as const),
);

/** What stands between the bracket at `from` and the one that closes it. */
function inside(code: string, from: number): string {
  let depth = 0;
  for (let i = from; i < code.length; i++) {
    if ("({".includes(code.charAt(i))) depth++;
    else if (")}".includes(code.charAt(i)) && --depth === 0) return code.slice(from + 1, i);
  }
  throw new Error(`a bracket stays open: ${code.slice(from, from + 40)}`);
}

describe.each(shaders)("%s", (_, code) => {
  it("reads pictures with full precision on phones", () => {
    const starts = /precision highp float;/.test(code) && /out vec4 color;/.test(code);
    if (starts && /sampler/.test(code)) expect(code).toContain("precision highp sampler2D;");
  });

  it("blends from a lower to a higher number", () => {
    // With the edges the other way round the result is undefined.
    for (const [text, low, high] of code.matchAll(
      /smoothstep\((?:vec\d\()?(-?[\d.]+)\)?, (?:vec\d\()?(-?[\d.]+)\)?,/g,
    )) {
      expect(Number(low), text).toBeLessThan(Number(high));
    }
  });

  it("never takes a power of what can fall below 0", () => {
    // Two unit vectors can give a little more than 1. Use graze(), or clamp() the angle first.
    expect(code).not.toMatch(/pow\(1\.0 - (?!t\b)/);
  });

  it("reads pictures in a loop only with textureLod", () => {
    // Windows cannot compile texture() there.
    for (const { index } of code.matchAll(/\bfor \(/g)) {
      const head = inside(code, code.indexOf("(", index));
      const body = code.slice(index + head.length + 6);
      const loop = body.trimStart().startsWith("{")
        ? inside(body, body.indexOf("{"))
        : body.slice(0, body.indexOf(";"));
      expect(loop).not.toMatch(/\btexture\(/);
    }
  });
});
