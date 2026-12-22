import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv, Env } from "./env.ts";
import { ask } from "./routes/ask.ts";
import { presence } from "./routes/presence.ts";
import { probes, pruneProbes, recordProbe } from "./routes/probes.ts";
import { refreshRepos, repos } from "./routes/repos.ts";
import { runs } from "./routes/runs.ts";
import { score } from "./routes/score.ts";
import { session } from "./routes/session.ts";
import { refreshTraining, training } from "./routes/training.ts";

export { Limiter } from "./do/limiter.ts";

export const api = new Hono<AppEnv>()
  .basePath("/api")
  .use(
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      strictTransportSecurity: "max-age=63072000; includeSubDomains; preload",
      crossOriginResourcePolicy: "same-origin",
      referrerPolicy: "strict-origin-when-cross-origin",
    }),
  )
  // Nothing here belongs in a cache unless its route says for how long.
  .use(async (c, next) => {
    await next();
    if (!c.res.headers.has("cache-control")) c.header("cache-control", "no-store");
  })
  // State-changing requests must come from our own pages, whatever their content type.
  .use(async (c, next) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") {
      if (c.req.header("origin") !== new URL(c.req.url).origin) return c.json({ error: "forbidden_origin" }, 403);
      if (!c.req.header("content-type")?.startsWith("application/json")) return c.json({ error: "json_only" }, 415);
    }
    await next();
  })
  .use(bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: "too_large" }, 413) }))
  .get("/health", (c) => c.json({ ok: true }))
  .route("/session", session)
  .route("/ask", ask)
  .route("/repos", repos)
  .route("/runs", runs)
  .route("/probes", probes)
  .route("/security/score", score)
  .route("/presence", presence)
  .route("/training", training)
  .notFound((c) => c.json({ error: "not_found" }, 404))
  .onError((err, c) => {
    console.error(err);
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
    ctx.waitUntil(Promise.allSettled([refreshRepos(env), refreshTraining(env), pruneProbes(env)]));
  },
} satisfies ExportedHandler<Env>;
