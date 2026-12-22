---
name: visual-check
description: Look at the site in a real browser at desktop, tablet and phone size after a visual change, before showing Mahmoud.
---

# Visual check

1. `pnpm run build`, then `pnpm --filter @allabadi/api dev` and open http://localhost:8787. This is the real page with
   its real headers. `pnpm dev` on :4321 is quicker, but it has no API and no CSP.
2. On a machine with no GPU the page shows its still pictures. They come from the same code at the highest quality, so
   judge the look by them (`pnpm stills <name>` after a change). `?scene=on` draws the live world small and rough: use it
   to check that words, walls and rope are in the right places, not how it looks.
3. Look at both themes at 1440 x 900, 960 x 940 (half a screen), 820 x 1180, 390 x 844, 844 x 390 and 320 x 568: every
   part of `/`, then `/work/supernova/` (the longest name), `/maze/`, `/cv/`, `/privacy/`, `/ar/` and a missing page.
4. Judge it as he will: is it one design in both themes, with vivid colour and real materials? Is every line of text easy
   to read over the picture? Does anything look blocky, faded or odd? Compare with `.agents/rules/brand-and-look.md`.
5. Use it: change the theme half way down the page, run each demo, pause the motion, lead the light through the maze with
   the keyboard, open the guide.
6. The console should be clean, with no CSP message. `pnpm e2e` checks this too.
7. Send Mahmoud a link to the preview and one short, plain line per change.
