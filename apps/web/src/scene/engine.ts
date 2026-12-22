import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  DepthTexture,
  GLSL3,
  HalfFloatType,
  type IUniform,
  LessEqualCompare,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NearestFilter,
  type Object3D,
  PerspectiveCamera,
  RawShaderMaterial,
  type RenderTarget,
  type RenderTargetOptions,
  Scene,
  type ShaderMaterialParameters,
  type Texture,
  UnsignedIntType,
  Vector2,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { Backlog } from "./backlog.ts";
import { clamp } from "./math.ts";
import { BLUR, develop, GROW, MEASURE, PASS, SCREEN, SHRINK, SOFTEN } from "./shaders.ts";
import { pulse, saves, Tuner } from "./tuner.ts";

export type Uniforms = Record<string, IUniform>;
export const uniform = <T>(value: T): IUniform<T> => ({ value });

/** A material made of our own shaders. */
export const material = (vertex: string, fragment: string, uniforms: Uniforms, more: ShaderMaterialParameters = {}) =>
  new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, ...more });

/** A mesh that is always drawn: every world decides itself what is in view. */
export function solid(geometry: BufferGeometry, look: RawShaderMaterial, order = 0): Mesh {
  const mesh = new Mesh(geometry, look);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/** One triangle that covers the screen, for skies and rooms. */
export const backdrop = () =>
  new BufferGeometry().setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
  );

export const target = (width: number, height: number, more: RenderTargetOptions = {}) =>
  new WebGLRenderTarget(width, height, {
    type: HalfFloatType,
    depthBuffer: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: false,
    ...more,
  });

/** A shadow map that the graphics card can compare and smooth in one step. */
export function shadowTarget(size: number): WebGLRenderTarget & { depthTexture: DepthTexture } {
  const depthTexture = new DepthTexture(size, size, UnsignedIntType);
  depthTexture.compareFunction = LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
  return Object.assign(new WebGLRenderTarget(size, size, { depthTexture }), { depthTexture });
}

const EYE = new Camera();

/** A full-screen shader. */
export interface Pass<U extends Uniforms = Uniforms> {
  scene: Scene;
  uniforms: U;
}
export function pass<U extends Uniforms>(fragment: string, uniforms: U): Pass<U> {
  const scene = new Scene();
  const look = material(SCREEN, PASS + fragment, uniforms, { depthTest: false, depthWrite: false });
  scene.add(solid(backdrop(), look));
  return { scene, uniforms };
}

/** How much work goes into one picture. */
export interface Quality {
  /** Most pixels per CSS pixel along one side, and most pixels in all. */
  density: number;
  pixels: number;
  samples: number;
  /** Share of the plants, leaves and grass that is drawn. */
  plants: number;
  shadow: number;
  /** Steps through the cloud, and the share of the picture's size it is drawn at. */
  steps: number;
  cloud: number;
  /** Cloud pictures averaged into one. Only for still pictures, which have no earlier ones to lean on. */
  averaged?: number;
}

/** Best first. The engine moves along this list while it runs. */
export const LEVELS: readonly [Quality, ...Quality[]] = [
  { density: 2, pixels: 6e6, samples: 4, plants: 1, shadow: 4096, steps: 72, cloud: 0.6 },
  { density: 1.5, pixels: 4.2e6, samples: 4, plants: 1, shadow: 2048, steps: 60, cloud: 0.5 },
  { density: 1.15, pixels: 2.6e6, samples: 4, plants: 0.7, shadow: 2048, steps: 48, cloud: 0.45 },
  { density: 0.9, pixels: 1.7e6, samples: 4, plants: 0.45, shadow: 1024, steps: 36, cloud: 0.4 },
  { density: 0.7, pixels: 1e6, samples: 2, plants: 0.28, shadow: 1024, steps: 28, cloud: 0.35 },
];

/** Small enough for a processor to draw. Only the browser tests use it, with ?scene=on. */
const DRAFT: Quality = {
  density: 0.25,
  pixels: 6e4,
  samples: 0,
  plants: 0.05,
  shadow: 256,
  steps: 10,
  cloud: 0.4,
};

/** The film camera: what a world changes from frame to frame. */
export interface Look {
  contrast: number;
  saturation: number;
  exposure: number;
  bloom: number;
  /** Metres to the sharp plane. */
  focus: number;
  /** Largest blur in front of the focus and far behind it, as a share of the picture's height. */
  blur: number;
  far: number;
  /** A sheet of colour between the world and the words, 0 to 1. */
  veil: number;
  veilColor: readonly [number, number, number];
  vignette: number;
}

export type Failure = "slow" | "lost";

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  look: Look;
  /** `agx` is a film curve for dark worlds, `neutral` keeps bright colours clean. */
  curve: "agx" | "neutral";
  /** GLSL for `vec3 finish(vec3 c, vec2 u)`, run on the finished light before the tone curve. */
  finish?: string;
  finishUniforms?: Uniforms;
  /** Always draws at this quality. Without it the engine finds the right level itself. */
  quality?: Quality | "draft" | undefined;
  resize: (quality: Quality, engine: Engine) => void;
  /** Moves the camera and the world. Runs once per picture. */
  update: (engine: Engine, seconds: number) => void;
  /** Draws what the picture needs first, such as shadow maps. */
  prepare: (engine: Engine) => void;
  /** The first good picture is on the canvas. */
  shown?: () => void;
  /** This device cannot keep up, or the graphics card took the canvas away. */
  failed?: (why: Failure) => void;
}

/** Draws a world like a film camera: real light values, real depth, lens blur, glow, and a tone curve at the end. */
export class Engine {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(37, 1, 0.05, 6000);
  readonly renderer: WebGLRenderer;
  readonly look: Look;
  /** Seconds this world has been moving. It stands still for visitors who want less motion. */
  time = 0;
  /** Where the mouse is, eased, from -1 to 1. */
  readonly mouse = new Vector2();
  /** The scroll position, eased. */
  scroll = 0;
  width = 0;
  height = 0;
  /** Set by the pause button of the page. */
  paused = false;

  private readonly options: EngineOptions;
  private readonly fixed: Quality | undefined;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly listeners = new AbortController();
  /** Pages that read from right to left show the world as in a mirror. */
  private readonly across = document.documentElement.dir === "rtl" ? -1 : 1;
  private readonly pointer = new Vector2();
  private readonly tuner: Tuner;
  private readonly backlog: Backlog;
  private frames = 0;
  private until = 0;
  private last = 0;
  /** When the browser last asked for a picture, and for how long the graphics card has had no room for one. */
  private turn = 0;
  private waited = 0;
  private request = 0;
  private running = false;
  /** The canvas no longer fits its size or quality. */
  private stale = true;

  private picture: WebGLRenderTarget | null = null;
  private half: [WebGLRenderTarget, WebGLRenderTarget] | null = null;
  private glow: [down: WebGLRenderTarget, up: WebGLRenderTarget][] = [];

  private readonly measure = pass(MEASURE, {
    image: uniform<Texture | null>(null),
    depthMap: uniform<Texture | null>(null),
    texel: uniform(new Vector2()),
    lens: uniform(new Vector4()),
    farBlur: uniform(0),
  });
  private readonly blur = pass(BLUR, {
    image: uniform<Texture | null>(null),
    texel: uniform(new Vector2()),
    reach: uniform(10),
  });
  private readonly soften = pass(SOFTEN, { image: uniform<Texture | null>(null), texel: uniform(new Vector2()) });
  private readonly shrink = pass(SHRINK, {
    image: uniform<Texture | null>(null),
    texel: uniform(new Vector2()),
    threshold: uniform(0),
  });
  private readonly grow = pass(GROW, {
    image: uniform<Texture | null>(null),
    below: uniform<Texture | null>(null),
    texel: uniform(new Vector2()),
  });
  private readonly develop;

  /** Throws when this device has no graphics card that can do it. */
  constructor(options: EngineOptions) {
    this.options = options;
    this.fixed = options.quality === "draft" ? DRAFT : options.quality;
    this.look = { ...options.look };
    const { canvas } = options;
    const context = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (!context) throw new Error("no WebGL 2");
    const names = context.getExtension("WEBGL_debug_renderer_info");
    const card = names ? String(context.getParameter(names.UNMASKED_RENDERER_WEBGL)) : "";
    if (!context.getExtension("EXT_color_buffer_float") && !context.getExtension("EXT_color_buffer_half_float")) {
      throw new Error("no light values");
    }
    this.backlog = new Backlog(context);
    this.renderer = new WebGLRenderer({ canvas, context, antialias: false });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.camera.up.set(0, 0, 1);
    const small = matchMedia("(pointer: coarse)").matches;
    const builtIn = /intel|iris|uhd/i.test(card) && !/arc/i.test(card);
    this.tuner = new Tuner(small ? 3 : builtIn ? 2 : 1, LEVELS.length - 1);
    this.develop = pass(develop(options.curve, options.finish ?? "vec3 finish(vec3 c, vec2 u) { return c; }"), {
      image: uniform<Texture | null>(null),
      blurred: uniform<Texture | null>(null),
      glow: uniform<Texture | null>(null),
      texel: uniform(new Vector2()),
      grading: uniform(new Vector4()),
      veil: uniform(new Vector4()),
      vignette: uniform(0),
      seed: uniform(0),
      aspect: uniform(1),
      ...options.finishUniforms,
    });
    canvas.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault();
        this.fail("lost");
      },
      { signal: this.listeners.signal },
    );
  }

  /** True while the visitor wants no motion: the camera then changes place without travelling. */
  get still(): boolean {
    return this.paused || this.calm.matches;
  }

  /** Compiles every shader in the background, so the page never freezes, and finds out how often the browser draws. */
  async compile(...more: readonly (readonly [scene: Object3D, camera?: Camera])[]): Promise<void> {
    const passes = [this.measure, this.blur, this.soften, this.shrink, this.grow, this.develop];
    const scenes = [[this.scene, this.camera] as const, ...more, ...passes.map((p) => [p.scene] as const)];
    const beat = this.fixed ? 0 : pulse();
    await Promise.all(scenes.map(([scene, camera]) => this.renderer.compileAsync(scene, camera ?? EYE)));
    this.tuner.saving = saves(await beat);
  }

  /** Runs a full-screen shader. `layer` picks one slice of a volume. */
  draw(what: Pass, where: RenderTarget | null, layer = 0) {
    this.renderer.setRenderTarget(where as WebGLRenderTarget | null, layer);
    this.renderer.render(what.scene, EYE);
  }

  /** Fits everything to the canvas and the quality level, right before the next picture. */
  private size() {
    const { canvas } = this.options;
    const quality = this.fixed ?? LEVELS[this.tuner.level] ?? LEVELS[0];
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const wanted = Math.min(devicePixelRatio || 1, quality.density);
    const scale = Math.min(wanted, Math.sqrt(quality.pixels / (clientWidth * clientHeight)));
    const width = Math.max(2, Math.round(clientWidth * scale));
    const height = Math.max(2, Math.round(clientHeight * scale));
    this.stale = false;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.release();
    const depthTexture = new DepthTexture(width, height, UnsignedIntType);
    depthTexture.minFilter = depthTexture.magFilter = NearestFilter;
    this.picture = target(width, height, { samples: quality.samples, depthBuffer: true, depthTexture });
    let [w, h] = [Math.ceil(width / 2), Math.ceil(height / 2)];
    this.half = [target(w, h), target(w, h)];
    this.glow = Array.from({ length: 6 }, () => {
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      return [target(w, h), target(w, h)];
    });
    this.camera.aspect = width / height;
    this.options.resize(quality, this);
    this.camera.updateProjectionMatrix();
  }

  /** One picture as it is after some seconds. Only for still pictures. */
  snapshot(seconds: number) {
    this.time = seconds;
    this.options.update(this, 0);
    this.render();
  }

  private render() {
    if (this.stale) this.size();
    const { renderer, look, camera, picture, half, glow } = this;
    if (!picture || !half) return;
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    this.options.prepare(this);
    renderer.setRenderTarget(picture);
    renderer.clear(true, true, false);
    renderer.render(this.scene, camera);

    const [first, second] = half;
    const texel = { x: 1 / first.width, y: 1 / first.height };
    const measure = this.measure.uniforms;
    measure.image.value = picture.texture;
    measure.depthMap.value = picture.depthTexture;
    measure.texel.value.set(1 / this.width, 1 / this.height);
    measure.lens.value.set(look.focus, look.blur, camera.near, camera.far);
    measure.farBlur.value = look.far;
    this.draw(this.measure, first);
    const blur = this.blur.uniforms;
    blur.image.value = first.texture;
    blur.texel.value.copy(texel);
    blur.reach.value = Math.max(1.5, look.blur * 1.6 * first.height, look.far * first.height);
    this.draw(this.blur, second);
    const soften = this.soften.uniforms;
    soften.image.value = second.texture;
    soften.texel.value.copy(texel);
    this.draw(this.soften, first);

    // Glow: ever smaller copies of the brightest light, added back up.
    let source = first;
    let threshold = 0.9;
    for (const [down] of glow) {
      const shrink = this.shrink.uniforms;
      shrink.image.value = source.texture;
      shrink.texel.value.set(1 / source.width, 1 / source.height);
      shrink.threshold.value = threshold;
      threshold = 0;
      this.draw(this.shrink, down);
      source = down;
    }
    for (const [down, up] of glow.slice(0, -1).reverse()) {
      const grow = this.grow.uniforms;
      grow.image.value = source.texture;
      grow.below.value = down.texture;
      grow.texel.value.set(1 / source.width, 1 / source.height);
      this.draw(this.grow, up);
      source = up;
    }

    const end = this.develop.uniforms;
    end.image.value = picture.texture;
    end.blurred.value = first.texture;
    end.glow.value = source.texture;
    end.texel.value.set(1 / this.width, 1 / this.height);
    end.grading.value.set(look.contrast, look.saturation, look.exposure, look.bloom);
    end.veil.value.set(...look.veilColor, look.veil);
    end.vignette.value = look.vignette;
    end.seed.value = (this.frames % 64) * 5.588;
    end.aspect.value = this.width / this.height;
    this.draw(this.develop, null);
    this.frames++;
  }

  start() {
    const { signal } = this.listeners;
    this.running = true;
    this.scroll = scrollY;
    const resized = () => {
      this.stale = true;
      this.wake();
    };
    // The window may change its density, and the page may change the size of the canvas.
    addEventListener("resize", resized, { signal });
    const watch = new ResizeObserver(resized);
    watch.observe(this.options.canvas);
    signal.addEventListener("abort", () => watch.disconnect());
    addEventListener("scroll", () => this.wake(), { passive: true, signal });
    document.addEventListener("visibilitychange", () => this.wake(), { signal });
    this.calm.addEventListener("change", () => this.wake(), { signal });
    addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "mouse" || this.still) return;
        const x = (event.clientX / innerWidth) * 2 - 1;
        this.pointer.set(x * this.across, (event.clientY / innerHeight) * 2 - 1);
        this.wake();
      },
      { passive: true, signal },
    );
    this.wake();
  }

  /** Something changed: draw again. A world that stands still needs some pictures until its grain has settled. */
  wake() {
    this.until = this.frames + 20;
    if (this.request || !this.running) return;
    this.last = performance.now();
    this.request = requestAnimationFrame(this.tick);
  }

  /**
   * Stops for good and gives the graphics memory back. Letting go of a card that is still drawing freezes the page, so
   * this first waits for the last pictures, but not much longer than five seconds.
   */
  async dispose(): Promise<void> {
    if (this.listeners.signal.aborted) return;
    this.listeners.abort();
    this.stop();
    this.release();
    this.renderer.dispose();
    for (let tries = 0; this.backlog.size && tries < 300; tries++) await new Promise((next) => setTimeout(next, 16));
    this.renderer.forceContextLoss();
  }

  private stop() {
    this.running = false;
    cancelAnimationFrame(this.request);
    this.request = 0;
  }

  private fail(why: Failure) {
    this.stop();
    this.options.failed?.(why);
  }

  private readonly tick = (now: number) => {
    this.request = 0;
    // One long turn means that the page was asleep.
    const turn = Math.min(now - this.turn, 100);
    this.turn = now;
    if (this.backlog.full) {
      this.waited += turn;
      // A card that finishes nothing for ten seconds is stuck.
      if (this.waited > 10_000 && !this.fixed) this.fail("slow");
      else this.request = requestAnimationFrame(this.tick);
      return;
    }
    this.waited = 0;
    const passed = (now - this.last) / 1000;
    const seconds = clamp(passed, 0, 0.1);
    this.last = now;
    if (!this.still) this.time += seconds;
    this.scroll += (scrollY - this.scroll) * (this.still ? 1 : 1 - Math.exp(-seconds * 7));
    this.mouse.lerp(this.pointer, (1 - Math.exp(-seconds * 5)) * 0.6);
    this.options.update(this, seconds);
    this.render();
    this.backlog.add();
    if (this.frames === 2) this.options.shown?.();
    if (!this.fixed) this.tune(passed * 1000);
    const travelling = Math.abs(scrollY - this.scroll) > 0.3;
    const wanted = !this.still || this.frames < this.until || travelling;
    if (this.running && !document.hidden && wanted) this.request = requestAnimationFrame(this.tick);
  };

  private tune(milliseconds: number) {
    const answer = this.tuner.add(milliseconds);
    if (answer === "changed") this.stale = true;
    if (answer === "too slow") this.fail("slow");
  }

  private release() {
    for (const t of [this.picture, ...(this.half ?? []), ...this.glow.flat()]) {
      t?.depthTexture?.dispose();
      t?.dispose();
    }
  }
}
