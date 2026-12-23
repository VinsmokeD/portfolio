/**
 * Light movement in the picture on the first screen: the storm turns, the wind goes through the flowers. It is drawn on
 * top of the still picture, which stays underneath, and only where the graphics card does it with time to spare.
 */
import { $, calm } from "./dom.ts";
import { steady } from "./steady.ts";

const VERTEX = `#version 300 es
uniform vec4 fit;
out vec2 uv;
void main() {
  vec2 at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(at * 2. - 1., 0, 1);
  uv = (vec2(at.x, 1. - at.y) - fit.xy) / fit.zw;
}`;

/**
 * `map` holds six grey pictures, one under the other: what hides the sky, how far the wind moves it, how near it is,
 * where the clouds go (x and y), and what is water. `sky` is the picture without anything in front of it.
 */
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D full, sky, map;
uniform vec2 eye;
uniform float time, ratio;
in vec2 uv;
out vec4 color;

float read(float strip, vec2 at) {
  return texture(map, vec2(at.x, (strip + clamp(at.y, .002, .998)) / 6.)).r;
}

/** The picture between its dots. Reading it plainly would make it soft wherever it moves (this is Catmull-Rom). */
vec3 crisp(vec2 at) {
  vec2 dots = vec2(textureSize(full, 0));
  vec2 dot = floor(at * dots - .5) + .5, f = at * dots - dot;
  vec2 before = f * (-.5 + f * (1. - .5 * f)), after = f * f * (-.5 + .5 * f), mid = 1. - before - after;
  vec2 b = (dot - 1.) / dots, a = (dot + 2.) / dots, m = (dot + f * (.5 + f * (2. - 1.5 * f)) / mid) / dots;
  vec4 sum = vec4(texture(full, m).rgb, 1) * mid.x * mid.y;
  sum += vec4(texture(full, vec2(b.x, m.y)).rgb, 1) * before.x * mid.y;
  sum += vec4(texture(full, vec2(a.x, m.y)).rgb, 1) * after.x * mid.y;
  sum += vec4(texture(full, vec2(m.x, b.y)).rgb, 1) * mid.x * before.y;
  sum += vec4(texture(full, vec2(m.x, a.y)).rgb, 1) * mid.x * after.y;
  return sum.rgb / sum.a;
}

void main() {
  float near = read(2., uv);
  // Gusts cross the field from left to right. What is far away is reached later.
  float far = 1. / max(near, .06);
  float x = (uv.x - .5) * ratio * far;
  float gust = .62 * sin(x * .8 + far * .55 - time * 1.05) + .3 * sin(x * 2.1 - far * .9 - time * 1.75) + .16 * sin(x * 5.3 - time * 3.1);
  gust *= .75 + .4 * sin(time * .23 + x * .35);
  vec2 wind = vec2(gust, .22 * gust * gust) * read(1., uv) * vec2(.0042, .0042 * ratio);
  float wet = read(5., uv);
  if (wet > .01) {
    // Small waves, closer together towards the horizon.
    vec2 w = vec2(uv.x * 90., 1.);
    wind += wet * vec2(sin(uv.y * 900. + time * 1.7 + 3. * sin(uv.x * 40.)), .6 * sin(uv.x * 160. + uv.y * 500. - time * 2.1)) * vec2(.0011, .0011 * ratio);
  }
  vec2 at = uv - wind - eye * near * vec2(.004, .002 * ratio);
  // The clouds: two layers that take turns, so that one can start again while the other is seen.
  vec2 flow = vec2(read(3., uv), read(4., uv)) * 2. - 1.;
  float turn = time / 15. + .22 * sin(uv.x * 7. + uv.y * 4.);
  vec2 turns = fract(vec2(turn, turn + .5));
  vec3 moved = mix(
    texture(sky, uv - flow * (turns.x - .5) * .017).rgb,
    texture(sky, uv - flow * (turns.y - .5) * .017).rgb,
    abs(2. * turns.x - 1.)
  );
  color = vec4(crisp(at) + (1. - read(0., at)) * (moved - texture(sky, at).rgb), 1);
}`;

/** For tests and for a look on a computer without a graphics card. */
const forced = new URLSearchParams(location.search).get("motion") === "on";

/** The card turned out to be too slow. It is not asked again on this page, not even for the other theme. */
let slow = false;

/** Starts the movement in `scene`, and again whenever its picture changes. */
export function motion(scene: HTMLElement) {
  if (calm()) return;
  const pause = $<HTMLButtonElement>("[data-pause]", scene);
  let stop = () => {};
  let turn = 0;
  const start = async () => {
    stop();
    if (slow) return;
    const mine = ++turn;
    const running = await play(scene, pause).catch(() => null);
    if (!running) return;
    if (mine === turn) stop = running;
    else running();
  };
  document.documentElement.addEventListener("theme", () => void start());
  matchMedia("(max-aspect-ratio: 4/5)").addEventListener("change", () => void start());
  void start();
}

async function play(scene: HTMLElement, pause: HTMLButtonElement | null): Promise<(() => void) | null> {
  const img = [...scene.querySelectorAll("img")].find((i) => i.checkVisibility());
  const source = img?.parentElement?.querySelector("source");
  const from = source && matchMedia(source.media).matches ? source : img;
  if (!img || !from?.dataset.sky || !from.dataset.map) return null;

  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    failIfMajorPerformanceCaveat: !forced,
  });
  if (!gl) return null;
  const end = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  if (!forced && SOFTWARE.test(card(gl))) {
    end();
    return null;
  }

  const load = async (url: string) => createImageBitmap(await (await fetch(url)).blob());
  const [full, sky, map] = await Promise.all([
    img.decode().then(() => createImageBitmap(img)),
    load(from.dataset.sky),
    load(from.dataset.map),
  ]);
  const program = await link(gl);
  if (!program) {
    end();
    return null;
  }
  for (const [i, picture] of [full, sky, map].entries()) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, ["full", "sky", "map"][i] ?? ""), i);
  }
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [fit, eye, time] = [at("fit"), at("eye"), at("time")];
  const ratio = full.width / full.height;
  const most = full.width;
  gl.uniform1f(at("ratio"), ratio);
  for (const picture of [full, sky, map]) picture.close();

  /** Puts the picture where the still one is, just as sharp. */
  const size = () => {
    const { clientWidth: w, clientHeight: h } = scene;
    const wide = Math.max(w, h * ratio);
    const dots = Math.min(devicePixelRatio, most / wide);
    canvas.width = Math.round(w * dots);
    canvas.height = Math.round(h * dots);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const [x = 0.5, y = 0.5] = getComputedStyle(img)
      .objectPosition.split(" ")
      .map((v) => Number.parseFloat(v) / 100);
    const [fw, fh] = [wide / w, wide / ratio / h];
    gl.uniform4f(fit, (1 - fw) * x, (1 - fh) * y, fw, fh);
  };
  size();
  const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  if (!forced && !quick(gl, canvas, draw)) {
    end();
    return null;
  }

  const smooth = steady();
  let id = 0;
  let last = 0;
  let drawn = 0;
  let clock = 0;
  let seen = true;
  let paused = false;
  let [ex, ey, tx, ty] = [0, 0, 0, 0];
  const frame = (now: number) => {
    id = requestAnimationFrame(frame);
    const step = last ? now - last : 16;
    last = now;
    if (!smooth(step) && !forced) return leave();
    clock += Math.min(step, 50) / 1000;
    ex += (tx - ex) * Math.min(1, step / 260);
    ey += (ty - ey) * Math.min(1, step / 260);
    // A screen with more than 100 pictures a second gets every second or third one. Wind and clouds need no more.
    if (now - drawn < 9) return;
    drawn = now;
    gl.uniform2f(eye, ex, ey);
    gl.uniform1f(time, clock);
    draw();
  };
  const go = () => {
    cancelAnimationFrame(id);
    last = 0;
    if (seen && !paused && !document.hidden) id = requestAnimationFrame(frame);
  };

  const done = new AbortController();
  const { signal } = done;
  const watch = new IntersectionObserver(([entry]) => {
    seen = entry?.isIntersecting ?? true;
    go();
  });
  const sized = new ResizeObserver(() => {
    size();
    draw();
  });
  const halt = () => {
    // Only once: by the second time the button may belong to the next movement.
    if (signal.aborted) return;
    done.abort();
    cancelAnimationFrame(id);
    watch.disconnect();
    sized.disconnect();
    if (pause) pause.hidden = true;
  };
  const stop = () => {
    halt();
    canvas.remove();
    end();
  };
  /** The card is too slow after all: back to the still picture, softly. */
  const leave = () => {
    slow = true;
    halt();
    canvas.animate({ opacity: 0 }, { duration: 400, fill: "forwards" }).finished.then(stop, stop);
  };
  canvas.addEventListener("webglcontextlost", stop, { signal });
  document.addEventListener("visibilitychange", go, { signal });
  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      tx = (e.clientX / innerWidth) * 2 - 1;
      ty = (e.clientY / innerHeight) * 2 - 1;
    },
    { signal, passive: true },
  );
  if (pause) {
    pause.hidden = false;
    pause.setAttribute("aria-pressed", "false");
    pause.addEventListener(
      "click",
      () => {
        paused = !paused;
        pause.setAttribute("aria-pressed", String(paused));
        go();
      },
      { signal },
    );
  }
  canvas.className = "moving";
  canvas.setAttribute("aria-hidden", "true");
  img.closest(".picture")?.after(canvas);
  watch.observe(scene);
  sized.observe(scene);
  return stop;
}

/** The names of drawing in software, which would take the time that the rest of the page needs. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

function card(gl: WebGL2RenderingContext) {
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  return String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

async function link(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, text] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  // Many cards build the program beside the page. Asking for the result too early would make the page wait for it.
  const beside = gl.getExtension("KHR_parallel_shader_compile");
  while (beside && !gl.getProgramParameter(program, beside.COMPLETION_STATUS_KHR)) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  return program;
}

/** Measures how long one picture takes, first on a small part of it, and says if there is time to spare. */
function quick(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, draw: () => void) {
  const dot = new Uint8Array(4);
  const took = (parts: number, times: number) => {
    gl.viewport(0, 0, Math.ceil(canvas.width / parts), Math.ceil(canvas.height / parts));
    const start = performance.now();
    for (let i = 0; i < times; i++) draw();
    // Reading one dot waits until everything is drawn.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
    return performance.now() - start;
  };
  took(8, 1);
  return took(4, 4) < 12 && took(1, 3) < 21;
}
