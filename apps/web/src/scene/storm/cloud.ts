import {
  type Data3DTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  type Mesh,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGL3DRenderTarget,
  type WebGLRenderTarget,
} from "three";
import { backdrop, type Engine, material, type Pass, pass, type Quality, solid, target, uniform } from "../engine.ts";
import type { Light } from "./light.ts";
import { BACKDROP, BACKDROP_VERTEX, CLOUD, CLOUD_LIGHT, CLOUD_MARCH } from "./shaders.ts";

/** Points of the volume that holds the light inside the cloud. */
const [ACROSS, SLICES] = [64, 40];

type Frames = [next: WebGLRenderTarget, last: WebGLRenderTarget];

/** The turning storm: a real volume of cloud, lit from inside, with the open sky behind it. */
export class Cloud {
  readonly sky: Mesh;
  /** Scenes to compile before the first picture. */
  readonly passes: readonly Pass[];
  private readonly engine: Engine;
  private readonly light: Light;
  private readonly inside;
  private readonly march;
  private readonly show;
  private readonly glow = new WebGL3DRenderTarget(ACROSS, ACROSS, SLICES, {
    type: HalfFloatType,
    depthBuffer: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  });
  private readonly view = new Matrix4();
  /** The picture being drawn, and the one before it. */
  private frames: Frames | null = null;
  private steps = 60;
  private averaged = 1;
  /** Pictures since the history was thrown away. */
  private age = 0;
  private slice = 0;

  constructor(engine: Engine, light: Light, shape: Data3DTexture, noise: Data3DTexture) {
    this.engine = engine;
    this.light = light;
    const volume = {
      shapeMap: uniform(shape),
      noiseMap: uniform(noise),
      turn: uniform(0),
      time: light.time,
    };
    this.inside = pass(CLOUD + CLOUD_LIGHT, { ...volume, slice: uniform(0) });
    this.march = pass(CLOUD + CLOUD_MARCH, {
      ...volume,
      lightMap: uniform(this.glow.texture),
      lastFrame: uniform<Texture | null>(null),
      inverseView: uniform(new Matrix4()),
      lastView: uniform(new Matrix4()),
      eye: light.eye,
      size: uniform(new Vector2()),
      seed: uniform(0),
      steps: uniform(60),
      keep: uniform(0),
      flash: light.flash,
      flashAt: uniform(new Vector4(-20, 140, 40, 1)),
      strength: uniform(new Vector3(0.92, 0.34, 0.32)),
    });
    this.show = {
      cloudMap: uniform<Texture | null>(null),
      cloudSize: uniform(new Vector2()),
      inverseView: this.march.uniforms.inverseView,
      eye: light.eye,
    };
    this.sky = solid(backdrop(), material(BACKDROP_VERTEX, BACKDROP, this.show, { depthWrite: false }), 50);
    this.passes = [this.inside, this.march];
  }

  /** Lightning somewhere inside the storm. */
  strike() {
    const { random } = Math;
    const strength = 0.5 + 0.7 * random();
    this.march.uniforms.flashAt.value.set(-30 + 70 * random(), 125 + 30 * random(), 30 + 34 * random(), strength);
  }

  resize(width: number, height: number, quality: Quality) {
    for (const frame of this.frames ?? []) frame.dispose();
    const [w, h] = [Math.round(width * quality.cloud), Math.round(height * quality.cloud)];
    this.frames = [target(w, h), target(w, h)];
    this.march.uniforms.size.value.set(w, h);
    this.show.cloudSize.value.set(w, h);
    this.steps = quality.steps;
    this.averaged = quality.averaged ?? 1;
    this.age = 0;
  }

  draw() {
    if (!this.frames) return;
    let frames: Frames = this.frames;
    const { camera, time } = this.engine;
    const { march, light } = this;
    const now = march.uniforms;
    now.turn.value = 0.35 + time * 0.0085;
    now.steps.value = this.steps;
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    now.inverseView.value.copy(this.view).invert();
    // The storm turns so slowly that two slices of its light per picture keep up.
    this.brighten(this.age ? 2 : SLICES);
    for (let i = 0; i < this.averaged; i++) {
      const [next, last] = frames;
      if (!this.age) now.lastView.value.copy(this.view);
      now.lastFrame.value = last.texture;
      now.keep.value = Math.min(this.age / (this.age + 1), light.flash.value > 0.02 ? 0.6 : 0.93);
      now.seed.value = this.age % 1024;
      this.engine.draw(march, next);
      now.lastView.value.copy(this.view);
      this.show.cloudMap.value = next.texture;
      frames = [last, next];
      this.age++;
    }
    this.frames = frames;
  }

  /** Works out how much light reaches the inside of the cloud, a few slices at a time. */
  private brighten(count: number) {
    for (let i = 0; i < count; i++) {
      this.inside.uniforms.slice.value = (this.slice + 0.5) / SLICES;
      this.engine.draw(this.inside, this.glow, this.slice);
      this.slice = (this.slice + 1) % SLICES;
    }
  }
}
