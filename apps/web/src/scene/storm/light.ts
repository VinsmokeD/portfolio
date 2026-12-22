import { DoubleSide, Matrix4, type RawShaderMaterial, type Texture, Vector3 } from "three";
import { material, type Uniforms, uniform } from "../engine.ts";
import { at, clamp, type Vec3 } from "../math.ts";
import { DEPTH } from "../shaders.ts";
import { LIGHT, VERTEX } from "./shaders.ts";

/** Colour of the sky from straight down to straight up. The same sky as SKY in shaders.ts. */
const SKY: readonly { z: number; color: Vec3 }[] = [
  { z: -1, color: [0.004, 0.006, 0.01] },
  { z: -0.012, color: [0.02, 0.026, 0.03] },
  { z: 0, color: [1, 0.9, 0.8] },
  { z: 0.016, color: [0.88, 0.86, 0.82] },
  { z: 0.05, color: [0.4, 0.6, 0.67] },
  { z: 0.11, color: [0.085, 0.27, 0.39] },
  { z: 0.22, color: [0.018, 0.09, 0.18] },
  { z: 0.44, color: [0.006, 0.028, 0.075] },
  { z: 1, color: [0.002, 0.012, 0.04] },
];

/**
 * Soft light from the whole sky and the glowing storm, summed up as nine numbers per colour (spherical harmonics, after
 * Ramamoorthi and Hanrahan, 2001). skylight() in shaders.ts reads them.
 */
function skylight(strength: number): Vector3[] {
  const sums = Array.from({ length: 9 }, () => new Vector3());
  // How strongly each number counts for a matt surface.
  const weights = [0.282095, 0.325735, 0.325735, 0.325735, 0.273137, 0.273137, 0.078848, 0.273137, 0.136569];
  const samples = 4000;
  const c = new Vector3();
  const above = new Vector3();
  let band = 0;
  for (let i = 0; i < samples; i++) {
    const z = (2 * (i + 0.5)) / samples - 1;
    const r = Math.sqrt(1 - z * z);
    const [x, y] = [r * Math.cos(i * 2.399963), r * Math.sin(i * 2.399963)];
    while (band < SKY.length - 2 && z > (SKY[band + 1]?.z ?? 1)) band++;
    const [low, high] = [SKY[band], SKY[band + 1]];
    if (!low || !high) break;
    c.set(...low.color).lerp(above.set(...high.color), clamp((z - low.z) / (high.z - low.z)));
    // The storm side of the sky is brighter, and its heart glows.
    const glow = y > 0 ? 1.9 * Math.exp(-((x + 0.12) ** 2) / 0.1 - (z - 0.24) ** 2 / 0.03) : 0;
    c.multiplyScalar(0.15 + 1.1 * ((y + 1) / 2) ** 2.2);
    c.set(c.x + glow * 0.86, c.y + glow * 0.94, c.z + glow);
    const shares = [
      0.282095,
      0.488603 * y,
      0.488603 * z,
      0.488603 * x,
      1.092548 * x * y,
      1.092548 * y * z,
      0.315392 * (3 * z * z - 1),
      1.092548 * x * z,
      0.546274 * (x * x - y * y),
    ];
    sums.forEach((sum, j) => {
      sum.addScaledVector(c, (at(shares, j) * at(weights, j) * strength * 4 * Math.PI) / samples);
    });
  }
  return sums;
}

const towards = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize();
const colour = (r: number, g: number, b: number, strength: number) => new Vector3(r, g, b).multiplyScalar(strength);

/** What every shader in the field knows about light, wind and the eye. */
export const light = () => ({
  /** The glowing heart of the storm. It throws the shadows. */
  keyDir: uniform(towards(-9, 30, 13)),
  keyColor: uniform(colour(0.86, 0.94, 1, 1.2)),
  /** Low sun on the left, cool sky on the right, and a little light from behind the camera. */
  warmDir: uniform(towards(-34, 35, 7)),
  warmColor: uniform(colour(1, 0.78, 0.6, 1.5)),
  coolDir: uniform(towards(34, 39, 9)),
  coolColor: uniform(colour(0.7, 0.87, 1, 1.15)),
  fillDir: uniform(towards(2, -11, 7)),
  fillColor: uniform(colour(0.45, 0.62, 0.95, 0.1)),
  ambient: uniform(skylight(0.38)),
  shadowMap: uniform<Texture | null>(null),
  shadowMatrix: uniform(new Matrix4()),
  eye: uniform(new Vector3()),
  time: uniform(0),
  /** Strength of the lightning, 0 to 1. */
  flash: uniform(0),
  /** Size of one pixel, one metre away. */
  pixel: uniform(0.001),
});
export type Light = ReturnType<typeof light>;

/** A material for something that stands in the field. */
export const paint = (
  light: Light,
  vertex: string,
  fragment: string,
  own: Uniforms = {},
  defines: Record<string, string> = {},
): RawShaderMaterial =>
  material(VERTEX + vertex, LIGHT + fragment, { ...light, ...own }, { side: DoubleSide, defines });

/** The same shape, drawn into the shadow map. */
export const shade = (light: Light, vertex: string, own: Uniforms = {}): RawShaderMaterial =>
  material(VERTEX + vertex, DEPTH, { ...light, ...own }, { side: DoubleSide, defines: { SHADOW: "" } });
