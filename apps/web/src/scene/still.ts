/**
 * Draws one still picture of a world. scripts/render-stills.mjs bundles this file and runs it in a headless browser; the
 * site never loads it.
 */
import type { Quality } from "./engine.ts";
import type { Stop } from "./rope/index.ts";
import type { Place, World } from "./world.ts";

const FINEST: Quality = {
  density: 4,
  pixels: 4e7,
  samples: 4,
  plants: 1,
  shadow: 4096,
  steps: 90,
  // The pictures are drawn at twice their size, and a cloud has no edges that need it.
  cloud: 0.3,
  averaged: 12,
};

/** The rope looks the same again after this many metres. */
const PATTERN = 5.6;
/** The piece of rope between two columns, seen from far away through a long lens, so that its two ends fit together. */
const PIECE: Partial<Stop> = {
  along: 0,
  span: PATTERN * 0.62,
  laid: 20,
  pos: [0, -50, 0],
  aim: [0, 0, 0],
  roll: -90,
  fov: (360 / Math.PI) * Math.atan(PATTERN / 2 / 50),
  focus: 50,
  blur: 0,
  far: 0,
  glow: [0.5, 0.5, 0],
  lamps: [90, 90, 100],
  fill: 0.7,
  sun: [0.34, -0.9, 0.08],
};

const theRope = async (place: Place, bright: boolean) => {
  const { ACROSS, rope } = await import("./rope/index.ts");
  return rope(place, bright, place.stop === undefined ? { ...ACROSS, ...PIECE } : undefined);
};
const WORLDS = {
  storm: async (place: Place) => (await import("./storm/index.ts")).storm(place),
  day: async (place: Place) => (await import("./day/index.ts")).day(place),
  rope: (place: Place) => theRope(place, false),
  "rope-day": (place: Place) => theRope(place, true),
};

/** Without a stop it draws the piece of rope that repeats between the columns of a project page. */
export async function draw(name: keyof typeof WORLDS, stop?: number, quality: Partial<Quality> = {}): Promise<string> {
  const canvas = document.querySelector("canvas");
  if (!canvas) throw new Error("no canvas");
  // The street has one wall for each project on the page. Without words, nothing is painted on them.
  if (!document.querySelector(".job")) {
    for (let i = 0; i < 5; i++)
      document.body.append(Object.assign(document.createElement("article"), { className: "job" }));
  }
  const world: World = await WORLDS[name]({
    canvas,
    stop,
    quality: { ...FINEST, ...quality },
    signal: new AbortController().signal,
    shown: () => {},
    failed: () => {},
  });
  world.layout();
  await world.compile();
  world.engine.snapshot(12);
  world.engine.snapshot(12.02);
  const picture = canvas.toDataURL("image/png");
  world.engine.dispose();
  return picture;
}
