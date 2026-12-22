import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Where the hash of the page that cv.pdf was printed from is kept. */
export const HASH_FILE = "apps/web/cv.sha256";

/** A hash of what the CV says and how it prints. It changes when cv.pdf is out of date. */
export function cvHash(root, dist = resolve(root, "apps/web/dist")) {
  const page = readFileSync(resolve(dist, "cv/index.html"), "utf8");
  const main = /<main[\s\S]*<\/main>/.exec(page)?.[0] ?? "";
  // Class names and links to built files can change without the CV changing: compare the words and the addresses.
  const links = [...main.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).join(" ");
  const words = main.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const css = readFileSync(resolve(root, "apps/web/src/styles/cv.css"), "utf8");
  return createHash("sha256").update([words, links, css].join("\n")).digest("hex");
}
