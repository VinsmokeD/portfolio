import { fetchJson } from "./publicData.ts";
/**
 * Live security telemetry bar in #contact (#tod), accessible native <dialog> panels,
 * and shell extensions for /api/security/score, /api/attacks, and /api/ctf/{hall,submit}.
 *
 * Strictly zero inline style= attributes and zero innerHTML with API/user strings.
 * Probe arc visualization is an abstract horizon arc plot (no geographic map outline).
 */

import { ensureSession, resetSession } from "./platform.ts";
import { type PresencePayload, presentState } from "./presence.ts";

export interface HeaderCheck {
  header: string;
  ok: boolean;
  points: number;
  note: string;
}

export interface ScorePayload {
  grade: string;
  score: number;
  checks: HeaderCheck[];
  at: string;
}

export interface AttackEvent {
  at: string;
  kind: string;
  country: string | null;
  colo: string | null;
  lat: number | null;
  lon: number | null;
}

export interface HallEntry {
  handle: string;
  flag: number;
  country: string | null;
  at: string;
}

export interface ProbeArc {
  x0: number;
  x1: number;
  peak: number;
  phase: number;
  kind: string;
}

interface TermApi {
  cmds: Record<string, (args: string[]) => string | [string, string] | null>;
  files: Record<string, string>;
  print: (text: string, cls?: string) => HTMLDivElement;
  open: () => void;
  close: () => void;
  addHelp: (line: string) => void;
}

declare global {
  interface Window {
    __term?: TermApi;
  }
}

const HANDLE_RE = /^[\p{L}\p{N}_.-]{2,24}$/u;

export function validateCtfInput(handle: string, flag: string): string | null {
  const h = handle.trim();
  const f = flag.trim();
  if (!HANDLE_RE.test(h)) return "Handle must be 2-24 characters (letters, digits, _ . -).";
  if (f.length < 6 || f.length > 128) return "Flag must be between 6 and 128 characters.";
  return null;
}

export function summarizeAttacks(events: readonly AttackEvent[]): {
  total: number;
  byKind: Array<{ kind: string; count: number }>;
} {
  const counts = new Map<string, number>();
  for (const ev of events) {
    const k = ev.kind || "other";
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const byKind = [...counts.entries()]
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));
  return { total: events.length, byKind };
}

function hash01(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 0xffffffff;
}

/**
 * Pure geometry for the abstract horizon arc plot (normalized 0..1 coordinates).
 * No geographic map projection or continent outline.
 */
export function computeProbeArcs(events: readonly AttackEvent[], limit = 48): ProbeArc[] {
  return events.slice(0, limit).map((ev, i) => {
    const h1 = hash01(`${ev.kind}|${ev.at}|${i}`);
    const h2 = hash01(`${ev.at}|${ev.kind}|${i * 7 + 3}`);
    const lon = ev.lon;
    const lat = ev.lat;
    const x0 =
      typeof lon === "number" && Number.isFinite(lon)
        ? Math.max(0.06, Math.min(0.78, ((lon + 180) / 360) * 0.72 + 0.06))
        : 0.06 + h1 * 0.72;
    const peak =
      typeof lat === "number" && Number.isFinite(lat)
        ? Math.max(0.24, Math.min(0.84, ((lat + 90) / 180) * 0.56 + 0.24))
        : 0.24 + h2 * 0.58;
    return {
      x0,
      x1: 0.9,
      peak,
      phase: (h1 + i * 0.13) % 1,
      kind: ev.kind || "other",
    };
  });
}

export function formatScoreSummary(s: ScorePayload): string {
  const head = `Security headers: ${s.grade} (${s.score}/100)`;
  const rows = s.checks.map(
    (c) => `  [${c.ok ? "PASS" : "FAIL"}] ${c.header.padEnd(28)} +${String(c.points).padStart(2)}  ${c.note}`,
  );
  return [head, ...rows].join("\n");
}

function fmtUtcTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm} UTC`;
}

function fmtUtcDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(ms),
  );
}

/* ---------- API fetchers ---------- */

type SubmitResult = { ok: true; flag: number } | { ok: false; error?: string };

async function postCtf(handle: string, flag: string): Promise<Response> {
  return fetch("/api/ctf/submit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle, flag }),
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
}

async function submitFlag(handle: string, flag: string): Promise<SubmitResult> {
  const bad = validateCtfInput(handle, flag);
  if (bad) return { ok: false, error: bad };
  const h = handle.trim();
  const f = flag.trim();
  try {
    await ensureSession();
    let res = await postCtf(h, f);
    if (res.status === 401) {
      resetSession();
      await ensureSession();
      res = await postCtf(h, f);
    }
    if (res.status === 429) return { ok: false, error: "Rate limited (5 attempts per minute). Wait a moment." };
    if (res.status === 400) return { ok: false, error: "Invalid handle or flag format." };
    if (!res.ok) return { ok: false, error: "Verification unavailable right now." };
    const body = (await res.json()) as { ok?: boolean; flag?: number };
    if (body.ok && typeof body.flag === "number") return { ok: true, flag: body.flag };
    return { ok: false, error: "Incorrect flag." };
  } catch {
    return { ok: false, error: "CTF submission requires the live edge API." };
  }
}

/* ---------- accessible dialog scaffold ---------- */

interface DialogController {
  dlg: HTMLDialogElement;
  body: HTMLDivElement;
  open: (trigger?: Element | null) => void;
  close: () => void;
}

function makeDialog(id: string, titleText: string, onClose?: () => void): DialogController {
  const existing = document.getElementById(id);
  if (existing) existing.remove();

  const dlg = document.createElement("dialog");
  dlg.id = id;
  dlg.className = "live-dlg";
  dlg.setAttribute("aria-labelledby", `${id}Title`);

  const sheet = document.createElement("div");
  sheet.className = "live-sheet";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "x";
  closeBtn.setAttribute("aria-label", `Close ${titleText}`);
  closeBtn.textContent = "×";

  const title = document.createElement("h2");
  title.id = `${id}Title`;
  title.textContent = titleText;

  const body = document.createElement("div");
  body.className = "live-body";

  sheet.append(closeBtn, title, body);
  dlg.append(sheet);
  document.body.append(dlg);

  let lastFocus: Element | null = null;
  const close = () => {
    if (dlg.open) dlg.close();
    onClose?.();
    if (lastFocus instanceof HTMLElement) lastFocus.focus();
  };

  closeBtn.addEventListener("click", close);
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) close();
  });

  const open = (trigger?: Element | null) => {
    lastFocus = trigger ?? document.activeElement;
    if (!dlg.open) dlg.showModal();
    closeBtn.focus();
  };

  return { dlg, body, open, close };
}

/* ---------- abstract horizon probe arc canvas ---------- */

function startArcCanvas(canvas: HTMLCanvasElement, events: readonly AttackEvent[]): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const arcs = computeProbeArcs(events);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0;
  let dead = false;

  const draw = (now: number) => {
    if (dead) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(130, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dark-night backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#05070d");
    bg.addColorStop(1, "#0c1120");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const baseY = h - 24;
    const targetX = w * 0.9;

    // Faint horizon grid ticks
    ctx.strokeStyle = "rgba(159, 177, 204, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(14, baseY);
    ctx.lineTo(w - 14, baseY);
    ctx.stroke();

    ctx.strokeStyle = "rgba(159, 177, 204, 0.09)";
    for (let i = 1; i < 9; i++) {
      const gx = (w * i) / 9;
      ctx.beginPath();
      ctx.moveTo(gx, baseY - 4);
      ctx.lineTo(gx, baseY + 4);
      ctx.stroke();
    }

    // Target edge marker
    ctx.fillStyle = "#eef1f6";
    ctx.beginPath();
    ctx.arc(targetX, baseY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(159, 177, 204, 0.45)";
    ctx.beginPath();
    ctx.arc(targetX, baseY, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = "#a9b2c0";
    ctx.textAlign = "right";
    ctx.fillText("EDGE", w - 16, baseY + 15);
    ctx.textAlign = "left";
    ctx.fillText(arcs.length ? `${arcs.length} ARC${arcs.length === 1 ? "" : "S"}` : "WATCHING", 16, baseY + 15);

    // Quadratic Bezier probe arcs
    const tSec = now * 0.00035;
    for (const arc of arcs) {
      const x0 = arc.x0 * w;
      const x1 = arc.x1 * w;
      const cx = (x0 + x1) * 0.5;
      const cy = baseY - arc.peak * (baseY - 14);

      ctx.strokeStyle = "rgba(229, 54, 75, 0.34)";
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(x0, baseY);
      ctx.quadraticCurveTo(cx, cy, x1, baseY);
      ctx.stroke();

      // Origin node
      ctx.fillStyle = "rgba(229, 54, 75, 0.72)";
      ctx.beginPath();
      ctx.arc(x0, baseY, 2, 0, Math.PI * 2);
      ctx.fill();

      // Traveling pulse (static midpoint under reduced motion)
      const u = reduce ? 0.62 : (tSec + arc.phase) % 1;
      const inv = 1 - u;
      const px = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
      const py = inv * inv * baseY + 2 * inv * u * cy + u * u * baseY;
      ctx.fillStyle = "#ffb3bb";
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!reduce && arcs.length > 0) {
      raf = requestAnimationFrame(draw);
    }
  };

  raf = requestAnimationFrame(draw);
  return () => {
    dead = true;
    cancelAnimationFrame(raf);
  };
}

/* ---------- main controller ---------- */

interface TelemetryState {
  score: ScorePayload | null;
  attacks: AttackEvent[];
  attacksLoaded: boolean;
  hall: HallEntry[];
  hallLoaded: boolean;
}

const state: TelemetryState = {
  score: null,
  attacks: [],
  attacksLoaded: false,
  hall: [],
  hallLoaded: false,
};

let scoreDlg: DialogController | null = null;
let attacksDlg: DialogController | null = null;
let ctfDlg: DialogController | null = null;
let stopCanvas: (() => void) | null = null;
let termRegistered = false;

function renderScoreDialog(): void {
  if (!scoreDlg) scoreDlg = makeDialog("scoreDlg", "Security headers");
  const { body } = scoreDlg;
  body.textContent = "";

  const sub = document.createElement("p");
  sub.className = "live-sub";
  sub.textContent = "Graded live from the response headers this site actually serves.";
  body.append(sub);

  if (!state.score) {
    const empty = document.createElement("p");
    empty.className = "live-empty";
    empty.textContent = "Live header score is unavailable in offline mode.";
    body.append(empty);
    return;
  }

  const badge = document.createElement("div");
  badge.className = "score-badge";
  const grade = document.createElement("strong");
  grade.textContent = state.score.grade;
  const pts = document.createElement("span");
  pts.textContent = `${state.score.score} / 100`;
  badge.append(grade, pts);
  body.append(badge);

  const list = document.createElement("ul");
  list.className = "check-list";
  for (const c of state.score.checks) {
    const li = document.createElement("li");
    li.className = "check-row";
    const status = document.createElement("span");
    status.className = c.ok ? "check-ok" : "check-fail";
    status.textContent = c.ok ? "PASS" : "FAIL";
    const info = document.createElement("div");
    const name = document.createElement("b");
    name.textContent = c.header;
    const note = document.createElement("span");
    note.textContent = c.note;
    info.append(name, note);
    const pt = document.createElement("span");
    pt.className = "check-pts";
    pt.textContent = `+${c.points}`;
    li.append(status, info, pt);
    list.append(li);
  }
  body.append(list);

  const foot = document.createElement("div");
  foot.className = "row mt20";
  const raw = document.createElement("a");
  raw.className = "pill ghost";
  raw.href = "/api/security/score";
  raw.target = "_blank";
  raw.rel = "noopener";
  raw.textContent = "Inspect raw JSON";
  foot.append(raw);
  body.append(foot);
}

function renderAttacksDialog(): void {
  if (!attacksDlg) {
    attacksDlg = makeDialog("attacksDlg", "Live probes", () => {
      stopCanvas?.();
      stopCanvas = null;
    });
  }
  const { body } = attacksDlg;
  body.textContent = "";
  stopCanvas?.();
  stopCanvas = null;

  const sub = document.createElement("p");
  sub.className = "live-sub";
  sub.textContent =
    "Up to 300 recent requests grouped by category in the last 24 hours. Times are rounded to the hour.";
  body.append(sub);

  const cv = document.createElement("canvas");
  cv.className = "arc-cv";
  cv.setAttribute("aria-hidden", "true");
  body.append(cv);

  const summary = summarizeAttacks(state.attacks);
  if (summary.byKind.length) {
    const chips = document.createElement("div");
    chips.className = "meta mt14";
    for (const item of summary.byKind) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = `${item.kind} · ${item.count}`;
      chips.append(chip);
    }
    body.append(chips);
  }

  if (!state.attacks.length) {
    const empty = document.createElement("p");
    empty.className = "live-empty";
    empty.textContent = "No honeypot probes recorded in the last 24 hours.";
    body.append(empty);
  } else {
    const list = document.createElement("ul");
    list.className = "probe-list";
    for (const ev of state.attacks.slice(0, 30)) {
      const li = document.createElement("li");
      li.className = "probe-row";
      const tm = document.createElement("span");
      tm.className = "probe-time";
      tm.textContent = fmtUtcTime(ev.at);
      const kind = document.createElement("span");
      kind.className = "probe-kind";
      kind.textContent = ev.kind;
      const loc = document.createElement("span");
      loc.className = "probe-loc";
      const parts = [ev.country, ev.colo].filter(Boolean);
      loc.textContent = parts.length ? parts.join(" · ") : "edge";
      li.append(tm, kind, loc);
      list.append(li);
    }
    body.append(list);
  }

  stopCanvas = startArcCanvas(cv, state.attacks);
}

function renderHallList(container: HTMLElement): void {
  container.textContent = "";
  if (!state.hall.length) {
    const empty = document.createElement("p");
    empty.className = "live-empty";
    empty.textContent = "No solves yet. Open the shell (Ctrl+`) and type ctf.";
    container.append(empty);
    return;
  }
  const ul = document.createElement("ul");
  ul.className = "hall-list";
  state.hall.forEach((entry, i) => {
    const li = document.createElement("li");
    li.className = "hall-row";
    const rank = document.createElement("span");
    rank.className = "hall-rank";
    rank.textContent = `#${i + 1}`;
    const handle = document.createElement("b");
    handle.textContent = entry.handle;
    const flag = document.createElement("span");
    flag.className = "hall-meta";
    flag.textContent = `flag #${entry.flag + 1}`;
    const meta = document.createElement("span");
    meta.className = "hall-meta";
    meta.textContent = [entry.country, fmtUtcDate(entry.at)].filter(Boolean).join(" · ");
    li.append(rank, handle, flag, meta);
    ul.append(li);
  });
  container.append(ul);
}

function renderCtfDialog(): void {
  if (!ctfDlg) ctfDlg = makeDialog("ctfDlg", "Capture the flag");
  const { body } = ctfDlg;
  body.textContent = "";

  const sub = document.createElement("p");
  sub.className = "live-sub";
  sub.textContent =
    "Flags are verified server-side against SHA-256 hashes. You can also submit from the shell (Ctrl+`).";
  body.append(sub);

  const form = document.createElement("form");
  form.className = "ctf-form";
  form.noValidate = true;

  const hIn = document.createElement("input");
  hIn.type = "text";
  hIn.name = "handle";
  hIn.placeholder = "Handle";
  hIn.autocomplete = "off";
  hIn.spellcheck = false;
  hIn.setAttribute("aria-label", "Handle");

  const fIn = document.createElement("input");
  hIn.setAttribute("aria-label", "Public nickname");
  fIn.setAttribute("aria-label", "Challenge answer");
  fIn.type = "text";
  fIn.name = "flag";
  fIn.placeholder = "flag{...}";
  fIn.autocomplete = "off";
  fIn.spellcheck = false;
  fIn.setAttribute("aria-label", "Flag");

  const btn = document.createElement("button");
  btn.type = "submit";
  btn.className = "pill";
  btn.textContent = "Verify flag";

  const msg = document.createElement("p");
  msg.className = "ctf-msg";
  msg.setAttribute("aria-live", "polite");

  form.append(hIn, fIn, btn);
  const notice = document.createElement("p");
  notice.className = "ctf-notice";
  notice.textContent = "A correct answer publishes your handle, challenge number and date. Use a nickname. ";
  const policy = document.createElement("a");
  policy.href = "/privacy/";
  policy.textContent = "Privacy";
  notice.append(policy);
  msg.setAttribute("role", "status");
  body.append(notice, form, msg);

  const h3 = document.createElement("h3");
  h3.className = "live-h3";
  h3.textContent = "Hall of fame";
  const hallWrap = document.createElement("div");
  renderHallList(hallWrap);
  body.append(h3, hallWrap);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.className = "ctf-msg";
    const err = validateCtfInput(hIn.value, fIn.value);
    if (err) {
      msg.className = "ctf-msg ctf-msg-err";
      msg.textContent = err;
      return;
    }
    btn.disabled = true;
    msg.textContent = "Verifying…";
    const res = await submitFlag(hIn.value, fIn.value);
    btn.disabled = false;
    if (res.ok) {
      msg.className = "ctf-msg ctf-msg-ok";
      msg.textContent = `Accepted (flag #${res.flag + 1}). Recorded on the hall of fame.`;
      fIn.value = "";
      const fresh = await fetchJson<{ hall?: HallEntry[] }>("/api/ctf/hall");
      if (fresh && Array.isArray(fresh.hall)) {
        state.hall = fresh.hall;
        state.hallLoaded = true;
        renderHallList(hallWrap);
        renderBar();
      }
    } else {
      msg.className = "ctf-msg ctf-msg-err";
      msg.textContent = res.error ?? "Incorrect flag.";
    }
  });
}

async function openScorePanel(trigger?: Element | null): Promise<void> {
  if (!state.score) state.score = await fetchJson<ScorePayload>("/api/security/score");
  renderScoreDialog();
  scoreDlg?.open(trigger);
}

async function openAttacksPanel(trigger?: Element | null): Promise<void> {
  const fresh = await fetchJson<{ events?: AttackEvent[] }>("/api/attacks");
  if (fresh && Array.isArray(fresh.events)) {
    state.attacks = fresh.events;
    state.attacksLoaded = true;
    renderBar();
  }
  renderAttacksDialog();
  attacksDlg?.open(trigger);
}

async function openCtfPanel(trigger?: Element | null): Promise<void> {
  const fresh = await fetchJson<{ hall?: HallEntry[] }>("/api/ctf/hall");
  if (fresh && Array.isArray(fresh.hall)) {
    state.hall = fresh.hall;
    state.hallLoaded = true;
    renderBar();
  }
  renderCtfDialog();
  ctfDlg?.open(trigger);
}

function makeBarPill(key: string, label: string, glyphText: string | null, okGlyph = false): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "live-pill";
  btn.dataset.live = key;

  const lbl = document.createElement("span");
  lbl.textContent = label;
  btn.append(lbl);

  if (glyphText) {
    const g = document.createElement("span");
    g.className = okGlyph ? "live-glyph live-glyph-ok" : "live-glyph";
    g.textContent = glyphText;
    btn.append(g);
  }
  return btn;
}

function renderBar(): void {
  const host = document.getElementById("tod");
  if (!host) return;
  const anyLoaded = Boolean(state.score || state.attacksLoaded || state.hallLoaded);
  const existing = document.getElementById("liveBar");
  if (!anyLoaded) {
    existing?.remove();
    return;
  }

  const bar = document.createElement("div");
  bar.id = "liveBar";
  bar.className = "live-bar";
  bar.setAttribute("aria-label", "Live security telemetry");

  if (state.score) {
    const scoreBtn = makeBarPill("score", "Headers", state.score.grade, state.score.grade === "A+");
    scoreBtn.addEventListener("click", () => void openScorePanel(scoreBtn));
    bar.append(scoreBtn);
  }

  if (state.attacksLoaded) {
    const count = state.attacks.length;
    const probeBtn = makeBarPill("attacks", "Live probes", count > 0 ? String(count) : null);
    probeBtn.addEventListener("click", () => void openAttacksPanel(probeBtn));
    bar.append(probeBtn);
  }

  if (state.hallLoaded) {
    const count = state.hall.length;
    const ctfBtn = makeBarPill("ctf", "CTF", count > 0 ? `${count} solved` : null);
    ctfBtn.addEventListener("click", () => void openCtfPanel(ctfBtn));
    bar.append(ctfBtn);
  }

  if (existing) existing.replaceWith(bar);
  else host.append(bar);
}

/* ---------- terminal commands ---------- */

const CTF_NOTE = [
  "Correct answers publish the nickname, challenge number and date. Use a nickname. See /privacy/.",
  "Flags live only as SHA-256 hashes on the server — reading the source will not reveal them.",
  "Commands:",
  "  ctf                      this note (or: ctf open)",
  "  submit <handle> <flag>   verify a flag (Turnstile session required)",
  "  hall                     show the hall of fame (or: hall open)",
  "  headers                  grade this host's live security headers (or: headers open)",
  "  probes                   list honeypot probes from the last 24h (or: probes open)",
  "  presence                 check live Discord / listening status",
].join("\n");

export function registerTerminalExtras(): void {
  if (termRegistered || !window.__term) return;
  termRegistered = true;
  const T = window.__term;

  T.files[".ctf"] = CTF_NOTE;

  T.cmds.ctf = (a) => {
    if (a[0] === "open") {
      T.close();
      void openCtfPanel();
      return "opening CTF panel.";
    }
    return CTF_NOTE;
  };

  T.cmds.submit = (a) => {
    const handle = a[0] ?? "";
    const flag = a.slice(1).join(" ");
    if (!handle || !flag) return ["usage: submit <handle> <flag>", "e"];
    const bad = validateCtfInput(handle, flag);
    if (bad) return [bad, "e"];
    const line = T.print("verifying flag…", "k");
    void submitFlag(handle, flag).then(async (res) => {
      if (res.ok) {
        line.textContent = `accepted (flag #${res.flag + 1}). recorded on the hall of fame as ${handle}.`;
        const fresh = await fetchJson<{ hall?: HallEntry[] }>("/api/ctf/hall");
        if (fresh && Array.isArray(fresh.hall)) {
          state.hall = fresh.hall;
          state.hallLoaded = true;
          renderBar();
        }
      } else {
        line.className = "e";
        line.textContent = res.error ?? "incorrect flag.";
      }
    });
    return null;
  };

  T.cmds.hall = (a) => {
    if (a[0] === "open") {
      T.close();
      void openCtfPanel();
      return "opening hall of fame.";
    }
    const line = T.print("loading hall of fame…", "k");
    void fetchJson<{ hall?: HallEntry[] }>("/api/ctf/hall").then((body) => {
      if (!body || !Array.isArray(body.hall)) {
        line.className = "e";
        line.textContent = "hall: unavailable right now.";
        return;
      }
      state.hall = body.hall;
      state.hallLoaded = true;
      renderBar();
      if (!body.hall.length) {
        line.textContent = "hall of fame is empty. first solve is open.";
        return;
      }
      line.textContent = body.hall
        .map((e, i) => `${String(i + 1).padStart(2)}. ${e.handle.padEnd(20)} flag #${e.flag + 1}   ${fmtUtcDate(e.at)}`)
        .join("\n");
    });
    return null;
  };

  const headersCmd = (a: string[]) => {
    if (a[0] === "open") {
      T.close();
      void openScorePanel();
      return "opening security headers report.";
    }
    const line = T.print("grading live headers…", "k");
    void fetchJson<ScorePayload>("/api/security/score").then((body) => {
      if (!body || !Array.isArray(body.checks)) {
        line.className = "e";
        line.textContent = "headers: unavailable right now.";
        return;
      }
      state.score = body;
      renderBar();
      line.textContent = formatScoreSummary(body);
    });
    return null;
  };
  T.cmds.headers = headersCmd;
  T.cmds.score = headersCmd;

  const probesCmd = (a: string[]) => {
    if (a[0] === "open") {
      T.close();
      void openAttacksPanel();
      return "opening live probes panel.";
    }
    const line = T.print("reading 24h honeypot log…", "k");
    void fetchJson<{ events?: AttackEvent[] }>("/api/attacks").then((body) => {
      if (!body || !Array.isArray(body.events)) {
        line.className = "e";
        line.textContent = "probes: unavailable right now.";
        return;
      }
      state.attacks = body.events;
      state.attacksLoaded = true;
      renderBar();
      if (!body.events.length) {
        line.textContent = "no honeypot probes recorded in the last 24 hours.";
        return;
      }
      const sum = summarizeAttacks(body.events);
      const top = sum.byKind.map((k) => `${k.kind}=${k.count}`).join("  ");
      const rows = body.events
        .slice(0, 10)
        .map(
          (ev) =>
            `  ${fmtUtcTime(ev.at)}  ${ev.kind.padEnd(11)} ${[ev.country, ev.colo].filter(Boolean).join("/") || "edge"}`,
        );
      line.textContent = [`probes (24h): ${sum.total}  (${top})`, ...rows].join("\n");
    });
    return null;
  };
  T.cmds.probes = probesCmd;
  T.cmds.attacks = probesCmd;

  T.cmds.presence = () => {
    const line = T.print("checking presence…", "k");
    void fetchJson<PresencePayload>("/api/presence").then((body) => {
      if (!body) {
        line.className = "e";
        line.textContent = "presence: unavailable right now.";
        return;
      }
      const view = presentState(body);
      if (!view) {
        line.textContent = "presence: offline / hidden.";
        return;
      }
      const parts = [view.label];
      if (view.doing) parts.push(view.doing);
      if (view.track) parts.push(`${view.track.source}: ${view.track.text}`);
      line.textContent = parts.join(" · ");
    });
    return null;
  };

  T.addHelp("ctf   submit <handle> <flag>   hall   headers   probes   presence");
}

export async function renderTelemetry(): Promise<void> {
  const [scoreRes, attacksRes, hallRes] = await Promise.allSettled([
    fetchJson<ScorePayload>("/api/security/score"),
    fetchJson<{ events?: AttackEvent[] }>("/api/attacks"),
    fetchJson<{ hall?: HallEntry[] }>("/api/ctf/hall"),
  ]);

  if (scoreRes.status === "fulfilled" && scoreRes.value && typeof scoreRes.value.grade === "string") {
    state.score = scoreRes.value;
  }
  if (attacksRes.status === "fulfilled" && attacksRes.value && Array.isArray(attacksRes.value.events)) {
    state.attacks = attacksRes.value.events;
    state.attacksLoaded = true;
  }
  if (hallRes.status === "fulfilled" && hallRes.value && Array.isArray(hallRes.value.hall)) {
    state.hall = hallRes.value.hall;
    state.hallLoaded = true;
  }

  renderBar();
}
