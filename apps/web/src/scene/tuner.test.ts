import { afterEach, describe, expect, it, vi } from "vitest";
import { pulse, saves, Tuner } from "./tuner.ts";

/** Draws this many rounds of pictures, `time` milliseconds each, and lists what the tuner says. */
const draw = (tuner: Tuner, time: number, rounds = 1) =>
  Array.from({ length: rounds * 40 }, () => tuner.add(time)).filter((answer) => answer !== undefined);

describe("quality level", () => {
  it("tries the best level once pictures come steadily", () => {
    const tuner = new Tuner(1, 4);
    expect(draw(tuner, 16.7, 2)).toEqual([]);
    expect(draw(tuner, 16.7)).toEqual(["changed"]);
    expect(tuner.level).toBe(0);
    expect(draw(tuner, 16.7, 9)).toEqual([]);
  });

  it("goes down when pictures are slow, and does not try the slow level again", () => {
    const tuner = new Tuner(0, 4);
    draw(tuner, 30);
    expect(tuner.level).toBe(1);
    draw(tuner, 16.7, 9);
    expect(tuner.level).toBe(1);
  });

  it("goes down two levels at once when pictures are very slow, but never below the lowest", () => {
    const tuner = new Tuner(1, 4);
    draw(tuner, 80);
    expect(tuner.level).toBe(3);
    draw(tuner, 80);
    expect(tuner.level).toBe(4);
  });

  it("gives up when even the lowest level is far too slow", () => {
    expect(draw(new Tuner(4, 4), 70, 3)).toEqual(["too slow"]);
    expect(draw(new Tuner(4, 4), 40, 9)).toEqual([]);
  });

  it("does not wait long when a picture takes most of a second", () => {
    const tuner = new Tuner(1, 4);
    let pictures = 1;
    while (tuner.add(700) !== "too slow") pictures++;
    expect(pictures).toBeLessThan(40);
  });

  it("keeps the quality in a browser that saves power", () => {
    const tuner = new Tuner(1, 4);
    tuner.saving = saves(33.3);
    draw(tuner, 33.3, 9);
    expect(tuner.level).toBe(0);
    draw(tuner, 66.7);
    expect(tuner.level).toBe(1);
  });

  it("does not count the time a page was asleep", () => {
    const tuner = new Tuner(1, 4);
    for (let i = 0; i < 400; i++) tuner.add(i % 7 ? 16.7 : 60_000);
    expect(tuner.level).toBe(0);
  });
});

describe("pace of the browser", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["60 pictures a second", 16.7, false],
    ["30 pictures a second", 33.3, true],
    ["144 pictures a second", 6.9, false],
  ])("sees %s, even when other work delays some of them", async (_, beat, saving) => {
    let [now, drawn] = [1000, 0];
    vi.stubGlobal("requestAnimationFrame", (next: (now: number) => void) => {
      now += ++drawn % 3 ? beat : beat * 4;
      queueMicrotask(() => next(now));
      return drawn;
    });
    const measured = await pulse();
    expect(measured).toBeCloseTo(beat, 5);
    expect(saves(measured)).toBe(saving);
  });
});
