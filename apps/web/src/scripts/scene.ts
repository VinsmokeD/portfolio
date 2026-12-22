/**
 * Brings the world behind the page to life: the storm or the street on the home page, the rope on a project page. It
 * comes after the page itself is done, and only to devices that can draw it. Everyone else keeps the still pictures.
 */
import type { Place, Side, World } from "../scene/world.ts";
import { keepPlace, need, rest } from "./dom.ts";

const WORLDS = {
  "home-dark": async (place: Place) => (await import("../scene/storm/index.ts")).storm(place),
  "home-light": async (place: Place) => (await import("../scene/day/index.ts")).day(place),
  "work-dark": async (place: Place) => (await import("../scene/rope/index.ts")).rope(place, false),
  "work-light": async (place: Place) => (await import("../scene/rope/index.ts")).rope(place, true),
};
/**
 * In a live world the words must fit into the window. Phones held sideways and strongly zoomed pages have no room for
 * that. They keep the still pictures, and the page grows with its words.
 */
const ROOM = "(min-height: 34rem), (max-aspect-ratio: 4/5) and (min-height: 28rem)";
/** ?scene=on draws the world without a graphics card, small and slow. The browser tests use it. */
const forced = () => new URLSearchParams(location.search).get("scene") === "on";

let world: World | null = null;
let leave = new AbortController();
/** Done when the last world has let go of the graphics card. */
let free: Promise<void> | undefined;
let paused = false;
let losses = 0;

/** A demo found something. The rope shows it. */
export const signal = (side: Side) => world?.signal?.(side);

/** A device that was too slow is not asked again on the next page of this visit. */
const tired = {
  get: () => {
    try {
      return sessionStorage.getItem("still") === "1";
    } catch {
      return false;
    }
  },
  set: () => {
    try {
      sessionStorage.setItem("still", "1");
    } catch {
      // Then the next page tries again.
    }
  },
};

function wanted(): boolean {
  if (!("WebGL2RenderingContext" in window)) return false;
  if (forced()) return true;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  if (connection?.saveData || /2g/.test(connection?.effectiveType ?? "")) return false;
  if (matchMedia("(forced-colors: active)").matches || tired.get()) return false;
  // Without a graphics card the browser would draw on the processor. Ask before anything is downloaded.
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  const card = names ? String(gl.getParameter(names.UNMASKED_RENDERER_WEBGL)) : "";
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !/swiftshader|llvmpipe|basic render|software/i.test(card);
}

async function start(stage: HTMLElement) {
  const root = document.documentElement;
  leave = new AbortController();
  const here = leave;
  const { signal: left } = here;
  const canvas = document.createElement("canvas");
  const pause = need<HTMLButtonElement>("[data-pause]");
  let made: World | undefined;
  left.addEventListener("abort", () => {
    root.classList.remove("live");
    pause.hidden = true;
    canvas.remove();
    if (made) free = made.engine.dispose();
    world = null;
  });
  stage.append(canvas);

  /** The first good picture is there: the page changes over to the world. */
  const shown = async () => {
    await rest();
    if (left.aborted || !made) return;
    const { engine, layout } = made;
    keepPlace(() => root.classList.add("live"));
    engine.scroll = scrollY;
    pause.hidden = false;
    world = made;
    let queued = 0;
    const resized = new ResizeObserver(() => {
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(() => {
        if (left.aborted) return;
        layout();
        engine.wake();
      });
    });
    resized.observe(document.body);
    left.addEventListener("abort", () => resized.disconnect());
  };

  const name = `${stage.dataset.world}-${root.dataset.theme}` as keyof typeof WORLDS;
  try {
    await free;
    left.throwIfAborted();
    made = await WORLDS[name]({
      canvas,
      quality: forced() ? "draft" : undefined,
      signal: left,
      shown,
      failed: (why) => {
        if (left.aborted) return;
        keepPlace(() => here.abort());
        if (why === "slow") tired.set();
        // Waking up from sleep can cost a page its graphics card for a moment.
        else if (++losses < 3) setTimeout(() => here === leave && void start(stage), 1000);
      },
    });
    const { engine, layout, compile } = made;
    await document.fonts.ready;
    await rest();
    left.throwIfAborted();
    // The world measures the page as it will be once it is live. Nothing of that is painted yet.
    const y = scrollY;
    root.classList.add("live");
    layout();
    root.classList.remove("live");
    scrollTo({ top: y, behavior: "instant" });
    await compile();
    left.throwIfAborted();
    const hold = () => {
      engine.paused = paused;
      pause.setAttribute("aria-pressed", String(paused));
      engine.wake();
    };
    hold();
    pause.addEventListener(
      "click",
      () => {
        paused = !paused;
        hold();
      },
      { signal: left },
    );
    engine.start();
  } catch (reason) {
    if (left.aborted) made?.engine.dispose();
    else {
      console.warn("The still pictures stay:", reason);
      here.abort();
    }
  }
}

/** Starts the world of this page and theme. It changes with the theme, and stops while the window is too small. */
export function loadScene() {
  const stage = document.querySelector<HTMLElement>(".stage");
  if (!stage || !wanted()) return;
  const room = matchMedia(ROOM);
  const change = () => {
    keepPlace(() => leave.abort());
    if (room.matches) void start(stage);
  };
  document.documentElement.addEventListener("theme", change);
  room.addEventListener("change", change);
  change();
}
