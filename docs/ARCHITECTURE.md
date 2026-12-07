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
                                         │    ├─ sky       GitHub repos, allow-listed, cached hourly
                                         │    ├─ presence  Discord (Lanyard) + Last.fm, cached 20 s
                                         │    ├─ ctf       hashed flags → hall of fame (D1)
                                         │    ├─ attacks   honeypot probes → attack map (D1)
                                         │    └─ security/score  grades our own headers
                                         ├─ honeypot paths (/.env, /wp-login.php …) → attack map
                                         ├─ Durable Object "Limiter"  rate limits and the daily AI budget
                                         └─ cron (hourly)  refresh sky, prune old events
```

## Repository

| Path               | What it is                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `apps/web`         | Astro 7 static site. The 3D scene is the design artifact, imported as-is by `scripts/import-legacy.mjs`. |
| `apps/api`         | The Worker: Hono routes, the `Limiter` Durable Object, D1 migrations, tests that run inside workerd.     |
| `packages/content` | The single source of truth about Mahmoud: profile, projects, repo allow-list, the guide's fact sheet.    |
| `infra/tofu`       | OpenTofu for what Wrangler does not own: Turnstile widget, and DNS/TLS/WAF once a domain exists.         |
| `.github`          | CI, security scans, deploys, Dependabot.                                                                 |

## Decisions

| Choice                                   | Why                                                                                                                                                                                 |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers + static assets**   | Free tier covers 100k API requests a day and unlimited static requests. No servers, global edge, no card needed. One deploy unit, same origin, so no CORS and `connect-src 'self'`. |
| **Astro (static)**                       | Real HTML for search engines, content collections for write-ups, i18n routing for Arabic, zero JS unless a page asks for it. The 3D scene ships as one bundled module.              |
| **Hono**                                 | Tiny, typed router built for Workers; first-class middleware for headers, body limits, validation.                                                                                  |
| **D1 (SQLite)**                          | Hall of fame and attack events. Free: 5 GB, 100k writes a day. Plain SQL migrations, no ORM.                                                                                        |
| **Durable Object limiter**               | Exact per-session, per-IP and global daily counters. SQLite-backed DOs are on the free plan.                                                                                        |
| **Workers AI (`gemma-4-26b-a4b-it`)**    | Free 10,000 neurons a day, about 35 per question, so the guide is capped at 250 questions a day. Swap to Claude by setting `AI_PROVIDER=anthropic` and an API key (paid).           |
| **Deterministic camera actions**         | The server picks where the camera flies by matching the question to known places. Works with any model, costs nothing, and prompt injection can only ever reach a known place.      |
| **pnpm + Turborepo**                     | Fast installs, strict dependency isolation, cached builds.                                                                                                                          |
| **Biome**                                | One fast tool for lint and format.                                                                                                                                                  |
| **OpenTofu with encrypted state in git** | Infra as code with no paid state backend. AES-GCM state encryption, passphrase in GitHub secrets.                                                                                   |

## Security

- **CSP** on every page, no inline scripts (CI fails the build if one appears), no `eval`, `frame-ancestors 'none'`,
  `object-src 'none'`, `base-uri 'none'`. The API sends `default-src 'none'`.
- **HSTS** two years with preload, `nosniff`, strict referrer policy, permissions policy switching off camera, mic,
  geolocation, payment and USB, `Cross-Origin-Opener-Policy: same-origin`. The site grades itself live at
  `/api/security/score` (A+ today).
- **AI guide**: the browser sends only the visitor's words; the prompt and facts live on the server, so the endpoint
  is not an open model proxy. Turnstile before a session, HMAC-signed `__Host-` cookie (`HttpOnly`, `Secure`,
  `SameSite=Strict`), 6 questions a minute per session, 30 an hour per IP, 250 a day overall. Input limited to 10
  turns of 1,200 characters. Output goes into the page with `textContent` only.
- **Writes**: every non-GET API call must carry our own `Origin` and a JSON body under 16 KB.
- **CTF**: flags are stored only as SHA-256 hashes in a Worker secret, compared in constant time.
- **Privacy**: no IP address is stored anywhere. Limiter keys are HMACs of the IP; attack events keep country,
  network and whole-degree coordinates only. Analytics are Cloudflare Web Analytics (cookieless).
- **GitHub sky** shows only allow-listed repos; private ones expose dates, size and language, never a link.
- **Presence** passes through an allow-listed shape only: no user ids, no custom status text, no raw activities,
  art only from Spotify and Last.fm CDNs. A `hide` switch in Lanyard KV turns it off from Discord instantly.
- **Secrets** live only in Worker secrets and GitHub environment secrets, never in the repo. Gitleaks scans the
  full history on every push.
- **Supply chain**: exact version pins, pnpm refuses packages younger than 3 days and any release whose
  provenance got weaker (this already blocked one package during setup), install scripts denied except for the
  toolchain, Dependabot with a 7-day cooldown, every GitHub Action pinned to a commit SHA, `harden-runner`,
  zizmor audits the workflows, CodeQL and OpenSSF Scorecard when the repo is public.
- **Deploys**: production only from `main` after lint, typecheck, tests and build pass; pull requests get a
  preview version that takes no live traffic; forks never see secrets.

## Free-tier budget

| Service                               | Free allowance                                 | Our use                                                                      |
| ------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------- |
| Workers requests                      | 100,000 a day                                  | API calls and honeypots only; static pages are free and unlimited            |
| Workers AI                            | 10,000 neurons a day                           | capped at 250 questions                                                      |
| D1                                    | 5 GB, 5M reads and 100k writes a day           | a few hundred writes a day at most (probes limited to 1 per source a minute) |
| Durable Objects                       | 100,000 requests a day                         | 3 to 4 per AI question                                                       |
| Turnstile, Web Analytics, workers.dev | free                                           |                                                                              |
| GitHub Actions                        | free on public repos (2,000 min/month private) | about 3 minutes per push                                                     |

Paid upgrades, all optional and off by default: a custom domain (about $10 to $15 a year at cost through
Cloudflare Registrar), Claude for the guide (pay per use), Workers Paid ($5 a month) for higher limits.

## Roadmap hooks already in place

- **Live GitHub sky**: `/api/sky`. **Attack map**: `/api/attacks`. **Security badge**: `/api/security/score`.
- **CTF hall of fame**: `/api/ctf/submit`, `/api/ctf/hall`. **Presence**: `/api/presence`.
- **HTB and TryHackMe stats**: `/api/training` ([setup](training.md)).
- **Write-ups library**: `apps/web/src/content/writeups/*.md`. **Arabic**: `/ar/` with right-to-left layout.
- **Voice entrance**: needs `microphone=(self)` in the permissions policy when built.
