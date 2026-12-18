# Handoff: start here

Start with [the v16 overview](V16.md) for current behavior, test results and maintenance steps. The table below also links to the project history.

| Read                               | For                                                                                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ANTIGRAVITY.md](ANTIGRAVITY.md)   | How to install Antigravity, open this folder and the first prompts to paste                                                                                       |
| [../../AGENTS.md](../../AGENTS.md) | Project summary and hard rules (Antigravity loads it automatically)                                                                                               |
| [PLAN.md](PLAN.md)                 | Next steps and open items, in order                                                                                                                               |
| [DECISIONS.md](DECISIONS.md)       | What Mahmoud approved and rejected, and why                                                                                                                       |
| [history/](history/)               | The detailed briefs written during the build (brand art direction, critique rounds). Some items there are already done or superseded: PLAN.md is the current list |

## What is where

```
AGENTS.md                      rules Antigravity reads every turn
.agents/rules/                 brand-and-look, copy-and-facts, platform, design-source
.agents/skills/                import-site, visual-check, rebuild-brand, go-live
design/site/index.html         the 3D site, single file (edit here first)
design/site/screens/v9/        captures of the current version
design/reference/              target-look.jpg: the look Mahmoud asked for
design/brand/                  brand source, assets, fonts, brand book (guide/index.html)
apps/web  apps/api  apps/e2e   the platform: Astro site, Cloudflare Worker API, smoke tests
packages/content               facts about Mahmoud (single source of truth)
packages/brand                 brand tokens and assets used by the web app
infra/tofu                     OpenTofu (Turnstile; DNS/WAF later)
docs/                          architecture, go-live, presence, training, this handoff
```
