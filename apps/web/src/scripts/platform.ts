/**
 * Gives the imported artifact the same capabilities it had inside Claude (window.claude.use),
 * backed by this site's own API and browser features instead:
 *   sample    -> POST /api/ask (server owns the prompt and facts; we only send the visitor's words)
 *   tts       -> the browser's built-in speech synthesis (free, on-device)
 *   downloads -> a normal file download
 * The artifact code stays untouched, so the design thread can keep iterating on it.
 */

type Msg = { role: "user" | "assistant"; content: string };
type Tool = { name: string; execute: (input: Record<string, unknown>) => unknown };
type SampleOpts = { tools?: Tool[]; signal?: AbortSignal; onText?: (e: { text: string }) => void };
type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  execute: (id: string) => void;
  reset: (id: string) => void;
};

declare global {
  interface Window {
    claude?: { use: (name: string) => Promise<unknown> };
    turnstile?: Turnstile;
  }
}

const MARK = "Visitor question: ";
// Matches the /api/ask schema (apps/api/src/routes/ask.ts).
const MAX_TURNS = 10;
let config: Promise<{ turnstileSiteKey: string; ai: boolean }> | null = null;
let session: Promise<void> | null = null;

const getConfig = () => {
  config ??= fetch("/api/session/config").then((r) => (r.ok ? r.json() : { turnstileSiteKey: "", ai: false }));
  return config;
};

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => (window.turnstile ? ok(window.turnstile) : no(new Error("turnstile")));
    s.onerror = no;
    document.head.append(s);
  });
}

/** Proves the visitor is human once (Cloudflare Turnstile, usually invisible) and gets a 30-minute session. */
export function ensureSession(): Promise<void> {
  session ??= (async () => {
    const { turnstileSiteKey } = await getConfig();
    const ts = await loadTurnstile();
    const box = document.createElement("div");
    box.className = "ts-box";
    document.body.append(box);
    const token = await new Promise<string>((ok, no) => {
      const id = ts.render(box, {
        sitekey: turnstileSiteKey,
        execution: "execute",
        appearance: "interaction-only",
        callback: ok,
        "error-callback": () => no(new Error("challenge")),
      });
      ts.execute(id);
    });
    box.remove();
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!res.ok) throw { code: "unavailable" };
  })().catch((e) => {
    session = null;
    throw e;
  });
  return session;
}

export function resetSession(): void {
  session = null;
}

/** The API takes at most 10 turns, starting with the visitor's: keep the latest ones, so a long chat keeps working. */
export function recentTurns<T extends { role: string }>(msgs: T[]): T[] {
  const recent = msgs.slice(-MAX_TURNS);
  while (recent.length > 1 && recent[0]?.role !== "user") recent.shift();
  return recent;
}

async function sample(msgs: Msg[], opts: SampleOpts = {}): Promise<{ text: string }> {
  await ensureSession();
  // The artifact prepends its own prompt to the first question. Send only the visitor's words.
  const messages = recentTurns(msgs).map((m) => {
    const i = m.content.lastIndexOf(MARK);
    return { role: m.role, content: (i >= 0 ? m.content.slice(i + MARK.length) : m.content).slice(0, 1200) };
  });
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
    ...(opts.signal ? { signal: opts.signal } : {}),
  });
  if (res.status === 401) {
    session = null;
    throw { code: "unavailable" };
  }
  if (res.status === 429) throw { code: "rate_limited" };
  if (!res.ok || !res.body) throw { code: "unavailable" };

  let text = "";
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += value;
    let end = buf.indexOf("\n\n");
    while (end >= 0) {
      const frame = buf.slice(0, end);
      buf = buf.slice(end + 2);
      end = buf.indexOf("\n\n");
      const event = /^event: (.+)$/m.exec(frame)?.[1];
      let data: Record<string, string>;
      try {
        data = JSON.parse(/^data: (.*)$/m.exec(frame)?.[1] ?? "{}") as Record<string, string>;
      } catch {
        continue; // A malformed frame must not end the answer.
      }
      if (event === "text" && data.t) {
        text += data.t;
        opts.onText?.({ text });
      } else if (event === "action" && data.fly_to) {
        try {
          opts.tools?.find((t) => t.name === "fly_to")?.execute({ place: data.fly_to });
        } catch {
          // A missing place must not break the answer.
        }
      } else if (event === "error") {
        throw { code: "unavailable" };
      }
    }
  }
  return { text: text.trim() };
}

const tts = {
  speak(text: string): Promise<void> {
    return new Promise((ok, no) => {
      if (!("speechSynthesis" in window)) return no(new Error("tts"));
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.98;
      u.onend = () => ok();
      u.onerror = () => no(new Error("tts"));
      speechSynthesis.speak(u);
    });
  },
};

const downloads = {
  async save({ filename, data }: { filename: string; data: Blob }) {
    const url = URL.createObjectURL(data);
    const a = Object.assign(document.createElement("a"), { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },
};

if (typeof window !== "undefined") {
  window.claude = {
    async use(name: string) {
      if (name === "sample") return (await getConfig()).ai ? sample : Promise.reject(new Error("off"));
      if (name === "tts") return "speechSynthesis" in window ? tts : Promise.reject(new Error("tts"));
      if (name === "downloads") return downloads;
      throw new Error(`unknown capability ${name}`);
    },
  };
}

// On the deployed platform site, serve the prebuilt static /cv.pdf directly on #cvPdf click.
if (typeof document !== "undefined") {
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target instanceof Element ? e.target.closest("#cvPdf") : null;
      if (!target) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const a = Object.assign(document.createElement("a"), {
        href: "/cv.pdf",
        download: "Mahmoud-Allabadi-CV.pdf",
      });
      document.body.append(a);
      a.click();
      a.remove();
    },
    true,
  );
}
