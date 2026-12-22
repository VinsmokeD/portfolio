// Writes tokens.css from tokens.json. Run `pnpm --filter @allabadi/brand run build:tokens` after a change.
import { readFileSync, writeFileSync } from "node:fs";

const at = (f) => new URL(f, import.meta.url);
const { color, type, motion } = JSON.parse(readFileSync(at("tokens.json"), "utf8"));
const lines = [
  ...color.map((c) => `  --${c.name}: ${c.value};`),
  `  --display: "${type.display.family}", "Kufam", system-ui, sans-serif;`,
  `  --text: "${type.text.family}", "Hanken Grotesk", system-ui, sans-serif;`,
  `  --code: ${type.code.family}, "SF Mono", Menlo, Consolas, monospace;`,
  ...Object.entries(motion).map(([k, v]) => `  --${k}: ${v};`),
];
writeFileSync(
  at("tokens.css"),
  `/* Generated from tokens.json by build.mjs. Do not edit. */\n:root {\n${lines.join("\n")}\n}\n`,
);
