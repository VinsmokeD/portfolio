import { clamp, lerp, MOON, mix3, scale, smooth, type Vec3 } from "./math.ts";
import type { Light, View } from "./renderer.ts";

const dark: Light = { pos: [0, 10, 40], color: [0, 0, 0], size: 1, reach: 10 };
const none: View["run"] = { pos: [0, -50, 0], color: [0, 0, 0], glow: 0 };

/** Moonlight from behind, a warm lamp in the room, and the last light of the day on a clean sea horizon. */
const NIGHT: Omit<View, "eye" | "target" | "fov" | "shift"> = {
  lights: [
    { pos: MOON, color: [3.3, 5.0, 7.6], size: 0.36, reach: 0 },
    { pos: [15, 9, 14], color: [7.6, 4.9, 2.6], size: 0.5, reach: 12 },
  ],
  skyLow: [0.03, 0.42, 0.7],
  skyMid: [0.004, 0.135, 0.52],
  skyHigh: [0.001, 0.017, 0.14],
  skyFall: 4.2,
  sunGlow: [0.86, 0.94, 1.02],
  sunHaze: 0.13,
  dusk: [1.05, 0.66, 0.36],
  ambient: [0.004, 0.008, 0.018],
  bounce: [0.05, 0.05, 0.06],
  fill: [0.3, 0.22, 0.15],
  fillDir: [0.35, 0.35, 0.87],
  wall: 1,
  through: 0,
  density: 0.0005,
  exposure: 1,
  bloom: 0.04,
  run: none,
};

const BLACK: Vec3 = [0, 0, 0];
const ROOM = {
  ...NIGHT,
  skyLow: BLACK,
  skyMid: BLACK,
  skyHigh: BLACK,
  sunGlow: BLACK,
  dusk: BLACK,
  sunHaze: 0,
  wall: 0,
};

export type ViewName = "hero" | "split" | "maze" | "floor";

/**
 * The four places the camera stands. `a` is width over height: a phone gets its own framing, not a crop.
 */
export function viewFor(name: ViewName, a: number): View {
  const tall = a < 0.9;
  switch (name) {
    case "hero":
      return tall
        ? {
            ...NIGHT,
            eye: [7.5, 3.6, 34],
            target: [0.4, 7.2, 0],
            fov: a < 0.6 ? 1.2 : 1.0,
            shift: [0, a < 0.6 ? -0.5 : -0.34],
          }
        : { ...NIGHT, eye: [10, 2.5, 19.5], target: [-1.3, 7.2, 0], fov: 0.9, shift: [Math.min(0.5, 0.29 * a), 0] };
    case "split":
      // End on: the screen is one post down the middle. Red light comes through it one way, blue the other.
      return {
        ...ROOM,
        eye: tall ? [-33, 21, 0] : [-24, 15, 0],
        target: tall ? [-4, 0, 0] : [-3, 2, 0],
        fov: tall ? 0.95 : 0.9,
        shift: [0, 0],
        through: 1,
        lights: [
          { pos: [-2, 24, 17], color: [15, 1.6, 0.8], size: 0.3, reach: 16 },
          { pos: [-2, 24, -17], color: [0.9, 4.2, 15], size: 0.3, reach: 16 },
        ],
        ambient: [0.004, 0.006, 0.012],
        bounce: [0.02, 0.02, 0.03],
        fill: [0.62, 0.5, 0.4],
        fillDir: [-0.8, 0.6, 0],
        density: 0.0015,
      };
    case "maze":
      return {
        ...NIGHT,
        skyLow: [0.02, 0.31, 0.52],
        skyMid: [0.003, 0.1, 0.39],
        skyHigh: [0.001, 0.014, 0.115],
        dusk: [0.85, 0.52, 0.28],
        lights: [NIGHT.lights[0], { pos: [7, 13, 18], color: [5.4, 3.8, 2.3], size: 0.5, reach: 14 }],
        // The lens is shifted, not tilted, so the maze stays square while the horizon sits low.
        eye: tall ? [0, 2.6, 30] : [1, 2.6, 24],
        target: tall ? [0, 2.6, 0] : [1, 2.6, 0],
        fov: tall ? (a < 0.6 ? 1.06 : 0.86) : 0.8,
        shift: tall ? [0, -0.12] : [Math.min(0.42, 0.24 * a), -0.55],
        fill: [0.34, 0.27, 0.2],
        fillDir: [-0.3, 0.5, 0.81],
      };
    case "floor":
      // Over the top of the screen: its shadow lies on the stone, and the M reads the right way up.
      return {
        ...ROOM,
        through: 1,
        lights: [{ pos: [0, 60, 40], color: [8.4, 6.7, 4.8], size: 0.5, reach: 90 }, dark],
        eye: tall ? [0, 40, -5] : [0, 27, -3],
        target: tall ? [0, 0, -9] : [0, 0, -8.5],
        fov: tall ? 0.8 : 0.76,
        shift: tall ? [0, -0.3] : [Math.min(0.42, 0.25 * a), 0],
        ambient: [0.004, 0.008, 0.018],
        fill: [0.3, 0.25, 0.2],
        fillDir: [0, 0.8, 0.6],
        density: 0.0006,
      };
  }
}

const mixLight = (a: Light, b: Light, t: number): Light => ({
  // Lamps never slide from one place to another: the old ones go down, then the new ones come up.
  ...(t < 0.5 ? a : b),
  color: scale(t < 0.5 ? a.color : b.color, t < 0.5 ? 1 - smooth(t * 2.2) : smooth(t * 2.2 - 1.2)),
});

/** The camera and the light part of the way from one view to the next. */
export function between(a: View, b: View, t: number): View {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const s = smooth(t);
  const n = (x: number, y: number) => lerp(x, y, s);
  const v = (x: Vec3, y: Vec3) => mix3(x, y, s);
  // The sky goes out ahead of the camera, so the floor never takes on its color from above.
  const sky = (x: Vec3, y: Vec3) => mix3(x, y, smooth(clamp(t * 1.9)));
  return {
    eye: v(a.eye, b.eye),
    target: v(a.target, b.target),
    fov: n(a.fov, b.fov),
    shift: [n(a.shift[0], b.shift[0]), n(a.shift[1], b.shift[1])],
    lights: [mixLight(a.lights[0], b.lights[0], t), mixLight(a.lights[1], b.lights[1], t)],
    skyLow: sky(a.skyLow, b.skyLow),
    skyMid: sky(a.skyMid, b.skyMid),
    skyHigh: sky(a.skyHigh, b.skyHigh),
    skyFall: n(a.skyFall, b.skyFall),
    sunGlow: sky(a.sunGlow, b.sunGlow),
    dusk: sky(a.dusk, b.dusk),
    sunHaze: n(a.sunHaze, b.sunHaze),
    ambient: v(a.ambient, b.ambient),
    bounce: v(a.bounce, b.bounce),
    fill: v(a.fill, b.fill),
    fillDir: v(a.fillDir, b.fillDir),
    wall: n(a.wall, b.wall),
    through: t < 0.5 ? a.through : b.through,
    density: n(a.density, b.density),
    exposure: n(a.exposure, b.exposure),
    bloom: n(a.bloom, b.bloom),
    run: t < 0.5 ? a.run : b.run,
  };
}
