import { bead, beam, build, type Mesh, STRIDE, spindle } from "./lattice.ts";
import { type Camera, camera, MOON, type Vec3 } from "./math.ts";
import {
  airFrag,
  cloudFrag,
  downFrag,
  finalFrag,
  maskFrag,
  noiseFrag,
  roomFrag,
  screenVert,
  softFrag,
  upFrag,
  woodFrag,
  woodVert,
} from "./shaders.ts";

type GL = WebGL2RenderingContext;

export interface Light {
  pos: Vec3;
  color: Vec3;
  /** Radius of the light itself: bigger means softer shadows. */
  size: number;
  /** Distance at which it has faded to about a third. 0 = the sun, never fades. */
  reach: number;
}

/** Everything the picture depends on. The director fills it in; the renderer only draws it. */
export interface View {
  eye: Vec3;
  target: Vec3;
  /** Vertical field of view in radians. */
  fov: number;
  /** Slides the picture, in half-screens. */
  shift: [number, number];
  lights: [Light, Light];
  skyLow: Vec3;
  skyMid: Vec3;
  skyHigh: Vec3;
  skyFall: number;
  sunGlow: Vec3;
  /** The last warm light on the horizon. */
  dusk: Vec3;
  sunHaze: number;
  ambient: Vec3;
  bounce: Vec3;
  fill: Vec3;
  fillDir: Vec3;
  wall: number;
  /** 1 = the lamps only light what lies beyond the screen. */
  through: number;
  density: number;
  exposure: number;
  bloom: number;
  run: { pos: Vec3; color: Vec3; glow: number };
}

export interface Quality {
  /** Render pixels per CSS pixel. */
  dpr: number;
  samples: number;
  airScale: number;
  airSteps: number;
  mirror: boolean;
  wing: number;
  sides: number;
  /** Width of the cloud picture. */
  sky: number;
}

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

interface Program {
  use(): void;
  loc(name: string): WebGLUniformLocation | null;
  drop(): void;
}

const LEVELS = 5;

export class Renderer {
  private readonly gl: GL;
  private readonly programs: Record<"wood" | "mask" | "room" | "air" | "soft" | "down" | "up" | "final", Program>;
  private readonly meshes: { kind: number; vao: WebGLVertexArrayObject; count: number; instances: number }[] = [];
  private readonly blank: WebGLVertexArrayObject;
  private readonly noise: WebGLTexture;
  private readonly cloud: WebGLTexture;
  private readonly panel: WebGLTexture;
  private readonly wing: WebGLTexture;
  private quality: Quality;
  private fit = "";
  private width = 0;
  private height = 0;
  private multi: { fbo: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null;
  private scene: Target | null = null;
  private mirror: (Target & { depth: WebGLRenderbuffer }) | null = null;
  private air: [Target, Target] | null = null;
  private bloom: Target[] = [];
  private frame = 0;

  constructor(gl: GL, quality: Quality) {
    this.gl = gl;
    this.quality = quality;
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) {
      throw new Error("no float targets");
    }
    this.programs = {
      wood: this.compile(woodVert, woodFrag),
      mask: this.compile(woodVert, maskFrag),
      room: this.compile(screenVert, roomFrag),
      air: this.compile(screenVert, airFrag),
      soft: this.compile(screenVert, softFrag),
      down: this.compile(screenVert, downFrag),
      up: this.compile(screenVert, upFrag),
      final: this.compile(screenVert, finalFrag),
    };
    this.blank = gl.createVertexArray();
    const wood = build(quality.wing);
    const { sides } = quality;
    const fine = Math.max(6, Math.round(sides * 0.6));
    this.meshes = [
      this.upload(0, spindle(sides, "slender"), wood.spindles),
      this.upload(0, spindle(sides + 4, "rail"), wood.rails),
      this.upload(1, bead(sides, Math.ceil(sides * 0.6)), wood.beads),
      this.upload(0, spindle(fine, "fine"), wood.fineSpindles),
      this.upload(1, bead(fine, Math.ceil(fine * 0.6)), wood.fineBeads),
      this.upload(2, beam(), wood.beams),
    ];
    this.noise = this.canvasTexture(512, 512, true);
    this.bake(noiseFrag, this.noise, 512, 512);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.generateMipmap(gl.TEXTURE_2D);
    // Clouds never move, so the sky costs one look-up a pixel however rich they are.
    const { sky } = quality;
    this.cloud = this.canvasTexture(sky, sky / 2, false);
    this.bake(cloudFrag, this.cloud, sky, sky / 2, (p) => {
      this.bind(p, "tNoise", 0, this.noise);
      const l = Math.hypot(...MOON);
      gl.uniform3f(p.loc("uMoon"), MOON[0] / l, MOON[1] / l, MOON[2] / l);
    });
    // The screen seen flat on, as a stencil. Every shadow and every beam of light in the scene reads from it.
    this.panel = this.stencil(1024, [-8.53333, 8.53333, 0, 17.06667], false);
    this.wing = this.stencil(64, [8.34 + 3, 9.34 + 3, 0.6 + 7, 1.6 + 7], true);
  }

  private compile(vert: string, frag: string): Program {
    const gl = this.gl;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, frag],
    ] as const) {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program");
    const seen = new Map<string, WebGLUniformLocation | null>();
    return {
      use: () => gl.useProgram(program),
      drop: () => gl.deleteProgram(program),
      loc: (name) => {
        if (!seen.has(name)) seen.set(name, gl.getUniformLocation(program, name));
        return seen.get(name) ?? null;
      },
    };
  }

  private upload(kind: number, mesh: Mesh, instances: Float32Array) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, instances, gl.STATIC_DRAW);
    for (const [i, offset] of [
      [2, 0],
      [3, 16],
    ] as const) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, offset);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { kind, vao, count: mesh.indices.length, instances: instances.length / STRIDE };
  }

  private drawWood(program: Program, viewProj: Float32Array) {
    const gl = this.gl;
    gl.uniformMatrix4fv(program.loc("uViewProj"), false, viewProj);
    this.meshes.forEach((m) => {
      gl.uniform1i(program.loc("uKind"), m.kind);
      gl.bindVertexArray(m.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0, m.instances);
    });
  }

  private stencil(size: number, [x0, x1, y0, y1]: [number, number, number, number], repeat: boolean): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture();
    const levels = Math.log2(size) + 1;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.R8, size, size);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const [sx, sy] = [2 / (x1 - x0), 2 / (y1 - y0)];
    const m = new Float32Array([
      sx,
      0,
      0,
      0,
      0,
      sy,
      0,
      0,
      0,
      0,
      0.01,
      0,
      -(x0 + x1) / (x1 - x0),
      -(y0 + y1) / (y1 - y0),
      0,
      1,
    ]);
    this.programs.mask.use();
    this.drawWood(this.programs.mask, m);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.deleteFramebuffer(fbo);
    return tex;
  }

  private canvasTexture(w: number, h: number, tiles: boolean): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, tiles ? Math.log2(w) + 1 : 1, gl.RGBA16F, w, h);
    const wrap = tiles ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, tiles ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    const aniso = tiles && gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return tex;
  }

  /** Draws a texture once. Its program is thrown away afterwards. */
  private bake(frag: string, tex: WebGLTexture, w: number, h: number, set?: (p: Program) => void) {
    const gl = this.gl;
    const p = this.compile(screenVert, frag);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    p.use();
    set?.(p);
    this.pass();
    gl.deleteFramebuffer(fbo);
    p.drop();
  }

  private target(w: number, h: number, mips = false): Target {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA16F, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }

  private dropTargets() {
    const gl = this.gl;
    const drop = (t: Target | null) => {
      if (!t) return;
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    };
    drop(this.scene);
    drop(this.mirror);
    if (this.mirror) gl.deleteRenderbuffer(this.mirror.depth);
    this.air?.forEach(drop);
    this.bloom.forEach(drop);
    if (this.multi) {
      gl.deleteFramebuffer(this.multi.fbo);
      gl.deleteRenderbuffer(this.multi.color);
      gl.deleteRenderbuffer(this.multi.depth);
    }
  }

  /** Sizes every buffer, and clears the canvas. Does nothing when the size and quality are the ones it has. */
  resize(cssWidth: number, cssHeight: number, quality: Partial<Quality> = {}) {
    const gl = this.gl;
    this.quality = { ...this.quality, ...quality };
    const { dpr, samples, airScale, mirror } = this.quality;
    const w = Math.max(2, Math.round(cssWidth * dpr));
    const h = Math.max(2, Math.round(cssHeight * dpr));
    const fit = [w, h, samples, airScale, mirror].join();
    if (fit === this.fit) return;
    this.fit = fit;
    gl.canvas.width = w;
    gl.canvas.height = h;
    this.width = w;
    this.height = h;
    this.dropTargets();
    this.scene = this.target(w, h);
    const count = Math.min(samples, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] ?? 0);
    const fbo = gl.createFramebuffer();
    const color = gl.createRenderbuffer();
    const depth = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, count, gl.RGBA16F, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, count, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    this.multi = { fbo, color, depth };

    this.mirror = null;
    if (mirror) {
      const [mw, mh] = [Math.max(2, w >> 1), Math.max(2, h >> 1)];
      const t = this.target(mw, mh, true);
      const d = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, mw, mh);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      this.mirror = { ...t, depth: d };
    }
    const [aw, ah] = [Math.max(2, Math.round(w * airScale)), Math.max(2, Math.round(h * airScale))];
    this.air = [this.target(aw, ah), this.target(aw, ah)];
    this.bloom = Array.from({ length: LEVELS }, (_, i) =>
      this.target(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))),
    );
  }

  private bind(program: Program, name: string, unit: number, tex: WebGLTexture) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(program.loc(name), unit);
  }

  private world(p: Program, v: View, cam: Camera, eye: Vec3) {
    const gl = this.gl;
    const [a, b] = v.lights;
    gl.uniform3fv(p.loc("uEye"), eye);
    gl.uniform3fv(p.loc("uLightPos"), [...a.pos, ...b.pos]);
    gl.uniform3fv(p.loc("uLightCol"), [...a.color, ...b.color]);
    gl.uniform1fv(p.loc("uLightSize"), [a.size, b.size]);
    gl.uniform1fv(p.loc("uLightReach"), [a.reach, b.reach]);
    gl.uniform3fv(p.loc("uSkyLow"), v.skyLow);
    gl.uniform3fv(p.loc("uSkyMid"), v.skyMid);
    gl.uniform3fv(p.loc("uSkyHigh"), v.skyHigh);
    gl.uniform1f(p.loc("uSkyFall"), v.skyFall);
    gl.uniform3fv(p.loc("uSunGlow"), v.sunGlow);
    gl.uniform3fv(p.loc("uDusk"), v.dusk);
    gl.uniform3fv(p.loc("uAmbient"), v.ambient);
    gl.uniform3fv(p.loc("uBounce"), v.bounce);
    gl.uniform1f(p.loc("uSunHaze"), v.sunHaze);
    gl.uniform1f(p.loc("uThrough"), v.through);
    gl.uniform1f(p.loc("uWall"), v.wall);
    gl.uniform3fv(p.loc("uRight"), cam.right);
    gl.uniform3fv(p.loc("uUp"), cam.up);
    gl.uniform3fv(p.loc("uForward"), cam.forward);
    gl.uniform4f(p.loc("uLens"), cam.tanX, cam.tanY, v.shift[0], v.shift[1]);
    this.bind(p, "tNoise", 0, this.noise);
    this.bind(p, "tPanel", 1, this.panel);
    this.bind(p, "tWing", 2, this.wing);
  }

  private wood(v: View, cam: Camera, mirrored: boolean) {
    const gl = this.gl;
    const p = this.programs.wood;
    p.use();
    this.world(p, v, cam, mirrored ? [v.eye[0], -v.eye[1], v.eye[2]] : v.eye);
    gl.uniform3fv(p.loc("uRun"), v.run.pos);
    gl.uniform3fv(p.loc("uRunCol"), v.run.color);
    gl.uniform3fv(p.loc("uFill"), v.fill);
    gl.uniform3fv(p.loc("uFillDir"), v.fillDir);
    gl.uniform1f(p.loc("uDetail"), mirrored ? 0 : 1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.frontFace(mirrored ? gl.CW : gl.CCW);
    this.drawWood(p, mirrored ? cam.mirrored : cam.viewProj);
    gl.disable(gl.CULL_FACE);
  }

  private room(v: View, cam: Camera, mirrored: boolean) {
    const gl = this.gl;
    const p = this.programs.room;
    p.use();
    this.world(p, v, cam, v.eye);
    gl.uniform1f(p.loc("uMirror"), mirrored ? 1 : 0);
    gl.uniform1f(p.loc("uMirrorOn"), !mirrored && this.mirror ? 1 : 0);
    gl.uniform1f(p.loc("uFade"), 1);
    if (!mirrored && this.mirror) this.bind(p, "tMirror", 3, this.mirror.tex);
    else this.bind(p, "tMirror", 3, this.noise);
    this.bind(p, "tCloud", 4, this.cloud);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.bindVertexArray(this.blank);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private fill(t: Target | null) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : this.width, t ? t.h : this.height);
  }

  private pass() {
    this.gl.bindVertexArray(this.blank);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  render(v: View, time: number) {
    const gl = this.gl;
    const { scene, multi, air } = this;
    if (!scene || !multi || !air) return;
    const aspect = this.width / this.height;
    const cam = camera(v.eye, v.target, v.fov, aspect, v.shift);
    this.frame = (this.frame + 1) % 64;
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1);

    if (this.mirror) {
      this.fill(this.mirror);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.wood(v, cam, true);
      this.room(v, cam, true);
      gl.bindTexture(gl.TEXTURE_2D, this.mirror.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, multi.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.wood(v, cam, false);
    this.room(v, cam, false);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, multi.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fbo);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, multi.fbo);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST);

    // Light in the air, at a lower resolution, then softened both ways.
    const { air: airP, soft, down, up, final } = this.programs;
    airP.use();
    this.world(airP, v, cam, v.eye);
    gl.uniform1f(airP.loc("uTime"), time);
    gl.uniform1f(airP.loc("uDensity"), v.density);
    gl.uniform1f(airP.loc("uSteps"), this.quality.airSteps);
    gl.uniform1f(airP.loc("uFrame"), 0);
    this.fill(air[0]);
    this.pass();
    soft.use();
    for (const [from, to, x, y] of [
      [air[0], air[1], 1, 0],
      [air[1], air[0], 0, 1],
    ] as const) {
      this.bind(soft, "tIn", 0, from.tex);
      gl.uniform2f(soft.loc("uStep"), x / from.w, y / from.h);
      this.fill(to);
      this.pass();
    }

    down.use();
    let from: Target = scene;
    this.bloom.forEach((to, i) => {
      this.bind(down, "tIn", 0, from.tex);
      gl.uniform2f(down.loc("uTexel"), 1 / from.w, 1 / from.h);
      gl.uniform1f(down.loc("uFirst"), i === 0 ? 1 : 0);
      this.fill(to);
      this.pass();
      from = to;
    });
    up.use();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = LEVELS - 1; i > 0; i--) {
      const [small, big] = [this.bloom[i] as Target, this.bloom[i - 1] as Target];
      this.bind(up, "tIn", 0, small.tex);
      gl.uniform2f(up.loc("uTexel"), 1 / small.w, 1 / small.h);
      this.fill(big);
      this.pass();
    }
    gl.disable(gl.BLEND);

    final.use();
    this.bind(final, "tScene", 0, scene.tex);
    this.bind(final, "tAir", 1, air[0].tex);
    this.bind(final, "tBloom", 2, (this.bloom[0] as Target).tex);
    gl.uniform1f(final.loc("uExposure"), v.exposure);
    gl.uniform1f(final.loc("uBloom"), v.bloom);
    gl.uniform1f(final.loc("uFrame"), this.frame);
    gl.uniform1f(final.loc("uAspect"), aspect);
    const s = this.project(cam, v.run.pos);
    gl.uniform3f(final.loc("uSpot"), s[0], s[1], v.run.glow * s[2]);
    gl.uniform1f(final.loc("uSpotOn"), s[2] > 0 ? Math.min(1, v.run.glow * 6) : 0);
    gl.uniform3fv(final.loc("uSpotCol"), v.run.glow > 0 && s[2] > 0 ? v.run.color : [0, 0, 0]);
    this.fill(null);
    this.pass();
  }

  /** World point to picture coordinates (0 to 1) and scale (picture heights per unit). */
  private project(cam: Camera, p: Vec3): Vec3 {
    const m = cam.viewProj;
    const at = (r: number) =>
      (m[r] as number) * p[0] + (m[r + 4] as number) * p[1] + (m[r + 8] as number) * p[2] + (m[r + 12] as number);
    const w = at(3);
    return [(at(0) / w) * 0.5 + 0.5, (at(1) / w) * 0.5 + 0.5, w > 0 ? 0.5 / (w * cam.tanY) : 0];
  }

  /** Where a cell of the maze is on the page, for pointer play. */
  static locate(v: View, aspect: number, p: Vec3): [number, number] {
    const cam = camera(v.eye, v.target, v.fov, aspect, v.shift);
    const m = cam.viewProj;
    const at = (r: number) =>
      (m[r] as number) * p[0] + (m[r + 4] as number) * p[1] + (m[r + 8] as number) * p[2] + (m[r + 12] as number);
    const w = at(3);
    return [(at(0) / w) * 0.5 + 0.5, 0.5 - (at(1) / w) * 0.5];
  }

  dispose() {
    this.dropTargets();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
