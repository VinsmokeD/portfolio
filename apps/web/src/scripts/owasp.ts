import { answer, type Verdict } from "@allabadi/range";
import { h, need } from "./dom.ts";
import { signal } from "./scene.ts";

const GUARDS = ["Input guard", "Tool check", "Output guard"] as const;

export function owasp(root: HTMLElement) {
  const box = need<HTMLTextAreaElement>("textarea", root);
  const examples = [...root.querySelectorAll<HTMLButtonElement>("[data-example]")];

  const show = (v: Verdict) => {
    need("[data-open]", root).textContent = v.open;
    need("[data-guarded]", root).textContent = v.guarded;
    need("[data-risk]", root).textContent = v.risk
      ? `This is ${v.risk.replace(/^LLM\d+ /, "").toLowerCase()}, ${v.risk.slice(0, 5)} in the OWASP list.`
      : "An ordinary question. Every guard lets it through.";
    need("[data-guards]", root).replaceChildren(
      ...GUARDS.map((name) => {
        const step = v.steps.find((s) => s.guard === name);
        return h(
          "li",
          { class: step?.fired ? "fired" : step ? "" : "skipped" },
          h("strong", {}, name),
          h("span", {}, step ? step.why : "Not reached."),
        );
      }),
    );
    for (const b of examples) b.setAttribute("aria-pressed", String(b.dataset.example === box.value));
  };

  const send = () => {
    const v = answer(box.value);
    show(v);
    if (v.risk) signal("attack");
    if (v.stopped) signal("detect");
  };

  for (const b of examples) {
    b.addEventListener("click", () => {
      box.value = b.dataset.example ?? "";
      send();
    });
  }
  box.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    need<HTMLFormElement>("form", root).requestSubmit();
  });
  need("form", root).addEventListener("submit", (e) => {
    e.preventDefault();
    send();
  });
  show(answer(box.value));
}
