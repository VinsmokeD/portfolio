# Pictures

`{name}-{theme}-{shape}-{width}.avif`. `src/pictures.ts` finds the files by these names, so a new width needs no code.

- `name`: `hero` and `contact` fill the screen; the others are the ids of the projects in `packages/content`.
- `theme`: `dark` and `light` show the same subject in two kinds of light. Every picture needs both.
- `shape`: `wide` is 16:9. `tall` is 1:2, for phones, and only the two big ones have it.

They were made for this site: scenes built in code and path-traced with Blender's Cycles on a normal processor, without
paid tools or AI image generation. The storm comes from a small cloud renderer written for it. The person stands on
MakeHuman's free body (CC0). The scenes are not in this repository.

To save a new one, start from a 16-bit PNG and keep the 10 bits, or the skies show bands:

```sh
ffmpeg -i in.png -frames:v 1 -c:v libaom-av1 -still-picture 1 -crf 14 \
  -vf "scale=1920:-2:flags=lanczos:out_color_matrix=bt709:out_range=full,format=yuv444p10le" \
  -aom-params "enable-chroma-deltaq=1:deltaq-mode=3:tune=ssim" \
  -color_range pc -colorspace bt709 -color_primaries bt709 -color_trc iec61966-2-1 hero-dark-wide-1920.avif
```

`../motion` holds what `src/scripts/motion.ts` needs to move the first picture: `sky` is the same picture without anything
in front of it, and `map` is six grey pictures, one under the other: what hides the sky, how far the wind moves it, how
near it is, where the clouds go (x and y), and what is water.
