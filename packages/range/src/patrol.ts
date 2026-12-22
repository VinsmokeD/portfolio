import { detect, type LogEvent, type Rule } from "./detect.ts";
import { type Cell, ENTRY, EXIT, isOpen } from "./maze.ts";

/** A step in the maze: when, in milliseconds from the first one, and which way. */
export type Move = readonly [ms: number, way: Way];
export type Way = "u" | "d" | "l" | "r";

const STEP: Record<Way, Cell> = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };

export const toward = ([x, y]: Cell, way: Way): Cell => [x + STEP[way][0], y + STEP[way][1]];

/** The two rules watching the maze. The same engine as the demos, pointed at the visitor. */
export const patrol = {
  walls: { kind: "blocked", count: 4, window: 5 },
  speed: { kind: "step", count: 16, window: 2 },
} as const satisfies Record<string, Rule>;

export type Trip = keyof typeof patrol;

/** Longest run we accept, in moves and in milliseconds. */
export const MAX_MOVES = 1200;
export const MAX_MS = 30 * 60 * 1000;

export interface Run {
  at: Cell;
  out: boolean;
  ms: number;
  steps: number;
  alerts: { t: number; rule: Trip }[];
}

/** Plays a list of moves from the start. The page uses it to keep score and the API to check that score. */
export function replay(moves: readonly Move[]): Run {
  let at: Cell = ENTRY;
  let steps = 0;
  let last = 0;
  const log: LogEvent[] = [];
  let out = false;
  for (const [ms, way] of moves) {
    if (out) break;
    if (ms < last) throw new RangeError("moves out of order");
    last = ms;
    const next = toward(at, way);
    const open = isOpen(at, next);
    log.push({ t: ms / 1000, from: "you", kind: open ? "step" : "blocked", value: "", hostile: true });
    if (!open) continue;
    at = next;
    steps++;
    out = at[0] === EXIT[0] && at[1] === EXIT[1];
  }
  const alerts = (Object.keys(patrol) as Trip[])
    .flatMap((rule) => detect(log, patrol[rule]).map((a) => ({ t: a.t, rule })))
    .sort((a, b) => a.t - b.t);
  return { at, out, ms: last, steps, alerts };
}
