---
name: visual-check
description: Look at the site in a real browser at desktop, tablet and phone size after a visual change, before showing Mahmoud.
---

# Visual check

1. `pnpm run build`, then `pnpm --filter @allabadi/api dev` and open http://localhost:8787. This is the real page with
   its real headers. `pnpm dev` on :4321 is quicker, but it has no API and no CSP.
2. On a machine with no GPU the page shows its still pictures. Add `?scene=on` to force the 3D scene; it draws slowly, so
   wait about 4 seconds after each scroll before a capture.
3. Look at 1440 x 900, 820 x 1180, 390 x 844 and 320 px wide: the top, each project, the maze, background, contact and
   the travel between them. Then `/cv/`, `/privacy/`, `/ar/` and a missing page.
4. Judge it as he will: is it one coherent look, with vivid colour and real materials? Is every line of text easy to
   read over the scene? Does anything look blocky, faded or odd? Compare with `.agents/rules/brand-and-look.md`.
5. Use it: run each demo, drag the light through the maze, play with the keyboard, open the guide.
6. The console should be clean, with no CSP message. `pnpm e2e` checks this too.
7. Send Mahmoud a link to the preview and one short, plain line per change.
