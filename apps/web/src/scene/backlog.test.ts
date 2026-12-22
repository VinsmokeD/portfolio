import { describe, expect, it } from "vitest";
import { Backlog } from "./backlog.ts";

/** A graphics card that finishes pictures only when it is told to. */
function slowCard() {
  let [drawn, done, lost] = [0, 0, false];
  const kept = new Set<unknown>();
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 1,
    SYNC_STATUS: 2,
    UNSIGNALED: 3,
    fenceSync: () => {
      if (lost) return null;
      const mark = { picture: ++drawn };
      kept.add(mark);
      return mark;
    },
    flush: () => {},
    getSyncParameter: (mark: { picture: number }) => (lost ? null : mark.picture <= done ? 4 : 3),
    deleteSync: (mark: unknown) => kept.delete(mark),
  };
  return {
    backlog: new Backlog(gl as unknown as WebGL2RenderingContext),
    finish: (pictures: number) => {
      done += pictures;
    },
    lose: () => {
      lost = true;
    },
    kept,
  };
}

describe("backlog", () => {
  it("lets no more than three pictures wait for the card", () => {
    const { backlog, finish } = slowCard();
    for (let i = 0; i < 3; i++) {
      expect(backlog.full).toBe(false);
      backlog.add();
    }
    expect(backlog.full).toBe(true);
    finish(1);
    expect(backlog.full).toBe(false);
    backlog.add();
    expect(backlog.full).toBe(true);
  });

  it("never holds back a card that keeps up, and forgets what is done", () => {
    const { backlog, finish, kept } = slowCard();
    for (let i = 0; i < 500; i++) {
      expect(backlog.full).toBe(false);
      backlog.add();
      // The card is always one picture behind, as it is at 60 pictures a second.
      if (i) finish(1);
    }
    expect(backlog.size).toBe(1);
    expect(kept.size).toBe(1);
  });

  it("does not wait for a card that is gone", () => {
    const { backlog, lose } = slowCard();
    for (let i = 0; i < 3; i++) backlog.add();
    expect(backlog.full).toBe(true);
    lose();
    expect(backlog.full).toBe(false);
    backlog.add();
    expect(backlog.full).toBe(false);
  });
});
