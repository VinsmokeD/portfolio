import { findings, HOSTS, PORTS, type ScanResult, scan, speeds } from "@allabadi/range";
import { need, play, span } from "./dom.ts";
import { signal } from "./scene.ts";

export const pace = (perSecond: number) =>
  perSecond < 1
    ? `1 connection every ${Math.round(1 / perSecond)} seconds`
    : `${perSecond} ${perSecond === 1 ? "connection" : "connections"} a second`;

/** What each rule made of the scan, in a sentence. */
export function reading({ takes, fast, slow }: ScanResult): string {
  if (fast !== null) {
    return `Too loud. The short rule fires after ${span(fast)}, with ${Math.round((1 - fast / takes) * 100)}% of the scan still to go.`;
  }
  if (slow !== null) {
    return `Slow enough to hide from the short rule. The long one still adds it up and fires after ${span(slow)}.`;
  }
  return "Neither rule fires.";
}

const hosts = [...new Set(findings.map((f) => f.host))];
const serial = (host: number, port: number) => host * PORTS + (port % PORTS);
const risky = new Set(findings.map((f) => serial(hosts.indexOf(f.host), f.port)));
const open = new Set([
  ...risky,
  ...hosts.flatMap((_, i) => [22, 53, 80, 443, 139].filter((_, k) => (k + i) % 2 === 0).map((p) => serial(i, p))),
]);

function draw(canvas: HTMLCanvasElement, done: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const style = getComputedStyle(canvas);
  const [waiting, closed, ink, attack] = ["--line", "--quiet", "--ink", "--attack"].map((c) =>
    style.getPropertyValue(c).trim(),
  ) as [string, string, string, string];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < HOSTS * PORTS; i++) {
    const [host, port] = [Math.floor(i / PORTS), i % PORTS];
    // The scan takes the same port on every machine before it moves to the next.
    const seen = port * HOSTS + host < done;
    ctx.fillStyle = !seen ? waiting : risky.has(i) ? attack : open.has(i) ? ink : closed;
    ctx.globalAlpha = seen && !open.has(i) ? 0.5 : 1;
    ctx.beginPath();
    ctx.arc(host * 210 + 10 + (port % 10) * 19, 12 + Math.floor(port / 10) * 20, seen && open.has(i) ? 7 : 4.5, 0, 7);
    ctx.fill();
  }
}

export function supernova(root: HTMLElement) {
  const speed = need<HTMLInputElement>("[data-speed]", root);
  const go = need<HTMLButtonElement>("[data-scan]", root);
  const canvas = need<HTMLCanvasElement>("[data-ports]", root);
  const status = need("[data-scan-status]", root);
  const said = need("[data-scan-verdict]", root);
  const rows = [...root.querySelectorAll<HTMLElement>("[data-finding]")];
  const total = HOSTS * PORTS;
  let stop = () => {};

  const rate = () => speeds[speed.valueAsNumber] ?? 1;

  const show = (part: number, result: ScanResult) => {
    const done = part * total;
    const at = part * result.takes;
    draw(canvas, done);
    for (const row of rows) {
      const [host = "", port = "0"] = (row.dataset.finding ?? "").split(":");
      const order = (Number(port) % PORTS) * HOSTS + hosts.indexOf(host);
      row.classList.toggle("waiting", order >= done);
    }
    for (const name of ["fast", "slow"] as const) {
      const fires = result[name];
      const row = need(`[data-rule=${name}]`, root);
      const fired = fires !== null && at >= fires;
      row.classList.toggle("fired", fired);
      need("strong", row).textContent = fired ? `Fired at ${span(fires)}` : part >= 1 ? "Silent" : "Watching";
    }
  };

  const rest = () => {
    stop();
    go.disabled = false;
    const result = scan(rate());
    need("[data-speed-out]", root).textContent = pace(rate());
    status.textContent = `The whole scan would take ${span(result.takes)}.`;
    said.textContent = reading(result);
    show(1, result);
  };

  speed.addEventListener("input", rest);
  go.addEventListener("click", () => {
    stop();
    go.disabled = true;
    const result = scan(rate());
    said.textContent = "";
    let before = -1;
    stop = play(
      5000,
      (t) => {
        show(t, result);
        const at = t * result.takes;
        status.textContent = t < 1 ? "Scanning. Time is sped up." : `Done in ${span(result.takes)} of lab time.`;
        const fires = [result.fast, result.slow].some((f) => f !== null && f > before && f <= at);
        signal("attack");
        if (fires) signal("detect");
        before = at;
      },
      () => {
        go.disabled = false;
        said.textContent = reading(result);
      },
    );
  });
  // The dots are drawn in the colours of the theme.
  document.documentElement.addEventListener("theme", rest);
  rest();
}
