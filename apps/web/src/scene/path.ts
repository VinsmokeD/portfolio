import { clamp, lerp, smooth } from "./math.ts";

type Value = number | readonly number[];

/**
 * The camera at stop number `where` of a walk. Between two stops every number is blended, so a page only says what
 * the picture should be at each section.
 */
export function between<S extends { at: number } & { [K in keyof S]: Value }>(stops: readonly S[], where: number): S {
  let i = 0;
  while (i < stops.length - 2 && where > (stops[i + 1]?.at ?? 0)) i++;
  const a = stops[i] as S;
  const b = stops[i + 1] ?? a;
  const t = a === b ? 0 : smooth(a.at, b.at, where);
  const mix = (from: Value, to: Value): Value =>
    typeof from === "number"
      ? lerp(from, to as number, t)
      : from.map((v, k) => lerp(v, (to as readonly number[])[k] ?? v, t));
  return Object.fromEntries(Object.entries<Value>(a).map(([k, v]) => [k, mix(v, b[k as keyof S])])) as S;
}

/** Which stop belongs to which scroll position, in page order. */
export type Track = [scroll: number, stop: number][];

/** Keeps the scroll positions in order when sections are shorter than the screen. */
export function track(points: Track): Track {
  let last = Number.NEGATIVE_INFINITY;
  return points.map(([y, stop]) => {
    last = Math.max(y, last + 1);
    return [last, stop];
  });
}

/** The stop for a scroll position. With `jump` the camera changes place without travelling. */
export function along(points: Track, y: number, jump: boolean): number {
  let i = 0;
  while (i < points.length - 2 && y > (points[i + 1]?.[0] ?? 0)) i++;
  const [from, a] = points[i] ?? [0, 0];
  const [to, b] = points[i + 1] ?? [from + 1, a];
  const t = clamp((y - from) / (to - from));
  return lerp(a, b, jump ? Number(t > 0.5) : t);
}
