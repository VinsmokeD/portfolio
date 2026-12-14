# AGENTS.md: Mahmoud Allabadi's portfolio

Read this first, every session. Then read `docs/handoff/PLAN.md` for what to do next.

## What this is

A personal portfolio for **Mahmoud Allabadi** (محمود اللبدي), "Offensive security and detection engineering",
B.Sc. Cyber Security, University of Jordan, 2026. It is a cinematic WebGL night scene (three.js) that the visitor
scrolls through, plus a small security-minded edge API. Built in Claude between 7 and 8 Dec 2026, now continued here.

## Repository map

| Path                               | What it is                                                                                                                                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `design/site/index.html`           | **The design source.** One self-contained HTML file (three.js 0.187 + jsPDF 4.2.1 via CDN import map). All visual and copy work happens here first. |
| `design/site/screens/v14/`         | Captures of the current version (v14).                                                                                                              |
| `design/reference/target-look.jpg` | **The look Mahmoud asked for** (7 Dec). Match it.                                                                                                   |
| `design/brand/`                    | Brand source: `tokens.json` (single source), generators in `src/`, built `assets/`, `fonts/`, brand book `guide/index.html`.                        |
| `apps/web`                         | Astro 7 static site. `src/legacy/` is generated from `design/site/index.html` by the importer: never hand-edit it.                                  |
| `apps/api`                         | Cloudflare Worker (Hono): AI guide, sessions, GitHub sky, presence, HTB/THM stats, CTF, attack map, security score.                                 |
| `packages/content/src/profile.ts`  | **Single source of truth for facts about Mahmoud.** The AI guide answers only from it.                                                              |
| `packages/brand`                   | Brand tokens and assets as the web app consumes them (copied from `design/brand/assets`).                                                           |
| `infra/tofu`                       | OpenTofu: Turnstile now; DNS, TLS and WAF once a domain exists.                                                                                     |
| `apps/e2e`                         | Playwright smoke tests against `wrangler dev --local` (no account needed).                                                                          |
| `docs/`                            | Architecture, go-live, presence, training. `docs/handoff/` = plan, decisions, history.                                                              |

## Hard rules (Mahmoud's standing instructions)

1. **Zero running cost.** Free tiers only, no payment card anywhere. Paid things (domain, Claude API for the guide,
   Workers Paid) stay optional and off by default.
2. **Never invent facts about him.** No made-up role, result, metric, date, certificate, employer or quote. On team
   projects (Parallax, SUPERNOVA) his own part and results are still unknown: leave them out and ask him.
3. **Copy is plain, short and direct.** No taglines, mottos, poetic headings, filler or philosophising.
4. **The logo is final: "the Screen"** (mashrabiya lattice that is also a 15x15 maze; bars spell M; red route through
   one breach). Do not redesign it. Assets in `design/brand/assets/logo/`.
5. **Banned motifs:** eyes, almonds or slits; pyramids; rays from a point; stars as symbols (including tatreez and
   seven-point stars; small sky stars are fine); flags or flag colour sets; maps; religious or political signs;
   arches framing the mark; neon; saturated purple; glitter; glow loops; spinning.
6. **The look:** one unified dark look with vivid, correct colours (never faded or washed out), cinematic and
   high-fidelity. Never goofy, blocky, Minecraft- or Lego-like, boxy. Match `design/reference/target-look.jpg`.
   A light touch of mashrabiya and Jordanian/Palestinian craft (tatreez diamonds and zig-zags), seasoning only.
7. **Only these repos are public and may be linked as code:** JUTerminal1 (Parallax), mysupernove (SUPERNOVA),
   OWASP-LLM. Everything else is private: name it, never link it. `htbMJ` never appears. PaySecure is dropped.
8. **Secrets never enter the repo or chat.** They live in Worker secrets (`wrangler secret put`) and GitHub
   environment secrets. `.dev.vars` is git-ignored; only `.dev.vars.example` is committed.
9. **Ask Mahmoud before:** deploying, creating or changing accounts, pushing to a new remote, anything that could
   cost money, publishing write-ups, or changing any fact about him.

## How to work

- **Design or copy change:** edit `design/site/index.html` → check it in a browser (skill `visual-check`) →
  import it with skill `import-site` → `pnpm run ci`.
- If an edit changes a project's `id`, `name`, `role` or `line` (the `WORKS` list) or the CV (`CVD`), make the same
  change in `packages/content/src/profile.ts`, or `apps/web/src/legacy-sync.test.ts` fails.
- Brand asset change: edit `design/brand/tokens.json` or `design/brand/src/*`, then skill `rebuild-brand`.
- Keep the importer's contracts in `design/site/index.html`: exactly one `<style>`, no inline `on*=` handlers, no
  JavaScript inside `<style>`, one classic and one module script, and the exact lines it rewrites (see
  `scripts/import-legacy.mjs` and `.agents/rules/design-source.md`).
- Accessibility: WCAG 2.2 AA. Poppy red `#e5364b` never for text under 24px (use blush `#ffb3bb`).
  Respect `prefers-reduced-motion`. Keep the no-WebGL fallback and the `#cv` recruiter view fast.

## Commands

```sh
pnpm install                                   # Node 26 LTS (see .nvmrc), pnpm 12 (npm i -g pnpm@12)
pnpm dev                                       # Astro site on :4321
pnpm --filter @allabadi/api dev                # API on :8787
pnpm run ci                                      # lint, typecheck, test, build, dist check (what CI runs)
pnpm import:legacy design/site/index.html      # re-import the design source into apps/web
pnpm --filter @allabadi/e2e run e2e            # browser smoke test
```

Stack pins that matter: TypeScript 6 (not 7, `@astrojs/check` needs ≤6); pnpm refuses packages younger than 3 days
(`minimumReleaseAge`), so pin versions at least 3 days old; never use `caches.default` (no-op on workers.dev).

## More

- `docs/handoff/PLAN.md`: next steps and open items, in order.
- `docs/handoff/DECISIONS.md`: what Mahmoud approved and rejected, and why.
- `docs/ARCHITECTURE.md`, `docs/setup.md`: platform design and going live for free.
- `.agents/rules/`: detailed brand, copy and platform rules. `.agents/skills/`: step-by-step procedures.
