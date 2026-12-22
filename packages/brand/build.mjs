// Writes tokens.css from tokens.json. Run `pnpm --filter @allabadi/brand run build:tokens` after a change.
import { readFileSync, writeFileSync } from "node:fs";

const at = (f) => new URL(f, import.meta.url);
const { color, walls, type, motion } = JSON.parse(readFileSync(at("tokens.json"), "utf8"));
const { display } = type;
const theme = (name, fallback) => [
  `  color-scheme: ${name};`,
  ...color.map((c) => `  --${c.name}: ${c[name]};`),
  `  --display: "${display[name]}", ${fallback};`,
];
const shared = [
  ...walls.flatMap((w, i) => [
    `  --wall-${i + 1}: ${w.wall};`,
    `  --words-${i + 1}: ${w.words};`,
    `  --lit-${i + 1}: ${w.lit};`,
  ]),
  `  --body: "${type.text.family}", system-ui, sans-serif;`,
  `  --code: ${type.code.family}, "SF Mono", Menlo, Consolas, monospace;`,
  ...Object.entries(motion).map(([k, v]) => `  --${k}: ${v};`),
];
const block = (selector, lines) => `${selector} {\n${lines.join("\n")}\n}\n`;
writeFileSync(
  at("tokens.css"),
  [
    "/* Generated from tokens.json by build.mjs. Do not edit. */\n",
    block(":root", [...theme("dark", "Georgia, serif"), ...shared]),
    block(':root[data-theme="light"]', theme("light", "system-ui, sans-serif")),
    block(":root:lang(ar)", [
      `  --display: "${display.arabic}", system-ui, sans-serif;`,
      `  --body: "${type.text.family}", "${display.arabic}", system-ui, sans-serif;`,
    ]),
  ].join(""),
);
