import { bars, letter, SIZE, type Wall } from "@allabadi/range/maze";

/**
 * The wood. One lathe-turned spindle, one bead and one beam, drawn many times over.
 * Units are maze cells: the panel is 15 by 15, centred on x = 0, standing on a sill of height BASE.
 */
export const BASE = 0.6;
export const HALF = SIZE / 2;
/** Plain lattice continues this many cells to each side of the maze panel. */
export const WING = 11;
export const POST = 0.42;
export const TOP = BASE + SIZE;
export const EDGE = HALF + POST * 2 + WING;

/** Per instance: position, axis (0 across, 1 upright, 2 beam), length, thickness, wood (0 walnut, 1 inlay), seed. */
export const STRIDE = 8;

export interface Mesh {
  vertices: Float32Array;
  indices: Uint16Array;
}

/** Centre of a maze cell in world space. */
export const cellAt = (x: number, y: number): [number, number] => [x + 0.5 - HALF, BASE + SIZE - y - 0.5];

type Profile = readonly (readonly [distance: number, radius: number])[];

// Half a spindle, from the bead at its end to its middle, as a turner cuts it: a slim neck, a sharp disc, a hollow,
// a small ring, then a long belly.
const round = (from: number, to: number, low: number, high: number, steps: number): Profile =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [from + (to - from) * t, low + (high - low) * Math.sin(t * Math.PI)] as const;
  });
const SLENDER: Profile = [
  [0, 0.05],
  [0.12, 0.043],
  [0.158, 0.046],
  ...round(0.162, 0.198, 0.052, 0.086, 6),
  [0.204, 0.048],
  [0.225, 0.04],
  [0.244, 0.046],
  ...round(0.248, 0.272, 0.05, 0.066, 4),
  ...Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return [0.279 + 0.221 * t, 0.044 + 0.054 * Math.sin((t * Math.PI) / 2) ** 0.9] as const;
  }),
];
const PLAIN: Profile = [
  [0, 0.052],
  [0.2, 0.076],
  [0.35, 0.073],
  [0.5, 0.096],
];
// The letter is nearly a solid rail, so it reads as a letter. Two fine grooves keep it turned wood.
const RAIL: Profile = [
  [0, 0.13],
  [0.13, 0.142],
  [0.17, 0.14],
  [0.18, 0.116],
  [0.2, 0.116],
  [0.21, 0.142],
  [0.24, 0.142],
  [0.25, 0.116],
  [0.27, 0.116],
  [0.28, 0.145],
  [0.4, 0.158],
  [0.5, 0.162],
];

/** Turns a profile on a lathe. Vertices are position and normal, along y from 0 to 1. */
function lathe(profile: Profile, sides: number): Mesh {
  const rings = profile.length;
  const vertices = new Float32Array(rings * (sides + 1) * 6);
  const indices = new Uint16Array((rings - 1) * sides * 6);
  let v = 0;
  for (let i = 0; i < rings; i++) {
    const [y, r] = profile[i] as readonly [number, number];
    const [y0, r0] = profile[Math.max(0, i - 1)] as readonly [number, number];
    const [y1, r1] = profile[Math.min(rings - 1, i + 1)] as readonly [number, number];
    const slope = Math.atan2(r0 - r1, y1 - y0);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      vertices.set([c * r, y, s * r, c * Math.cos(slope), Math.sin(slope), s * Math.cos(slope)], v);
      v += 6;
    }
  }
  let k = 0;
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      indices.set([a, b, a + 1, a + 1, b, b + 1], k);
      k += 6;
    }
  }
  return { vertices, indices };
}

export function spindle(sides: number, kind: "slender" | "rail" | "fine"): Mesh {
  const half = { rail: RAIL, slender: SLENDER, fine: PLAIN }[kind];
  const full = [
    ...half,
    ...[...half]
      .reverse()
      .slice(1)
      .map(([y, r]) => [1 - y, r] as const),
  ];
  return lathe(full, sides);
}

export function bead(sides: number, rings: number): Mesh {
  return lathe(
    Array.from({ length: rings + 1 }, (_, i) => {
      const a = (i / rings) * Math.PI;
      return [-Math.cos(a) * 0.5, Math.max(0.0001, Math.sin(a) * 0.5)] as const;
    }),
    sides,
  );
}

export function beam(): Mesh {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      const start = vertices.length / 6;
      for (const [u, w] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const p = [0, 0, 0];
        const n = [0, 0, 0];
        p[axis] = sign * 0.5;
        n[axis] = sign;
        p[(axis + 1) % 3] = u * 0.5;
        p[(axis + 2) % 3] = w * 0.5;
        vertices.push(...p, ...n);
      }
      const order = sign > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      indices.push(...order.map((o) => start + o));
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

const random = (() => {
  let s = 7;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
})();

export interface Lattice {
  spindles: Float32Array;
  rails: Float32Array;
  beads: Float32Array;
  fineSpindles: Float32Array;
  fineBeads: Float32Array;
  beams: Float32Array;
}

/** Every piece of the screen. `wing` can be cut down on small phones. */
export function build(wing = WING): Lattice {
  const spindles: number[] = [];
  const rails: number[] = [];
  const beads: number[] = [];
  const beams: number[] = [];
  const joints = new Map<string, number>();

  const turn = (x: number, y: number, axis: 0 | 1, thick: number, inlay: 0 | 1) => {
    (inlay ? rails : spindles).push(x, y, 0, axis, 1, thick, inlay, random());
    for (const [jx, jy] of [[x, y], axis ? [x, y + 1] : [x + 1, y]] as const) {
      const k = `${jx.toFixed(2)},${jy.toFixed(2)}`;
      joints.set(k, Math.max(joints.get(k) ?? 0, inlay));
    }
  };
  const wall = (w: Wall, inlay: 0 | 1) => {
    const x = w.x - HALF;
    const y = BASE + SIZE - w.y;
    const thick = inlay ? 1.15 : 1.4;
    if (w.dir === "v") turn(x, y - 1, 1, thick, inlay);
    else turn(x, y, 0, thick, inlay);
  };
  for (const w of bars) wall(w, 0);
  for (const w of letter) wall(w, 1);
  // The bars that end on the frame need their joint there too, which the map already holds.
  for (const [k, inlay] of joints) {
    const [x, y] = k.split(",").map(Number) as [number, number];
    const size = inlay ? 0.46 : 0.34;
    beads.push(x, y, 0, 1, size, size, inlay, random());
  }

  // The plain lattice on both sides: every joint and every bar, at half the size.
  const fineSpindles: number[] = [];
  const fineBeads: number[] = [];
  const [cols, rows] = [wing * 2, SIZE * 2];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= cols; i++) {
      for (let j = 0; j <= rows; j++) {
        const x = side * (HALF + POST * 2 + i / 2);
        const y = BASE + j / 2;
        if (i < cols && j > 0 && j < rows) fineSpindles.push(side > 0 ? x : x - 0.5, y, 0, 0, 0.5, 0.62, 0, random());
        if (j < rows && i > 0 && i < cols) fineSpindles.push(x, y, 0, 1, 0.5, 0.62, 0, random());
        if (i > 0 && i < cols && j > 0 && j < rows) fineBeads.push(x, y, 0, 1, 0.24, 0.24, 0, random());
      }
    }
  }

  // Posts, sill and lintel: [cx, cy, cz, width, height, depth, seed, 0]. The maze has a way in and a way out, so its frame does too.
  const box = (x0: number, x1: number, y0: number, y1: number, d: number) =>
    beams.push((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, d, random(), 0);
  const P = POST * 2;
  const outer = HALF + P + wing;
  box(-HALF - P, -HALF, 0, TOP - 1, 0.8);
  box(HALF, HALF + P, 0, TOP + 0.6, 0.8);
  box(-HALF - P, HALF, TOP, TOP + 0.6, 0.8);
  box(-HALF, -0.5, 0, BASE, 0.7);
  box(0.5, HALF, 0, BASE, 0.7);
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-outer, -HALF - P] : [HALF + P, outer];
    box(a, b, 0, BASE, 0.7);
    box(a, b, TOP, TOP + 0.6, 0.7);
    box(s < 0 ? a - P : b, s < 0 ? a : b + P, 0, TOP + 0.6, 0.8);
  }
  const pack = (n: number[]) => new Float32Array(n);
  return {
    spindles: pack(spindles),
    rails: pack(rails),
    beads: pack(beads),
    fineSpindles: pack(fineSpindles),
    fineBeads: pack(fineBeads),
    beams: pack(beams),
  };
}
