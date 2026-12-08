---
name: rebuild-brand
description: Regenerate the logo SVGs, patterns, icons, social card, tokens.css and brand book from design/brand/tokens.json and design/brand/src, then copy them into the web app. Use after any change to brand tokens or generators.
---

# Rebuild the brand assets

The mark is final ("the Screen"). Only regenerate; do not change its geometry unless Mahmoud asks.

1. One-time setup (Python 3.12+, Node with Playwright and a local Chrome):
   ```sh
   pip install -r design/brand/src/requirements.txt
   npm i -g playwright
   ```
2. Build (from the repo root). On Windows set `PYTHONUTF8=1` first, or the Arabic signature fails to write, and point
   `CHROME` at Chrome, e.g. PowerShell:
   `$env:PYTHONUTF8=1; $env:CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"`
   ```sh
   python design/brand/src/build.py      # SVG logos, patterns, crest, tokens.css, webmanifest
   node design/brand/src/render.mjs      # PNG icons and the OG card (needs playwright; NODE_PATH=$(npm root -g) if global)
   python design/brand/src/icons.py      # favicon.ico
   python design/brand/src/guide.py      # brand book design/brand/guide/index.html
   ```
3. Copy into the platform, stripping metadata from the deployed copies:
   - `design/brand/tokens.json` and `design/brand/assets/tokens.css` → `packages/brand/`
   - `design/brand/assets/logo`, `assets/pattern` → `packages/brand/assets/`
   - `design/brand/assets/icons/*` → `apps/web/public/icons/` (and `favicon.ico` also to `apps/web/public/`)
   - `design/brand/assets/social/og-card.jpg` → `apps/web/public/og.jpg`
   - `python design/brand/src/strip.py apps/web/public/icons`
4. If the design source inlines an SVG (nav mark, Screen texture), update it there too, then run skill `import-site`.
5. `pnpm run ci`, look at the brand book in a browser, commit.
