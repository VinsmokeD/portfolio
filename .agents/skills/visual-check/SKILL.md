---
name: visual-check
description: Open the 3D site in a real browser, capture desktop and phone screenshots of every chapter, and compare them with Mahmoud's target look. Use after any visual change and before showing him a new version.
---

# Visual check against the target look

1. Serve the design source (the import map loads three.js from jsDelivr, so it needs a real http origin):
   ```sh
   npx --yes serve design/site -l 5173
   ```
   (or `python -m http.server 5173 -d design/site`). Open http://localhost:5173 in the browser agent.
   For the production build instead: `pnpm dev` and http://localhost:4321.
2. Use a real GPU browser. Headless SwiftShader renders at about 1 fps and looks worse than the real thing; if you
   must use headless, set `navigator.hardwareConcurrency` to 8 before load and wait 20s+ per shot.
3. Capture at 1440x900 and 390x844: hero, each project (Parallax, SUPERNOVA, OWASP lab), the code sky (repos),
   earlier work, about, contact and the finale (the Screen carved over the horizon). Also `#cv` and a no-WebGL run.
4. Compare the hero with `design/reference/target-look.jpg` and list concrete differences (shape, colour, contrast,
   density, scale). Check against `.agents/rules/brand-and-look.md`: palette only, nothing banned, colours vivid not
   faded, one consistent look across all chapters, no boxy or cartoon shapes.
5. Check the browser console: zero errors, zero CSP violations (production build).
6. Save captures as JPG (quality ~86) in `design/site/screens/v<N>/` with names like `hero-desktop.jpg`.
7. When showing Mahmoud, send 2 to 4 images and one short line per change. Plain words, no design jargon.
