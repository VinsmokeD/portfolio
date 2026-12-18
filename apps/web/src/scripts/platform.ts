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
  remove: (id: string) => void;
};

declare global {
  interface Window {
    claude?: { use: (name: string) => Promise<unknown> };
    turnstile?: Turnstile;
  }
}

const MARK = "Visitor question: ";
let config: Promise<{ turnstileSiteKey: string; ai: boolean }> | null = null;
let session: Promise<void> | null = null;

async function getConfig() {
  if (!config) {
    config = fetch("/api/session/config", { credentials: "omit", redirect: "error", signal: AbortSignal.timeout(4000) })
      .then(async (r) => {
        if (!r.ok) throw new Error("config");
        const data = await r.json();
        return {
          turnstileSiteKey: typeof data?.turnstileSiteKey === "string" ? data.turnstileSiteKey : "",
          ai: data?.ai === true,
        };
      })
      .catch(() => {
        config = null;
        return { turnstileSiteKey: "", ai: false };
      });
  }
  return config;
}

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    const cleanup = () => {
      clearTimeout(timer);
      s.remove();
    };
    const fail = () => {
      cleanup();
      reject(new Error("challenge unavailable"));
    };
    const timer = setTimeout(fail, 9000);
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.referrerPolicy = "no-referrer";
    s.onload = () => {
      cleanup();
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    s.onerror = fail;
    document.head.append(s);
  });
}

async function challenge(sitekey: string): Promise<string> {
  const original = document.querySelector("dialog[open]");
  const ts = await loadTurnstile();
  if (original && !original.hasAttribute("open")) throw new Error("cancelled");
  const box = document.createElement("div");
  box.className = "ts-box";
  const parent = document.querySelector("dialog[open]") ?? document.body;
  parent.append(box);
  let id: string | undefined;
  let timer: number | undefined;
  let cancel: () => void = () => {};
  try {
    return await new Promise<string>((ok, no) => {
      cancel = () => no(new Error("challenge cancelled"));
      timer = window.setTimeout(cancel, 60000);
      parent.addEventListener("close", cancel, { once: true });
      id = ts.render(box, {
        sitekey,
        action: "portfolio_session",
        execution: "execute",
        appearance: "interaction-only",
        callback: ok,
        "error-callback": cancel,
        "expired-callback": cancel,
        "timeout-callback": cancel,
      });
      ts.execute(id);
    });
  } finally {
    clearTimeout(timer);
    parent.removeEventListener("close", cancel);
    box.remove();
    if (id !== undefined) ts.remove(id);
  }
}

let expires = 0;
export function ensureSession(): Promise<void> {
  if (expires && Date.now() >= expires) resetSession();
  session ??= (async () => {
    const { turnstileSiteKey } = await getConfig();
    if (!turnstileSiteKey) throw new Error("unavailable");
    const token = await challenge(turnstileSiteKey);
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error("unavailable");
    expires = Date.now() + 29 * 60_000;
  })().catch((e) => {
    resetSession();
    throw e;
  });
  return session;
}

export function resetSession(): void {
  expires = 0;
  session = null;
}

async function sample(msgs: Msg[], opts: SampleOpts = {}): Promise<{ text: string }> {
  opts.signal?.throwIfAborted();
  await ensureSession();
  opts.signal?.throwIfAborted();
  // The artifact prepends its own prompt to the first question. Send only the visitor's words.
  const messages = msgs.slice(-9).map((m, index) => {
    const i = index === 0 ? m.content.indexOf(MARK) : -1;
    return { role: m.role, content: (i >= 0 ? m.content.slice(i + MARK.length) : m.content).slice(0, 1200) };
  });
  // Fit the UTF-8 wire limit even with long multilingual turns. Remove whole pairs first.
  const encode = new TextEncoder();
  while (messages.length > 1 && encode.encode(JSON.stringify({ messages })).length > 15 * 1024) messages.splice(0, 2);
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
    redirect: "error",
    signal: AbortSignal.any([AbortSignal.timeout(25000), ...(opts.signal ? [opts.signal] : [])]),
  });
  if (res.status === 401) {
    resetSession();
    throw { code: "unavailable" };
  }
  if (res.status === 429) throw { code: "rate_limited" };
  if (!res.ok || !res.body) throw { code: "unavailable" };

  let finished = false;
  let text = "";
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += value;
    if (buf.length > 65000 || text.length > 12000) {
      await reader.cancel();
      throw new Error("response too long");
    }
    let end = buf.indexOf("\n\n");
    while (end >= 0) {
      const frame = buf.slice(0, end);
      buf = buf.slice(end + 2);
      end = buf.indexOf("\n\n");
      const event = /^event: (.+)$/m.exec(frame)?.[1];
      const data = JSON.parse(/^data: (.*)$/m.exec(frame)?.[1] ?? "{}") as Record<string, string>;
      if (event === "text" && data.t) {
        text += data.t;
        opts.onText?.({ text });
      } else if (event === "action" && data.fly_to) {
        try {
          opts.tools?.find((t) => t.name === "fly_to")?.execute({ place: data.fly_to });
        } catch {
          // A missing place must not break the answer.
        }
      } else if (event === "done") {
        finished = true;
      } else if (event === "error") {
        throw { code: "unavailable" };
      }
    }
  }
  if (!finished || !text.trim()) throw new Error("incomplete");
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
