# AGENTS.md: Mahmoud Allabadi's portfolio

The portfolio of **Mahmoud Allabadi** (محمود اللبدي), "Offensive security and detection engineering", B.Sc. Cyber
Security, University of Jordan, 2026. Visitors are recruiters and security engineers. His logo, a carved wooden screen
that is also a maze, is the site itself: a real 3D screen you move around, with his work on its two sides (the attack
and the detection) and the maze to play. Next steps are in `docs/PLAN.md`.

## Map

| Path                              | What it is                                                                                                                               |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/content/src/profile.ts` | Every fact about Mahmoud. The site, the CV, the search data and the AI guide are all built from it.                                      |
| `packages/range`                  | The maze, the detection rules, the scan and prompt-attack demos. Runs in the browser and in the Worker, so they always agree.            |
| `packages/brand`                  | Colours, the mark (drawn from the maze), the signature, the icon generator.                                                              |
| `apps/web`                        | Astro static site. `src/scene` is the 3D screen (plain WebGL2, no library), `src/components/home` the sections, `src/scripts` the demos. |
| `apps/api`                        | One Cloudflare Worker (Hono): AI guide, maze results, bot probes, repos, presence, HTB and THM stats, header grade.                      |
| `apps/e2e`                        | Playwright tests against the real Worker, run locally with no account.                                                                   |
| `infra/tofu`                      | OpenTofu: Turnstile now; DNS, TLS and WAF once a domain exists.                                                                          |
| `design/brand`                    | The original brand book and generators (tokens v4). History: the site now uses `packages/brand`.                                         |
| `docs`                            | `PLAN.md`, `DECISIONS.md`, `ARCHITECTURE.md`, `CONTENT_GUIDE.md`, `setup.md`, `presence.md`, `training.md`, `review/`.                   |

## What Mahmoud has asked for, always

1. **No running cost.** Free tiers only and no payment card anywhere, because he does not want a bill he did not expect.
2. **Only true facts about him.** Employers read this. If a role, result, number, date, certificate or quote is not in
   `profile.ts`, leave it out and ask him. His own part in Parallax and SUPERNOVA (team builds) is still unknown.
3. **Plain, short copy.** Say what a thing is. No taglines, mottos or poetic headings.
4. **The logo is final: "the Screen".** Use `packages/brand/src/mark.ts`; do not redraw it.
5. **One clean look, vivid colours, high fidelity.** He has turned down goofy, blocky, faded and mixed-theme versions,
   and mountains. What to avoid is listed in `.agents/rules/brand-and-look.md`.
6. **Public code links go only to** JUTerminal1 (Parallax), mysupernove (SUPERNOVA) and OWASP-LLM. Other repositories are
   private: name them without a link. `htbMJ` and PaySecure stay off the site.
7. **Secrets stay out of the repository and chat.** They live in Worker secrets and GitHub environment secrets. Only
   `.dev.vars.example` is committed.
8. **Ask him first** before deploying, creating or changing accounts, pushing to a new remote, anything that could cost
   money, publishing a write-up, or changing a fact about him. Design and engineering calls are ours: decide, do it, and
   tell him in simple words.
9. **Follow Anthropic's official prompting guide** for prompts, agent instructions and AI features in this project
   (22 Dec 2026). Read it before writing one:
   [Opus 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6),
   [best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices).
   The guide's own prompt is `guidePrompt()` in `packages/content/src/facts.ts`.
10. **Show him a link,** not screenshots.

## Commands

```sh
pnpm install                      # Node 26 (see .nvmrc), pnpm 12
pnpm dev                          # site on :4321, API on :8787
pnpm run ci                       # lint, types, tests, build, checks on the built pages: what CI runs
pnpm e2e                          # browser tests; needs a build first
pnpm stills                       # after a change in apps/web/src/scene: redraw the still pictures and og.jpg
pnpm build:cv                     # after a change to the CV or its facts: reprint cv.pdf
pnpm icons                        # after a change to the mark or the colours
node scripts/github-settings.mjs  # GitHub settings as code; --apply sets them (owner's own machine only)
```

Set `PW_CHROMIUM_PATH` to a local Chrome where Playwright cannot download its own.

## Good to know

- The page works without WebGL, without JavaScript and with reduced motion. Still pictures take over from the scene.
- The scene draws only when something moves. `?scene=on` forces it on a software GPU, for tests.
- The CSP allows no inline script and no inline style, including `style=` attributes. `scripts/check-dist.mjs` fails the
  build on them, on broken internal links, and when the home page's JavaScript passes 40 KB or its CSS 12 KB (gzipped).
- TypeScript stays on 6.x because `@astrojs/check` needs it. pnpm refuses packages younger than 3 days, so pin
  versions at least that old. `caches.default` does nothing on workers.dev, so upstream data is kept in D1.
