import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv, Env } from "./env.ts";
import { requestPolicy } from "./lib/policy.ts";
import { ask } from "./routes/ask.ts";
import { attacks, pruneAttacks, recordProbe } from "./routes/attacks.ts";
import { ctf } from "./routes/ctf.ts";
import { presence } from "./routes/presence.ts";
import { score } from "./routes/score.ts";
import { session } from "./routes/session.ts";
import { refreshSky, sky } from "./routes/sky.ts";
import { refreshTraining, training } from "./routes/training.ts";

export { Limiter } from "./do/limiter.ts";

export const api = new Hono<AppEnv>()
  .basePath("/api")
  .use(
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      strictTransportSecurity: "max-age=63072000; includeSubDomains; preload",
      crossOriginResourcePolicy: "same-origin",
      referrerPolicy: "no-referrer",
    }),
  )
  .use(requestPolicy)
  .use(bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: "too_large" }, 413) }))
  .get("/health", (c) => c.json({ ok: true }))
  .route("/session", session)
  .route("/ask", ask)
  .route("/sky", sky)
  .route("/ctf", ctf)
  .route("/attacks", attacks)
  .route("/security/score", score)
  .route("/presence", presence)
  .route("/training", training)
  .notFound((c) => c.json({ error: "not_found" }, 404))
  .onError((err, c) => {
    if ("status" in err && err.status === 400) return c.json({ error: "invalid_request" }, 400);
    // Do not log exception messages, request bodies, URLs, credentials or user data.
    console.error("api_internal_error");
    return c.json({ error: "internal" }, 500);
  });

export type Api = typeof api;

export default {
  fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    if (pathname.startsWith("/api/")) return api.fetch(req, env, ctx);
    // Every other path routed to the Worker is a honeypot (see run_worker_first in wrangler.jsonc).
    return recordProbe(req, env, ctx);
  },
  async scheduled(_event, env, ctx) {
    const jobs = { sky: refreshSky, training: refreshTraining, retention: pruneAttacks };
    ctx.waitUntil(
      Promise.all(
        Object.entries(jobs).map(async ([name, run]) => {
          try {
            await run(env);
          } catch {
            console.error("scheduled_job_failed", name);
          }
        }),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
