# Plan and open items

Written 8 Dec 2026 when the project moved from Claude to Google Antigravity. Work top to bottom.
Items marked **(Mahmoud)** need his answer or his accounts: ask him, never guess.

## Where things stand

| Part     | State                                                                                                                                                                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3D site  | **v14** (14 Dec): night poppy meadow to a clear horizon, no mountains or lake; finer figure, clear glass orbs, Milky Way in the Repositories chapter. Source `design/site/index.html`, captures `design/site/screens/v14/`. Live preview: his Claude artifact. |
| Brand    | Final: "the Screen". Tokens v4, logos, icons, patterns, social card, brand book (`design/brand/guide/index.html`).                                                                                                                                             |
| Platform | Built and tested locally (Astro + Hono Worker + D1 + Workers AI + Turnstile + OpenTofu + CI). **Never deployed.**                                                                                                                                              |
| GitHub   | Public repo https://github.com/VinsmokeD/portfolio; main pushed 13 Dec (ChatGPT's v12 work). Changes arrive as pull requests.                                                                                                                                  |
| Content  | Facts confirmed except his own part/results on team builds and three unconfirmed projects (see Phase 3).                                                                                                                                                       |
| Review   | Full review 14 Dec (`docs/review/REVIEW-2026-12.md`): bugs, security, privacy (`/privacy/`), accessibility, SEO, CI and infra fixed; what still needs him is listed at the end.                                                                                |

## Phase 0: get it running (first session)

1. `pnpm install`, then `pnpm run ci` and `pnpm --filter @allabadi/e2e run e2e`. Report what fails; fix tooling issues
   (Windows paths, line endings) without weakening checks.
2. Serve `design/site` and open it in a real browser (skill `visual-check`). Confirm v9 looks like the captures.
3. With Mahmoud's OK, push to GitHub (`docs/handoff/ANTIGRAVITY.md`, step 6) so CI runs on every push.

## Phase 1: match the target look (his last request, highest priority)

Compare `design/site/screens/v9/hero-desktop.jpg` with `design/reference/target-look.jpg`. Remaining gaps:

1. **Mountains.** v9: low, smooth, rolling hills with a sparse wire grid. Target: tall, jagged ridges on both sides
   with a dense triangle wire mesh, red at the foot fading to blue-white on the crests, crisp bright crest lines.
2. **Figure.** v9: a wide cloak or robe shape, too large. Target: a small, slim, realistic standing man (jacket, legs
   visible) on a slight rise, rim-lit by the horizon, about 12% of the frame height.
3. **Horizon.** Target: a cool white glow centred behind the figure. v9: a blue band across the valley.
4. **Sky.** Target: grey-blue nebula with dark dust lanes, neutral and deep. v9 is bluer and more washed in places.
   Keep stars crisp; keep the band.
5. **Sky network.** Target: thin grey-white lines and small nodes, very faint. v9: blue and more prominent.
6. **Ground.** Keep the red speckles; denser near the figure, fading with distance; add faint perspective structure.
7. **Code columns.** Target: faint vertical columns in the upper corners. v9: horizontal text blocks. Keep real
   security text (SPL, Snort, nmap), make them columnar and fainter.
8. **One film.** Carry the same look through every chapter: project orbs, code sky, earlier work, about, contact and
   the finale (the Screen carved over the horizon). No chapter may look like a different theme.
9. **Phone.** Same look, readable hero, smooth on a mid-range phone (quality ladder, DPR cap).

Done when Mahmoud says the hero matches his reference at higher fidelity. Show him 2 to 4 captures per round.

## Phase 2: quality fixes in the design source (audited 8 Dec)

1. **jsPDF in the design file is 2.5.1** (known CVEs) behind a `window.JSPDF_SRC||` override (DOM-clobbering risk).
   The production build already uses npm `jspdf` 4.2.1 through the importer. In the design file: drop the override,
   load a current jsPDF, keep the importer's rewrite in step.
2. **Dialogs** `#case`, `#range`, `#ask`: move to `<dialog>.showModal()` (or full `inert` on the page behind), return
   focus on close; `#ask` lacks `aria-modal`.
3. **innerHTML** (11 writes): confirm every dynamic value goes through `esc()`. Replace the 6 inline `style=` with
   classes so the CSP can drop `style-src 'unsafe-inline'`.
4. **Recruiter path:** `#cv` works; also accept `?cv`. Ship a static `/cv.pdf`.
5. **three.js versions differ:** design file 0.170 (CDN), platform 0.187 (npm). Test the design file on 0.187 and
   align both.
6. **Performance:** Lighthouse on the production build; LCP under 2.5 s on desktop; no long tasks on first scroll;
   check the no-WebGL fallback and `webglcontextlost` path.
7. **Accessibility pass** (WCAG 2.2 AA): focus order, visible focus, reduced motion snaps between chapters, phone nav.

## Phase 3: content **(Mahmoud — base scaffolding ready)**

Base slots, UI rendering, PDF generation, sync tests, draft write-up templates, and auto-linking gate are built (see
`docs/CONTENT_GUIDE.md`). All empty/draft slots stay hidden until Mahmoud fills in his real facts:

1. Parallax (team graduation project): what was your part, and one result? Best: a detection rule you wrote and
   what it caught.
2. SUPERNOVA (team build at Green Circle): your part and one result.
3. Tfaddal, Hayyan Splunk, Examination Platform: are the one-line descriptions right? (`unconfirmed: true` until yes.)
4. Any certificates, CTF placings or HTB/THM milestones to show? (`credentials` / `CVD.certs` slots ready.)
5. Two write-ups to publish (draft templates ready in `apps/web/src/content/writeups/`; nav link + sitemap auto-enable
   once 2 write-ups have `draft: false`).

## Phase 4: wire the backend features into the page (done)

Wired into `apps/web` (`sky.ts`, `presence.ts`, `telemetry.ts`) with native `<dialog>` panels, shell commands, unit
tests, and Playwright E2E coverage (Arabic `/ar/` intentionally left minimal until Mahmoud asks):

| Feature                                       | Endpoint                           | State                                                                               |
| --------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| Live presence (Discord, Spotify, Apple Music) | `/api/presence`                    | Done — subtle status line in `#contact`, hidden when `hidden` or offline-empty      |
| Attack map                                    | `/api/attacks`                     | Done — `#attacksDlg` abstract horizon probe arc canvas (no map outline) + `probes`  |
| CTF + hall of fame                            | `/api/ctf/submit`, `/api/ctf/hall` | Done — `#ctfDlg` + hidden `.ctf` / `ctf` / `submit` / `hall` shell commands         |
| Security grade                                | `/api/security/score`              | Done — `Headers A+` badge in `#contact` opening `#scoreDlg` + `/api/security/score` |
| Live code sky                                 | `/api/sky`                         | Done — merges live GitHub snapshot into `window.REPOS` and 3D starfield             |
| Arabic                                        | `/ar/` (minimal page exists)       | Deferred — full right-to-left version only after Mahmoud asks                       |

Each feature degrades cleanly offline and will show live data once Phase 5 go-live secrets/IDs are configured.

## Phase 5: go live **(Mahmoud)**

Skill `go-live`. He needs: GitHub push OK, a free Cloudflare account and API token, the Turnstile widget, secrets
typed by him (`SESSION_SECRET`, `TURNSTILE_SECRET`, `CTF_FLAG_SHA256`, optional `LASTFM_API_KEY`, `HTB_APP_TOKEN`),
optionally his Discord user id (Lanyard) and Last.fm username. First address: `allabadi.<subdomain>.workers.dev`.
A custom domain is paid (about $10-15 a year): only if he asks.

## Working with Mahmoud

- He wants you to decide design and engineering details yourself and keep improving; ask only for facts and for
  steps that publish, deploy, cost money or touch his accounts.
- Reply in short, plain sentences. Show images, not descriptions.
- He judges by feel: "goofy", "Minecraft", "Lego", "faded" all meant low fidelity or a cartoon read. Push realism,
  depth, contrast and restraint.
