import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { answer, detect, type LogEvent, MAX_MOVES, type Move, replay, type Way } from "./index.ts";
import { EXIT, isOpen, route, SIZE } from "./maze.ts";

/** The API replays whatever a visitor sends, so these hold for any input, not just for good runs. */
const way = fc.constantFrom<Way>("u", "d", "l", "r");
const moves = fc
  .array(fc.tuple(fc.nat(100_000), way), { maxLength: MAX_MOVES })
  .map((list): Move[] => list.sort((a, b) => a[0] - b[0]));

const event: fc.Arbitrary<LogEvent> = fc.record({
  t: fc.nat(600),
  from: fc.constantFrom("a", "b", "c"),
  kind: fc.constantFrom("x", "y"),
  value: fc.string({ maxLength: 2 }),
  hostile: fc.boolean(),
});
const logs = fc.array(event, { maxLength: 80 });
const rule = fc.record({
  kind: fc.constantFrom("x", "y"),
  count: fc.integer({ min: 1, max: 6 }),
  window: fc.integer({ min: 1, max: 120 }),
  distinct: fc.boolean(),
});

describe("any run through the maze", () => {
  it("stays on the board, and is out only at the exit", () => {
    fc.assert(
      fc.property(moves, (list) => {
        const run = replay(list);
        for (const n of run.at) expect(n >= 0 && n < SIZE).toBe(true);
        expect(run.steps).toBeLessThanOrEqual(list.length);
        expect(run.out).toBe(run.at[0] === EXIT[0] && run.at[1] === EXIT[1]);
        if (run.out) expect(run.steps).toBeGreaterThanOrEqual(route.length - 1);
      }),
    );
  });
  it("cannot go back in time", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1000 }), way, way, (ms, a, b) => {
        const run: Move[] = [
          [ms, a],
          [ms - 1, b],
        ];
        expect(() => replay(run)).toThrow(RangeError);
      }),
    );
  });
  it("meets the same walls from both sides, and no way off the board", () => {
    const n = fc.integer({ min: -2, max: SIZE + 1 });
    const cell = fc.tuple(n, n);
    const inside = ([x, y]: readonly [number, number]) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
    fc.assert(
      fc.property(cell, cell, (a, b) => {
        if (inside(a) && inside(b)) expect(isOpen(a, b)).toBe(isOpen(b, a));
        if (!inside(b)) expect(isOpen(a, b)).toBe(false);
      }),
    );
  });
});

describe("any log and any rule", () => {
  it("alerts only on what is in the log, at the count the rule asks for", () => {
    fc.assert(
      fc.property(logs, rule, (log, r) => {
        const own = log.filter((e) => e.kind === r.kind);
        const alerts = detect(log, r);
        expect(alerts.length).toBeLessThanOrEqual(own.length);
        for (const a of alerts) {
          expect(a.count).toBeGreaterThanOrEqual(r.count);
          expect(own.some((e) => e.t === a.t && e.from === a.from)).toBe(true);
        }
      }),
    );
  });
  it("finds no source at a higher threshold that it missed at a lower one", () => {
    const sources = (log: LogEvent[], r: Parameters<typeof detect>[1]) => new Set(detect(log, r).map((a) => a.from));
    fc.assert(
      fc.property(logs, rule, (log, r) => {
        const low = sources(log, r);
        for (const from of sources(log, { ...r, count: r.count + 1 })) expect(low.has(from)).toBe(true);
      }),
    );
  });
});

it("any prompt gets a verdict", () => {
  fc.assert(
    fc.property(fc.string({ unit: "binary", maxLength: 400 }), (text) => {
      expect(answer(text)).toBeTypeOf("object");
    }),
  );
});
