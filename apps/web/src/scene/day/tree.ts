/** One real model of a citrus tree, planted several times. */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Euler,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import type { Columns } from "../assets.ts";
import { at, clamp, random, TAU, type Vec3 } from "../math.ts";

/** Points stored along each branch. */
const JOINTS = 8;

/** Where every leaf or fruit is: place and size, turn, and how open the sky is above and around it. */
interface Places {
  place: Float32Array;
  pose: Float32Array;
  traits: Float32Array;
}

/** `chance` gives each one a number that varies its colour. The order is mixed, so that any first part is a fair share. */
function places(file: Columns, count: number, chance: () => number): Places {
  const [x, y, z] = [0, 1, 2].map(() => file.numbers(count, 1 / 2000)) as [Float32Array, Float32Array, Float32Array];
  const [a, b, c] = [0, 1, 2].map(() => file.small(count)) as [Int8Array, Int8Array, Int8Array];
  const [size, above, around] = [0, 1, 2].map(() => file.small(count)) as [Int8Array, Int8Array, Int8Array];
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(chance() * (i + 1));
    [order[i], order[j]] = [at(order, j), at(order, i)];
  }
  const out: Places = {
    place: new Float32Array(count * 4),
    pose: new Float32Array(count * 4),
    traits: new Float32Array(count * 3),
  };
  order.forEach((from, i) => {
    const [qa, qb, qc] = [at(a, from) / 127, at(b, from) / 127, at(c, from) / 127];
    // Sizes and light are stored as bytes without a sign.
    out.place.set([at(x, from), at(y, from), at(z, from), (at(size, from) & 255) / 180], i * 4);
    out.pose.set([qa, qb, qc, Math.sqrt(Math.max(0, 1 - qa * qa - qb * qb - qc * qc))], i * 4);
    out.traits.set([(at(above, from) & 63) / 63.75, (at(around, from) & 63) / 63.75, chance()], i * 3);
  });
  return out;
}

function planted(geometry: InstancedBufferGeometry, { place, pose, traits }: Places): InstancedBufferGeometry {
  geometry.setAttribute("place", new InstancedBufferAttribute(place, 4));
  geometry.setAttribute("pose", new InstancedBufferAttribute(pose, 4));
  geometry.setAttribute("traits", new InstancedBufferAttribute(traits, 3));
  geometry.instanceCount = traits.length / 3;
  return geometry;
}

/** A point of a leaf nine centimetres long: a short stalk, a pointed tip, a soft fold and slightly wavy edges. */
function onLeaf(across: number, along: number): Vector3 {
  const t = clamp((along - 0.05) / 0.95);
  const half = 0.0205 * Math.max(0, Math.sin(Math.PI * t ** 0.84)) ** 0.88 + 0.0009;
  const fold = (Math.sqrt(across * across + 0.05) - 0.22) * 0.0095 * Math.sin(Math.PI * t);
  const wave = 0.0022 * across * across * Math.sin(along * 15 + across * 2.4);
  return new Vector3(across * half, along * 0.092, fold - 0.021 * along * along + wave);
}

function leaf(rows: readonly number[], columns: number): InstancedBufferGeometry {
  const [points, normals, spots, index]: number[][] = [[], [], [], []];
  rows.forEach((along, j) => {
    for (let i = 0; i < columns; i++) {
      const across = (i / (columns - 1)) * 2 - 1;
      const point = onLeaf(across, along);
      const right = onLeaf(across + 0.02, along).sub(point);
      const ahead = onLeaf(across, along + 0.01).sub(point);
      points?.push(...point);
      normals?.push(...right.cross(ahead).normalize());
      spots?.push(i / (columns - 1), along);
      const a = j * columns + i;
      if (i < columns - 1 && j < rows.length - 1)
        index?.push(a, a + 1, a + columns + 1, a, a + columns + 1, a + columns);
    }
  });
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points ?? [], 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals ?? [], 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(spots ?? [], 2));
  geometry.setIndex(index ?? []);
  return geometry;
}

function ball(sides: number, rows: number): InstancedBufferGeometry {
  const { index, attributes } = new SphereGeometry(0.04, sides, rows);
  const geometry = new InstancedBufferGeometry();
  geometry.index = index;
  if (attributes.position) geometry.setAttribute("position", attributes.position);
  return geometry;
}

/** Trunk and branches: round tubes along smooth curves. */
function wood(file: Columns, count: number): BufferGeometry {
  const [x, y, z] = [0, 1, 2].map(() => file.numbers(count, 1 / 4000)) as [Float32Array, Float32Array, Float32Array];
  const thick = file.numbers(count, 1 / 20000);
  const points: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const [across, beside, out] = [new Vector3(), new Vector3(), new Vector3()];
  for (let start = 0; start < count; start += JOINTS) {
    const joints = Array.from(
      { length: JOINTS },
      (_, i) => new Vector3(at(x, start + i), at(y, start + i), at(z, start + i)),
    );
    const curve = new CatmullRomCurve3(joints, false, "catmullrom", 0.5);
    const base = at(thick, start);
    const steps = base > 0.012 ? 26 : 8;
    const sides = base > 0.03 ? 18 : base > 0.012 ? 9 : 5;
    const first = points.length / 3;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const middle = curve.getPoint(t);
      const along = curve.getTangent(t);
      const joint = Math.min(Math.floor(t * (JOINTS - 1)), JOINTS - 2);
      const part = t * (JOINTS - 1) - joint;
      const radius = at(thick, start + joint) * (1 - part) + at(thick, start + joint + 1) * part;
      across.set(0.31, 0.77, 0.55).cross(along).normalize();
      beside.crossVectors(along, across);
      for (let k = 0; k < sides; k++) {
        const angle = (TAU * k) / sides;
        out.copy(across).multiplyScalar(Math.cos(angle)).addScaledVector(beside, Math.sin(angle));
        normals.push(...out);
        points.push(...out.multiplyScalar(radius).add(middle));
        const [a, b] = [first + (i - 1) * sides + k, first + (i - 1) * sides + ((k + 1) % sides)];
        if (i) index.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Outline of the pot, from the middle of its foot up over the rim and down to the soil: radius and height. */
const POT = [
  [0.001, 0],
  [0.19, 0],
  [0.207, 0.004],
  [0.216, 0.016],
  [0.235, 0.1],
  [0.262, 0.19],
  [0.285, 0.28],
  [0.303, 0.36],
  [0.315, 0.42],
  [0.318, 0.448],
  [0.324, 0.458],
  [0.338, 0.46],
  [0.348, 0.468],
  [0.352, 0.485],
  [0.348, 0.502],
  [0.338, 0.511],
  [0.322, 0.512],
  [0.31, 0.506],
  [0.303, 0.494],
  [0.297, 0.45],
  [0.294, 0.43],
  [0.001, 0.4341],
] as const;

export interface Tree {
  /** Leaves for a tree across the street, for one right in front of the camera, and for shadows. */
  leaves: readonly [usual: InstancedBufferGeometry, close: InstancedBufferGeometry, shade: InstancedBufferGeometry];
  fruit: readonly [usual: InstancedBufferGeometry, shade: InstancedBufferGeometry];
  wood: BufferGeometry;
  pot: BufferGeometry;
  /** Draws this share of the leaves. */
  thin: (share: number) => void;
}

export function tree(file: Columns): Tree {
  const [leafCount = 0, fruitCount = 0, jointCount = 0] = file.counts(3);
  const foliage = places(file, leafCount, random(9));
  const oranges = places(file, fruitCount, random(9));
  const leaves = [
    planted(leaf([0, 0.09, 0.2, 0.38, 0.58, 0.78, 0.92, 1], 5), foliage),
    planted(leaf([0, 0.05, 0.09, 0.15, 0.23, 0.33, 0.44, 0.56, 0.68, 0.79, 0.88, 0.95, 1], 9), foliage),
    planted(leaf([0, 0.2, 0.6, 1], 3), foliage),
  ] as const;
  const pot = new LatheGeometry(
    POT.map(([radius, height]) => new Vector2(radius, height)),
    96,
  ).rotateX(Math.PI / 2);
  return {
    leaves,
    fruit: [planted(ball(36, 24), oranges), planted(ball(12, 8), oranges)],
    wood: wood(file, jointCount),
    pot,
    thin(share) {
      for (const geometry of leaves) geometry.instanceCount = Math.round(leafCount * Math.max(0.6, share));
    },
  };
}

/** Fruit that has fallen on the paving, at x and y with a size. */
export function fallen(spots: readonly Vec3[]): InstancedBufferGeometry {
  const next = random(3);
  const turn = new Quaternion();
  const [place, pose, traits]: number[][] = [[], [], []];
  for (const [x, y, size] of spots) {
    turn.setFromEuler(new Euler(next() * 1.2 + 0.4, next() * 6, next() * 6));
    place?.push(x, y, 0.038 * size, size);
    pose?.push(...turn);
    traits?.push(0.8, 0.8, next());
  }
  return planted(ball(36, 24), {
    place: new Float32Array(place ?? []),
    pose: new Float32Array(pose ?? []),
    traits: new Float32Array(traits ?? []),
  });
}
