import type { Theme } from "@allabadi/brand";

/**
 * The shapes every still picture comes in. The first is for wide screens, the others for when their media query matches,
 * in this order. `upright` in scene/world.ts and scripts/render-stills.mjs follow the same shapes.
 */
export const SHAPES = [
  { shape: "wide", media: "(min-width: 60.01rem) and (min-aspect-ratio: 4/5)", width: 1920, height: 1080 },
  { shape: "tall", media: "(max-aspect-ratio: 4/5)", width: 900, height: 1800 },
  { shape: "small", media: "(max-width: 60rem) and (min-aspect-ratio: 4/5)", width: 1200, height: 675 },
] as const;

/** The shapes that one picture has, with their files. A picture that only wide screens show has only the first. */
export function shapes(name: string, theme: Theme) {
  const files = import.meta.glob<{ default: string }>("./assets/stills/*.avif", { query: "?url", eager: true });
  const [wide, ...rest] = SHAPES.flatMap((shape) => {
    const file = files[`./assets/stills/${name}-${theme}-${shape.shape}.avif`];
    return file ? [{ ...shape, url: file.default }] : [];
  });
  if (wide?.shape !== "wide") throw new Error(`No still for ${name}-${theme}. Run pnpm stills.`);
  return [wide, ...rest] as const;
}
