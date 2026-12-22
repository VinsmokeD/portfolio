---
trigger: glob
globs: "apps/**, packages/**, infra/**, scripts/**, .github/**, package.json, pnpm-workspace.yaml"
description: "Platform, backend and DevOps rules: zero cost, security, supply chain, CI gates."
---

# Platform

`docs/ARCHITECTURE.md` explains the design. These are the parts that are easy to break.

- **Free only.** Cloudflare Workers, D1, Workers AI, Durable Objects, Rate Limiting and Turnstile, all on the free plan.
  A service that needs a card is out, because Mahmoud wants no surprise bill. Workers AI is capped at 250 questions a day.
- **Visitors read D1, never an upstream.** GitHub, Hack The Box and TryHackMe are called by the hourly cron only;
  Lanyard and Last.fm at most every 20 seconds, by the one request that claims it.
- **CSP.** Scripts and styles come from files. Inline scripts, inline styles and `style=` fail the build. A new outside
  host needs a line in `apps/web/public/_headers` and in `/privacy/`.
- **Input.** Every non-GET call needs our `Origin` and JSON under 16 KB, checked with Zod. The Worker replays a maze run
  instead of believing a score. Text from the AI, from upstreams and from visitors goes into the page with
  `textContent`.
- **Privacy.** No IP address is stored; limiter keys are HMACs that change every day. If you store a new field, say so on `/privacy/`.
- **Secrets** go in with `pnpm wrangler secret put NAME` (in `apps/api`) or as GitHub environment secrets, typed by
  Mahmoud. They never appear in code, docs, commits or chat.
- **Packages.** Exact versions, at least 3 days old, install scripts off except the toolchain, Actions pinned to a
  commit. TypeScript stays on 6.x.
- **Tests.** API tests run inside workerd, browser tests against `wrangler dev --local`. Fix the cause of a failure;
  keep every check as strict as it is.
- **Deploys** come only from `main` through `.github/workflows/deploy.yml`. Deploying, creating Cloudflare resources or
  changing DNS waits for Mahmoud's go-ahead.
