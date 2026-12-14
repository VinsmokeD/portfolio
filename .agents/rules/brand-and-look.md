---
trigger: model_decision
description: "Read before any visual change: colours, CSS, layout, logo, patterns, 3D scene, shaders, motion, images or the brand book."
---

# Brand and look

## Target look (Mahmoud's reference, 7 Dec 2026): `design/reference/target-look.jpg`

- Deep night sky with a grey-blue nebula and dark dust lanes; crisp small stars, denser along the band.
- Faint thin network lines (nodes and links) across the sky: grey-white, low opacity, never bright blue.
- No mountains (he asked, v11) and no lake: a night meadow runs to a clear horizon line under a cool white glow,
  brightest behind a lone standing figure (about 12% of frame height, rim-lit, realistic silhouette: a 1.80 m man from
  behind with real proportions, arms hanging free so light shows between arm and waist; never boxy).
- The meadow (v12 ask "grassy and flowery", v13 made it real): narrow grass blades in clumps, mostly green with some
  olive and straw; real-size poppies (6 to 10 cm, four cupped petals, dark basal blotch, seed head, about one in ten a
  nodding bud) growing in drifts. Lit by a cool moon from the front left; the horizon glow only shines through the
  petals and blades that stand against it. Red is rich crimson, never flat or self-lit. No white or glowing flowers.
- Project orbs are clear, neutral glass (no blue tint) holding an upside-down meadow and horizon.
- The Repositories chapter looks up at the repo lights with the Milky Way band below them, never an empty black sky.
- Faint vertical code columns in the upper corners (security text: SPL, Snort, nmap), barely visible.
- Centred serif hero, glass pill nav, white primary button, dark secondary button, "Ask about Mahmoud" pill.
- Current: v14 (`design/site/screens/v14/`).

What he rejected: v2 "goofy", v3 "like Minecraft", v4 "Lego'd up", v8 "two very distinct themes" and colours "so faded,
like playing a game on minimum graphics". He wants one simple, clean, coherent look, high fidelity, vivid colour.

## Palette (tokens v4, `design/brand/tokens.json`, CSS in `design/brand/assets/tokens.css`)

| Token | Hex | Use |
| --- | --- | --- |
| night | `#05070d` | page ground |
| abyss | `#0c1120` | panels, tiles |
| starlight | `#eef1f6` | text, the M, the signature |
| mist | `#98a2b3` | secondary text |
| steel | `#9fb1cc` | the screen's wood, links, focus; blue team |
| wire | `#4a5368` | hairlines |
| poppy | `#e5364b` | the light, stitches; red team; 24px+ text only |
| blush | `#ffb3bb` | red text under 24px |
| stone | `#c2ab8a` | craft accents only, never body text or big fills |
| clay | `#1a1410` | at most one warm panel (v8+ uses none) |

Off-palette colours to remove when found: `#d3d8fb`, `#cfd5ff`, `#ff8592`, amber `#ffd88a`, `rgba(255,69,88,…)`.
Panels: one dark glass for all (`--glass: rgba(10,14,26,.74)`) with the mashrabiya lattice as the top edge.

Type: Instrument Serif (display, wordmark, letter-spacing .01em), Instrument Sans (text), JetBrains Mono (code).
Arabic: only his name, محمود اللبدي, in Aref Ruqaa, starlight or steel, never red, at least 200px wide.

## The mark: "the Screen" (approved 7 Dec 2026, final)

A carved mashrabiya lattice that is also a real 15x15 maze (seed 4). The strongest bars spell M in starlight. Red light
shows only through the diamond openings along the one route (51 turns) that passes the single breach in the M's right
leg. Geometry and route data: `design/brand/src/mark.py` (ROUTE, WALLS, MW, BREACH).

- `mark.svg` (the Screen) at 96px and up; `mark-small.svg` (M + breach) 24 to 96px, nav and app tiles;
  `mark-micro.svg` under 24px, favicon. Crest `crest.svg` (min 240px) for CV header, footer, 404.
- Nav mark is static; on hover the red route re-runs through the breach (600ms, `.route` with `pathLength=1`).
- Finale: the Screen is carved out of the night over the horizon, bars appear (700ms), a red light runs the maze along
  ROUTE (1800ms linear) through the breach, the signature writes on beneath, then stillness.

## Craft touch (seasoning, not the meal)

One pattern per view, low contrast, never behind body text. Files in `design/brand/assets/pattern/`:
mashrabiya tile (section edges, card backs, nav background ~6%), tatreez stitch band (22px divider above the footer,
short under section titles, contact card top edge; repeats sideways only; diamonds and zig-zags only, never stars).

## Never

Eyes, almonds or slits; pyramids; rays or convergence on a point; stars as symbols (tatreez or seven-point); flags or
black/white/green/red together; maps; religious or political symbols or text; mihrab or arch shapes around the mark;
square-Kufic of his name (reads as religious tilework); a red tapering tail (reads as a knife); neon; saturated purple;
glitter; glow loops; spinning; boxy or voxel shapes; cartoon proportions.

## Gotchas

- Files copied through Claude's project folder carried ~7.7 KB of C2PA `<metadata>` in SVGs. Strip it from deployed
  copies with `python design/brand/src/strip.py <dir>` (kept on purpose in `packages/brand` source copies).
- Headless Chrome cannot load three.js from the CDN in some sandboxes, and SwiftShader renders at ~1 fps: wait 20s+
  for the camera to arrive; set `navigator.hardwareConcurrency` to 8 or the scene drops to small mode.
