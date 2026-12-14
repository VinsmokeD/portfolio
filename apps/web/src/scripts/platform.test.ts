import { describe, expect, it } from "vitest";
import { recentTurns } from "./platform.ts";

const chat = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `m${i}` }));

describe("recentTurns", () => {
  it("keeps a short chat as it is", () => {
    expect(recentTurns(chat(5))).toEqual(chat(5));
  });

  it("keeps at most 10 turns, the latest, starting with the visitor's", () => {
    const out = recentTurns(chat(15));
    expect(out.length).toBeLessThanOrEqual(10);
    expect(out[0]?.role).toBe("user");
    expect(out.at(-1)?.content).toBe("m14");
  });
});
