/** Runs on every page: the switch between the two themes, and the menu on small screens. */
import { calm } from "./dom.ts";

const root = document.documentElement;
const other = () => (root.dataset.theme === "light" ? "dark" : "light");

/** Fetches the pictures that are on the screen in the other theme, so that a switch never shows a hole. */
async function pictures(theme: string) {
  const seen = [...document.querySelectorAll<HTMLImageElement>(`.in-${theme} img`)].filter((img) => {
    const box = img.closest(".picture")?.parentElement?.getBoundingClientRect();
    return box && box.bottom > 0 && box.top < innerHeight;
  });
  await Promise.allSettled(
    seen.map((img) => {
      img.loading = "eager";
      return img.decode();
    }),
  );
}

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-switch]")) {
  button.hidden = false;
  for (const near of ["pointerenter", "focus"]) button.addEventListener(near, () => void pictures(other()));
  button.addEventListener("click", async () => {
    const theme = other();
    // Remembered at once: the visitor may open another page before the pictures are here.
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Storage is off: the choice lasts for this page.
    }
    // On a slow connection the switch does not wait for them forever.
    await Promise.race([pictures(theme), new Promise((done) => setTimeout(done, 1500))]);
    if (theme !== other()) return;
    // scripts/theme.js sets the theme.
    const change = () => root.dispatchEvent(new CustomEvent("theme", { detail: theme }));
    if (calm() || !document.startViewTransition) change();
    else document.startViewTransition(change);
  });
}

const menu = document.getElementById("menu");
menu?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLAnchorElement) menu.hidePopover?.();
});
