import type { Cell } from "@allabadi/range/maze";
import { cellAt } from "./lattice.ts";
import { clamp, lerp, scale, type Vec3 } from "./math.ts";
import { type Quality, Renderer, type View } from "./renderer.ts";
import { between, type ViewName, viewFor } from "./views.ts";

const RED: Vec3 = [2, 0.2, 0.12];

const TIERS: Quality[] = [
  { dpr: 2, samples: 4, airScale: 0.5, airSteps: 28, mirror: true, wing: 11, sides: 18, sky: 2048 },
  { dpr: 1.5, samples: 4, airScale: 0.4, airSteps: 22, mirror: true, wing: 11, sides: 14, sky: 1024 },
  { dpr: 1.1, samples: 2, airScale: 0.33, airSteps: 14, mirror: false, wing: 11, sides: 14, sky: 1024 },
  { dpr: 0.8, samples: 0, airScale: 0.25, airSteps: 10, mirror: false, wing: 11, sides: 14, sky: 1024 },
];

/** A part of the page the scene shows through, and the view that belongs to it. */
interface Window {
  el: HTMLElement;
  view: ViewName;
}

/**
 * Runs the scene behind the page. It draws only while something changes: a scroll, the pointer, the light in
 * the maze. The rest of the time, and behind solid parts of the page, it uses no GPU at all.
 */
export class Stage {
  private readonly canvas: HTMLCanvasElement;
  private readonly windows: Window[];
  private readonly calm: boolean;
  private renderer: Renderer | null = null;
  private tier: number;
  private raf = 0;
  private last = 0;
  private started = 0;
  private slow = 0;
  private frames = 0;
  private views = new Map<ViewName, View>();
  private spots: { top: number; bottom: number }[] = [];
  private scroll = -1;
  /** The canvas no longer fits its size or quality. It is resized right before the next picture, never between two. */
  private stale = true;
  private pointer: [number, number] = [0, 0];
  private lean: [number, number] = [0, 0];
  private flash = [0, 0];
  private route: { path: readonly Cell[]; from: number; ms: number; done?: () => void } | null = null;
  private lit: { at: [number, number]; to: Cell; on: boolean; glow: number } = {
    at: [0, 0],
    to: [0, 0],
    on: false,
    glow: 0,
  };
  /** Called with true when a picture is on screen, and with false when the graphics card takes it away. */
  onChange: (up: boolean) => void = () => {};
  private up = false;

  constructor(canvas: HTMLCanvasElement, windows: Window[], calm: boolean) {
    this.canvas = canvas;
    this.windows = windows;
    this.calm = calm;
    this.tier = matchMedia("(pointer: coarse)").matches || innerWidth < 800 ? 1 : 0;
  }

  /** False when this device cannot draw the scene, or only by burning its processor. The stills stay up instead. */
  start(): boolean {
    if (!this.boot()) return false;
    const wake = () => this.wake();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", () => this.measure());
    new ResizeObserver(() => this.measure()).observe(document.body);
    document.addEventListener("visibilitychange", wake);
    if (!this.calm && matchMedia("(hover: hover)").matches) {
      addEventListener(
        "pointermove",
        (e) => {
          this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
          this.wake();
        },
        { passive: true },
      );
    }
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.renderer = null;
      this.show(false);
    });
    this.canvas.addEventListener("webglcontextrestored", () => {
      if (this.boot()) this.measure();
    });
    this.measure();
    return true;
  }

  private show(up: boolean) {
    this.up = up;
    this.canvas.classList.toggle("on", up);
    this.onChange(up);
  }

  private boot(): boolean {
    const forced = location.search.includes("scene=on"); // for tests, which have no graphics card
    const gl = this.canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: !forced,
    });
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (/swiftshader|llvmpipe|software/i.test(name)) {
      if (!forced) return false;
      this.tier = TIERS.length - 1;
    }
    try {
      this.renderer = new Renderer(gl, this.quality());
      return true;
    } catch (error) {
      console.warn("scene", error);
      return false;
    }
  }

  private quality(): Quality {
    const q = TIERS[this.tier] as Quality;
    // Never more pixels than the picture needs: about 4.2 million on a big screen.
    const most = Math.sqrt(4_200_000 / Math.max(1, this.width() * this.height()));
    // A plain monitor gets a picture drawn larger and scaled down, which keeps the thin turned rings clean.
    const screen = this.tier === 0 ? Math.max(devicePixelRatio, 1.5) : devicePixelRatio;
    const wanted = q.dpr < 1 ? q.dpr : Math.min(q.dpr, screen);
    return { ...q, dpr: Math.min(wanted, most) };
  }

  private width() {
    return this.canvas.clientWidth || innerWidth;
  }

  /** The canvas covers the tallest the window can be, so a phone's address bar never makes it jump. */
  private height() {
    return this.canvas.clientHeight || innerHeight;
  }

  private measure() {
    if (!this.renderer) return;
    const aspect = this.width() / this.height();
    this.views = new Map((["hero", "split", "maze", "floor"] as const).map((n) => [n, viewFor(n, aspect)]));
    this.spots = this.windows.map(({ el }) => {
      const r = el.getBoundingClientRect();
      return { top: r.top + scrollY, bottom: r.bottom + scrollY };
    });
    this.stale = true;
    this.wake();
  }

  /** Which view the page is on, or null when a solid part covers the whole window. */
  private look(): { view: View; name: ViewName } | null {
    const [top, bottom] = [scrollY, scrollY + innerHeight];
    let best: { i: number; seen: number } | null = null;
    this.spots.forEach((s, i) => {
      const seen = Math.min(bottom, s.bottom) - Math.max(top, s.top);
      if (seen > 0 && (!best || seen > best.seen)) best = { i, seen };
    });
    if (!best) return null;
    const { i } = best as { i: number };
    const name = (this.windows[i] as Window).view;
    // Two windows that touch: the camera travels from one to the other as the edge between them passes.
    for (const [a, b] of [
      [i, i + 1],
      [i - 1, i],
    ] as const) {
      const [from, to] = [this.spots[a], this.spots[b]];
      if (!from || !to || Math.abs(from.bottom - to.top) > 2) continue;
      const t = clamp((bottom - to.top) / innerHeight);
      if (t <= 0 || t >= 1) continue;
      const [va, vb] = [this.windows[a], this.windows[b]] as [Window, Window];
      if (this.calm) return { view: this.of(t < 0.5 ? va.view : vb.view), name: t < 0.5 ? va.view : vb.view };
      return { view: between(this.of(va.view), this.of(vb.view), t), name: t < 0.5 ? va.view : vb.view };
    }
    return { view: this.of(name), name };
  }

  private of(name: ViewName): View {
    return this.views.get(name) as View;
  }

  wake() {
    if (this.raf || !this.renderer || document.hidden) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    this.raf = 0;
    if (!this.renderer) return;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0.016;
    if (this.last) this.adapt(now - this.last);
    this.last = now;
    const seen = this.look();
    if (!seen) return;
    this.started ||= now;
    const moving = this.step(now, dt, seen.name);
    if (moving || this.stale || this.scroll !== scrollY) {
      if (this.stale) this.renderer.resize(this.width(), this.height(), this.quality());
      this.stale = false;
      this.scroll = scrollY;
      this.renderer.render(this.dress(seen.view, seen.name, now), now / 1000);
      this.raf = requestAnimationFrame(this.tick);
      if (!this.up) this.show(true);
    }
  };

  /** Moves everything that eases. True while something still has somewhere to go. */
  private step(now: number, dt: number, name: ViewName): boolean {
    let moving = false;
    const ease = (from: number, to: number, rate: number) => {
      if (Math.abs(from - to) < 0.0015) return to;
      moving = true;
      return lerp(from, to, 1 - Math.exp(-dt * rate));
    };
    const still = name === "maze";
    this.lean = [
      ease(this.lean[0], still ? 0 : this.pointer[0], 3.2),
      ease(this.lean[1], still ? 0 : this.pointer[1], 3.2),
    ];
    this.flash = this.flash.map((f) => ease(f, 0, 2.6));
    if (!this.calm && now - this.started < 3200) moving = true;

    if (this.route) {
      moving = true;
      const { path, from, ms, done } = this.route;
      const t = clamp((now - from) / ms);
      const at = t * (path.length - 1);
      const [a, b] = [path[Math.floor(at)], path[Math.min(path.length - 1, Math.ceil(at))]] as [Cell, Cell];
      this.lit.at = [lerp(a[0], b[0], at % 1), lerp(a[1], b[1], at % 1)];
      this.lit.to = b;
      if (t >= 1) {
        this.route = null;
        this.lit.on = false;
        done?.();
      }
    } else {
      this.lit.at = [ease(this.lit.at[0], this.lit.to[0], 26), ease(this.lit.at[1], this.lit.to[1], 26)];
    }
    this.lit.glow = ease(this.lit.glow, this.lit.on ? 1 : 0, this.lit.on ? 6 : 2.2);
    return moving;
  }

  /** Adds what the visitor does to the view: the pointer leans on the light, the demos flash the lamps. */
  private dress(view: View, name: ViewName, now: number): View {
    const [x, y] = this.lean;
    const [a, b] = view.lights;
    const rise = this.calm ? 1 : 1 - (1 - clamp((now - this.started) / 3200)) ** 3;
    const push = (l: View["lights"][0], dx: number, dy: number, k: number) => ({
      ...l,
      pos: [l.pos[0] + dx, l.pos[1] + dy, l.pos[2]] as Vec3,
      color: scale(l.color, k),
    });
    const lights: View["lights"] =
      name === "hero"
        ? [push(a, x * 7 - (1 - rise) * 16, -y * 3 - (1 - rise) * 6, 0.35 + 0.65 * rise), b]
        : name === "split"
          ? [push(a, x * 3, 0, 0.62 + (this.flash[0] ?? 0)), push(b, x * 3, 0, 0.62 + (this.flash[1] ?? 0))]
          : [push(a, x * 9, 0, 1), b];
    const [cx, cy] = cellAt(...this.lit.at);
    const g = this.lit.glow;
    const run =
      g > 0.002 && (name === "hero" || name === "maze")
        ? { pos: [cx, cy, 0.05] as Vec3, color: scale(RED, g), glow: 0.3 * g }
        : view.run;
    return { ...view, lights, run };
  }

  /** Drops the quality one step when the frames come too slowly, and never raises it again. */
  private adapt(ms: number) {
    if (ms > 250) return; // the tab was away
    this.frames++;
    if (ms > 24) this.slow++;
    if (this.frames < 40) return;
    if (this.slow > 18 && this.tier < TIERS.length - 1) {
      this.tier++;
      this.stale = true;
    }
    this.frames = 0;
    this.slow = 0;
  }

  /** Runs the light along a path, once. */
  travel(path: readonly Cell[], ms: number, done?: () => void) {
    const [start] = path;
    if (!start) return;
    this.lit = { at: [start[0], start[1]], to: start, on: true, glow: this.lit.glow };
    this.route = { path, from: performance.now(), ms, ...(done ? { done } : {}) };
    this.wake();
  }

  /** Puts the light in a cell of the maze, or takes it away. */
  put(cell: Cell | null, jump = false) {
    this.route = null;
    this.lit.on = cell !== null;
    if (cell) {
      this.lit.to = cell;
      if (jump) this.lit.at = [cell[0], cell[1]];
    }
    this.wake();
  }

  /** The lamps answer the demos: red for a move of the attacker's, blue for an alert. */
  signal(side: "attack" | "detect", strength = 1) {
    if (this.calm) return;
    this.flash[side === "attack" ? 0 : 1] = 0.9 * strength;
    this.wake();
  }

  /** Where the middle of a maze cell is on the canvas, in CSS pixels, seen from the maze view. */
  locate(cell: Cell): [number, number] {
    const [w, h] = [this.width(), this.height()];
    const [x, y] = Renderer.locate(this.of("maze") ?? viewFor("maze", w / h), w / h, [...cellAt(...cell), 0]);
    return [x * w, y * h];
  }
}
