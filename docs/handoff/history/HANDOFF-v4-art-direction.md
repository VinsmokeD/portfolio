# Art direction v4: "the Screen" + a light touch of home (approved by Mahmoud, 7 Dec 2026)

Brand book: https://claude.ai/artifact/MAd7JHNZMgdQWqES92FUou (version 1796651165-f0d3). Replaces v3 (the Breach, archived).

## The mark

A carved mashrabiya screen (Levantine lattice: defence, craft from home) that is also a real 15x15 maze (the system).
Its strongest bars spell his M (starlight). Red light behind the screen shows only through the diamond openings
along the one route: in at the top-left, 51 turns, through the single breach in the M's right leg, out at the bottom.
Generator: brand/src/mark.py (seeded, deterministic; the route data is exported there: ROUTE, WALLS, MW, BREACH).

Sizes: the Screen (mark.svg) >= 96px; the M + breach (mark-small.svg) 24-96px, nav and app tiles; mark-micro.svg < 24px, favicon.
Crest: logo/crest.svg (Screen inside a ruled border: name, OFFENSIVE SECURITY / DETECTION ENGINEERING, N°01, MMXXVI, 51 TURNS, 1 BREACH, Arabic signature). CV header, footer, 404. Min 240px.

## Files (under /mnt/project-files/brand/)

- tokens.json v4 + assets/tokens.css (new: stone #c2ab8a, clay #1a1410; motion: dur-bars 700ms, dur-route 1800ms linear, dur-hover 600ms; Breach keys removed)
- assets/logo/: mark*, crest(-on-light), wordmark*, lockup-horizontal/stacked/signature (+on-light), signature-ar*
- assets/icons/: favicon.svg/.ico, favicon-16/32/48, apple-touch-icon, icon-192/512, maskable, site.webmanifest
- assets/pattern/: mashrabiya.svg (24px seamless tile, steel 14%), mashrabiya-stone.svg (stone 16%, for clay panels), mashrabiya-solid.svg, stitch-band.svg + stitch-band-on-light.svg (tatreez band, repeat-x, 48x22)
- assets/social/og-card.jpg

## Palette

night #05070d, abyss #0c1120, starlight #eef1f6, mist #98a2b3, steel #9fb1cc (carved wood), wire #4a5368, poppy #e5364b (light, stitches; 24px+), blush #ffb3bb (small red text), stone #c2ab8a (craft accents only, never body text or big fills), clay #1a1410 (one warm panel per page).

## Site theme: a light touch of Jordanian / Palestinian craft

Seasoning, not the meal. One pattern per view, low contrast, never behind body text.

1. Mashrabiya lattice: tile behind section edges and the hero's sides (mask it to fade toward the centre), card backs, the nav's blurred background at ~6%. On the clay "about/contact" panel use the stone tile.
2. Tatreez band: a 22px stitch band as the divider above the footer, under section titles (short, 96-160px wide), and along the contact card's top edge. Repeat sideways only. Stitch hover detail on primary buttons optional: a row of 4 tiny poppy x-stitches drawing in.
3. Warm stone: section numerals, small caps labels, hairlines in craft areas can use stone instead of mist. Keep the 3D scene's poppy field; you may warm the far terrain/haze slightly toward sandstone (Wadi Rum) at dusk, subtle.
4. Arabic: the Ruqaa signature in starlight in the contact section and footer (min 200px wide). Nothing else in Arabic unless it is his name.
5. The nav mark: mark-small.svg, static; on hover the red route re-runs through the breach (600ms, class .route with pathLength=1).

## 3D finale (replaces the Breach finale)

Camera settles over the lake. Over the horizon the Screen is carved out of the night: bars appear (700ms), the starlight M (from 300ms).
A red light rises from the poppy field behind it and runs the maze along ROUTE (1.8s, linear), through the breach and out the bottom;
the diamond openings along the way glow (fade 600ms); the Arabic signature writes on beneath. Then still. Can be done as an SVG/canvas overlay
plane in the scene using mark.py's geometry, or as a textured plane with the light as an emissive path.
Remove: the vortex's dark core/almond read entirely (level bands of haze are fine). Contact headline: pick between "There is always one way through." and the current interim; do not use "Find the break." or anything about eyes.

## Never

Eyes, almonds, slits; stars of any kind (tatreez stars included: use only diamonds and zig-zags); flags or flag colour sets (black/white/green/red together); maps; religious or political symbols or text; mihrab/arch shapes framing the mark; neon or purple; glow loops; spinning; convergence on a point.
