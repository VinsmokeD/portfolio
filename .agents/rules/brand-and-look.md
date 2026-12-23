---
trigger: model_decision
description: "Read before any visual change: colours, CSS, layout, logo, pictures, motion or type."
---

# Brand and look

"Flawless, clean, aesthetic." That is what Mahmoud asked for on 22 Dec 2026, after live 3D worlds ran slowly and looked
rough on his computer. So the site is film-quality pictures in one quiet layout. Both themes share every word, the order,
the parts, the typefaces and the buttons. Only the colours and the pictures change with the theme.

| Where | Dark theme | Light theme |
| --- | --- | --- |
| First screen | **Storm.** A person seen from behind in a field of poppies, under one huge turning cloud, clear horizon | **Daylight.** An orange tree on a white terrace by the sea, deep blue sky |
| Projects | Real objects on a dark table, lit from the side | The same objects on a white table in the sun |
| Contact | Poppies close by, evening sky | Oranges close by, the sea |

The five objects: a rope of red and blue strands (Parallax), pins joined by thread with one red way through (SUPERNOVA),
ten spools with the first one red (OWASP LLM Top 10), coffee cups with a stitched band (Tfaddal), a record (CDR Radio).

## Pictures

- One subject, one light, a lot of calm space. Sharp where it matters, soft in front and behind.
- They are path-traced, never filters or stock. `apps/web/src/assets/pictures/README.md` says how to make one.
- No line of text lies on leaves, flowers or bright cloud. Text needs 4.5:1 against what is really behind it, and a
  browser test measures that (`apps/e2e/tests/pictures.spec.ts`). The words never touch the person or the tree, and both
  stand whole in what a browser leaves of a usual screen.
- They must be sharp at 100%: the file is at least as wide as it is drawn.

## Layout

- The picture first, then a name, one line, and where to go. No boxes around text, no shadows, no labels in capitals.
- Every part is as wide as `--wide` and has the same space above and below (`--gap`). Rows have their name on the left and
  the rest beside it.
- One main button in a view. Everything else is a link or a quiet button.

## Colours (`packages/brand/tokens.json`)

Each name has a value for both themes, so use names in the CSS and never a value. Black-blue and white are the pages, the
pictures bring the colour. `attack` is red and `detect` is blue in both, and they mean only that.

## Type

Headings: Libre Caslon Condensed, Kufam in Arabic. Text: Hanken Grotesk. Log lines and code: the system's monospace. The
Arabic signature is `packages/brand/signature.svg`.

## The mark

"The Screen" is final (approved 7 Dec 2026). `packages/brand/src/mark.ts` draws its small form from the maze itself;
`pnpm icons` makes every icon from it. The gap at the bottom stays open: it is the way through.

## What he has turned down, and why it matters

He judges by feel, and these all read as cheap or wrong to him: anything that stutters, rough textures, goofy, blocky,
Minecraft- or Lego-like, faded or low-graphics, the carved wooden screen of version 17, two themes that have nothing in
common, mountains, a person that looks off.

Motifs to keep out, because they carry meanings he does not want near his name: eyes, almonds or slits; pyramids; rays
from a point; stars of any kind; flags or flag colours together; maps; religious or political signs; arches around the
mark; square Kufic of his name; a red tapering tail (reads as a knife). Also out: neon, saturated purple, glitter,
pulsing glows, spinning.

## Motion

Only what is smooth on every device. In the first picture the cloud turns and the flowers move a little, and only where
`scripts/motion.ts` has measured that the graphics card does it easily. The button at the bottom right pauses it. With
reduced motion nothing moves by itself. Controls answer in 160 ms. No parts that slide or fade in while scrolling.
