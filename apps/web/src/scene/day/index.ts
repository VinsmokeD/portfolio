/** The light world: a street by the sea. Scrolling walks along it, past one painted wall for each project. */
import { walls as painted } from "@allabadi/brand";
import { OrthographicCamera, Scene, Vector3 } from "three";
import plaster from "../../assets/worlds/plaster.avif?url";
import stone from "../../assets/worlds/stone.avif?url";
import citrus from "../../assets/worlds/tree.bin?url";
import { model, surface } from "../assets.ts";
import { backdrop, Engine, type Quality, shadowTarget, solid, uniform } from "../engine.ts";
import { lerp, smooth, type Vec3 } from "../math.ts";
import { type Place, top, upright, type World } from "../world.ts";
import { light as lights, linear, paint, sunAt } from "./light.ts";
import { JOINT_VERTEX, SEA, SKY, SKY_VERTEX } from "./shaders.ts";
import { quad, Street } from "./street.ts";
import { tree } from "./tree.ts";
import { read } from "./words.ts";

/** A place in the street where the camera rests, square to the wall. */
interface Rest {
  x: number;
  /** Metres to the wall, and height of the eye. */
  away: number;
  z: number;
  fov: number;
  focus: number;
  blur: number;
  far: number;
  veil: number;
  dusk: number;
  /** Where the sun stands, in degrees, and how strong it is. */
  around: number;
  up: number;
  sun: number;
}

/** A part of the page that hangs on a wall and travels with it. */
interface Pane {
  element: HTMLElement;
  rest: Rest;
}

const color = (hex: string) => linear(hex).map((v) => v * 0.93) as [number, number, number];
const WHITE: Vec3 = [0.83, 0.82, 0.79];
const COBALT = color("#1638a8");
const ORANGE: Vec3 = [0.93, 0.27, 0.006];
const LEMON: Vec3 = [0.95, 0.66, 0.03];
const BLOOD_ORANGE: Vec3 = [0.72, 0.065, 0.01];
const POTS = {
  blue: [0.03, 0.115, 0.46],
  white: [0.78, 0.77, 0.74],
  yellow: [0.9, 0.5, 0.03],
  clay: [0.55, 0.17, 0.07],
} as const satisfies Record<string, Vec3>;

/** What stands in front of each project's wall, in page order. */
const FRONTS = [
  { height: 3.2, pot: POTS.white, fruit: ORANGE, turn: 2.4 },
  { height: 3.42, pot: POTS.white, fruit: LEMON, turn: 0.9 },
  { height: 3.12, pot: POTS.yellow, fruit: ORANGE, turn: 3.9 },
  { height: 3.36, pot: POTS.blue, fruit: LEMON, turn: 5.2 },
  { height: 3.2, pot: POTS.clay, fruit: BLOOD_ORANGE, turn: 1.7 },
];
const WALLS = painted.map(({ wall, words }, i) => ({
  wall: color(wall),
  words: color(words),
  ...(FRONTS[i % FRONTS.length] as (typeof FRONTS)[number]),
}));

const one = (selector: string) => document.querySelector<HTMLElement>(selector);
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

export async function day(place: Place): Promise<World> {
  const { canvas, signal, quality } = place;
  const mirrored = document.documentElement.dir === "rtl";
  const light = lights();
  const engine = new Engine({
    canvas,
    quality,
    curve: "neutral",
    look: {
      contrast: 1.06,
      saturation: 1.1,
      exposure: 1,
      bloom: 0.025,
      focus: 7.5,
      blur: 0.003,
      far: 0.0015,
      veil: 0,
      veilColor: [0.955, 0.945, 0.925],
      vignette: 0,
    },
    resize,
    update,
    prepare,
    shown: place.shown,
    failed: place.failed,
  });
  const { scene, camera, look } = engine;
  camera.near = 0.05;
  camera.far = 12000;

  const sharpness = engine.renderer.capabilities.getMaxAnisotropy();
  const [plasterMap, stoneMap, file] = await Promise.all([
    surface(plaster, sharpness, signal),
    surface(stone, sharpness, signal),
    model(citrus, signal),
  ]).catch((reason: unknown) => {
    engine.dispose();
    throw reason;
  });

  const shadows = new Scene();
  const citrusTree = tree(file);
  const street = new Street(scene, shadows, light, citrusTree, plasterMap, stoneMap);
  const inverseView = uniform(camera.projectionMatrix.clone());
  const water = quad([-9000, 30, -24, 9000, 30, -24, 9000, 11000, -24, -9000, 11000, -24]);
  scene.add(
    solid(water, paint(light, JOINT_VERTEX, SEA, { own: { plasterMap: uniform(plasterMap) } }), 40),
    solid(backdrop(), paint(light, SKY_VERTEX, SKY, { own: { inverseView } }), 50),
  );

  const sun = new OrthographicCamera(-7, 7, 3.2, -3.2, 1, 46);
  sun.up.set(0, 0, 1);
  const middle = new Vector3();
  let shadowMap = shadowTarget(1024);
  light.shadowMap.value = shadowMap.depthTexture;

  let rests: Rest[] = [];
  let stops: number[] = [];
  let panes: Pane[] = [];
  /** Size of the canvas on the page, and how much of the street it shows to each side. */
  let [width, height, reach] = [1, 1, 7];
  /** Height of the middle of the shadow map, and half its height. */
  let [shadowMiddle, shadowHalf] = [1.5, 3.4];

  /** Pixels per metre on the wall. */
  const scale = ({ fov, away }: Rest) => height / 2 / Math.tan((fov * Math.PI) / 360) / away;

  function resize(level: Quality) {
    citrusTree.thin(level.plants);
    if (shadowMap.width === level.shadow) return;
    shadowMap.dispose();
    shadowMap = shadowTarget(level.shadow);
    light.shadowMap.value = shadowMap.depthTexture;
  }

  function prepare() {
    light.time.value = engine.time;
    light.eye.value.copy(camera.position);
    inverseView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    street.look(camera.position.x, reach);
    // The shadow map follows the camera, so that all of it is used for what is in view.
    middle.set(camera.position.x - 0.4, 0, shadowMiddle);
    sun.right = reach + 0.8;
    sun.left = -sun.right;
    sun.top = shadowHalf;
    sun.bottom = -shadowHalf;
    sun.position.copy(middle).addScaledVector(light.sunDir.value, 26);
    sun.lookAt(middle);
    sun.updateProjectionMatrix();
    sun.updateMatrixWorld();
    light.shadowMatrix.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
    light.softness.value = 7.8 / sun.right;
    engine.renderer.setRenderTarget(shadowMap);
    engine.renderer.clear(true, true, false);
    engine.renderer.render(shadows, sun);
  }

  /** The camera for a scroll position. It rests at each wall and walks in between. */
  function where(y: number): Rest | undefined {
    if (place.stop !== undefined) return rests[place.stop];
    let i = 0;
    while (i < stops.length - 2 && y > (stops[i + 1] ?? 0)) i++;
    const [a, b] = [rests[i], rests[i + 1]];
    const [from = 0, to = 1] = [stops[i], stops[i + 1]];
    if (!a || !b) return a;
    const part = (y - from) / (to - from);
    const t = engine.still ? Number(part > 0.5) : smooth(0.06, 0.94, part);
    const mixed = Object.entries(a).map(([name, value]) => [name, lerp(value, b[name as keyof Rest], t)]);
    return Object.fromEntries(mixed) as Rest;
  }

  function update() {
    const now = where(engine.scroll);
    if (!now) return;
    camera.position.set(now.x + engine.mouse.x * 0.1, -now.away, now.z - engine.mouse.y * 0.05);
    camera.lookAt(camera.position.x, 0, camera.position.z);
    camera.fov = now.fov;
    reach = Math.max(3, now.away * Math.tan((now.fov * Math.PI) / 360) * camera.aspect) * 1.02 + 0.6;
    light.dusk.value = now.dusk;
    sunAt(now.around, now.up, light.sunDir.value);
    light.sunColor.value
      .set(lerp(1.9, 1.56, now.dusk), lerp(1.7, 0.98, now.dusk), lerp(1.36, 0.46, now.dusk))
      .multiplyScalar(now.sun);
    look.focus = now.focus;
    look.blur = now.blur;
    look.far = now.far;
    look.veil = now.veil;
    // Real text stays real text: it is moved to where its wall is.
    const perMetre = scale({ ...now, away: -camera.position.y });
    for (const { element, rest } of panes) {
      const size = perMetre / scale(rest);
      const x = (rest.x - camera.position.x) * perMetre * (mirrored ? -1 : 1) + (width / 2) * (1 - size);
      const y = (camera.position.z - rest.z) * perMetre + (height / 2) * (1 - size);
      element.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${size.toFixed(4)})`;
    }
  }

  function layout() {
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const tall = upright();
    const fov = tall ? 44 : 35.1;
    const spread = Math.tan((fov * Math.PI) / 360) * 2 * (width / height);
    const rest = (x: number, away: number, z: number, more: Partial<Rest> = {}): Rest => ({
      x,
      away,
      z,
      fov,
      focus: away - 0.9,
      blur: 0.0022,
      far: 0.0008,
      veil: 0,
      dusk: 0,
      around: -131,
      up: 40,
      sun: 0.8,
      ...more,
    });
    const jobs = all(".job");
    const styles = jobs.map((_, i) => WALLS[i % WALLS.length] ?? WALLS[0]).filter((style) => style !== undefined);

    // Measures in metres. Phones see a narrow street with higher walls.
    const taller = tall ? 5.2 / 3.35 : 1;
    const [homeAway, homeEye] = tall ? [8.6, 2.72] : [8.2, 1.72];
    const [away, eye] = tall ? [8.6, 2.72] : [6.9, 1.62];
    const view = Math.max(away * spread, tall ? 2.4 : 4.4);
    // Each wall is a little wider than the screen, so that the next one stays out of the picture.
    const wide = view * 1.06;
    const homeEnd = tall ? 2.2 : 3.35;
    const first = homeEnd + (tall ? 1.5 : 2.9);
    const last = first + jobs.length * wide;
    const saying = last + (tall ? 3.2 : 7);
    const end = saying + Math.max(wide * 2.2, 8);
    const homeHeight = 3.35 * taller;

    street.clear();
    street.walls([
      { from: -16, to: homeEnd, height: homeHeight, color: WHITE },
      // A low wall lets the sea through.
      { from: homeEnd - 0.02, to: first + 0.02, height: 0.86, color: WHITE, y: 0.03, depth: 0.36 },
      ...styles.map(({ wall, height: high }, i) => ({
        from: first + i * wide,
        to: first + (i + 1) * wide,
        height: high * taller,
        color: wall,
      })),
      { from: last, to: last + 60, height: 3.4 * taller, color: WHITE },
    ]);
    street.pave(-16, last + 45);
    // On a phone the words need most of the wall, so the trees by them are young.
    const size = tall ? 0.82 : 1;
    const homeSize = tall ? 0.6 : 1;
    const homeTree = tall ? 0.42 : 1.75;
    const big = { y: -0.95, size, potSize: size, pot: POTS.blue, fruit: ORANGE };
    street.plant({ ...big, x: homeTree, size: homeSize, potSize: homeSize, turn: 0 });
    styles.forEach(({ pot, fruit, turn }, i) => {
      const x = first + (i + 0.5) * wide + (tall ? 0.46 : 0.205 * view);
      street.plant({ x, y: -0.84, size: tall ? 0.6 : 0.9, potSize: tall ? 0.62 : 0.93, turn, pot, fruit });
    });
    street.plant({ ...big, x: saying, turn: 0.25, close: true });
    street.plant({ ...big, x: end + wide * 0.5 + (tall ? 0.55 : 0.2), turn: 2.4 });
    street.drop(
      [
        [homeTree - 0.62 * homeSize, -1.5, 1.05],
        [homeTree - 0.95 * homeSize, -2, 1.05],
        [homeTree + 0.55 * homeSize, -2.2, 1.05],
        [first + 0.5 * wide - 0.08 * view, -1.3, 1],
        [first + 1.5 * wide + 0.12 * view, -1.7, 1],
        [end + 0.27 * view, -1.35, 1.05],
        [end + 0.2 * view, -1.9, 1.05],
        [end + 0.02 * view, -1.2, 1.05],
      ],
      ORANGE,
    );
    const logoAt = [end + (tall ? 0.02 : 0.225 * view), tall ? 1.24 : 1.74] as const;
    street.hangLogo(...logoAt, tall ? 0.135 : 0.176, sunAt(-128, 27), mirrored);
    [shadowMiddle, shadowHalf] = tall ? [2.4, 4.4] : [1.5, 3.3];

    // Where the camera rests, and the scroll position for each place.
    const home = rest(0, homeAway, homeEye, { around: -150, up: 34, sun: 1 });
    const works = jobs.map((_, i) => rest(first + (i + 0.5) * wide, away, eye));
    const evening = rest(end, away, eye, { dusk: 1, focus: away, around: -128, up: 27, sun: 1 });
    const nearTree = tall
      ? rest(saying - 0.25, 4.3, 3.05, { focus: 2.7, blur: 0.01, far: 0.006, around: -145, up: 36 })
      : rest(saying - 1.32, 3.3, 2.28, { focus: 1.72, blur: 0.013, far: 0.007, around: -145, up: 36 });
    rests = [
      home,
      ...works,
      nearTree,
      { ...evening, x: saying + wide * 0.62, dusk: 0, veil: 0.55, around: -131, up: 40 },
      { ...evening, x: saying + wide, veil: 0.55, dusk: 0.35 },
      evening,
    ];
    const screen = innerHeight;
    const background = top("#background");
    const bottom = document.documentElement.scrollHeight - screen;
    stops = [
      0,
      ...jobs.map((job) => job.getBoundingClientRect().top + scrollY),
      top("#about") - 0.06 * screen,
      background - 0.42 * screen,
      Math.max(top("#contact") - 0.92 * screen, background - 0.3 * screen),
      bottom - 2,
    ];
    for (let i = 1; i < stops.length; i++) stops[i] = Math.max(stops[i] ?? 0, (stops[i - 1] ?? 0) + 1);

    // The page hangs its words on the walls. CSS needs to know where a wall starts and ends on the screen.
    const place = (element: HTMLElement | null, at: Rest | undefined, high: number) => {
      if (!element || !at) return;
      element.style.transform = "none";
      element.style.setProperty("--above", `${height / 2 - (high - at.z) * scale(at)}px`);
      element.style.setProperty("--below", `${height / 2 - at.z * scale(at)}px`);
      const box = element.getBoundingClientRect();
      element.style.transformOrigin = `${-box.left}px ${-box.top}px`;
      panes.push({ element, rest: at });
    };
    panes = [];
    place(one(".hero .pane"), home, homeHeight);
    // The walls are not equally high. The words start at the same height on all of them.
    const lowest = Math.min(...styles.map((style) => style.height)) * taller;
    jobs.forEach((job, i) => {
      place(job.querySelector<HTMLElement>(".pane"), works[i], lowest);
    });

    // Then the words are painted where they are.
    const on = (at: Rest) => (x: number, y: number) =>
      [at.x + ((x - width / 2) / scale(at)) * (mirrored ? -1 : 1), at.z - (y - height / 2) / scale(at)] as const;
    for (const words of all(".hero [data-paint]")) street.write(read(words), on(home), COBALT);
    jobs.forEach((job, i) => {
      const [name, at, style] = [job.querySelector("[data-paint]"), works[i], styles[i]];
      if (name && at && style) street.write(read(name), on(at), style.words);
    });
    // The last words are not on a pane. They reach their place at the end of the page.
    const greeting = one("#contact [data-paint]");
    if (greeting) street.write(read(greeting, bottom - scrollY), on(evening), COBALT);
    update();
  }

  // A link on another wall got the keyboard focus: walk there.
  document.addEventListener(
    "focusin",
    ({ target }) => {
      if (!(target instanceof Element) || !target.matches(":focus-visible")) return;
      target.closest(".job, .hero")?.scrollIntoView({ behavior: "instant" });
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    for (const { element } of panes) element.removeAttribute("style");
  });

  return { engine, layout, compile: () => engine.compile([shadows, sun]) };
}
