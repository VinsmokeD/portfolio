import { scale } from "./math.ts";
import { Renderer } from "./renderer.ts";
import { type ViewName, viewFor } from "./views.ts";

let renderer: Renderer | null = null;

/** One finished picture as a WebP data URL. Only scripts/render-stills.mjs uses this; it is not on the site. */
export function still(name: ViewName, width: number, height: number): string {
  const canvas = document.querySelector("canvas") as HTMLCanvasElement;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error("no WebGL 2");
  const quality = { dpr: 1, samples: 4, airScale: 0.5, airSteps: 48, mirror: true, wing: 11, sides: 18, sky: 2048 };
  renderer ??= new Renderer(gl, quality);
  renderer.resize(width, height);
  const view = viewFor(name, width / height);
  // The page keeps the two lamps low until a demo makes them flash.
  if (name === "split") for (const lamp of view.lights) lamp.color = scale(lamp.color, 0.62);
  renderer.render(view, 0);
  return canvas.toDataURL("image/webp", 0.76);
}
