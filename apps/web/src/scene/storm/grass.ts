import {
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type PerspectiveCamera,
  type Scene,
  Vector2,
  Vector3,
} from "three";
import { solid, uniform } from "../engine.ts";
import { lerp, TAU } from "../math.ts";
import { type Light, paint } from "./light.ts";
import { GRASS, GRASS_VERTEX } from "./shaders.ts";

/** Three rings of grass around the camera: fine blades near the eye, fewer and wider ones far away. */
const RINGS = [
  { blades: 70000, span: 7, joints: 7, tall: "0.36", wide: "1.0", nearest: 0.06, farthest: 3.6 },
  { blades: 120000, span: 24, joints: 4, tall: "0.37", wide: "1.25", nearest: 3, farthest: 13 },
  { blades: 110000, span: 100, joints: 2, tall: "0.38", wide: "2.6", nearest: 11, farthest: 60 },
] as const;

/** A flat strip, bent into a blade by the shader. */
export function strip(joints: number): InstancedBufferGeometry {
  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= joints; i++) {
    points.push(-1, i, 0, 1, i, 0);
    const a = i * 2;
    if (i) index.push(a - 2, a - 1, a + 1, a - 2, a + 1, a);
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Grass that is always around the camera. A blade keeps its place in the world while its ring moves along. */
export class Grass {
  private readonly rings;
  private readonly along = new Vector3();

  constructor(scene: Scene, light: Light, next: () => number) {
    this.rings = RINGS.map(({ blades, span, joints, tall, wide, nearest, farthest }) => {
      const geometry = strip(joints);
      const place = Float32Array.from({ length: blades * 4 }, (_, i) => (i % 4 === 2 ? TAU : 1) * next());
      const form = Float32Array.from({ length: blades * 2 }, next);
      geometry.setAttribute("seed", new InstancedBufferAttribute(place, 4));
      geometry.setAttribute("seed2", new InstancedBufferAttribute(form, 2));
      const own = {
        span: uniform(span),
        nearest: uniform(nearest),
        farthest: uniform(farthest),
        joints: uniform(joints),
        origin: uniform(new Vector2()),
        forward: uniform(new Vector3()),
      };
      scene.add(solid(geometry, paint(light, GRASS_VERTEX, GRASS, own, { TALL: tall, WIDE: wide }), 10));
      return { geometry, blades, span, own };
    });
  }

  /** Draws this share of the blades. */
  thin(share: number) {
    for (const { geometry, blades } of this.rings) geometry.instanceCount = Math.round(blades * lerp(share, 1, 0.15));
  }

  follow(camera: PerspectiveCamera) {
    camera.getWorldDirection(this.along);
    const flat = Math.hypot(this.along.x, this.along.y) || 1;
    const [fx, fy] = [this.along.x / flat, this.along.y / flat];
    const side = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const edge = Math.cos(Math.min(1.5, side + 0.12));
    for (const { span, own } of this.rings) {
      own.origin.value.set(
        camera.position.x + fx * span * 0.42 - span / 2,
        camera.position.y + fy * span * 0.42 - span / 2,
      );
      own.forward.value.set(fx, fy, edge);
    }
  }
}
