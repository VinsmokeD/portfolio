---
name: import-site
description: Import the design source design/site/index.html into the Astro app after any design or copy change, keep profile.ts in sync, and run the checks. Use after every edit to design/site/index.html.
---

# Import the design source into the platform

1. Make sure the edit respects `.agents/rules/design-source.md` (one `<style>`, one classic and one module script,
   no inline `on*=` handlers, the rewritten lines unchanged).
2. Run from the repo root:
   ```sh
   pnpm import:legacy design/site/index.html
   ```
   It regenerates `apps/web/src/legacy/` (never edit that folder by hand). If it throws "expected exactly one …",
   a pattern it rewrites moved: fix the design file or update `scripts/import-legacy.mjs` in the same change.
3. If `WORKS` (project id, name, role, line) or `CVD` (education, experience, skills) changed, make the identical
   change in `packages/content/src/profile.ts`. Do not add facts Mahmoud has not confirmed.
4. Run the checks:
   ```sh
   pnpm run ci
   pnpm --filter @allabadi/e2e run e2e
   ```
   Fix failures; never skip or weaken a test to get green.
5. Look at the result in the Astro app (`pnpm dev`, http://localhost:4321) at desktop and phone width.
6. Commit with a message like `Import site v10 (<what changed>)`. Save new captures to `design/site/screens/v10/`.
