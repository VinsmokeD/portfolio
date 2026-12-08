---
trigger: glob
globs: "apps/**, packages/**, infra/**, scripts/**, .github/**, package.json, pnpm-workspace.yaml"
description: "Platform, backend and DevOps rules: zero cost, security, supply chain, CI gates."
---

# Platform rules

- **Zero running cost.** One Cloudflare Worker "allabadi" serves the Astro build and the Hono API under `/api` on the
  same origin. D1, Workers AI (`@cf/google/gemma-4-26b-a4b-it`, capped at 250 questions a day), Durable Object
  `Limiter`, Rate Limiting bindings, Turnstile, Web Analytics, workers.dev: all free. Never add a service that needs
  a card. `AI_PROVIDER=anthropic` exists but is paid: keep it off unless Mahmoud asks.
- **Upstream APIs** (GitHub, Lanyard, Last.fm, HTB, THM) are read by the hourly cron into D1 `snapshots`; visitors
  only read D1. HTB and THM are called only by the cron. Do not use `caches.default` (no-op on workers.dev).
- **Security:** strict CSP with no inline scripts (CI fails if one appears), no `eval`, HSTS preload, `frame-ancestors
  'none'`. Every non-GET call needs our Origin and a JSON body under 16 KB. Output from the AI goes into the page with
  `textContent` only. No IP addresses stored (HMAC keys only). CTF flags exist only as SHA-256 hashes in a secret.
- **Secrets:** only in Worker secrets (`pnpm wrangler secret put NAME` in `apps/api`) and GitHub environment secrets.
  Never in code, docs, commit messages or chat. Production refuses Turnstile's always-pass test key.
- **Supply chain:** exact version pins; pnpm `minimumReleaseAge` 3 days and `trustPolicy: no-downgrade`; install
  scripts denied except the toolchain (`allowBuilds`); every GitHub Action pinned to a commit SHA; Dependabot 7-day
  cooldown. TypeScript stays on 6.x.
- **Tests:** API tests run inside workerd (`@cloudflare/vitest-plugin`). `apps/e2e` runs Playwright against
  `wrangler dev --local`; on a machine where Playwright can't download Chromium set `PW_CHROMIUM_PATH` to a local Chrome.
- **Deploys** happen only from `main` through `.github/workflows/deploy.yml` after CI and the smoke test pass. Never
  deploy, create Cloudflare resources or change DNS without Mahmoud's go-ahead.
- **Infra:** OpenTofu in `infra/tofu`, state committed only in encrypted form; plan is read-only, apply is a manual job.
