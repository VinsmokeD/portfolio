export const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T | null =>
  root.querySelector<T>(selector);

/** For markup this site renders itself. A missing element is a bug, so say so. */
export function need<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`missing ${selector}`);
  return found;
}

/** Builds an element. Text always goes in as text, never as markup. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: { class?: string; href?: string; src?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props.class) el.className = props.class;
  if (props.href) el.setAttribute("href", props.href);
  if (props.src) el.setAttribute("src", props.src);
  el.append(...children);
  return el;
}

const SVG = "http://www.w3.org/2000/svg";
export function s(tag: string, attrs: Record<string, string | number>, text = ""): SVGElement {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text) el.textContent = text;
  return el;
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs `work` once the page has loaded and has nothing better to do. */
export function later(work: () => void) {
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200));
  if (document.readyState === "complete") idle(work);
  else addEventListener("load", () => idle(work), { once: true });
}

/** The part that a link is taking the visitor to, and the time of the last scrolling. */
let goal: Element | null = null;
let moved = 0;

/** Follows the links and the scrolling of the page. Runs once on every page. */
export function follow() {
  addEventListener("scroll", () => {
    moved = performance.now();
  });
  // The visitor is there, or goes somewhere else.
  for (const name of ["scrollend", "wheel", "touchmove", "keydown"]) {
    addEventListener(name, () => {
      goal = null;
    });
  }
  addEventListener("click", ({ target }) => {
    const link = target instanceof Element && target.closest("a");
    if (!link) return;
    goal = document.getElementById(link.hash.slice(1));
    // Links on the page glide. A page that opens at a part is there at once.
    document.documentElement.classList.add("glide");
  });
}

/** Waits until the page stands still. */
export async function rest() {
  // After a busy moment the next frame first brings in the scrolling.
  do await new Promise(requestAnimationFrame);
  while (performance.now() - moved < 500);
}

/** Changes the layout of the page. The visitor stays at the part they are reading, or goes on to the part of a link. */
export function keepPlace(change: () => void) {
  const middle = innerHeight / 2;
  const parts = [...document.querySelectorAll("main section, main article")];
  const here = scrollY > 2 ? parts.findLast((part) => part.getBoundingClientRect().top <= middle) : undefined;
  const before = here?.getBoundingClientRect();
  change();
  if (here && before) {
    const after = here.getBoundingClientRect();
    const read = (middle - before.top) / before.height;
    scrollBy({ top: after.top + read * after.height - middle, behavior: "instant" });
  }
  // Moving the page stops a glide, so it starts again from here. A link that opened another tab has no target on this page.
  if (goal?.matches(":target")) goal.scrollIntoView();
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/** Seconds, the way a person would say them. */
export function span(seconds: number): string {
  if (seconds < 10) return `${Number(seconds.toFixed(1))} s`;
  const whole = Math.round(seconds);
  if (whole < 60) return `${whole} s`;
  const [m, rest] = [Math.floor(whole / 60), whole % 60];
  if (m < 60) return rest ? `${m} min ${rest} s` : `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
}

/** Plays `draw(0..1)` over `ms`, or jumps to the end when the visitor prefers less motion. Returns a stop. */
export function play(ms: number, draw: (t: number) => void, done: () => void = () => {}): () => void {
  if (calm()) {
    draw(1);
    done();
    return () => {};
  }
  let id = 0;
  let start = 0;
  const tick = (now: number) => {
    start ||= now;
    const t = Math.min(1, (now - start) / ms);
    draw(t);
    if (t < 1) id = requestAnimationFrame(tick);
    else done();
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}
