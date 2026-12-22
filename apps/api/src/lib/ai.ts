import type { Env } from "../env.ts";

export interface Turn {
  role: "user" | "assistant";
  content: string;
}

const MAX_OUTPUT_TOKENS = 320;

/** Streams the guide's answer as text chunks from Workers AI, inside the free daily allowance. */
export async function* streamAnswer(env: Env, system: string, turns: Turn[], signal: AbortSignal) {
  const stream = (await env.AI.run(
    env.AI_MODEL as Parameters<Ai["run"]>[0],
    { messages: [{ role: "system", content: system }, ...turns], stream: true, max_tokens: MAX_OUTPUT_TOKENS },
    { signal } as AiOptions,
  )) as unknown as ReadableStream<Uint8Array>;
  yield* parseSse(stream, signal);
}

/** Workers AI streams server-sent events. Models emit either {response} or OpenAI-style deltas. */
export async function* parseSse(stream: ReadableStream<Uint8Array>, signal?: AbortSignal) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  // A read that waits for a quiet model does not end by itself when the signal fires, so it races the signal.
  const stopped = new Promise<never>((_, no) => {
    signal?.addEventListener("abort", () => no(signal.reason), { once: true });
  });
  stopped.catch(() => {});
  let buf = "";
  for (;;) {
    const { done, value } = await Promise.race([reader.read(), stopped]);
    if (done) break;
    buf += value;
    let nl = buf.indexOf("\n");
    while (nl >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      nl = buf.indexOf("\n");
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const j = JSON.parse(data) as { response?: string; choices?: { delta?: { content?: string } }[] };
        const t = j.response ?? j.choices?.[0]?.delta?.content;
        if (t) yield t;
      } catch {
        // Ignore keep-alives and partial frames.
      }
    }
  }
}
