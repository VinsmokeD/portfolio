---
trigger: glob
globs: "design/site/**"
description: "Rules for editing the single-file design source design/site/index.html."
---

# Editing `design/site/index.html`

- It is one self-contained file: HTML, one `<style>`, an import map for `three@0.170.0` (jsDelivr) and module code.
  `scripts/import-legacy.mjs` turns it into the Astro app (three.js and jsPDF then come from npm) and asserts:
  exactly one `<style>` with no JavaScript in it, exactly one classic `<script>` and one `<script type="module">`, the
  jsPDF loader line `if(!window.jspdf)await loadJs(JSPDF_SRC);`, the post-processing `Promise.all([...].map(n=>import(...)))`
  line, and no inline `on*=` handlers. If you change any of those, update the importer in the same change, then run
  `pnpm import:legacy design/site/index.html`.
- The file was written as a Claude artifact; `window.claude.use(...)` calls (AI sample, tts, downloads) are shimmed by
  `apps/web/src/scripts/platform.ts`. Keep them; in a plain browser they fail gracefully.
- Late v8/v9 changes live in a CSS override block at the end of the stylesheet and in the scene code (TODS night
  palette, `tSky` 4096x1024 baked nebula, `window.__net` sky network, ground shader wire mesh and floor maze,
  `.codecol` corner overlays, finale `SCR` canvas texture from `window.SCREEN`).
- Escape every dynamic string with `esc()` before it goes into `innerHTML`. Prefer classes over inline `style=`.
- Keep: no-WebGL fallback (`.no-gl`), `#cv` recruiter view that never waits for three.js, reduced-motion path,
  keyboard access to every control, Ctrl+` for the terminal.
- After a visual change, capture desktop (1440x900) and phone (390x844) and compare with
  `design/reference/target-look.jpg` (skill `visual-check`). Save new captures to `design/site/screens/v10/`.
