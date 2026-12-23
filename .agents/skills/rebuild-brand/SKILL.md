---
name: rebuild-brand
description: Regenerate the colours, icons and share card after a change to packages/brand or the maze. Use after editing tokens.json or mark.ts.
---

# Rebuild the brand files

The mark is final ("the Screen"). Regenerate it; do not redraw it unless Mahmoud asks.

| Changed | Run | Writes |
| --- | --- | --- |
| `packages/brand/tokens.json` | `pnpm --filter @allabadi/brand run build:tokens` | `packages/brand/tokens.css` |
| tokens or `src/mark.ts` | `pnpm icons` | `apps/web/public/icons/*`, `favicon.ico`, `favicon.svg` |
| the first screen of the home page | build, then `pnpm og` | `apps/web/public/og.jpg` |
| the CV or its colours | `pnpm build:cv` | `apps/web/public/cv.pdf`, `apps/web/cv.sha256` |

`pnpm og`, `pnpm icons` and `pnpm build:cv` need a local Chrome: set `PW_CHROMIUM_PATH` if Playwright has none of its own.
Finish with `pnpm run ci` and the `visual-check` skill.

`design/brand` holds the original generators and brand book (tokens v4). The site no longer reads from them.
