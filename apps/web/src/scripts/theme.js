// @ts-check
/**
 * Picks the theme before the first paint: the one the visitor chose, or the one their system uses. It runs as a plain
 * script in the head, because a module would come too late and the page would flash. scripts/site.ts asks for another
 * theme with a "theme" event on the root element.
 */
(() => {
  const root = document.documentElement;
  const use = (/** @type {string} */ theme) => {
    root.dataset.theme = theme;
    // What differs by theme in the head says so itself: the colour of the browser, and which files to fetch early.
    for (const el of document.head.querySelectorAll("[data-dark]")) {
      el.setAttribute(el.localName === "meta" ? "content" : "media", el.getAttribute(`data-${theme}`) ?? "");
    }
  };
  let saved = null;
  try {
    saved = localStorage.getItem("theme");
  } catch {
    // Storage is off: follow the system.
  }
  const system = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  use(saved === "light" || saved === "dark" ? saved : system);
  root.addEventListener("theme", (event) => use(/** @type {CustomEvent<string>} */ (event).detail));
})();
