/** The small maths the three worlds share. */

/** Metres, z is up. */
export type Vec3 = readonly [x: number, y: number, z: number];

export const TAU = Math.PI * 2;
export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `from`, 1 after `to`, and a soft S-curve in between. */
export const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Reads a list that is known to be long enough. */
export const at = (list: ArrayLike<number>, i: number) => list[i] as number;

/** Random numbers that come out the same every time, so a field or a tree never changes shape (mulberry32). */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A normally distributed number, from a source of even ones. */
export const gauss = (next: () => number) => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(TAU * next());

/** Smooth two-dimensional noise (Perlin). Used for the drifts of flowers. */
export function drifts(seed: number): (x: number, y: number) => number {
  const next = random(seed);
  const order = new Uint8Array(512);
  const slopes = new Float64Array(512);
  for (let i = 0; i < 256; i++) {
    order[i] = order[i + 256] = (next() * 256) | 0;
    const angle = TAU * next();
    slopes[i * 2] = Math.cos(angle);
    slopes[i * 2 + 1] = Math.sin(angle);
  }
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (px, py) => {
    const [cx, cy] = [Math.floor(px), Math.floor(py)];
    const [x, y] = [px - cx, py - cy];
    const corner = (i: number, j: number) => {
      const s = at(order, (at(order, (cx + i) & 255) + cy + j) & 255) * 2;
      return at(slopes, s) * (x - i) + at(slopes, s + 1) * (y - j);
    };
    const [u, v] = [fade(x), fade(y)];
    return lerp(lerp(corner(0, 0), corner(1, 0), u), lerp(corner(0, 1), corner(1, 1), u), v) * 1.5;
  };
}
