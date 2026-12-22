---
trigger: model_decision
description: "Read before any visual change: colours, CSS, layout, logo, 3D worlds, shaders, motion or images."
---

# Brand and look

Three 3D worlds, one design. Mahmoud liked all three looks, asked for "real full quality graphics and 3D full", and then
chose "All three in one site" (22 Dec 2026). Both themes share the words, their order, the bar and the pill buttons. The
world behind them, the colours and the typeface of the headings change.

| Where | World | Code in `apps/web/src/scene` |
| --- | --- | --- |
| Home, dark theme | **Storm.** A person seen from behind in a field of poppies, under one huge turning cloud, with a clear blue horizon | `storm` |
| Home, light theme | **Daylight.** A street by the sea: his name on a white wall with an orange tree, one painted wall and fruit tree for each project, and the logo as a shadow on the last wall | `day` |
| Project pages, both themes | **Twisted pair.** One rope laid from red threads (the attack) and blue ones (the detection). It lies across the first screen, runs down between the two columns, and lies across again at the end | `rope` |

## Words and world

- Words are always HTML. In the street, `scene/day` hangs each `.pane` on its wall, and shows the words marked
  `data-paint` as paint on the plaster. The HTML stays under it for screen readers, search and copying.
- No line of text lies on leaves, threads or bright cloud. Text needs 4.5:1 against what is really behind it. When a
  picture or a size changes, look at that size: 390 x 844, 844 x 390, 960 x 940, 1440 x 900 and 2560 x 1080.
- Every stop of the camera has still pictures in three shapes (`src/stills.ts`). They come first on every device and stay
  where the 3D cannot run, so they must show the same picture as the world. After a change there, run `pnpm stills`.

## Light, material, quality

- Dark: cool light from inside the cloud, deep blue sky, red as the only strong colour. Light: one warm sun with sharp
  shadows, white plaster, clean colours. Neither is ever grey, hazy or purple.
- Things are built like the real ones: a cloud is a volume, leaves let light through, thread has a fibre direction,
  plaster has a slope. Prefer that over effects laid on top.
- The picture is developed like film: light values without a limit, blur by distance, a small glow, and one tone curve per
  theme (`engine.ts`). Text over the dark world gets a soft shade behind it, never a box.
- The engine measures its own speed and moves between five levels. Every level must still look finished.

## Colours (`packages/brand/tokens.json`)

Each name has a value for both themes, so use names in the CSS and never a value. `attack` is red and `detect` is blue in
both, and they mean only that. The five painted walls are in the same file; `scene/day` and the page both read them.

## Type

Headings: Libre Caslon Condensed in the dark theme, Familjen Grotesk in the light one, Kufam in Arabic. Text: Hanken
Grotesk. Log lines and code: the system's monospace. The Arabic signature is `packages/brand/signature.svg`.

## The mark

"The Screen" is final (approved 7 Dec 2026). `packages/brand/src/mark.ts` draws its small form from the maze itself;
`pnpm icons` makes every icon from it. The gap at the bottom stays open: it is the way through.

## What he has turned down, and why it matters

He judges by feel, and these all read as cheap or wrong to him: goofy, blocky, Minecraft- or Lego-like, faded or
low-graphics, the carved wooden screen of version 17, two themes that have nothing in common, mountains, a person that
looks off. Prefer real materials, real light and contrast over effects.

Motifs to keep out, because they carry meanings he does not want near his name: eyes, almonds or slits; pyramids; rays
from a point; stars of any kind; flags or flag colours together; maps; religious or political signs; arches around the
mark; square Kufic of his name; a red tapering tail (reads as a knife). Also out: neon, saturated purple, glitter,
pulsing glows, spinning.

## Motion

The camera moves only with the reader's own scrolling. The cloud, the grass, the leaves and the rope move by themselves,
slowly. Lightning comes as at most two weak flashes and then rests for nine seconds or more. The button at the bottom
right pauses all of it. With reduced motion nothing moves by itself and the camera cuts. Controls answer in 160 ms.
