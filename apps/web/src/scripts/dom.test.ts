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
  listeners.get("scrollend")?.();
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
    const done = wait();
    await vi.advanceTimersByTimeAsync(16);
    expect(done).toHaveBeenCalled();
  });

  it("waits for the end of a scroll, however slowly it goes", async () => {
    const done = wait();
    for (let i = 0; i < 5; i++) {
      listeners.get("scroll")?.();
      await vi.advanceTimersByTimeAsync(800);
    }
    expect(done).not.toHaveBeenCalled();
    listeners.get("scrollend")?.();
    await vi.advanceTimersByTimeAsync(16);
    expect(done).toHaveBeenCalled();
  });

  it("does not wait forever in a browser that never says that a scroll ended", async () => {
    listeners.get("scroll")?.();
    const done = wait();
    await vi.advanceTimersByTimeAsync(900);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toHaveBeenCalled();
  });
});
