# Architecture

One Cloudflare Worker serves a static Astro site and a small API from the same address. Everything is on free tiers:
past a free limit requests fail, and nothing is billed, because no payment method is on file.

```
 visitor ─HTTPS─▶ Cloudflare edge ─▶ Worker "allabadi"
                                      ├─ static pages (apps/web/dist), headers from _headers
                                      ├─ /api/session          Turnstile check, then a signed 30 minute cookie
                                      ├─ /api/ask              AI guide (Workers AI), streamed
                                      ├─ /api/runs             maze results: replays the moves, keeps totals only
                                      ├─ /api/probes           what bots looked for on this site, last 30 days
                                      ├─ /api/repos            GitHub activity, allow-listed repositories only
                                      ├─ /api/presence         Discord (Lanyard) and Last.fm
                                      ├─ /api/training         Hack The Box and TryHackMe
                                      ├─ /api/security/score   grades the site's own headers
                                      ├─ /.env, /wp-login.php … counted as bot probes, answered 404
                                      └─ hourly cron           refreshes repos and training, drops old probes
```

## The page

- **The scene** (`apps/web/src/scene`) is the logo as a real object: about 27 KB of our own WebGL2 code for the whole
  home page, no 3D library. `lattice.ts` turns the maze into turned wood and bone, `renderer.ts` draws it with soft
  shadows, a mirror floor and light in the air, `views.ts` holds the four camera positions (hero, the two sides, the maze,
  the shadow on the floor) and `stage.ts` moves between them with the page.
- It draws **only when something moves**, steps its quality down when frames are slow, and stops when the tab is hidden.
- **Without WebGL, on a software GPU, with Save-Data or without JavaScript** the page shows still pictures of the same
  scene (`pnpm stills` makes them). With reduced motion the camera cuts instead of travelling.
- **The demos run the real thing.** `packages/range` holds a small detection engine and its rules. The Parallax demo
  runs them over a password spray you control, the SUPERNOVA demo scans a made-up network, and the OWASP demo passes
  prompts through real guards. No server is involved, and nothing typed there leaves the browser.
- **The maze is scored by the server.** The browser sends the moves, never a score. The Worker replays them with the same
  code and rules, so a made-up result is refused.

## Decisions

| Choice                                          | Why                                                                                                                                                                   |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloudflare Workers with static assets           | 100k API requests a day free, static pages unlimited, no card. One address, so no CORS and `connect-src 'self'`.                                                      |
| Astro, static                                   | Real HTML for search engines and for visitors without JavaScript. Scripts load only where a section needs them.                                                       |
| Our own WebGL2 instead of three.js              | One object and four camera positions do not need an engine. The page went from about 246 KB of JavaScript to 27 KB (gzipped).                                         |
| Hono, Zod                                       | Small typed router and input checks.                                                                                                                                  |
| D1 (SQLite)                                     | Maze totals, probe counts and copies of upstream data. Plain SQL migrations.                                                                                          |
| Durable Object `Limiter`                        | Exact per-session and per-day question counts. Per-IP limits use the Rate Limiting binding, which stores nothing.                                                     |
| Workers AI, `gemma-4-26b-a4b-it`                | 10,000 free neurons a day. A question costs about 20 to 35 (roughly 2,000 tokens in at 9,091 neurons per million, 100 to 300 out at 27,273), so 250 a day is the cap. |
| The guide's place on the page is chosen by code | The question is matched to known places, so a trick prompt can never send a visitor anywhere else.                                                                    |
| OpenTofu with encrypted state in git            | Infrastructure as code with no paid place to keep state.                                                                                                              |

## Security

- **CSP** on every page: scripts from this address and Turnstile only, no inline script, no inline style, no `eval`,
  `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`. The API sends `default-src 'none'`.
- **HSTS** two years with preload, `nosniff`, strict referrer policy, camera, microphone, location, payment and USB off,
  same-origin opener and resource policies. `/api/security/score` grades them live.
- **AI guide**: the browser sends only the visitor's words; the prompt and the facts stay on the server, so it cannot be
  used as a free chatbot. Turnstile comes first, then an HMAC-signed `__Host-` cookie (`HttpOnly`, `Secure`,
  `SameSite=Strict`). Limits: 10 questions a minute per IP, 6 a minute per session, 250 a day in all, 10 turns of 1,200
  characters, and 25 seconds for an answer. Once a limit is reached, further calls write nothing.
  Answers are written to the page with `textContent`.
- **Writes**: every non-GET call must carry this site's own `Origin` and JSON under 16 KB. Maze runs are replayed, capped
  in length and time, limited to 6 a minute per IP, and only totals are stored.
- **Turnstile**: siteverify must succeed and name this site's own hostname (test keys excepted), with a 5 s timeout.
- **Upstreams** (GitHub, Lanyard, Last.fm, HTB, THM) are read into D1 and served from there, so a visitor cannot make us
  hammer them, and the last good value survives an outage.
- **Private things stay private**: repositories come from an allow-list, and private ones show dates, size and language,
  never a link. Presence passes an allow-listed shape only, and a switch in Discord turns it off at once.
- **Secrets** live in Worker secrets and GitHub environment secrets. Gitleaks scans the full history on every push.
- **Supply chain**: exact version pins, no package younger than 3 days, none whose provenance got weaker, install scripts
  denied except for the toolchain, every GitHub Action pinned to a commit, `harden-runner`, zizmor, CodeQL, Scorecard,
  Dependabot with a 7 day cooldown.
- **Deploys** happen only from `main`, after every check and the browser tests against the real Worker. Production refuses
  Turnstile's always-pass test key. Infrastructure plans are read-only; applying is a manual job. Forks never see secrets.

## Privacy

No analytics and no third-party requests except the Turnstile check before the first question. No IP address is stored:
limiter keys are HMACs that change every day, probes keep the time, the path type and the country for 30 days. Worker request logs are off
because they would keep addresses; error logs last 7 days. `/privacy/` says all of this to visitors, so change it with
the code.

## Backups

D1 Time Travel restores any minute of the last 7 days:
`wrangler d1 time-travel restore DB --timestamp=<ISO time>`. For a copy to keep, run
`pnpm --filter @allabadi/api run db:backup`. Everything else is in git.

## Free-tier budget

| Service                | Free allowance                       | Our use                                          |
| ---------------------- | ------------------------------------ | ------------------------------------------------ |
| Workers requests       | 100,000 a day                        | API calls and probes only; static pages are free |
| Workers AI             | 10,000 neurons a day                 | up to 250 questions                              |
| D1                     | 5 GB, 5M reads and 100k writes a day | under 10,000 writes a day                        |
| Durable Objects        | 100,000 requests a day               | 3 to 4 per question                              |
| Turnstile, workers.dev | free                                 |                                                  |
| GitHub Actions         | free on public repositories          | a few minutes per push                           |

Optional and off: a custom domain (about $10 to $15 a year) and Workers Paid.
