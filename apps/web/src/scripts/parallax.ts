import { judge, type Outcome, type Rule, type Scenario, scenarios } from "@allabadi/range";
import { need, play, plural, s, span } from "./dom.ts";
import { scene } from "./scene.ts";

const LANE = 52;

/** What the rule was worth, in a sentence. */
export function verdict({ caughtAfter, falseAlarms }: Outcome): string {
  const extra = falseAlarms ? `, with ${plural(falseAlarms, "false alarm")}` : "";
  if (caughtAfter === null) return `Missed${extra}. The attack stayed under the rule.`;
  return `Caught ${span(caughtAfter)} after the first move${extra}.`;
}

function draw(scenario: Scenario, rule: Rule, outcome: Outcome, upTo: number, width: number): SVGElement {
  const lanes = [...new Set(scenario.events.map((e) => e.from))];
  const height = lanes.length * LANE + 22;
  const x = (t: number) => (t / scenario.length) * width;
  const y = (from: string) => lanes.indexOf(from) * LANE + 36;
  const svg = s("svg", {
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
    "aria-label": `${plural(scenario.events.length, "event")} from ${plural(lanes.length, "source")} over ${scenario.length} seconds. ${verdict(outcome)}`,
  });
  for (const from of lanes) {
    svg.append(
      s("text", { x: 0, y: y(from) - 18 }, from),
      s("line", { class: "lane", x1: 0, x2: width, y1: y(from), y2: y(from) }),
    );
  }
  for (const a of outcome.alerts) {
    if (a.t > upTo) continue;
    const from = Math.max(0, a.t - rule.window);
    svg.append(s("rect", { class: "span", x: x(from), y: y(a.from) - 11, width: x(a.t) - x(from), height: 22 }));
  }
  for (const e of scenario.events) {
    const kind = `event${e.hostile ? " hostile" : ""}${e.t > upTo ? " later" : ""}`;
    svg.append(s("line", { class: kind, x1: x(e.t), x2: x(e.t), y1: y(e.from) - 8, y2: y(e.from) + 8 }));
  }
  for (const a of outcome.alerts) {
    if (a.t <= upTo) svg.append(s("circle", { class: "alert", cx: x(a.t), cy: y(a.from), r: 8 }));
  }
  for (const t of [0, scenario.length / 2, scenario.length]) {
    const anchor = t === 0 ? "start" : t === scenario.length ? "end" : "middle";
    svg.append(s("text", { x: x(t), y: height - 2, "text-anchor": anchor }, `${t} s`));
  }
  return svg;
}

export function parallax(root: HTMLElement) {
  const count = need<HTMLInputElement>("[data-count]", root);
  const window = need<HTMLInputElement>("[data-window]", root);
  const run = need<HTMLButtonElement>("[data-run]", root);
  const log = need("[data-log]", root);
  const chart = need("[data-timeline]", root);
  let scenario = scenarios[0] as Scenario;
  let stop = () => {};

  const rule = (): Rule => ({ ...scenario.rule, count: count.valueAsNumber, window: window.valueAsNumber });

  const lines = (upTo: number) => {
    const past = scenario.events.filter((e) => e.t <= upTo).sort((a, b) => a.t - b.t);
    log.replaceChildren(
      ...past.slice(-7).map((e) => {
        const li = document.createElement("li");
        if (e.hostile) li.className = "hostile";
        li.textContent = `${e.t.toFixed(1).padStart(4)}s  ${e.from}  ${e.kind === "mail" ? "to" : e.kind}  ${e.value}`;
        return li;
      }),
    );
  };

  const show = (upTo = scenario.length) => {
    const now = rule();
    const outcome = judge(scenario.events, now);
    need("[data-count-out]", root).textContent = String(now.count);
    need("[data-window-out]", root).textContent = String(now.window);
    chart.replaceChildren(draw(scenario, now, outcome, upTo, chart.clientWidth || 480));
    if (upTo >= scenario.length) need("[data-verdict]", root).textContent = verdict(outcome);
    return outcome;
  };

  const pick = (next: Scenario) => {
    stop();
    scenario = next;
    count.valueAsNumber = next.rule.count;
    window.valueAsNumber = next.rule.window;
    need("[data-story]", root).textContent = next.attack;
    need("[data-unit]", root).textContent = next.unit;
    need("[data-source]", root).textContent = next.source;
    run.disabled = false;
    lines(next.length);
    show();
  };

  for (const input of root.querySelectorAll<HTMLInputElement>("[name=scenario]")) {
    input.addEventListener("change", () => pick(scenarios.find((x) => x.id === input.value) ?? scenario));
  }
  for (const dial of [count, window]) {
    dial.addEventListener("input", () => {
      stop();
      run.disabled = false;
      show();
    });
  }
  run.addEventListener("click", () => {
    stop();
    run.disabled = true;
    need("[data-verdict]", root).textContent = "";
    const hostile = scenario.events.filter((e) => e.hostile).map((e) => e.t);
    const { alerts } = show(0);
    let before = 0;
    stop = play(
      6000,
      (t) => {
        const upTo = t * scenario.length;
        lines(upTo);
        show(upTo);
        const passed = (at: number) => at > before && at <= upTo;
        if (alerts.some((a) => passed(a.t))) scene()?.signal("detect");
        else if (hostile.some(passed)) scene()?.signal("attack", 0.7);
        before = upTo;
      },
      () => {
        run.disabled = false;
      },
    );
  });
  pick(scenario);
  // One unit of the drawing is one pixel, so its labels stay readable on a phone.
  let width = chart.clientWidth;
  new ResizeObserver(() => {
    if (chart.clientWidth === width || run.disabled) return;
    width = chart.clientWidth;
    show();
  }).observe(chart);
}
