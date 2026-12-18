import { renderPresence } from "./presence.ts";
import { renderProof } from "./proof.ts";
import { syncLiveSky } from "./sky.ts";
import { registerTerminalExtras, renderTelemetry } from "./telemetry.ts";

// Do not fetch public data until the chapter is actually in view.
// A negative bottom margin avoids fetching the next chapter at the viewport boundary.
export function startFeeds() {
  registerTerminalExtras();
  const feeds = new Map<string, () => Promise<unknown>>([
    ["sky", syncLiveSky],
    ["about", renderProof],
    ["contact", () => Promise.allSettled([renderPresence(), renderTelemetry()])],
  ]);
  function activate(element: Element) {
    const run = feeds.get(element.id);
    if (!run) return;
    feeds.delete(element.id);
    void run().catch(() => {
      /* The static chapter is usable on its own. */
    });
  }
  if (!("IntersectionObserver" in window)) {
    for (const key of feeds.keys()) {
      const el = document.getElementById(key);
      if (el) activate(el);
    }
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRect.height < 1) continue;
        observer.unobserve(entry.target);
        activate(entry.target);
      }
      if (!feeds.size) observer.disconnect();
    },
    { rootMargin: "0px 0px -48px 0px", threshold: [0, 0.01] },
  );
  for (const key of feeds.keys()) {
    const el = document.getElementById(key);
    if (el) observer.observe(el);
  }
}
