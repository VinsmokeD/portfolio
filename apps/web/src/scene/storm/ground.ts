import { BufferGeometry, Float32BufferAttribute, type Mesh } from "three";
import { solid } from "../engine.ts";
import { clamp, lerp, smooth, TAU } from "../math.ts";
import { type Light, paint } from "./light.ts";
import { GROUND, GROUND_VERTEX } from "./shaders.ts";

/** Where the person stands, straight ahead of the first camera. */
export const PERSON = 9;

/** Height of the ground in metres. The same formula as HILL in shaders.ts. */
export function hill(x: number, y: number): number {
  const mound = Math.hypot(x, (y - PERSON) * 0.8) / 3.2;
  const near = 0.1 * Math.sin(x * 0.35 + 1) * Math.sin(y * 0.22 + 0.4) * clamp(y / 6);
  const far = 0.35 * Math.sin(x * 0.045 + 0.8) * Math.sin(y * 0.05) * clamp(y / 30);
  return 0.2 * Math.exp(-(mound ** 2)) + near + far;
}

/** Rings of points that get further apart with distance, out to a flat horizon. */
export function ground(light: Light): Mesh {
  const [around, rings] = [320, 190];
  const points: number[] = [];
  const index: number[] = [];
  for (let j = 0; j < rings; j++) {
    const radius = j ? 0.06 * 1.0525 ** j : 0;
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * TAU;
      const [x, y] = [Math.cos(angle) * radius, 3 + Math.sin(angle) * radius];
      points.push(x, y, lerp(hill(x, y), 0, smooth(260, 700, radius)));
      if (j === rings - 1) continue;
      const [a, b] = [j * around + i, j * around + ((i + 1) % around)];
      index.push(a, b + around, b, a, a + around, b + around);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return solid(geometry, paint(light, GROUND_VERTEX, GROUND), 40);
}
