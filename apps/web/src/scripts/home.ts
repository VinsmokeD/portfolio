import { route } from "@allabadi/range/maze";
import { ask } from "./ask.ts";
import { calm, need } from "./dom.ts";
import { live } from "./live.ts";
import { maze } from "./maze.ts";
import { owasp } from "./owasp.ts";
import { parallax } from "./parallax.ts";
import { loadScene, onScene } from "./scene.ts";
import { supernova } from "./supernova.ts";

parallax(need("[data-case=parallax]"));
supernova(need("[data-case=supernova]"));
owasp(need("[data-case=owasp]"));
maze(need("#maze"));
ask(need<HTMLDialogElement>("#ask"));

for (const b of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  if (!navigator.clipboard) continue;
  b.hidden = false;
  const label = b.textContent;
  b.addEventListener("click", async () => {
    b.textContent = await navigator.clipboard.writeText(b.dataset.copy ?? "").then(
      () => "Copied",
      () => "Could not copy",
    );
    setTimeout(() => {
      b.textContent = label;
    }, 1600);
  });
}

const menu = document.getElementById("menu");
menu?.addEventListener("click", (e) => {
  if (e.target instanceof HTMLAnchorElement) menu.hidePopover?.();
});

// The one thing that moves by itself: the light finds its way through the screen, once.
let shown = false;
onScene((stage) => {
  if (stage && !shown && !calm() && scrollY < innerHeight / 2) setTimeout(() => stage.travel(route, 8000), 900);
  shown = true;
});

const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200));
const later = () =>
  idle(() => {
    live();
    void loadScene();
  });
if (document.readyState === "complete") later();
else addEventListener("load", later, { once: true });
