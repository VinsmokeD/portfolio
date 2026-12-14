# Decisions and feedback history

What Mahmoud asked for, approved and rejected while the project was built in Claude (7 to 8 Dec 2026). Use it to
avoid repeating rejected directions. Older detailed briefs are in `history/`.

## Standing instructions

- "Fully scratched and built, very high quality, highly crafted." Decide design and engineering yourself; keep
  innovating and polishing.
- Backend and DevOps: "greatly architected, scalable, simple, effective, reliable, secure": delegated to us.
- **Zero running cost**: "I don't want to have any cost or budget to run this."
- Copy: "remove any unnecessary text or phrases, keep it clear and clean, no distraction and philosophizing."
- Open to all roles, remote or on-site (7 Dec).
- Include CDR Radio and his other GitHub projects; drop PaySecure.
- Wanted: live Discord / Spotify / Apple Music status, "done perfectly and secure"; HTB and THM profiles integrated.

## Look: what happened

| Version | His feedback                                                                                                                          | What it taught                                                                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1      | Liked the first pass and the innovation                                                                                               | Keep the cinematic 3D scroll idea and the extras (terminal, CV mode, AI guide)                                                                                              |
| v2      | "Still looks a bit goofy"                                                                                                             | No playful or cartoon elements                                                                                                                                              |
| v3      | "Textures look like Minecraft"                                                                                                        | No blocky or low-res terrain                                                                                                                                                |
| v3      | "It doesn't need to look like the screenshot I gave you, make something better"                                                       | Original work, not a copy                                                                                                                                                   |
| v4      | "Sky and the spiral thing near the red ground seem off"; "looks Lego'd up"                                                            | No vortex bleeding into hills; no boxy shapes                                                                                                                               |
| v5      | "I like this but still needs lots of improvements and polish"                                                                         | Direction right, fidelity not there                                                                                                                                         |
| v8      | "Two very distinct themes with no inspiration"; "colours so faded, like playing a game on minimum graphics"                           | One coherent look; vivid, correct colour; high fidelity                                                                                                                     |
| v9      | Sent a reference image: "how about this"                                                                                              | **Current target**: `design/reference/target-look.jpg`. v9 implements it; not reviewed yet                                                                                  |
| v11     | "i dont want mountains just a great clear horizon"                                                                                    | Removed mountains completely; open dark plain meeting a wide, crisp cool-white/steel horizon and edge-to-edge lake reflection                                               |
| v12     | "fix the character that looks like an alien and fix the red ground and make grassy and flowery and very extreme quality textures"     | Replaced SDF figure with anatomical high-res backlit human silhouette; added procedural 1024px PBR ground textures + 85k 3D grass blades & 12k sculpted poppies/wildflowers |
| v13     | (13 Dec, Claude review of v12) poppies read as flat red plastic, too big and self-lit; white flowers read as glitter; flat lake strip | Real-size cupped poppies in drifts, moonlit with backlight only against the horizon; finer grass; no white flowers; no lake; software-GPU light mode                        |
| v14     | (14 Dec, Claude review of v13) figure still boxy; orbs tinted blue with a saturated band; Repositories chapter an empty black sky     | Figure rebuilt from body proportions with light between arms and waist; neutral clear glass orbs; Repositories camera lowered so the Milky Way sits under the repo lights   |

## Brand: what happened

| Mark                                                 | His feedback                                                                                                                             |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| "The Crossing" (an eye with blue and red lids)       | First approved, then rejected: "the eyes seem sussy Illuminati"                                                                          |
| Seven-point star hidden in the pupil                 | Removed with the eye; no stars of any kind since                                                                                         |
| "The Breach" (rounded square, steel line, red spike) | "I want something cooler, more deep"                                                                                                     |
| Round 4: Fault, Static, Meem, Fold                   | "So simple. Make it deeper, more complex and with meaning"                                                                               |
| Round 5: Labyrinth, Mashrabiya, Ridgeline            | Chose to merge Labyrinth + Mashrabiya                                                                                                    |
| **"The Screen"** (merge)                             | **Approved 7 Dec, 13:41**: "go with it, and inspire the rest of the website with a slight touch of mashrabiya and Jordanian/Palestinian" |

Also from the brand review: square-Kufic of محمود reads like religious tilework; a red tapering tail reads as a knife.

## Platform decisions (made by us, delegated by him)

Cloudflare Workers (static assets + Hono API, same origin), D1, Workers AI (free Gemma), Durable Object limiter,
Rate Limiting bindings, Turnstile, OpenTofu with encrypted state in git, pnpm + Turborepo + Biome + TypeScript 6 +
Vitest + Playwright, GitHub Actions with pinned SHAs. Public GitHub repo so security scanning stays free (he created
the empty repo). Full reasoning: `docs/ARCHITECTURE.md`.

Phase 4 wired `/api/sky`, `/api/presence`, `/api/security/score`, `/api/attacks` (rendered as an abstract horizon probe
arc canvas with no geographic map outline), and `/api/ctf/{hall,submit}` into `apps/web` (`sky.ts`, `presence.ts`,
`telemetry.ts`) plus terminal commands (`ls -a`, `cat .ctf`, `ctf`, `submit`, `hall`, `headers`, `probes`, `presence`),
all under strict `style-src 'self'` CSP and WCAG 2.2 AA native `<dialog>` panels. Arabic `/ar/` stays minimal until
Mahmoud asks.

## Content confirmed by him

Name and Arabic spelling, email, LinkedIn, HTB and THM profiles, both internships (Green Circle 2025-26, Hayyan
Horizons 2026), open to all roles. Still unknown: his own part and results on team builds; details of Tfaddal,
Hayyan Splunk, Examination Platform. Phase 3 base scaffolding (`myPart`/`result` case-study callouts, `credentials`
schema + CV/PDF slots, draft write-up templates, >=2 write-up auto-link gate, and `docs/CONTENT_GUIDE.md`) is built
with zero fabricated facts so he can drop in details later.

## Claude links (private to his claude.ai account; read-only from now on)

- Site preview (v9): https://claude.ai/artifact/YXEjQC11cj9wP1VLVoWpLa
- Brand book: https://claude.ai/artifact/MAd7JHNZMgdQWqES92FUou
- The Screen merge page: https://claude.ai/artifact/UCgWurWKnnvX7GVN2YBeNh

The repo holds local copies of everything these show.
