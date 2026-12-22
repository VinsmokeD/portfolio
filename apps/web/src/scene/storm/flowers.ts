import {
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  type PerspectiveCamera,
  type Scene,
  Vector3,
} from "three";
import { solid, uniform } from "../engine.ts";
import { at, clamp, drifts, gauss, lerp, random, TAU, type Vec3 } from "../math.ts";
import { hill, PERSON } from "./ground.ts";
import { type Light, paint, shade } from "./light.ts";
import { type Detail, poppy } from "./plants.ts";
import { FLOWER, FLOWER_VERTEX } from "./shaders.ts";

/** Numbers per flower: its place and size, then its turn, two tilts and a number that varies its colour. */
const STRIDE = 8;
const MODELS = 8;
/** Up to which distance each level of detail is used, and how many flowers it can hold. */
const DETAILS: readonly { detail: Detail; reach: number; most: number }[] = [
  { detail: 0, reach: 1.7, most: 240 },
  { detail: 1, reach: 7.5, most: 2600 },
  { detail: 2, reach: 26, most: 9000 },
  { detail: 3, reach: Number.POSITIVE_INFINITY, most: 14000 },
];
/** Flowers this near to the camera throw shadows. */
const SHADED = 7;

const seed = (model: number) => 20 + model * 7;

/** A flower set by hand in front of a camera, so the close view is composed and not left to chance. */
export interface Posed {
  model: number;
  /** Metres from the camera to the middle of the flower. */
  ahead: number;
  right: number;
  up: number;
  size: number;
  tilt: readonly [number, number];
  turn: number;
}

export interface Field {
  /** Where the camera walks. Nothing grows right on its path. */
  walk: readonly Vec3[];
  /** Round places that stay free: x, y and radius. */
  clearings: readonly Vec3[];
  close: { pos: Vec3; aim: Vec3; flowers: readonly Posed[] };
}

/** Places for all flowers of the field. */
function sow(field: Field, next: () => number): Float32Array {
  const spots: number[] = [];
  const drift = drifts(19);

  const fromPath = (x: number, y: number) => {
    let nearest = Number.POSITIVE_INFINITY;
    field.walk.slice(0, -1).forEach(([ax, ay], i) => {
      const [bx, by] = field.walk[i + 1] ?? [ax, ay];
      const [dx, dy] = [bx - ax, by - ay];
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-6));
      nearest = Math.min(nearest, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    });
    return nearest;
  };
  const free = (x: number, y: number) => {
    if (Math.hypot(x, y - PERSON) < 0.26) return false;
    // A gap that lets the first camera see the person from head to feet.
    if (y < PERSON && y > -0.5 && Math.abs(x) < 0.1 + (0.27 * Math.max(y, 0)) / PERSON) return false;
    if (field.clearings.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r)) return false;
    return fromPath(x, y) > 0.34;
  };

  /** A point in a ring around (0, y). A lower `crowd` puts more of them near its inner edge. */
  const ring = (from: number, to: number, crowd: number, y: number, half: number) => {
    const reach = (from ** crowd + next() * (to ** crowd - from ** crowd)) ** (1 / crowd);
    const angle = Math.PI / 2 + (next() * 2 - 1) * half;
    return [Math.cos(angle) * reach, y + Math.sin(angle) * reach] as const;
  };
  /** Flowers grow in drifts, not evenly. */
  const scatter = (count: number, bias: number, place: () => readonly [number, number]) => {
    let grown = 0;
    for (let tries = count * 20; grown < count && tries > 0; tries--) {
      const [x, y] = place();
      const dense = drift(x * 0.33, y * 0.22) + 0.5 * drift(x * 1.1 + 9, y * 0.8);
      if (dense < lerp(-0.38, 0.3, next()) + bias || !free(x, y)) continue;
      const size = 0.8 + 0.45 * next();
      const turn = TAU * next();
      spots.push(x, y, hill(x, y) - 0.01, size, turn, gauss(next) * 0.12, 0.06 + gauss(next) * 0.12, next());
      grown++;
    }
  };
  scatter(4200, -0.02, () => ring(0.8, 24, 0.95, 0.2, 1.4));
  scatter(1500, -0.05, () => ring(0.5, 9, 1.5, 6, Math.PI));
  scatter(13500, -0.06, () => ring(14, 170, 0.45, 0, 1));

  const { pos, aim, flowers } = field.close;
  const [dx, dy] = [aim[0] - pos[0], aim[1] - pos[1]];
  const away = Math.hypot(dx, dy);
  const [fx, fy] = [dx / away, dy / away];
  const eye = hill(pos[0], pos[1]) + pos[2];
  for (const { model, ahead, right, up, size, tilt, turn } of flowers) {
    // The model follows from the place in the list, so fill up with flowers that no one sees.
    while ((spots.length / STRIDE) % MODELS !== model) spots.push(0, 0, -99, 0, 0, 0, 0, 0);
    const [a, b] = tilt;
    const height = size * poppyHeight(model);
    spots.push(
      pos[0] + fx * ahead + fy * right - height * Math.sin(b),
      pos[1] + fy * ahead - fx * right + height * Math.sin(a) * Math.cos(b),
      eye + up - height * Math.cos(a) * Math.cos(b),
      size,
      turn,
      a,
      b,
      next(),
    );
  }
  return new Float32Array(spots);
}

const poppyHeight = (model: number) => 0.36 + 0.24 * random(seed(model))();

/** Flowers that share one model. */
class Bunch {
  readonly geometry = new InstancedBufferGeometry();
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly most: number;
  private count = 0;

  constructor(model: ReturnType<typeof poppy>["geometry"], most: number) {
    this.most = most;
    this.geometry.index = model.index;
    for (const [name, attribute] of Object.entries(model.attributes)) this.geometry.setAttribute(name, attribute);
    this.buffer = new InstancedInterleavedBuffer(new Float32Array(most * STRIDE), STRIDE);
    this.buffer.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute("place", new InterleavedBufferAttribute(this.buffer, 4, 0));
    this.geometry.setAttribute("pose", new InterleavedBufferAttribute(this.buffer, 4, 4));
    this.geometry.instanceCount = 0;
  }

  clear() {
    this.count = 0;
  }

  add(spots: Float32Array, i: number) {
    if (this.count === this.most) return;
    this.buffer.array.set(spots.subarray(i * STRIDE, (i + 1) * STRIDE), this.count * STRIDE);
    this.count++;
  }

  send() {
    this.geometry.instanceCount = this.count;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * STRIDE);
    this.buffer.needsUpdate = true;
  }
}

/** The poppies. Each one is drawn with a model as fine as its distance needs. */
export class Flowers {
  /** Share of the far flowers that is drawn. */
  share = 1;
  private readonly spots: Float32Array;
  private readonly bunches: Bunch[][];
  private readonly shades: Bunch[];
  private readonly seenFrom = new Vector3(Number.POSITIVE_INFINITY, 0, 0);
  private readonly seenAlong = new Vector3();
  private readonly along = new Vector3();

  constructor(scene: Scene, shadows: Scene, light: Light, field: Field, next: () => number) {
    this.spots = sow(field, next);
    this.shades = [];
    this.bunches = DETAILS.map(({ detail, most }) =>
      Array.from({ length: MODELS }, (_, model) => {
        const { geometry, height } = poppy(seed(model), detail, model === MODELS - 1);
        const own = { tall: uniform(height) };
        const bunch = new Bunch(geometry, Math.ceil(most / MODELS));
        scene.add(solid(bunch.geometry, paint(light, FLOWER_VERTEX, FLOWER, own)));
        if (detail === 1) {
          const dark = new Bunch(geometry, Math.ceil(most / MODELS));
          shadows.add(solid(dark.geometry, shade(light, FLOWER_VERTEX, own)));
          this.shades.push(dark);
        }
        return bunch;
      }),
    );
  }

  /** Forgets the last view, so the next sort() counts. */
  reset(share: number) {
    this.share = share;
    this.seenFrom.setX(Number.POSITIVE_INFINITY);
  }

  /** Picks the flowers in view and a level of detail for each. */
  sort(camera: PerspectiveCamera) {
    const { spots, along, bunches, shades } = this;
    const from = camera.position;
    camera.getWorldDirection(along);
    if (this.seenFrom.distanceTo(from) < 0.04 && this.seenAlong.dot(along) > 0.9998) return;
    this.seenFrom.copy(from);
    this.seenAlong.copy(along);
    const all = [...bunches.flat(), ...shades];
    for (const bunch of all) bunch.clear();
    const corner = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect));
    const edge = Math.cos(Math.min(1.5, corner + 0.05));
    const fine = 0.6 + 0.4 * this.share;
    for (let i = 0; i < spots.length / STRIDE; i++) {
      const x = at(spots, i * STRIDE) - from.x;
      const y = at(spots, i * STRIDE + 1) - from.y;
      const z = at(spots, i * STRIDE + 2) + 0.4 - from.z;
      const distance = Math.hypot(x, y, z);
      const model = i % MODELS;
      if (distance < SHADED) shades[model]?.add(spots, i);
      if (x * along.x + y * along.y + z * along.z < edge * distance - 0.7) continue;
      if (distance > 12 && (i % 97) / 97 > this.share) continue;
      const level = DETAILS.findIndex(({ reach }) => distance < reach * fine);
      bunches[level]?.[model]?.add(spots, i);
    }
    for (const bunch of all) bunch.send();
  }
}
