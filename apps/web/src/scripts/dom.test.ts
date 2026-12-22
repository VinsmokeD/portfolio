import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { follow, rest } from "./dom.ts";

/** A page that draws a frame every 16 ms and scrolls when it is told to. */
const listeners = new Map<string, () => void>();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["performance", "setTimeout"] });
  vi.stubGlobal("addEventListener", (name: string, listener: () => void) => listeners.set(name, listener));
  vi.stubGlobal("requestAnimationFrame", (next: () => void) => setTimeout(next, 16));
  follow();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("waiting for the page to stand still", () => {
  const wait = () => {
    const done = vi.fn();
    void rest().then(done);
    return done;
  };

  it("takes one frame when nothing moves", async () => {
    vi.advanceTimersByTime(1000);
    const done = wait();
    await vi.advanceTimersByTimeAsync(16);
    expect(done).toHaveBeenCalled();
  });

  it("lasts as long as the page scrolls", async () => {
    const done = wait();
    for (let i = 0; i < 30; i++) {
      listeners.get("scroll")?.();
      await vi.advanceTimersByTimeAsync(300);
    }
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(done).toHaveBeenCalled();
  });
});
