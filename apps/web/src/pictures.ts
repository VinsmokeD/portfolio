import { THEMES, type Theme } from "@allabadi/brand";

/**
 * The pictures of the site. Each one comes in a dark and a light version and in a few widths, so that every screen gets
 * a sharp file that is no larger than it needs: assets/pictures/{name}-{theme}-{shape}-{width}.avif. Pictures that fill a
 * screen also have an upright shape for phones.
 */
const files = import.meta.glob<{ default: string }>("./assets/pictures/*.avif", { query: "?url", eager: true });

const SHAPES = {
  tall: { media: "(max-aspect-ratio: 4/5)", ratio: 1 / 2 },
  wide: { media: "(min-aspect-ratio: 4/5)", ratio: 16 / 9 },
} as const;

/** What the light movement in a picture needs (scripts/motion.ts): assets/motion/{name}-{theme}-{shape}-{sky|map}.avif. */
const moving = import.meta.glob<{ default: string }>("./assets/motion/*.avif", { query: "?url", eager: true });

/** How wide a picture is drawn when it covers the first screen. */
export const COVER = { tall: "max(100vw, 50vh)", wide: "max(100vw, 178vh)" };
/**
 * The same for a picture as wide as the page, and for one of two side by side. Where one is cut to 4:3, it is drawn a
 * third wider than its place.
 */
export const PAGE = { wide: "(max-width: 47.5rem) 123vw, min(82rem, 92vw)" };
export const HALF = { wide: "(max-width: 47.5rem) 123vw, min(54rem, 60vw)" };

/** Every version of a picture, with the shapes it has. */
export function versions(name: string) {
  return THEMES.map((theme) => {
    const shapes = (["tall", "wide"] as const).flatMap((shape) => {
      const sizes = widths(name, theme, shape);
      const last = sizes.at(-1);
      if (!last) return [];
      const { media, ratio } = SHAPES[shape];
      const srcset = sizes.map(({ url, width }) => `${url} ${width}w`).join(", ");
      const move = (part: string) => moving[`./assets/motion/${name}-${theme}-${shape}-${part}.avif`]?.default;
      const height = Math.round(last.width / ratio);
      const data = { "data-sky": move("sky"), "data-map": move("map") };
      return [{ shape, media, srcset, src: last.url, size: { width: last.width, height }, data }];
    });
    if (!shapes.some((s) => s.shape === "wide")) throw new Error(`No picture ${name}-${theme}`);
    return { theme, shapes };
  });
}

function widths(name: string, theme: Theme, shape: string) {
  const start = `./assets/pictures/${name}-${theme}-${shape}-`;
  return Object.entries(files)
    .filter(([path]) => path.startsWith(start))
    .map(([path, file]) => ({ url: file.default, width: Number.parseInt(path.slice(start.length), 10) }))
    .sort((a, b) => a.width - b.width);
}
