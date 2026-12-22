/**
 * The Screen, his logo, as data: a 15 by 15 maze whose strongest walls spell M.
 * Exported once from design/brand/src/mark.py (seed 4). The 3D scene builds its wood from this,
 * the maze on the page is played on it, and the API replays runs against it.
 */
export type Cell = readonly [x: number, y: number];
/** "v" stands on the left side of cell (x, y); "h" lies along its top side. y counts down from the top. */
export type Wall = { readonly dir: "v" | "h"; readonly x: number; readonly y: number };

export const SIZE = 15;
export const ENTRY: Cell = [0, 0];
export const EXIT: Cell = [7, 14];

const BARS =
  "v11v12v14v15v17v18v1av1bv20v23v26v27v29v31v40v45v46v47v49v4av4bv4ev57v58v59v5bv5dv64v6av72v77v7bv7cv7dv7ev81v82v83v85v86v8av91v9dv9eva2va3va8va9vabvacvadvb6vb7vbavbevc1vd4vd7vd8vd9vdbvdcvddve1ve2ve3ve5ve6ve9veavedh01h07h0eh12h14h16h19h1ah1ch1dh1eh23h25h2bh2dh3dh41h42h46h49h4ch4dh51h52h53h5ah5ch5dh61h62h63h64h65h66h69h6bh6eh71h74h76h7ch7eh82h84h85h8ah8ch8dh91h93h99h9bh9cha1ha7ha8haahabhadhb5hb9hbchc1hc2hc6hcbhd1hd3hd5hd7hdahdche5he8hed";
const LETTER =
  "v32v33v34v35v36v37v38v39v3av3bv3cv3dv3ev42v43v54v55v66v67v78v79v88v89v96v97va4va5vb2vb3vc2vc3vc4vc5vc6vc7vc8vc9vcavccvcdvceh32h44h56h68h7ah88h96ha4hb2";

const hex = (s: string, i: number) => Number.parseInt(s.charAt(i), 16);
const walls = (s: string): Wall[] =>
  Array.from({ length: s.length / 3 }, (_, i) => ({
    dir: s.charAt(i * 3) as Wall["dir"],
    x: hex(s, i * 3 + 1),
    y: hex(s, i * 3 + 2),
  }));

/** The plain walls. */
export const bars: readonly Wall[] = walls(BARS);
/** The walls that spell M. The one it is missing is the breach. */
export const letter: readonly Wall[] = walls(LETTER);

const key = (dir: string, x: number, y: number) => `${dir}${x},${y}`;
const closed = new Set([...bars, ...letter].map((w) => key(w.dir, w.x, w.y)));

/** True when the two cells touch and no wall stands between them. */
export function isOpen(a: Cell, b: Cell): boolean {
  const [ax, ay] = a;
  const [bx, by] = b;
  if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return false;
  if (bx < 0 || by < 0 || bx >= SIZE || by >= SIZE) return false;
  return ax !== bx ? !closed.has(key("v", Math.max(ax, bx), ay)) : !closed.has(key("h", ax, Math.max(ay, by)));
}

/** The one way through, cell by cell. The maze has no loops, so the first path found is the only one. */
export const route: readonly Cell[] = (() => {
  const from = new Map<string, Cell | null>([[`${ENTRY}`, null]]);
  const queue: Cell[] = [ENTRY];
  for (const cell of queue) {
    const [x, y] = cell;
    const around: Cell[] = [
      [x, y - 1],
      [x, y + 1],
      [x - 1, y],
      [x + 1, y],
    ];
    for (const next of around) {
      if (from.has(`${next}`) || !isOpen(cell, next)) continue;
      from.set(`${next}`, cell);
      queue.push(next);
    }
  }
  const path: Cell[] = [];
  for (let c: Cell | null = EXIT; c; c = from.get(`${c}`) ?? null) path.unshift(c);
  return path;
})();
