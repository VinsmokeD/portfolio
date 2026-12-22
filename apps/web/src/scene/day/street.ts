import { bars, letter, SIZE, type Wall } from "@allabadi/range/maze";
import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Object3D,
  RawShaderMaterial,
  type Scene,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { solid, uniform } from "../engine.ts";
import { random, type Vec3 } from "../math.ts";
import { type Light, MOST_CONTACTS, paint, shade } from "./light.ts";
import {
  BRANCH,
  BRANCH_VERTEX,
  FRUIT,
  FRUIT_VERTEX,
  JOINT,
  JOINT_VERTEX,
  LEAF,
  LEAF_VERTEX,
  POT,
  POT_VERTEX,
  SLAB,
  SLAB_VERTEX,
  WALL,
  WALL_VERTEX,
  WORDS,
} from "./shaders.ts";
import { fallen, type Tree } from "./tree.ts";
import { letter as lettering, type Words } from "./words.ts";

/** A piece of wall from one x to another. Its front is at y. */
export interface WallPiece {
  from: number;
  to: number;
  height: number;
  color: Vec3;
  y?: number;
  depth?: number;
}

export interface Planting {
  x: number;
  y: number;
  size: number;
  turn: number;
  potSize: number;
  pot: Vec3;
  fruit: Vec3;
  /** It stands right in front of the camera once, so its leaves need more detail. */
  close?: boolean;
}

interface Planted {
  x: number;
  radius: number;
  group: Group;
  shade: Group;
}

/** A flat piece with four corners. */
export const quad = (corners: readonly number[]) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(corners, 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
};

/** Everything that stands in the street. It is built again when the window changes its shape. */
export class Street {
  private readonly group = new Group();
  private readonly shade = new Group();
  private readonly trees: Planted[] = [];
  private readonly light: Light;
  private readonly tree: Tree;
  private readonly plaster: { plasterMap: { value: Texture } };
  private readonly stone: { stoneMap: { value: Texture } };
  private readonly sharpness: number;
  private contacts = 0;
  /** Materials of the street before this one. They live on for one round, so their shaders are not compiled again. */
  private spent: RawShaderMaterial[] = [];

  constructor(scene: Scene, shadows: Scene, light: Light, tree: Tree, plaster: Texture, stone: Texture) {
    scene.add(this.group);
    shadows.add(this.shade);
    this.light = light;
    this.tree = tree;
    this.plaster = { plasterMap: uniform(plaster) };
    this.stone = { stoneMap: uniform(stone) };
    this.sharpness = plaster.anisotropy;
  }

  clear() {
    const kept = new Set<BufferGeometry>([...this.tree.leaves, ...this.tree.fruit, this.tree.wood, this.tree.pot]);
    for (const material of this.spent) material.dispose();
    this.spent = [];
    const tidy = (object: Object3D) => {
      if (!(object instanceof Mesh)) return;
      if (!kept.has(object.geometry)) object.geometry.dispose();
      if (!(object.material instanceof RawShaderMaterial)) return;
      object.material.uniforms.wordsMap?.value.dispose();
      this.spent.push(object.material);
    };
    for (const group of [this.group, this.shade]) {
      group.traverse(tidy);
      group.clear();
    }
    this.trees.length = 0;
    this.contacts = 0;
    for (const contact of this.light.contacts.value) contact.set(0, 0, 0, 0);
  }

  walls(pieces: readonly WallPiece[]) {
    const { wallColor, wallEdge } = this.light;
    wallEdge.value[0] = -1e6;
    pieces.forEach(({ from, to, height, color, y = 0, depth = 0.42 }, i) => {
      const geometry = new RoundedBoxGeometry(to - from, depth, height + 0.3, 4, 0.035);
      geometry.translate((from + to) / 2, y + depth / 2, (height - 0.3) / 2);
      const own = { ...this.plaster, paint: uniform(new Vector3(...color)) };
      this.group.add(solid(geometry, paint(this.light, WALL_VERTEX, WALL, { own })));
      this.shade.add(solid(geometry, shade(this.light, WALL_VERTEX)));
      wallColor.value[i]?.set(...color, height);
      wallEdge.value[i + 1] = i === pieces.length - 1 ? 1e6 : to;
    });
  }

  /** Paints words on the wall, exactly where the page shows them. `onWall` turns a place on the page into x and z. */
  write(words: Words, onWall: (x: number, y: number) => readonly [number, number], color: Vec3) {
    if (!words.lines.length) return;
    const { picture, box } = lettering(words, this.sharpness);
    const [x0, z1] = onWall(box.left, box.top);
    const [x1, z0] = onWall(box.right, box.bottom);
    const y = -0.003;
    const geometry = quad([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1]);
    geometry.setAttribute("normal", new Float32BufferAttribute([0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], 3));
    geometry.setAttribute("uv", new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    const own = { ...this.plaster, wordsMap: uniform(picture), paint: uniform(new Vector3(...color)) };
    const look = paint(this.light, WALL_VERTEX, WORDS, { own, defines: { WORDS: "" }, bothSides: true });
    Object.assign(look, {
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.group.add(solid(geometry, look, 20));
  }

  /** Rows of stone slabs in front of the walls. */
  pave(from: number, to: number) {
    const next = random(21);
    const [place, tilt]: [number[], number[]] = [[], []];
    const deep = 0.62;
    for (let y = -9.6; y < -0.01; y += deep) {
      let wide = 0;
      for (let x = from + next() * 0.5; x < to; x += wide) {
        wide = 0.62 + 0.62 * next();
        place.push(x + 0.004, y + 0.004, wide - 0.008, deep - 0.008);
        tilt.push((next() - 0.5) * 0.004, next(), (next() - 0.5) * 0.006, (next() - 0.5) * 0.006);
      }
    }
    const slab = quad([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
    const slabs = new InstancedBufferGeometry().copy(slab as InstancedBufferGeometry);
    slabs.setAttribute("place", new InstancedBufferAttribute(new Float32Array(place), 4));
    slabs.setAttribute("tilt", new InstancedBufferAttribute(new Float32Array(tilt), 4));
    slabs.instanceCount = place.length / 4;
    const bed = [from - 5, -10, -0.012, to + 5, -10, -0.012, to + 5, 0.5, -0.012, from - 5, 0.5, -0.012];
    this.group.add(
      solid(slabs, paint(this.light, SLAB_VERTEX, SLAB, { own: this.stone })),
      solid(quad(bed), paint(this.light, JOINT_VERTEX, JOINT)),
    );
  }

  plant({ x, y, size, turn, potSize, pot, fruit, close = false }: Planting) {
    const { tree, light } = this;
    const own = {
      ...this.stone,
      spot: uniform(new Vector4(x, y, 0, size)),
      spin: uniform(new Vector2(Math.cos(turn), Math.sin(turn))),
      fruitColor: uniform(new Vector3(...fruit)),
      potColor: uniform(new Vector3(...pot)),
      potScale: uniform(potSize),
    };
    const group = new Group().add(
      solid(tree.leaves[close ? 1 : 0], paint(light, LEAF_VERTEX, LEAF, { own, bothSides: true })),
      solid(tree.fruit[0], paint(light, FRUIT_VERTEX, FRUIT, { own })),
      solid(tree.wood, paint(light, BRANCH_VERTEX, BRANCH, { own })),
      solid(tree.pot, paint(light, POT_VERTEX, POT, { own, bothSides: true })),
    );
    const shadow = new Group().add(
      solid(tree.leaves[2], shade(light, LEAF_VERTEX, { own })),
      solid(tree.fruit[1], shade(light, FRUIT_VERTEX, { own })),
      solid(tree.wood, shade(light, BRANCH_VERTEX, { own })),
      solid(tree.pot, shade(light, POT_VERTEX, { own })),
    );
    this.group.add(group);
    this.shade.add(shadow);
    this.trees.push({ x, radius: 1.35 * size, group, shade: shadow });
    this.touch(x, y, 0.235 * potSize);
  }

  /** Fruit that fell from the trees. */
  drop(spots: readonly Vec3[], color: Vec3) {
    const geometry = fallen(spots);
    const own = { fruitColor: uniform(new Vector3(...color)) };
    const defines = { FALLEN: "" };
    this.group.add(solid(geometry, paint(this.light, FRUIT_VERTEX, FRUIT, { own, defines })));
    this.shade.add(solid(geometry, shade(this.light, FRUIT_VERTEX, { defines })));
    for (const [x, y, size] of spots) this.touch(x, y, 0.028 * size);
  }

  /**
   * Hangs the logo between the sun and the wall, far outside the picture. Only its shadow is seen, with its middle at
   * (x, z). `mirrored` is for pages that show the street as in a mirror.
   */
  hangLogo(x: number, z: number, cell: number, sun: Vector3, mirrored: boolean) {
    const half = SIZE / 2;
    const side = mirrored ? -1 : 1;
    const parts: BufferGeometry[] = [];
    const bar = (x0: number, y0: number, x1: number, y1: number, thick: number) => {
      const wide = Math.abs(x1 - x0) * cell + thick * 2;
      const high = Math.abs(y1 - y0) * cell + thick * 2;
      const part = new BoxGeometry(wide, 0.02, high);
      parts.push(part.translate(side * ((x0 + x1) / 2 - half) * cell, 0, (half - (y0 + y1) / 2) * cell));
    };
    const build = (walls: readonly Wall[], thick: number) => {
      for (const { dir, x, y } of walls) bar(x, y, dir === "v" ? x : x + 1, dir === "v" ? y + 1 : y, thick);
    };
    build(bars, cell * 0.075);
    build(letter, cell * 0.2);
    const frame = cell * 0.26;
    bar(0, 0, SIZE, 0, frame);
    bar(0, 0, 0, SIZE, frame);
    bar(SIZE, 0, SIZE, SIZE, frame);
    // The way out is a gap in the lower edge.
    bar(0, SIZE, 7, SIZE, frame);
    bar(8, SIZE, SIZE, SIZE, frame);
    const logo = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    const points = logo.getAttribute("position");
    for (let i = 0; i < points.count; i++) {
      const [px, py, pz] = [points.getX(i), points.getY(i), points.getZ(i)];
      // It hangs a little askew, as a real shadow would fall.
      points.setXYZ(i, x + px + side * pz * 0.1 + sun.x * 16, py + sun.y * 16, z + pz + side * px * 0.045 + sun.z * 16);
    }
    this.shade.add(solid(logo, shade(this.light, JOINT_VERTEX)));
  }

  /** Leaves out the trees that are out of view. */
  look(x: number, reach: number) {
    for (const tree of this.trees) {
      const away = Math.abs(tree.x - x) - tree.radius;
      tree.group.visible = away < reach + 0.5;
      tree.shade.visible = away < reach + 3;
    }
  }

  private touch(x: number, y: number, radius: number) {
    if (this.contacts < MOST_CONTACTS) this.light.contacts.value[this.contacts++]?.set(x, y, radius, 0);
  }
}
