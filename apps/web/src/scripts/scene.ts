import type { Stage } from "../scene/stage.ts";

/** The running scene, or null while it loads and on devices that do not draw it. */
let stage: Stage | null = null;
const waiting: ((s: Stage) => void)[] = [];

export const scene = () => stage;

/** Runs `then` once the scene is up. Never, if it never comes up. */
export function whenScene(then: (s: Stage) => void) {
  if (stage) then(stage);
  else waiting.push(then);
}

const wanted = () => {
  const link = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return "WebGL2RenderingContext" in window && link?.saveData !== true;
};

/** Loads the scene after the page itself is done, and swaps the stills for it when its first picture is ready. */
export async function loadScene() {
  if (!wanted()) return;
  const { Stage } = await import("../scene/stage.ts");
  const canvas = document.getElementById("scene") as HTMLCanvasElement;
  const windows = [...document.querySelectorAll<HTMLElement>("[data-view]")].map((el) => ({
    el,
    view: el.dataset.view as "hero" | "split" | "maze" | "floor",
  }));
  const next = new Stage(canvas, windows, matchMedia("(prefers-reduced-motion: reduce)").matches);
  next.onChange = (up) => document.documentElement.classList.toggle("scene-on", up);
  if (!next.start()) return;
  stage = next;
  for (const then of waiting.splice(0)) then(next);
}
