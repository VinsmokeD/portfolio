import { DoubleSide, FrontSide, Matrix4, type RawShaderMaterial, type Texture, Vector3, Vector4 } from "three";
import { material, type Uniforms, uniform } from "../engine.ts";
import type { Vec3 } from "../math.ts";
import { DEPTH } from "../shaders.ts";
import { SUN, VERTEX } from "./shaders.ts";

/** What the shaders have room for. */
export const MOST_WALLS = 9;
export const MOST_CONTACTS = 16;

/** A colour of the page as the light values the shaders work with. */
export function linear(hex: string): Vec3 {
  const channel = (from: number) => {
    const v = Number.parseInt(hex.slice(from, from + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return [channel(1), channel(3), channel(5)];
}

/** Where the sun stands, in degrees: around from +x, and up. */
export function sunAt(around: number, up: number, out = new Vector3()): Vector3 {
  const [a, b] = [(around * Math.PI) / 180, (up * Math.PI) / 180];
  return out.set(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b));
}

/** What every shader in the street knows about light and the walls. */
export const light = () => ({
  eye: uniform(new Vector3()),
  time: uniform(0),
  sunDir: uniform(new Vector3()),
  sunColor: uniform(new Vector3()),
  /** 0 at noon, 1 at sunset. */
  dusk: uniform(0),
  /** Colour and height of each wall, and where one ends and the next begins. */
  wallColor: uniform(Array.from({ length: MOST_WALLS }, () => new Vector4())),
  wallEdge: uniform(new Array<number>(MOST_WALLS + 1).fill(1e6)),
  shadowMap: uniform<Texture | null>(null),
  shadowMatrix: uniform(new Matrix4()),
  /** Keeps shadow edges equally soft, however much of the street is in view. */
  softness: uniform(1),
  /** Things that stand on the paving: x, y and radius. The ground is darker around them. */
  contacts: uniform(Array.from({ length: MOST_CONTACTS }, () => new Vector4())),
});
export type Light = ReturnType<typeof light>;

interface More {
  own?: Uniforms;
  defines?: Record<string, string>;
  bothSides?: boolean;
}

/** A material for something in the street. */
export const paint = (
  light: Light,
  vertex: string,
  fragment: string,
  { own = {}, defines = {}, bothSides = false }: More = {},
): RawShaderMaterial =>
  material(
    VERTEX + vertex,
    SUN + fragment,
    { ...light, ...own },
    { side: bothSides ? DoubleSide : FrontSide, defines },
  );

/** The same shape, drawn into the shadow map. */
export const shade = (light: Light, vertex: string, { own = {}, defines = {} }: More = {}): RawShaderMaterial =>
  material(VERTEX + vertex, DEPTH, { ...light, ...own }, { side: DoubleSide, defines: { ...defines, SHADOW: "" } });
