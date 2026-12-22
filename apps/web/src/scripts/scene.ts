import type { Stage } from "../scene/stage.ts";

/** The scene while its picture is on screen. Null before that, on devices that never draw it, and if it is lost. */
let stage: Stage | null = null;
const listeners: ((s: Stage | null) => void)[] = [];

export const scene = () => stage;

/** Runs `then` each time the scene comes up (with the scene) or goes away (with null). */
export function onScene(then: (s: Stage | null) => void) {
  listeners.push(then);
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
  next.onChange = (up) => {
    stage = up ? next : null;
    document.documentElement.classList.toggle("scene-on", up);
    for (const then of listeners) then(stage);
  };
  next.start();
}
