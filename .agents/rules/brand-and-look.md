---
trigger: model_decision
description: "Read before any visual change: colours, CSS, layout, logo, 3D scene, shaders, motion or images."
---

# Brand and look

The site is one object: Mahmoud's logo, a mashrabiya screen carved in walnut with an M in bone, standing in a dark
room at night with a clear blue sky behind it. Everything else on the page stays quiet so that the object carries it.

## The four views (`apps/web/src/scene/views.ts`)

| View | Section | What it says |
| --- | --- | --- |
| `hero` | top | The screen from the side, moonlight through it, his name |
| `split` | security work | End on: red light on the attack side, blue on the detection side |
| `maze` | maze | Straight on, playable |
| `floor` | contact | From above in warm light: the shadow writes the M on the stone |

## Colours (`packages/brand/tokens.json`)

ink `#040a14` page, room `#0a1626` panels, rail `#21364f` lines, bone `#f2ead8` headings, mist `#b0becf` text,
dusk `#8296ae` secondary text, attack `#ff6b57`, detect `#62b8ff` (also links), walnut `#a86a3e` fills only,
poppy `#e5364b` the breach in the mark. Red always means the attack and blue the detection, so use them for nothing else.
Text needs 4.5:1 against what is really behind it, including the scene.

Type: Kufam for headings and names, Hanken Grotesk for text, the system monospace for log lines and code. The Arabic
signature is `packages/brand/signature.svg`, in bone.

## The mark

"The Screen" is final (approved 7 Dec 2026). `packages/brand/src/mark.ts` draws its small form from the maze itself;
`pnpm icons` makes every icon from it. The breach stays open: it is the way through.

## What he has turned down, and why it matters

He judges by feel, and these all read as cheap or wrong to him: goofy, blocky, Minecraft- or Lego-like, faded or
low-graphics, two themes on one page, mountains, a person that looks off. Prefer real materials, real light and
contrast over effects.

Motifs to keep out, because they carry meanings he does not want near his name: eyes, almonds or slits; pyramids; rays
from a point; stars of any kind; flags or flag colours together; maps; religious or political signs; arches around the
mark; square Kufic of his name; a red tapering tail (reads as a knife). Also out: neon, saturated purple, glitter,
pulsing glows, spinning.

## Motion

One travelling camera, moved by the reader's own scrolling, is the whole show. Controls answer in 160 ms. With reduced
motion the camera cuts. Nothing loops on its own.
