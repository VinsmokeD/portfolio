---
name: rebuild-brand
description: Regenerate the colours, icons, still pictures and share card after a change to packages/brand or the maze. Use after editing tokens.json, mark.ts, or the scene.
---

# Rebuild the brand files

The mark is final ("the Screen"). Regenerate it; do not redraw it unless Mahmoud asks.

| Changed | Run | Writes |
| --- | --- | --- |
| `packages/brand/tokens.json` | `pnpm --filter @allabadi/brand run build:tokens` | `packages/brand/tokens.css` |
| tokens or `src/mark.ts` | `pnpm icons` | `apps/web/public/icons/*`, `favicon.ico`, `favicon.svg` |
| `apps/web/src/scene/*` | `pnpm stills`, or `pnpm stills home-dark og` for some of them | `apps/web/src/assets/stills/*`, `apps/web/public/og.jpg` |
| the five wall colours in `tokens.json` | `pnpm --filter @allabadi/brand run build:tokens`, then `pnpm stills` | `tokens.css` and the stills of the street |
| the CV or its colours | `pnpm build:cv` | `apps/web/public/cv.pdf`, `apps/web/cv.sha256` |

`pnpm stills` and `pnpm icons` need a local Chrome: set `PW_CHROMIUM_PATH` if Playwright has none of its own.
Finish with `pnpm run ci` and the `visual-check` skill.

`design/brand` holds the original generators and brand book (tokens v4). The site no longer reads from them.
