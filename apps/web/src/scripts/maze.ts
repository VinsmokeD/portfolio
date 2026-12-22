import { type Move, patrol, type Run, replay, type Trip, toward, type Way } from "@allabadi/range";
import { type Cell, ENTRY, EXIT, isOpen, route, SIZE } from "@allabadi/range/maze";
import { calm, need, play, plural, span } from "./dom.ts";
import { onScene, scene } from "./scene.ts";

const KEYS: Record<string, Way> = {
  ArrowUp: "u",
  ArrowDown: "d",
  ArrowLeft: "l",
  ArrowRight: "r",
  w: "u",
  s: "d",
  a: "l",
  d: "r",
};
const NAMES: Record<Way, string> = { u: "up", d: "down", l: "left", r: "right" };
const RULES: Record<Trip, string> = {
  walls: `${patrol.walls.count} walls hit in ${patrol.walls.window} seconds`,
  speed: `${patrol.speed.count} steps in ${patrol.speed.window} seconds`,
};

/** How it went, in a sentence. */
export function outcome(run: Run): string {
  const time = span(run.ms / 1000);
  return run.alerts.length
    ? `Out in ${time}. You were seen ${plural(run.alerts.length, "time")}.`
    : `Out in ${time}, unseen.`;
}

/** Which way a drag points: along its longer side, or the other one when a wall is in the way. */
export function steer(at: Cell, dx: number, dy: number): Way | null {
  const across: Way = dx < 0 ? "l" : "r";
  const along: Way = dy < 0 ? "u" : "d";
  const wants = [
    { way: across, by: Math.abs(dx) },
    { way: along, by: Math.abs(dy) },
  ]
    .filter((w) => w.by > 0.6)
    .sort((a, b) => b.by - a.by);
  return (wants.find((w) => isOpen(at, toward(at, w.way))) ?? wants[0])?.way ?? null;
}

interface Totals {
  runs: number;
  unseen: number;
  best: number | null;
}

export function maze(root: HTMLElement) {
  const field = need("[data-field]", root);
  const plan = need<SVGSVGElement>("svg", field);
  const light = need<SVGCircleElement>("[data-plan-light]", field);
  const status = need("[data-maze-status]", root);
  const again = need<HTMLButtonElement>("[data-again]", root);
  const show = need<HTMLButtonElement>("[data-show]", root);
  let moves: Move[] = [];
  let began = 0;
  let run = replay([]);
  let seen = 0;
  let watch = 0;
  let stop = () => {};
  let guided = false;
  let near = false;

  const place = (cell: Cell, jump = false) => {
    light.setAttribute("cx", String(cell[0] + 0.5));
    light.setAttribute("cy", String(cell[1] + 0.5));
    if (near) scene()?.put(cell, jump);
  };

  const meters = () => {
    const now = moves.length ? performance.now() - began : 0;
    let at: Cell = ENTRY;
    const recent = { walls: 0, speed: 0 };
    for (const [ms, way] of moves) {
      const next = toward(at, way);
      const free = isOpen(at, next);
      const rule = free ? "speed" : "walls";
      if (now - ms < patrol[rule].window * 1000) recent[rule]++;
      if (free) at = next;
    }
    for (const rule of ["walls", "speed"] as const) {
      need<HTMLMeterElement>(`[data-watch=${rule}] meter`, root).value = Math.min(recent[rule], patrol[rule].count);
    }
  };

  const reset = (say = "Drag the light, or use the arrows.") => {
    stop();
    clearInterval(watch);
    watch = 0;
    moves = [];
    run = replay([]);
    seen = 0;
    guided = false;
    show.disabled = false;
    plan.classList.remove("solved");
    status.textContent = say;
    place(ENTRY, true);
    meters();
  };

  const totals = (t: Totals) => {
    if (!t.runs) return;
    const line = need("[data-totals]", root);
    line.textContent = `${t.unseen.toLocaleString("en")} of ${plural(t.runs, "run")} got out unseen.${t.best ? ` Fastest: ${span(t.best / 1000)}.` : ""}`;
    line.hidden = false;
  };

  /** Sends the moves, not the score. The server plays them again and works the score out itself. */
  const report = async () => {
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ moves }),
      });
      if (res.ok) totals((await res.json()) as Totals);
    } catch {
      // No API here: the game works without it.
    }
  };

  const move = (way: Way) => {
    if (run.out || guided) return;
    if (!moves.length) {
      plan.classList.remove("solved");
      began = performance.now();
      watch = window.setInterval(meters, 200);
    }
    moves.push([Math.round(performance.now() - began), way]);
    run = replay(moves);
    place(run.at);
    meters();
    const latest = run.alerts[run.alerts.length - 1];
    if (run.out) {
      clearInterval(watch);
      status.textContent = outcome(run);
      void report();
    } else if (latest && run.alerts.length > seen) {
      status.textContent = `Seen: ${RULES[latest.rule]}. ${plural(run.alerts.length, "alert")} so far.`;
    } else if (moves.length === 1) {
      status.textContent = "They are watching. Mind the walls, and take your time.";
    }
    seen = run.alerts.length;
  };

  /** The page position as a place in the maze, in cells. The scene is fixed to the window, the drawing is not. */
  const cellsAt = (x: number, y: number): [number, number] => {
    const stage = scene();
    if (stage) {
      const [ax, ay] = stage.locate([0, 0]);
      const [bx, by] = stage.locate([SIZE - 1, SIZE - 1]);
      return [((x - ax) / (bx - ax)) * (SIZE - 1) + 0.5, ((y - ay) / (by - ay)) * (SIZE - 1) + 0.5];
    }
    const box = plan.getScreenCTM()?.inverse();
    if (!box) return [-9, -9];
    const p = new DOMPoint(x, y).matrixTransform(box);
    return [p.x, p.y];
  };

  let holding = false;
  let stuck = "";
  const offset = (x: number, y: number): [number, number] => {
    const [cx, cy] = cellsAt(x, y);
    return [cx - run.at[0] - 0.5, cy - run.at[1] - 0.5];
  };
  const grab = (x: number, y: number) => {
    const [dx, dy] = offset(x, y);
    return !run.out && !guided && Math.hypot(dx, dy) < 1.8;
  };
  const drag = (x: number, y: number) => {
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = offset(x, y);
      const way = steer(run.at, dx, dy);
      if (!way) {
        stuck = "";
        return;
      }
      const wall = `${run.at}${way}`;
      const free = isOpen(run.at, toward(run.at, way));
      if (!free && stuck === wall) return; // leaning on the same wall counts once
      stuck = free ? "" : wall;
      move(way);
      if (!free || run.out) return;
    }
  };
  field.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || !grab(e.clientX, e.clientY)) return;
    holding = true;
    stuck = "";
    field.setPointerCapture(e.pointerId);
  });
  field.addEventListener("pointermove", (e) => {
    if (holding) drag(e.clientX, e.clientY);
  });
  for (const end of ["pointerup", "pointercancel"] as const) {
    field.addEventListener(end, () => {
      holding = false;
    });
  }
  // A finger on the light drags it. A finger anywhere else still scrolls the page.
  field.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      if (t && grab(t.clientX, t.clientY)) e.preventDefault();
    },
    { passive: false },
  );
  // The whole section listens, so the keys also work right after a press on one of its buttons.
  root.addEventListener("keydown", (e) => {
    const way = e.metaKey || e.ctrlKey || e.altKey ? undefined : KEYS[e.key];
    if (!way) return;
    e.preventDefault();
    move(way);
    const ways = (Object.keys(NAMES) as Way[]).filter((w) => isOpen(run.at, toward(run.at, w)));
    field.setAttribute("aria-label", `Maze. Open: ${ways.map((w) => NAMES[w]).join(", ")}.`);
  });
  for (const b of root.querySelectorAll<HTMLButtonElement>("[data-way]")) {
    b.addEventListener("click", () => move(b.dataset.way as Way));
  }

  again.addEventListener("click", () => reset());
  show.addEventListener("click", () => {
    reset("This is the way out.");
    const stage = scene();
    if (!stage) plan.classList.add("solved");
    // Without the scene, and with less motion, the drawn way is the whole answer. It stays until the first move.
    if (!stage && calm()) return;
    guided = true;
    show.disabled = true;
    const done = () => reset("That was the way. Your turn.");
    if (stage) {
      stage.travel(route, 11_000, done);
      stop = () => stage.put(ENTRY, true);
    } else {
      stop = play(11_000, (t) => place(route[Math.round(t * (route.length - 1))] ?? EXIT), done);
    }
  });

  let asked = false;
  new IntersectionObserver(
    ([entry]) => {
      near = entry?.isIntersecting ?? false;
      if (!near) return;
      if (!guided) scene()?.put(run.at, true);
      if (asked) return;
      asked = true;
      fetch("/api/runs")
        .then(async (res) => res.ok && totals((await res.json()) as Totals))
        .catch(() => {});
    },
    { threshold: 0.25 },
  ).observe(root);
  onScene((stage) => {
    // The light changes places with the scene, so a tour that was under way cannot go on.
    if (guided) reset();
    else if (near) stage?.put(run.at, true);
  });
  reset();
}
