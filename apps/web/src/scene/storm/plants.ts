/** Poppies, modelled petal by petal. */
import { BufferGeometry, Euler, Float32BufferAttribute, Vector3 } from "three";
import { gauss, random, TAU } from "../math.ts";

type Point = [x: number, y: number, z: number];

/** Four-cornered faces between points, and where each point sits on the part (across, along). */
interface Shape {
  points: Point[];
  faces: [number, number, number, number][];
  spots: [number, number][];
}

/** What a piece of a flower is made of. The shader paints each kind its own way. */
const GREEN = 0;
const PETAL = 1;
const STAMEN = 2;

/** Joins shapes into one model. */
class Model {
  private readonly points: number[] = [];
  private readonly spots: number[] = [];
  private readonly kinds: number[] = [];
  private readonly index: number[] = [];

  add({ points, faces, spots }: Shape, kind: number): this {
    const base = this.points.length / 3;
    this.points.push(...points.flat());
    this.spots.push(...spots.flat());
    for (const _ of points) this.kinds.push(kind);
    for (const [a, b, c, d] of faces) this.index.push(base + a, base + b, base + c, base + a, base + c, base + d);
    return this;
  }

  done(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.points, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(this.spots, 2));
    geometry.setAttribute("part", new Float32BufferAttribute(this.kinds, 1));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

interface PetalForm {
  length: number;
  width: number;
  /** How strongly it curls from side to side, and how far it leans out. */
  cup: number;
  open: number;
  /** Which way it points. */
  angle: number;
  ruffle: number;
  /** Points across and along. */
  detail: readonly [number, number];
}

function petal(next: () => number, form: PetalForm): Shape {
  const { length, width, cup, open, angle, ruffle } = form;
  const [across, along] = form.detail;
  const shape: Shape = { points: [], faces: [], spots: [] };
  const [slow, fast] = [5 + 3 * next(), 11 + 5 * next()];
  const [p1, p2, p3] = [TAU * next(), TAU * next(), TAU * next()];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < across; i++) {
      const v = j / (along - 1);
      const u = (i / (across - 1)) * 2 - 1;
      const half = width * (0.1 + 0.9 * Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.5) ** 0.8) * (1 - 0.1 * v ** 6);
      const reach = length * (v - 0.16 * v * u * u * v + 0.022 * ruffle * Math.sin(slow * u + p1) * v ** 5);
      const lean = open * v ** 0.8;
      const curl = cup * (1 - 0.35 * v);
      const bow = (u * half * curl) / width;
      const x = (Math.sin(bow) * width) / curl;
      const wave =
        ruffle * v ** 3 * (0.055 * Math.sin(slow * u * 1.3 + p2) + 0.03 * Math.sin(fast * u + p3 + v * 5)) * length;
      const y = reach * Math.sin(lean * 0.5 + 0.12) - (((1 - Math.cos(bow)) * width) / curl) * 0.9 + wave;
      const z = reach * Math.cos(lean * 0.62) + wave * 0.35;
      shape.points.push([c * x - s * y, s * x + c * y, z]);
      shape.spots.push([u * 0.5 + 0.5, v]);
      if (i < across - 1 && j < along - 1) {
        const a = j * across + i;
        shape.faces.push([a, a + 1, a + across + 1, a + across]);
      }
    }
  }
  return shape;
}

/** A round tube along a path. */
function tube(path: readonly Point[], radius: (t: number) => number, sides: number): Shape {
  const shape: Shape = { points: [], faces: [], spots: [] };
  const [a, b, t, up] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(0.31, 0.77, 0.55)];
  const last = path.length - 1;
  path.forEach((p, i) => {
    const [ahead, behind] = [path[Math.min(i + 1, last)] ?? p, path[Math.max(i - 1, 0)] ?? p];
    t.set(ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]).normalize();
    a.crossVectors(t, up).normalize();
    b.crossVectors(t, a);
    const r = radius(i / last);
    for (let k = 0; k < sides; k++) {
      const [c, s] = [Math.cos((TAU * k) / sides) * r, Math.sin((TAU * k) / sides) * r];
      shape.points.push([p[0] + a.x * c + b.x * s, p[1] + a.y * c + b.y * s, p[2] + a.z * c + b.z * s]);
      shape.spots.push([k / sides, i / last]);
      const [here, beside] = [i * sides + k, i * sides + ((k + 1) % sides)];
      if (i < last) shape.faces.push([here, beside, beside + sides, here + sides]);
    }
  });
  return shape;
}

/** A ball, stretched upwards by `tall`. */
function ball(centre: Point, radius: number, tall: number, sides: number, rows: number): Shape {
  const shape: Shape = { points: [], faces: [], spots: [] };
  for (let j = 0; j <= rows; j++) {
    const [ring, height] = [Math.sin((Math.PI * j) / rows) * radius, Math.cos((Math.PI * j) / rows) * radius * tall];
    for (let i = 0; i < sides; i++) {
      const angle = (TAU * i) / sides;
      shape.points.push([centre[0] + ring * Math.cos(angle), centre[1] + ring * Math.sin(angle), centre[2] + height]);
      shape.spots.push([i / sides, j / rows]);
      const [here, beside] = [j * sides + i, j * sides + ((i + 1) % sides)];
      if (j < rows) shape.faces.push([here, here + sides, beside + sides, beside]);
    }
  }
  return shape;
}

/** How finely a flower is modelled: 0 for the close-up, 3 for the far field. */
export type Detail = 0 | 1 | 2 | 3;
const PER_DETAIL = {
  stalk: [16, 9, 4, 2],
  sides: [7, 4, 3, 3],
  petal: [
    [19, 16],
    [8, 7],
    [4, 4],
    [3, 3],
  ],
  bud: [
    [12, 9],
    [8, 6],
    [5, 4],
    [4, 3],
  ],
} as const;

/** One poppy, open or still a nodding bud, standing on the origin. */
export function poppy(seed: number, detail: Detail, bud: boolean): { geometry: BufferGeometry; height: number } {
  const next = random(seed);
  const height = 0.36 + 0.24 * next();
  const [leanX, leanY] = [gauss(next) * 0.05, gauss(next) * 0.05];
  const [bend, way] = [0.01 + 0.05 * next(), TAU * next()];
  const steps = PER_DETAIL.stalk[detail];
  const stalk: Point[] = Array.from({ length: steps }, (_, i) => {
    const t = i / (steps - 1);
    const out = bend * Math.sin(t * 3);
    return [leanX * t + out * Math.cos(way), leanY * t + out * Math.sin(way), height * t];
  });
  const top = stalk[steps - 1] as Point;
  if (bud) {
    for (let i = 1; i < 6; i++) {
      const angle = (i / 5) * 2.7;
      const out = 0.022 * (1 - Math.cos(angle));
      stalk.push([top[0] + out * Math.cos(way), top[1] + out * Math.sin(way), height + 0.022 * Math.sin(angle)]);
    }
  }
  const model = new Model().add(
    tube(stalk, (t) => 0.0019 * (1.25 - 0.5 * t), PER_DETAIL.sides[detail]),
    GREEN,
  );
  if (bud) {
    const [x, y, z] = stalk.at(-1) as Point;
    const [sides, rows] = PER_DETAIL.bud[detail];
    model.add(ball([x, y, z - 0.012], 0.0085, 1.7, sides, rows), GREEN);
    return { geometry: model.done(), height };
  }

  const open = 0.75 + 0.7 * next();
  const length = 0.036 + 0.012 * next();
  const tilt = new Euler(gauss(next) * 0.28, gauss(next) * 0.28, 0);
  const v = new Vector3();
  const place = (shape: Shape): Shape => ({
    ...shape,
    points: shape.points.map((p) => {
      v.fromArray(p).applyEuler(tilt);
      return [v.x + top[0], v.y + top[1], v.z + top[2]];
    }),
  });
  for (let k = 0; k < 4; k++) {
    const inner = k % 2 === 1;
    const angle = (k * Math.PI) / 2 + gauss(next) * 0.12;
    const form: PetalForm = {
      length: length * (inner ? 0.93 : 1),
      width: length * (inner ? 0.72 : 0.8),
      cup: 1.25,
      open: open * (inner ? 0.86 : 1),
      angle,
      ruffle: 0.8 + 0.7 * next(),
      detail: PER_DETAIL.petal[detail],
    };
    model.add(place(petal(next, form)), PETAL);
  }
  if (detail < 2) model.add(place(ball([0, 0, 0.008], 0.0054, 1.25, detail ? 6 : 14, detail ? 4 : 9)), GREEN);
  if (detail === 0) {
    for (let i = 0; i < 34; i++) {
      const angle = TAU * next();
      const [out, z] = [0.008 + 0.006 * next(), 0.008 + 0.006 * next()];
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const tip: Point = [out * c, out * s, z];
      model.add(place(tube([[0.003 * c, 0.003 * s, 0.003], tip], () => 0.0003, 3)), STAMEN);
      model.add(place(ball(tip, 0.0012, 1.4, 6, 4)), STAMEN);
    }
  }
  return { geometry: model.done(), height };
}

/** One petal on its own, to be carried by the wind. */
export function loosePetal(): BufferGeometry {
  const form = { length: 0.04, width: 0.03, cup: 1.25, open: 1.3, angle: 0, ruffle: 1.4, detail: [8, 7] } as const;
  const shape = petal(random(5), form);
  return new Model().add({ ...shape, points: shape.points.map(([x, y, z]) => [x, y, z - 0.02]) }, PETAL).done();
}
