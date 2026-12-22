/** The line to the AI guide: proves the visitor is a person once, then streams answers from /api/ask. */

export interface Turn {
  role: "user" | "assistant";
  content: string;
}
interface Turnstile {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  execute(id: string): void;
}
type Shell = Window & { turnstile?: Turnstile };

// Matches the /api/ask schema (apps/api/src/routes/ask.ts).
const MAX_TURNS = 10;

let config: Promise<{ turnstileSiteKey: string; ai: boolean }> | null = null;
let session: Promise<void> | null = null;

const getConfig = () => {
  config ??= fetch("/api/session/config")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("no api"))))
    .catch(() => {
      config = null; // Ask again next time: the network may be back.
      return { turnstileSiteKey: "", ai: false };
    });
  return config;
};

export const guideIsOn = async () => (await getConfig()).ai === true;

function loadTurnstile(): Promise<Turnstile> {
  const shell = window as Shell;
  if (shell.turnstile) return Promise.resolve(shell.turnstile);
  return new Promise((ok, no) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onload = () => (shell.turnstile ? ok(shell.turnstile) : no(new Error("turnstile")));
    script.onerror = () => no(new Error("turnstile"));
    document.head.append(script);
  });
}

/** One Turnstile check, usually invisible, buys a 30-minute session. `box` is empty and holds a visible one. */
function ensureSession(box: HTMLElement): Promise<void> {
  session ??= (async () => {
    const [{ turnstileSiteKey }, turnstile] = await Promise.all([getConfig(), loadTurnstile()]);
    const token = await new Promise<string>((ok, no) => {
      const id = turnstile.render(box, {
        sitekey: turnstileSiteKey,
        execution: "execute",
        appearance: "interaction-only",
        callback: ok,
        "error-callback": () => no(new Error("challenge")),
        "timeout-callback": () => no(new Error("challenge")),
      });
      turnstile.execute(id);
    });
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!res.ok) throw new Error("session");
  })()
    .catch((e: unknown) => {
      session = null;
      throw e;
    })
    .finally(() => box.replaceChildren());
  return session;
}

/** The API takes at most 10 turns, starting with the visitor's: keep the latest ones, so a long chat keeps working. */
export function recentTurns<T extends { role: string }>(turns: readonly T[]): T[] {
  const recent = turns.slice(-MAX_TURNS);
  while (recent.length > 1 && recent[0]?.role !== "user") recent.shift();
  return recent;
}

/** Reads server-sent events off a stream, whatever way the network cut them up. */
export async function* events(stream: ReadableStream<Uint8Array<ArrayBuffer>>) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    rest += value;
    const frames = rest.split("\n\n");
    rest = frames.pop() ?? "";
    for (const frame of frames) {
      const name = /^event: (.+)$/m.exec(frame)?.[1];
      try {
        yield { name, data: JSON.parse(/^data: (.*)$/m.exec(frame)?.[1] ?? "{}") as Record<string, string> };
      } catch {
        // A malformed frame must not end the answer.
      }
    }
  }
}

export async function ask(
  turns: readonly Turn[],
  box: HTMLElement,
  on: { text(whole: string): void; place(href: string): void },
): Promise<string> {
  await ensureSession(box);
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: recentTurns(turns) }),
  });
  if (res.status === 401) session = null;
  if (!res.ok || !res.body) throw new Error(res.status === 429 ? "busy" : "unavailable");
  let text = "";
  for await (const { name, data } of events(res.body)) {
    if (name === "text" && data.t) {
      text += data.t;
      on.text(text);
    } else if (name === "action" && data.go_to) on.place(data.go_to);
    else if (name === "error") throw new Error("unavailable");
  }
  if (!text.trim()) throw new Error("unavailable");
  return text.trim();
}
