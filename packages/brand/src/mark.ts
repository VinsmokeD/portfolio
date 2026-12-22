import { letter } from "@allabadi/range/maze";

/** The small form of the logo, drawn from the maze itself: the bars that spell M, and the red way through the gap. */
export const MARK = { x: 13.4, y: 9.8, width: 43.8, height: 53.2, way: "M53.8 46H43.8V59.6" } as const;

const at = (point: string) => {
  const [x = 0, y = 0] = point.split(",").map(Number);
  return `${(15.4 + (x - 3) * 3.6).toFixed(1)} ${(11.8 + (y - 2) * 3.6).toFixed(1)}`;
};

/** One line per unbroken run of bars, so corners join cleanly and the one missing bar stays open. */
export const markBars: string = (() => {
  const next = new Map<string, string[]>();
  for (const { dir, x, y } of letter) {
    const [a, b] = [`${x},${y}`, dir === "v" ? `${x},${y + 1}` : `${x + 1},${y}`];
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  }
  const runs: string[] = [];
  const done = new Set<string>();
  for (const [start, links] of next) {
    if (links.length !== 1 || done.has(start)) continue;
    const run: string[] = [];
    for (let here: string | undefined = start; here; here = next.get(here)?.find((n) => !done.has(n))) {
      done.add(here);
      run.push(at(here));
    }
    runs.push(`M${run.join("L")}`);
  }
  return runs.join("");
})();
