/**
 * The project pages: one rope, laid from red threads for the attack and blue ones for the detection. It lies across the
 * first screen, runs down between the two columns, comes close beside the text, and lies across again at the end. The
 * dark theme shows it in a dark room, the light theme in front of a sunny wall.
 */
import {
  type Camera,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import plaster from "../../assets/worlds/plaster.avif?url";
import { surface } from "../assets.ts";
import { backdrop, Engine, material, type Quality, shadowTarget, solid, type Uniforms, uniform } from "../engine.ts";
import { clamp, gauss, random, smooth, TAU, type Vec3 } from "../math.ts";
import { along, between, type Track, track } from "../path.ts";
import { DEPTH } from "../shaders.ts";
import { type Place, type Side, top, upright, type World } from "../world.ts";
import {
  FIBRE,
  FIBRE_VERTEX,
  LAMPS,
  PLASTER,
  PLASTER_VERTEX,
  ROOM,
  ROOM_VERTEX,
  STRAND,
  THREAD,
  THREAD_VERTEX,
} from "./shaders.ts";

const THREADS = 84;
const FIBRES = 520;

export interface Stop {
  at: number;
  /** The camera follows the rope to this place, and sees this much of it to each side. */
  along: number;
  span: number;
  /** So far from the middle the two halves are laid into one. Beyond it the threads come loose. */
  laid: number;
  /** Where the camera stands and what it looks at, seen from that place. */
  pos: Vec3;
  aim: Vec3;
  /** Degrees. At -90 the rope runs down the screen. */
  roll: number;
  /** Moves the picture sideways without turning the camera. */
  slide: number;
  fov: number;
  focus: number;
  blur: number;
  far: number;
  /** The lighter spot of the dark room: where on the screen, and how much colour its sides get. */
  glow: Vec3;
  lamps: Vec3;
  fill: number;
  /** Towards the sun in the bright room. */
  sun: Vec3;
  /** How much the mouse moves the camera. */
  sway: number;
}

export const ACROSS: Stop = {
  at: 0,
  along: 0,
  span: 4.7,
  laid: 0.92,
  pos: [-1.25, -3.7, 0.95],
  aim: [0.02, 0, 0.5],
  roll: 0,
  slide: 0,
  fov: 34.3,
  focus: 3.85,
  blur: 0.007,
  far: 0.007,
  glow: [0.5, 0.36, 1],
  lamps: [90, 90, 95],
  fill: 0.62,
  sun: [0.5, -0.72, 0.46],
  sway: 1,
};
/** Very close, on the right of the text. */
const NEAR: Stop = {
  ...ACROSS,
  at: 3,
  along: 8.6,
  span: 6,
  laid: 18,
  pos: [-0.75, -1.25, 0.2],
  aim: [0, 0, 0],
  roll: -66,
  slide: -0.58,
  fov: 42,
  focus: 1.12,
  blur: 0.012,
  far: 0.012,
  glow: [0.42, 0.5, 1],
  lamps: [90, 120, 80],
  fill: 0.5,
};
const END: Stop = {
  ...ACROSS,
  at: 4,
  along: 10.4,
  span: 1.6,
  laid: 20,
  pos: [-0.42, -1.45, 0.5],
  aim: [0.02, 0, 0.3],
  fov: 34,
  focus: 1.3,
  blur: 0.012,
  far: 0.012,
  glow: [0.5, 0.3, 1],
};

/** Colours of the lamps from the left, the right, the front and behind, where they stand and how large they are. */
const ROOM_LAMPS = [
  { pos: new Vector3(-3.2, 1.6, 2.6), color: new Vector3(1, 0.84, 0.77), size: 1.1 },
  { pos: new Vector3(3.2, 1.6, 2.6), color: new Vector3(0.78, 0.89, 1), size: 1.1 },
  { pos: new Vector3(0, -1.6, 3.4), color: new Vector3(1, 0.98, 0.95), size: 1.2 },
  { pos: new Vector3(0, 1.2, -2.6), color: new Vector3(0.8, 0.85, 1), size: 1.6 },
];
const SUN = new Vector3(2.55, 2.3, 1.9);
const SUN_AWAY = 24;
const WALL = 0.82;

/** A tube along every thread, `segments` long and `sides` round. */
function tubes(segments: number, sides: number, threads: Float32Array, jitter: Float32Array): InstancedBufferGeometry {
  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    for (let k = 0; k < sides; k++) {
      points.push(i / segments, Math.cos((TAU * k) / sides), Math.sin((TAU * k) / sides));
      if (i === segments) continue;
      const [a, b] = [i * sides + k, i * sides + ((k + 1) % sides)];
      index.push(a, b + sides, a + sides, a, b, b + sides);
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("thread", new InstancedBufferAttribute(threads, 2));
  geometry.setAttribute("jitter", new InstancedBufferAttribute(jitter, 4));
  geometry.setIndex(index);
  geometry.instanceCount = threads.length / 2;
  return geometry;
}

/** Thin ribbons for the loose fibres. */
function ribbons(next: () => number): InstancedBufferGeometry {
  const segments = 9;
  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    points.push(-1, i / segments, 0, 1, i / segments, 0);
    const k = i * 2;
    if (i) index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
  }
  const seeds = Float32Array.from({ length: FIBRES * 4 }, next);
  const more = Float32Array.from({ length: FIBRES * 4 }, (_, i) => (i % 4 === 2 ? (next() < 0.5 ? -1 : 1) : next()));
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("seed", new InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute("seed2", new InstancedBufferAttribute(more, 4));
  geometry.setIndex(index);
  geometry.instanceCount = FIBRES;
  return geometry;
}

/** `view` holds the camera in one place, for still pictures. */
export async function rope(place: Place, bright: boolean, view?: Stop): Promise<World> {
  const { canvas, signal, quality } = place;
  const engine = new Engine({
    canvas,
    quality,
    curve: bright ? "neutral" : "agx",
    look: {
      contrast: bright ? 1.06 : 1.3,
      saturation: bright ? 1.1 : 1.22,
      exposure: 1,
      bloom: bright ? 0.02 : 0.035,
      focus: ACROSS.focus,
      blur: ACROSS.blur,
      far: ACROSS.far,
      veil: 0,
      veilColor: bright ? [0.955, 0.945, 0.925] : [0.016, 0.02, 0.043],
      vignette: bright ? 0 : 0.3,
    },
    resize,
    update,
    prepare,
    shown: place.shown,
    failed: place.failed,
  });
  const { scene, camera, look } = engine;
  camera.near = 0.05;
  camera.far = 80;

  const shadows = new Scene();
  const matrices = [uniform(new Matrix4()), uniform(new Matrix4()), uniform(new Matrix4())] as const;
  const maps = [uniform<Texture | null>(null), uniform<Texture | null>(null), uniform<Texture | null>(null)] as const;
  const signals: Record<Side, { value: Vector2 }> = {
    attack: uniform(new Vector2()),
    detect: uniform(new Vector2()),
  };
  const shared = {
    eye: uniform(new Vector3()),
    time: uniform(0),
    turn: uniform(0),
    laid: uniform(ACROSS.laid),
    span: uniform(new Vector2()),
    pixel: uniform(0.001),
    lampPos: uniform(ROOM_LAMPS.map(() => new Vector3())),
    lampColor: uniform(ROOM_LAMPS.map(() => new Vector3())),
    lampSize: uniform(ROOM_LAMPS.map((lamp) => lamp.size)),
    fillPos: uniform(new Vector3()),
    fillColor: uniform(new Vector3()),
    ambient: uniform(new Vector3(...(bright ? [0.5, 0.55, 0.64] : [0.03, 0.036, 0.058]))),
    bounce: uniform(new Vector3(0.62, 0.57, 0.5)),
    glow: uniform(new Vector4()),
    shadowMatrix: uniform(new Matrix4()),
    shadow0: maps[0],
    shadow1: maps[1],
    shadow2: maps[2],
    matrix0: matrices[0],
    matrix1: matrices[1],
    matrix2: matrices[2],
    ...signals,
  };
  const look3d = (vertex: string, fragment: string, own: Uniforms = {}, more = {}) =>
    material(
      STRAND + vertex,
      LAMPS + fragment,
      { ...shared, ...own },
      { defines: bright ? { BRIGHT: "" } : {}, ...more },
    );

  const next = random(8);
  const threads = new Float32Array(THREADS * 4);
  const jitter = new Float32Array(THREADS * 8);
  for (let i = 0; i < THREADS * 2; i++) {
    threads.set([i < THREADS ? -1 : 1, i % THREADS], i * 2);
    jitter.set([gauss(next) * 0.05, gauss(next) * 0.03, next(), 0.9 + 0.16 * next()], i * 4);
  }
  scene.add(
    solid(tubes(460, 9, threads, jitter), look3d(THREAD_VERTEX, THREAD)),
    solid(ribbons(next), look3d(FIBRE_VERTEX, FIBRE, {}, { side: DoubleSide, transparent: true })),
  );
  const shape = material(STRAND + THREAD_VERTEX, DEPTH, shared, { side: DoubleSide, defines: { SHADOW: "" } });
  shadows.add(solid(tubes(230, 6, threads, jitter), shape));

  if (bright) {
    const plasterMap = await surface(plaster, engine.renderer.capabilities.getMaxAnisotropy(), signal).catch(
      (reason: unknown) => {
        engine.dispose();
        throw reason;
      },
    );
    const wall = new InstancedBufferGeometry();
    const corners = [-14, WALL, -9, 90, WALL, -9, 90, WALL, 9, -14, WALL, 9];
    wall.setAttribute("position", new Float32BufferAttribute(corners, 3));
    wall.setIndex([0, 1, 2, 0, 2, 3]);
    wall.instanceCount = 1;
    scene.add(solid(wall, look3d(PLASTER_VERTEX, PLASTER, { plasterMap: uniform(plasterMap) })));
  } else {
    scene.add(solid(backdrop(), material(ROOM_VERTEX, ROOM, { glow: shared.glow }), 50));
  }

  /** What each lamp sees decides where its shadows fall. */
  const eyes: Camera[] = bright
    ? [new OrthographicCamera(-1, 1, 1, -1, SUN_AWAY - 4, SUN_AWAY + 4)]
    : ROOM_LAMPS.slice(0, 3).map(() => new PerspectiveCamera(52, 1, 0.8, 9));
  let targets: ReturnType<typeof shadowTarget>[] = [];

  let stops: readonly Stop[] = [ACROSS, NEAR];
  let points: Track = [[0, 0]];
  let middle = 0;
  /** When the latest signal of each side set off. */
  const sent: Record<Side, number> = { attack: -9, detect: -9 };

  function resize(level: Quality) {
    const size = Math.max(bright ? 2048 : 1024, level.shadow / 2);
    if (targets[0]?.width === size) return;
    for (const old of targets) old.dispose();
    targets = eyes.map((_, i) => {
      const fresh = shadowTarget(size);
      const map = maps[i];
      if (map) map.value = fresh.depthTexture;
      return fresh;
    });
  }

  function prepare() {
    const { renderer, time } = engine;
    shared.time.value = time;
    shared.turn.value = -time * 0.16;
    shared.eye.value.copy(camera.position);
    shared.pixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / engine.height;
    eyes.forEach((eye, i) => {
      const [lamp, matrix, map] = [shared.lampPos.value[i], matrices[i], targets[i]];
      if (!lamp || !matrix || !map) return;
      eye.up.set(1, 0, 0);
      eye.position.copy(lamp);
      eye.lookAt(middle, 0, 0);
      if (eye instanceof OrthographicCamera) {
        eye.top = shared.span.value.y - middle;
        eye.bottom = -eye.top;
        eye.right = 1.9;
        eye.left = -1.9;
        eye.updateProjectionMatrix();
      }
      eye.updateMatrixWorld();
      matrix.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      shared.shadowMatrix.value.copy(matrix.value);
      renderer.setRenderTarget(map);
      renderer.clear(true, true, false);
      renderer.render(shadows, eye);
    });
  }

  const [ahead, right, up] = [new Vector3(), new Vector3(), new Vector3()];
  const [across, upwards] = [new Vector3(), new Vector3()];
  function update() {
    const { time, still, mouse } = engine;
    const stop = view ?? between(stops, place.stop ?? along(points, engine.scroll, still));
    middle = stop.along;
    shared.laid.value = stop.laid;
    shared.span.value.set(middle - stop.span, middle + stop.span);
    ROOM_LAMPS.forEach((lamp, i) => {
      const [pos, color] = [shared.lampPos.value[i], shared.lampColor.value[i]];
      if (!pos || !color) return;
      if (bright) {
        pos.fromArray(stop.sun).normalize().multiplyScalar(SUN_AWAY);
        color.copy(SUN).multiplyScalar(SUN_AWAY * SUN_AWAY);
      } else {
        pos.copy(lamp.pos);
        color.copy(lamp.color).multiplyScalar((stop.lamps[i] ?? stop.lamps[2] * 0.5) / Math.PI);
      }
      pos.x += middle;
    });
    shared.fillPos.value.set(middle - 1.6, -3.6, 2.2);
    shared.fillColor.value.set(1, 0.97, 0.94).multiplyScalar(stop.fill * (bright ? 0.5 : 1));
    shared.glow.value.set(...stop.glow, 0);

    const [x, y, z] = stop.pos;
    const breath = still ? 0 : Math.sin(time * 0.3) * 0.01;
    camera.position.set(middle + x + mouse.x * 0.16 * stop.sway, y, z - mouse.y * 0.12 * stop.sway + breath);
    ahead
      .set(middle + stop.aim[0], stop.aim[1], stop.aim[2])
      .sub(camera.position)
      .normalize();
    right.crossVectors(ahead, up.set(0, 0, 1)).normalize();
    up.crossVectors(right, ahead);
    const [c, s] = [Math.cos((stop.roll * Math.PI) / 180), Math.sin((stop.roll * Math.PI) / 180)];
    across.copy(right).multiplyScalar(c).addScaledVector(up, s);
    upwards.copy(up).multiplyScalar(c).addScaledVector(right, -s);
    camera.position.addScaledVector(across, stop.slide);
    camera.up.copy(upwards);
    camera.lookAt(ahead.add(camera.position));
    camera.fov = stop.fov;
    look.focus = stop.focus;
    look.blur = stop.blur;
    look.far = stop.far;

    // A signal runs down its half of the rope once.
    for (const side of ["attack", "detect"] as const) {
      const part = clamp((time - sent[side]) / 1.5);
      const strength = still ? 0 : smooth(0, 0.12, part) * smooth(1, 0.8, part) * (bright ? 0.9 : 1.7);
      signals[side].value.set(middle + (part * 2 - 1) * stop.span * 0.9, strength);
    }
  }

  function layout() {
    const [screen, tall] = [innerHeight, upright()];
    const [left, other] = ["attack", "detect"].map((side) =>
      document.querySelector(`[data-side=${side}]`)?.getBoundingClientRect(),
    );
    // The rope is 0.62 m thick. It runs through the gap between the two columns, or along the edge when they are stacked.
    const gap = left && other ? other.left - left.right : 160;
    const beside = gap > 40;
    const thick = beside ? gap * 0.8 : 40;
    const away = (0.62 * screen) / thick / (2 * Math.tan(Math.PI / 12));
    const middleOfGap = left && other && beside ? (left.right + other.left) / 2 : 34;
    const down: Stop = {
      ...ACROSS,
      at: 1,
      along: 1.2,
      span: away * 0.351 + 0.4,
      laid: 9,
      roll: -90,
      pos: [0, -away, 0],
      aim: [0, 0, 0],
      slide: ((innerWidth / 2 - middleOfGap) * 0.62) / thick,
      fov: 30,
      focus: away - 0.25,
      blur: 0.004,
      far: 0.004,
      glow: [0.5, 0.5, 0.7],
      lamps: [90, 90, 100],
      fill: 0.7,
      // Almost straight on, so that the shadow stays away from the text.
      sun: [0.34, -0.9, 0.08],
      sway: 0.4,
    };
    // In a low window the words above need more than their half of the screen, and push the rope down.
    const words = (document.querySelector(".first .say")?.getBoundingClientRect().bottom ?? 0) + scrollY;
    const lower = clamp(words / screen - 0.44, 0, 0.14) * 2.4;
    stops = [
      tall
        ? { ...ACROSS, pos: [-0.9, -5.4, 1.2], aim: [0.02, 0, -0.05], fov: 44, focus: 5.4 }
        : { ...ACROSS, aim: [0.02, 0, 0.5 + lower] },
      down,
      { ...down, at: 2, along: 7, laid: 14 },
      beside ? NEAR : { ...down, at: 3, along: 8.6, laid: 18 },
      tall ? { ...END, aim: [-0.1, 0, 0.32], fov: 46 } : END,
    ];
    const [sides, facts] = [top("#sides"), top("#facts")];
    points = track([
      [0, 0],
      [sides - 0.12 * screen, 1],
      [facts - 0.8 * screen, 2],
      [facts - 0.1 * screen, 3],
      [facts + 0.1 * screen, 3],
      [document.documentElement.scrollHeight - 1.12 * screen, 4],
      [1e7, 4],
    ]);
  }

  return {
    engine,
    layout,
    compile: () => engine.compile(...eyes.map((eye) => [shadows, eye] as const)),
    signal(side) {
      if (engine.time - sent[side] < 0.9) return;
      sent[side] = engine.time;
      engine.wake();
    },
  };
}
