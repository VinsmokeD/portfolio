/** The dark world: a storm over a field of poppies. One walk through it, with a stop for each part of the page. */
import { InstancedBufferAttribute, InstancedBufferGeometry, OrthographicCamera, Scene, Vector3 } from "three";
import noise from "../../assets/worlds/cloud-noise.avif?url";
import figure from "../../assets/worlds/person.bin?url";
import density from "../../assets/worlds/storm-density.avif?url";
import { model, volume } from "../assets.ts";
import { Engine, type Quality, shadowTarget, solid, uniform } from "../engine.ts";
import { random, smooth, type Vec3 } from "../math.ts";
import { along, between, type Track, track } from "../path.ts";
import { type Place, top, upright, type World } from "../world.ts";
import { Cloud } from "./cloud.ts";
import { Flowers, type Posed } from "./flowers.ts";
import { Grass } from "./grass.ts";
import { ground, hill } from "./ground.ts";
import { light as lights, paint } from "./light.ts";
import { person } from "./person.ts";
import { loosePetal } from "./plants.ts";
import { FLOWER, LOOSE_VERTEX } from "./shaders.ts";

interface Stop {
  at: number;
  /** The camera stands here, this high above the ground, and looks at `aim`. */
  pos: Vec3;
  aim: Vec3;
  fov: number;
  focus: number;
  blur: number;
  far: number;
  veil: number;
  /** Darkens the sky behind the headline, and the side that carries text. */
  shade: number;
  side: number;
}

/** Behind the person. */
const START: Stop = {
  at: 0,
  pos: [0, 0, 0.92],
  aim: [0, 9, 2.7],
  fov: 37.3,
  focus: 9,
  blur: 0.007,
  far: 0.0022,
  veil: 0,
  shade: 1,
  side: 0,
};
/** Past the person and out of focus, behind the projects. */
const WALK: Stop = {
  at: 1,
  pos: [1.5, 5.4, 1],
  aim: [-1.6, 14, 2.3],
  fov: 42,
  focus: 2.2,
  blur: 0.012,
  far: 0.012,
  veil: 0.66,
  shade: 0.4,
  side: 0,
};
const DEEPER: Stop = {
  ...WALK,
  at: 1.7,
  pos: [2.5, 9.6, 0.9],
  aim: [0.4, 18, 1.9],
  focus: 1.6,
  blur: 0.014,
  far: 0.014,
};
/** Down among the flowers. */
const FLOWER_BED: Stop = {
  at: 2,
  pos: [2.6, 12.2, 0.4],
  aim: [1.22, 16, 1.12],
  fov: 34,
  focus: 0.66,
  blur: 0.011,
  far: 0.0075,
  veil: 0,
  shade: 0.45,
  side: 0.68,
};
const BLURRED: Stop = {
  ...DEEPER,
  at: 2.5,
  pos: [2.35, 12.6, 0.44],
  aim: [0.9, 16.5, 1.3],
  fov: 38,
  focus: 0.8,
  veil: 0.7,
};
/** Low behind the person, looking up. */
const END: Stop = {
  at: 3,
  pos: [0.7, 5.6, 0.34],
  aim: [0.05, 9, 2.35],
  fov: 47,
  focus: 3.4,
  blur: 0.008,
  far: 0.0025,
  veil: 0,
  shade: 0.85,
  side: 0,
};
const WIDE: readonly Stop[] = [START, WALK, DEEPER, FLOWER_BED, BLURRED, END];
const wider = (stop: Stop): Stop => ({ ...stop, fov: stop.fov * 1.32 });
const TALL: readonly Stop[] = [
  { ...START, pos: [0, 0.6, 0.92], aim: [0, 9, 3.2], fov: 50 },
  wider(WALK),
  wider(DEEPER),
  { ...wider(FLOWER_BED), aim: [2.95, 16, 1], shade: 1.3, side: 0.45 },
  wider(BLURRED),
  { ...END, pos: [0.45, 5.2, 0.34], aim: [0.02, 9, 2.7], fov: 60 },
];

const posed = (
  model: number,
  ahead: number,
  right: number,
  up: number,
  size: number,
  a: number,
  b: number,
  turn: number,
): Posed => ({ model, ahead, right, up, size, tilt: [a, b], turn });
/** The flowers of the close view. */
const CLOSE = [
  posed(1, 0.62, 0.17, 0.035, 1.12, 0.42, -0.1, 1.2),
  posed(4, 0.95, 0.4, 0.1, 1.2, 0.3, 0.15, 4),
  posed(0, 0.8, 0.31, -0.1, 1.05, 0.5, 0.1, 2.4),
  posed(7, 0.75, 0.02, 0.02, 1.1, 0.1, 0.1, 0.6),
  posed(3, 1.35, 0.3, 0.17, 1.25, 0.25, -0.12, 5.1),
  posed(2, 1.5, 0.72, 0.02, 1.2, 0.35, 0, 3),
  posed(5, 1.25, 0.06, -0.09, 1.1, 0.4, 0.05, 0),
];
const CLEARINGS: readonly Vec3[] = [
  [2.6, 12.5, 0.95],
  [2.1, 13.1, 0.7],
  [0.62, 6.2, 0.42],
  [0.5, 7, 0.36],
  [0.3, 7.9, 0.36],
];

/** Darkens the picture softly where text stands on it. */
const FINISH = /* glsl */ `
  uniform float shade, side;
  vec3 finish(vec3 c, vec2 u) {
    vec2 q = (u - vec2(0.5, 0.64)) / vec2(0.36, 0.19);
    float k = (1.0 - 0.5 * smoothstep(0.34, 0.92, u.y)) * (1.0 - 0.46 * exp(-dot(q, q)));
    return c * mix(1.0, k, shade) * (1.0 - side * (1.0 - smoothstep(0.12, 0.66, u.x)));
  }
`;

export async function storm(place: Place): Promise<World> {
  const { canvas, signal, quality } = place;
  let stops = upright() ? TALL : WIDE;
  const light = lights();
  const text = { shade: uniform(1), side: uniform(0) };
  const engine = new Engine({
    canvas,
    quality,
    curve: "agx",
    finish: FINISH,
    finishUniforms: text,
    look: {
      contrast: 1.35,
      saturation: 1.3,
      exposure: 0.9,
      bloom: 0.06,
      focus: START.focus,
      blur: START.blur,
      far: START.far,
      veil: 0,
      veilColor: [0.027, 0.043, 0.07],
      vignette: 0.22,
    },
    resize,
    update,
    prepare,
    shown: place.shown,
    failed: place.failed,
  });
  const { scene, camera, look } = engine;
  camera.near = 0.06;
  camera.far = 4000;

  const [shape, detail, file] = await Promise.all([
    volume(density, { size: [256, 256, 128], columns: 16, channels: 1, repeat: false }, signal),
    volume(noise, { size: [64, 64, 64], columns: 8, channels: 2, repeat: true }, signal),
    model(figure, signal),
  ]).catch((reason: unknown) => {
    engine.dispose();
    throw reason;
  });

  const next = random(4);
  const shadows = new Scene();
  const cloud = new Cloud(engine, light, shape, detail);
  const flowers = new Flowers(
    scene,
    shadows,
    light,
    {
      walk: stops.map((stop) => stop.pos),
      clearings: CLEARINGS,
      close: { pos: FLOWER_BED.pos, aim: FLOWER_BED.aim, flowers: CLOSE },
    },
    next,
  );
  const grass = new Grass(scene, light, next);
  scene.add(cloud.sky, ground(light));
  person(scene, shadows, light, file);

  // Loose petals in the wind.
  const petals = new InstancedBufferGeometry().copy(loosePetal() as InstancedBufferGeometry);
  const seeds = Float32Array.from({ length: 90 * 4 }, next);
  petals.setAttribute("seed", new InstancedBufferAttribute(seeds, 4));
  petals.instanceCount = 90;
  scene.add(solid(petals, paint(light, LOOSE_VERTEX, FLOWER)));

  // Shadows fall from the heart of the storm towards the camera.
  const sun = new OrthographicCamera(-9, 9, 7, -5, 1, 60);
  const middle = new Vector3(0, 6.5, 0.4);
  sun.up.set(0, 0, 1);
  sun.position.copy(middle).addScaledVector(light.keyDir.value, 30);
  sun.lookAt(middle);
  sun.updateMatrixWorld();
  light.shadowMatrix.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
  let shadowMap = shadowTarget(1024);
  light.shadowMap.value = shadowMap.depthTexture;

  let points: Track = [[0, 0]];
  let calmUntil = 6;
  let strikes: readonly number[] = [];

  function resize(level: Quality) {
    cloud.resize(engine.width, engine.height, level);
    flowers.reset(level.plants);
    grass.thin(level.plants);
    if (shadowMap.width === level.shadow) return;
    shadowMap.dispose();
    shadowMap = shadowTarget(level.shadow);
    light.shadowMap.value = shadowMap.depthTexture;
  }

  function prepare() {
    light.time.value = engine.time;
    light.eye.value.copy(camera.position);
    light.pixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / engine.height;
    cloud.draw();
    flowers.sort(camera);
    grass.follow(camera);
    engine.renderer.setRenderTarget(shadowMap);
    engine.renderer.clear(true, true, false);
    engine.renderer.render(shadows, sun);
  }

  function update() {
    const { time, still, mouse } = engine;
    const stop = between(stops, place.stop ?? along(points, engine.scroll, still));
    // The mouse moves the head a little, and so does breath.
    const right = mouse.x * 0.22 + (still ? 0 : Math.sin(time * 0.23) * 0.03);
    const up = mouse.y * -0.07 + (still ? 0 : Math.sin(time * 0.31) * 0.012);
    const [x, y, z] = stop.pos;
    camera.position.set(x + right, y, hill(x, y) + z + up);
    camera.lookAt(stop.aim[0] + mouse.x * 0.077, stop.aim[1], stop.aim[2]);
    camera.fov = stop.fov;
    look.focus = stop.focus;
    look.blur = stop.blur;
    look.far = stop.far;
    look.veil = stop.veil;
    text.shade.value = stop.shade;
    text.side.value = stop.side;

    // Lightning: two flickers, then quiet for a while.
    if (still) strikes = [];
    else if (time > calmUntil) {
      calmUntil = time + 9 + 14 * Math.random();
      strikes = [time, time + 0.2];
      cloud.strike();
    }
    light.flash.value = strikes.reduce((most, begin) => {
      const age = time - begin;
      return age < 0 ? most : Math.max(most, Math.exp(-age * 4.5) * smooth(0, 0.05, age));
    }, 0);
  }

  return {
    engine,
    compile: () => engine.compile([shadows, sun], ...cloud.passes.map((p) => [p.scene] as const)),
    layout() {
      stops = upright() ? TALL : WIDE;
      const screen = innerHeight;
      const [work, about, background, contact] = [top("#work"), top("#about"), top("#background"), top("#contact")];
      points = track([
        [0, 0],
        [work - 0.35 * screen, 1],
        [about - screen, 1.7],
        [about - 0.12 * screen, 2],
        [about + 0.08 * screen, 2],
        [background - 0.45 * screen, 2.5],
        [contact - 0.95 * screen, 2.55],
        [contact - 0.1 * screen, 3],
        [1e7, 3],
      ]);
    },
  };
}
