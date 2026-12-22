import type { Engine, Failure, Quality } from "./engine.ts";

/** What the page gives a world. */
export interface Place {
  canvas: HTMLCanvasElement;
  /** Always draw at this quality. For still pictures, and `draft` for tests. */
  quality?: Quality | "draft" | undefined;
  /** Keep the camera at this stop. For still pictures. */
  stop?: number | undefined;
  /** Ends the loading, and later every listener, when the visitor leaves for the other theme. */
  signal: AbortSignal;
  /** The first good picture is on the canvas. */
  shown: () => void;
  /** The world has stopped: the page goes back to its still pictures. */
  failed: (why: Failure) => void;
}

export type Side = "attack" | "detect";

/** What the page gets back. It first asks for a layout, then has the shaders compiled, then starts the engine. */
export interface World {
  engine: Engine;
  /** Reads where the parts of the page are. Runs again after every change of their size. */
  layout: () => void;
  compile: () => Promise<void>;
  /** A demo found something on one side. */
  signal?: (side: Side) => void;
}

/** Phones held upright see less to the sides, so they get their own camera. */
export const upright = () => innerWidth / innerHeight < 0.8;

/** Where an element starts on the page. */
export const top = (selector: string) => {
  const found = document.querySelector(selector);
  return found ? found.getBoundingClientRect().top + scrollY : 0;
};
