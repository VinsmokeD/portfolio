/** Runs on every page: the switch between the two themes, and the menu on small screens. */
import { calm, follow, keepPlace, rest } from "./dom.ts";

const root = document.documentElement;
follow();

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-switch]")) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    await rest();
    const theme = root.dataset.theme === "light" ? "dark" : "light";
    // scripts/theme.js sets the colours, and scripts/scene.ts changes the world behind the page.
    const change = () => keepPlace(() => root.dispatchEvent(new CustomEvent("theme", { detail: theme })));
    if (calm() || !document.startViewTransition) change();
    else document.startViewTransition(change);
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Storage is off: the choice lasts for this page.
    }
  });
}

const menu = document.getElementById("menu");
menu?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLAnchorElement) menu.hidePopover?.();
});
