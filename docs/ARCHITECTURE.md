# Architecture

The portfolio is one Cloudflare Worker that serves a static Astro site and a small API from the same origin.
Everything runs on free tiers. When a free limit is reached, requests fail; nothing is ever billed,
because no payment method is on file.

```
 visitor ──HTTPS──▶ Cloudflare edge ──▶ Worker "allabadi"
                                         ├─ static assets (apps/web/dist)   ← Astro build, _headers CSP
                                         ├─ /api/*  (Hono, apps/api)
                                         │    ├─ session   Turnstile → signed 30 min cookie
                                         │    ├─ ask       AI guide (Workers AI, free) ──▶ fly_to actions
                                         │    ├─ sky       GitHub repos, allow-listed, snapshot hourly (D1)
                                         │    ├─ presence  Discord (Lanyard) + Last.fm, snapshot 20 s (D1)
                                         │    ├─ training  HTB + THM stats, snapshot hourly (D1), cron-only upstream
                                         │    ├─ ctf       hashed flags → hall of fame (D1)
                                         │    ├─ attacks   honeypot probes → attack map (D1)
                                         │    └─ security/score  grades our own headers
                                         ├─ honeypot paths (/.env, /wp-login.php …) → attack map
                                         ├─ Rate Limiting bindings  per-IP limits (probes, sessions, questions)
                                         ├─ Durable Object "Limiter"  per-session limit and the daily AI budget
                                         └─ cron (hourly)  refresh sky and training, prune old events
```

## Repository

| Path               | What it is                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `apps/web`         | Astro 7 static site. The 3D scene is the design artifact, imported as-is by `scripts/import-legacy.mjs`. |
| `apps/api`         | The Worker: Hono routes, the `Limiter` Durable Object, D1 migrations, tests that run inside workerd.     |
| `packages/content` | The single source of truth about Mahmoud: profile, projects, repo allow-list, the guide's fact sheet.    |
| `infra/tofu`       | OpenTofu for what Wrangler does not own: Turnstile widget, and DNS/TLS/WAF once a domain exists.         |
| `apps/e2e`         | Playwright smoke tests against the real Worker under `wrangler dev --local` (no account needed).         |
| `.github`          | CI, security scans, deploys, Dependabot.                                                                 |

## Decisions

| Choice                                   | Why                                                                                                                                                                                                       |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers + static assets**   | Free tier covers 100k API requests a day and unlimited static requests. No servers, global edge, no card needed. One deploy unit, same origin, so no CORS and `connect-src 'self'`.                       |
| **Astro (static)**                       | Real HTML for search engines, content collections for write-ups, i18n routing for Arabic, zero JS unless a page asks for it. The 3D scene (three.js) loads lazily, only with WebGL and without Save-Data. |
| **Hono**                                 | Tiny, typed router built for Workers; first-class middleware for headers, body limits, validation.                                                                                                        |
| **D1 (SQLite)**                          | Hall of fame, attack events and snapshots of upstream APIs. Free: 5 GB, 100k writes a day. Plain SQL migrations, no ORM.                                                                                  |
| **Durable Object limiter**               | Exact per-session and global daily AI counters. SQLite-backed DOs are on the free plan. Per-IP limits use the Rate Limiting binding instead (no storage, no cost).                                        |
| **Workers AI (`gemma-4-26b-a4b-it`)**    | Free 10,000 neurons a day, about 35 per question, so the guide is capped at 250 questions a day. Swap to Claude by setting `AI_PROVIDER=anthropic` and an API key (paid).                                 |
| **Deterministic camera actions**         | The server picks where the camera flies by matching the question to known places. Works with any model, costs nothing, and prompt injection can only ever reach a known place.                            |
| **pnpm + Turborepo**                     | Fast installs, strict dependency isolation, cached builds.                                                                                                                                                |
| **Biome**                                | One fast tool for lint and format.                                                                                                                                                                        |
| **OpenTofu with encrypted state in git** | Infra as code with no paid state backend. AES-GCM state encryption, passphrase in GitHub secrets.                                                                                                         |

## Security

- **CSP** on every page, no inline scripts (CI fails the build if one appears), no `eval`, `frame-ancestors 'none'`,
  `object-src 'none'`, `base-uri 'none'`. The API sends `default-src 'none'`.
- **HSTS** two years with preload, `nosniff`, strict referrer policy, permissions policy switching off camera, mic,
  geolocation, payment and USB, `Cross-Origin-Opener-Policy: same-origin`. The site grades itself live at
  `/api/security/score` (A+ today).
- **AI guide**: the browser sends only the visitor's words; the prompt and facts live on the server, so the endpoint
  is not an open model proxy. Turnstile before a session, HMAC-signed `__Host-` cookie (`HttpOnly`, `Secure`,
  `SameSite=Strict`), 10 questions a minute per IP, 6 per session, 250 a day overall. Input limited to 10
  turns of 1,200 characters. Output goes into the page with `textContent` only.
- **Upstreams**: third-party APIs (GitHub, Lanyard, Last.fm, HTB, THM) are read into D1 `snapshots` and served from
  there, so a visitor can never make us hammer them, and the last good value survives an outage. HTB and THM are
  only ever called by the cron. (The Workers Cache API does nothing on `workers.dev`, so it is not used.)
- **Writes**: every non-GET API call must carry our own `Origin` and a JSON body under 16 KB.
- **CTF**: flags are stored only as SHA-256 hashes in a Worker secret, compared in constant time.
- **Privacy**: no IP address is stored anywhere. Limiter keys are HMACs of the IP; attack events keep country,
  network and whole-degree coordinates only. No analytics today. `/privacy/` says what is stored and for how long:
  update it when anything here changes (Web Analytics beacon, `AI_PROVIDER=anthropic`, a new stored field).
- **Turnstile**: siteverify must succeed and report this site's own hostname (test keys excepted), with a 5 s timeout.
- **Logging**: Workers Logs keeps the API's `console.error` output (errors only, up to 7 days). Per-request
  invocation logs are off because they would keep visitors' IP addresses. Nothing logs message text, flags or
  secrets. Turn invocation logs on for a while (`observability.logs.invocation_logs`) when debugging.
- **Backups**: D1 Time Travel restores the database to any minute of the last 7 days (free plan):
  `wrangler d1 time-travel restore DB --timestamp=<ISO time>`. For a copy you keep, run
  `pnpm --filter @allabadi/api run db:backup` (writes `apps/api/d1-backup.sql`, git-ignored). Everything else
  (code, content, brand, infra state) is in git.
- **GitHub sky** shows only allow-listed repos; private ones expose dates, size and language, never a link.
- **Presence** passes through an allow-listed shape only: no user ids, no custom status text, no raw activities,
  art only from Spotify and Last.fm CDNs. A `hide` switch in Lanyard KV turns it off from Discord instantly.
- **Secrets** live only in Worker secrets and GitHub environment secrets, never in the repo. Gitleaks scans the
  full history on every push.
- **Supply chain**: exact version pins, pnpm refuses packages younger than 3 days and any release whose
  provenance got weaker (this already blocked one package during setup), install scripts denied except for the
  toolchain, Dependabot with a 7-day cooldown, every GitHub Action pinned to a commit SHA, `harden-runner`,
  zizmor audits the workflows, CodeQL and OpenSSF Scorecard when the repo is public.
- **Deploys**: production only from `main` after lint, typecheck, tests, build, a check of the built pages
  (brand head tags, no inline scripts, clean sitemap) and a browser smoke test against the real Worker
  (zero CSP violations, the no-WebGL fallback, API shapes, the A+ header grade) all pass. Production refuses
  Turnstile's always-pass test key. Infra plans run read-only; only the manual apply job can push state; pull requests get a
  preview version that takes no live traffic; forks never see secrets.

## Free-tier budget

| Service                               | Free allowance                                 | Our use                                                                                       |
| ------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Workers requests                      | 100,000 a day                                  | API calls and honeypots only; static pages are free and unlimited                             |
| Workers AI                            | 10,000 neurons a day                           | capped at 250 questions                                                                       |
| D1                                    | 5 GB, 5M reads and 100k writes a day           | under 10,000 writes a day (presence refresh at most every 20 s, probes 1 a minute per source) |
| Durable Objects                       | 100,000 requests a day                         | 3 to 4 per AI question                                                                        |
| Turnstile, Web Analytics, workers.dev | free                                           |                                                                                               |
| GitHub Actions                        | free on public repos (2,000 min/month private) | about 3 minutes per push                                                                      |

Paid upgrades, all optional and off by default: a custom domain (about $10 to $15 a year at cost through
Cloudflare Registrar), Claude for the guide (pay per use), Workers Paid ($5 a month) for higher limits.

## Roadmap hooks already in place

- **Live GitHub sky**: `/api/sky`. **Attack map**: `/api/attacks`. **Security badge**: `/api/security/score`.
- **CTF hall of fame**: `/api/ctf/submit`, `/api/ctf/hall`. **Presence**: `/api/presence`.
- **HTB and TryHackMe stats**: `/api/training` ([setup](training.md)).
- **Write-ups library**: `apps/web/src/content/writeups/*.md`. **Arabic**: `/ar/` with right-to-left layout.
- **Voice entrance**: needs `microphone=(self)` in the permissions policy when built.
