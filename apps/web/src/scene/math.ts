/** The few pieces of vector maths the renderer needs. Matrices are column-major, as WebGL expects. */
export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

/** Where the moon hangs in the hero and maze views. */
export const MOON: Vec3 = [-13, 16, -30];

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (t: number) => {
  const x = clamp(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
export const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export interface Camera {
  viewProj: Mat4;
  /** The same view mirrored in the floor (y = 0), for the reflection pass. */
  mirrored: Mat4;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  tanX: number;
  tanY: number;
}

/** A perspective camera. `shift` slides the picture sideways or up (in half-screens) without turning the lens. */
export function camera(
  eye: Vec3,
  target: Vec3,
  fovY: number,
  aspect: number,
  shift: readonly [number, number] = [0, 0],
  near = 0.1,
  far = 400,
): Camera {
  const forward = normalize(sub(target, eye));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const tanY = Math.tan(fovY / 2);
  const tanX = tanY * aspect;
  const project = (flip: 1 | -1): Mat4 => {
    // view rows, with y mirrored about the floor for the reflection
    const r = [right[0], right[1] * flip, right[2]] as Vec3;
    const u = [up[0], up[1] * flip, up[2]] as Vec3;
    const f = [forward[0], forward[1] * flip, forward[2]] as Vec3;
    const d = (v: Vec3) => -(v[0] * eye[0] + v[1] * eye[1] * flip + v[2] * eye[2]);
    const [tr, tu, tf] = [d(r), d(u), d(f)];
    const a = (far + near) / (far - near);
    const b = (-2 * far * near) / (far - near);
    const col = (i: 0 | 1 | 2) => [r[i] / tanX + f[i] * shift[0], u[i] / tanY + f[i] * shift[1], f[i] * a, f[i]];
    return new Float32Array([
      ...col(0),
      ...col(1),
      ...col(2),
      tr / tanX + tf * shift[0],
      tu / tanY + tf * shift[1],
      tf * a + b,
      tf,
    ]);
  };
  return { viewProj: project(1), mirrored: project(-1), right, up, forward, tanX, tanY };
}
