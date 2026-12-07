import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import tokens, { color } from "./index.ts";

describe("brand tokens", () => {
  it("keeps tokens.css in step with tokens.json", () => {
    const css = readFileSync(new URL("../tokens.css", import.meta.url), "utf8").replace(/\s+/g, "");
    for (const c of tokens.color) expect(css).toContain(`--color-${c.name}:${c.value};`);
    for (const [k, v] of Object.entries(tokens.motion)) expect(css).toContain(`--${k}:${v.replace(/\s+/g, "")};`);
  });

  it("exposes colours by name", () => {
    expect(color.night).toBe("#05070d");
    expect(color.poppy).toBe("#e5364b");
  });
});
