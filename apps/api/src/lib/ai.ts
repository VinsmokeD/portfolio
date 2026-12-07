import Anthropic from "@anthropic-ai/sdk";
import type { Env } from "../env.ts";

export interface Turn {
  role: "user" | "assistant";
  content: string;
}

const MAX_OUTPUT_TOKENS = 320;

/**
 * Streams the guide's answer as text chunks. Providers are swappable by the AI_PROVIDER var:
 * - workers-ai: free, inside the Workers Free daily allowance. The default.
 * - anthropic: Claude, better answers, paid per use. Only when ANTHROPIC_API_KEY is set.
 */
export async function* streamAnswer(env: Env, system: string, turns: Turn[], signal: AbortSignal) {
  if (env.AI_PROVIDER === "anthropic" && env.ANTHROPIC_API_KEY) {
    yield* anthropic(env.ANTHROPIC_API_KEY, system, turns, signal);
  } else if (env.AI_PROVIDER !== "off") {
    yield* workersAi(env, system, turns, signal);
  }
}

async function* workersAi(env: Env, system: string, turns: Turn[], signal: AbortSignal) {
  const stream = (await env.AI.run(
    env.AI_MODEL as Parameters<Ai["run"]>[0],
    { messages: [{ role: "system", content: system }, ...turns], stream: true, max_tokens: MAX_OUTPUT_TOKENS },
    { signal } as AiOptions,
  )) as unknown as ReadableStream<Uint8Array>;
  yield* parseSse(stream);
}

/** Workers AI streams server-sent events. Models emit either {response} or OpenAI-style deltas. */
export async function* parseSse(stream: ReadableStream<Uint8Array>) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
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

async function* anthropic(apiKey: string, system: string, turns: Turn[], signal: AbortSignal) {
  const client = new Anthropic({ apiKey });
  const stream = client.beta.messages.stream(
    {
      model: "claude-opus-5-5",
      // On a policy decline, the API re-runs the request on a fallback model it picks.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      max_tokens: 1024,
      output_config: { effort: "low" },
      // The fact sheet is the same for every visitor, so cache it.
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: turns,
    },
    { signal },
  );
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
  }
  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") yield " I can't help with that one. You can email him directly.";
}
