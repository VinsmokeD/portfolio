import {
  BufferAttribute,
  BufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Matrix4,
  type Scene,
} from "three";
import type { Columns } from "../assets.ts";
import { solid } from "../engine.ts";
import { at } from "../math.ts";
import { strip } from "./grass.ts";
import { hill, PERSON } from "./ground.ts";
import { type Light, paint, shade } from "./light.ts";
import { HAIR, HAIR_VERTEX, PERSON_VERTEX, PERSON as SKIN } from "./shaders.ts";

const MILLIMETRES = 1 / 4000;
/** Points along one hair. */
const JOINTS = 5;

/** Unpacks a direction that was folded onto a square (octahedral mapping). */
function directions(u: Int8Array, v: Int8Array): Int8Array {
  const out = new Int8Array(u.length * 3);
  u.forEach((_, i) => {
    let [x, y] = [at(u, i) / 127, at(v, i) / 127];
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * Math.sign(x || 1), (1 - Math.abs(x)) * Math.sign(y || 1)];
    const long = Math.hypot(x, y, z) / 127;
    out.set([Math.round(x / long), Math.round(y / long), Math.round(z / long)], i * 3);
  });
  return out;
}

/** Puts columns of numbers side by side: x, y, z, x, y, z and so on. */
function zip(columns: readonly Float32Array[]): Float32Array {
  const wide = columns.length;
  const out = new Float32Array((columns[0]?.length ?? 0) * wide);
  columns.forEach((column, c) => {
    column.forEach((value, i) => {
      out[i * wide + c] = value;
    });
  });
  return out;
}

function body(file: Columns, points: number, corners: number): BufferGeometry {
  const place = zip([0, 1, 2].map(() => file.numbers(points, MILLIMETRES)));
  const facing = directions(file.small(points), file.small(points));
  // Stored in 64 steps to make the file smaller.
  const open = Uint8Array.from(file.small(points), (v) => (v & 63) * 4);
  const part = file.raw(points);
  // A corner is stored as how long ago its point was new. Zero means the next new point.
  let seen = 0;
  const index = Uint32Array.from(file.words(corners), (code) => (code ? seen - code : seen++));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(place, 3));
  geometry.setAttribute("normal", new BufferAttribute(facing, 3, true));
  geometry.setAttribute("ao", new BufferAttribute(open, 1, true));
  geometry.setAttribute("part", new BufferAttribute(part, 1));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

/** Every hair is a strip through five points. Each point is stored as the step from the one before it. */
function hair(file: Columns, strands: number) {
  const columns: Float32Array[] = [];
  for (let c = 0; c < JOINTS * 3; c++) {
    const column = file.numbers(strands, MILLIMETRES);
    const before = columns[c - 3];
    columns.push(before ? column.map((step, i) => step + at(before, i)) : column);
  }
  const points = new InstancedInterleavedBuffer(zip(columns), JOINTS * 3);
  const geometry = strip(JOINTS - 1);
  for (let k = 0; k < JOINTS; k++) {
    geometry.setAttribute(`p${k}`, new InterleavedBufferAttribute(points, 3, k * 3));
  }
  geometry.instanceCount = strands;
  return geometry;
}

/** The person who watches the storm. The body is the free MakeHuman base mesh; coat and hair are ours. */
export function person(scene: Scene, shadows: Scene, light: Light, file: Columns) {
  const [points = 0, corners = 0, strands = 0] = file.counts(3);
  const place = new Matrix4().makeRotationZ((174 * Math.PI) / 180).setPosition(0, PERSON, hill(0, PERSON) - 0.04);
  const skin = body(file, points, corners);
  const strandsOfHair = hair(file, strands);
  for (const [where, mesh] of [
    [scene, solid(skin, paint(light, PERSON_VERTEX, SKIN))],
    [scene, solid(strandsOfHair, paint(light, HAIR_VERTEX, HAIR))],
    [shadows, solid(skin, shade(light, PERSON_VERTEX))],
    [shadows, solid(strandsOfHair, shade(light, HAIR_VERTEX))],
  ] as const) {
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(place);
    where.add(mesh);
  }
}
