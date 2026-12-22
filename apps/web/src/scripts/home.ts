import { ask } from "./ask.ts";
import { $, later } from "./dom.ts";
import { live } from "./live.ts";
import { motion } from "./motion.ts";

const guide = $<HTMLDialogElement>("#ask");
if (guide) ask(guide);

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  if (!navigator.clipboard) continue;
  button.hidden = false;
  const label = button.textContent;
  button.addEventListener("click", async () => {
    button.textContent = await navigator.clipboard.writeText(button.dataset.copy ?? "").then(
      () => "Copied",
      () => "Could not copy",
    );
    setTimeout(() => {
      button.textContent = label;
    }, 1600);
  });
}

later(live);

const scene = $(".hero");
if (scene) later(() => motion(scene));
