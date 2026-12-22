import { h, need } from "./dom.ts";
import { ask as askGuide, guideIsOn, type Turn } from "./guide.ts";

interface Ready {
  answers: { words: string[]; text: string; at: string }[];
  unsure: string;
}

/** The first ready-made answer whose words appear in the question. */
export function find(ready: Ready, question: string) {
  const q = question.toLowerCase();
  return ready.answers.find((a) => a.words.some((w) => q.includes(w))) ?? null;
}

export function ask(dialog: HTMLDialogElement) {
  const talk = need("[data-talk]", dialog);
  const form = need<HTMLFormElement>("[data-ask-form]", dialog);
  const input = need<HTMLInputElement>("input", form);
  const send = need<HTMLButtonElement>("button", form);
  const note = need("[data-ask-note]", dialog);
  const check = need("[data-ask-check]", dialog);
  const chips = need(".chips", dialog);
  const turns: Turn[] = [];
  let ready: Promise<Ready> | null = null;

  const line = (who: "you" | "guide", text: string) => {
    const p = h("p", { class: who }, text);
    talk.append(p);
    return p;
  };

  const link = (href: string) => {
    const here = href.startsWith("#");
    const say = href === "#contact" ? "Go to contact" : here ? "Show me on the page" : "Open the page";
    const a = h("a", { href }, say);
    a.addEventListener("click", () => dialog.close());
    talk.append(h("p", {}, a));
  };

  const fromPage = async (question: string) => {
    ready ??= fetch("/guide.json")
      .then((r) => (r.ok ? (r.json() as Promise<Ready>) : Promise.reject(new Error("guide.json"))))
      .catch((e: unknown) => {
        ready = null;
        throw e;
      });
    const all = await ready;
    const found = find(all, question);
    return { text: found?.text ?? all.unsure, at: found?.at ?? "#contact" };
  };

  const answer = async (question: string) => {
    const asked = line("you", question);
    chips.hidden = true;
    turns.push({ role: "user", content: question });
    const reply = line("guide", "One moment.");
    // The latest question stays at the top, with its answer growing under it.
    const settle = () => {
      talk.scrollTop = asked.offsetTop - talk.offsetTop;
    };
    settle();
    let at = "";
    let text = "";
    if (await guideIsOn()) {
      try {
        text = await askGuide(turns, check, {
          text: (whole) => {
            reply.textContent = whole;
            settle();
          },
          place: (href) => {
            at = href;
          },
        });
      } catch {
        text = "";
      }
    }
    if (!text)
      ({ text, at } = await fromPage(question).catch(() => ({ text: "That did not work. Try again.", at: "" })));
    reply.textContent = text;
    turns.push({ role: "assistant", content: text.slice(0, 1200) });
    if (at) link(at);
    settle();
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question || send.disabled) return;
    input.value = "";
    send.disabled = true;
    await answer(question);
    send.disabled = false;
    input.focus();
  });
  for (const b of dialog.querySelectorAll<HTMLButtonElement>("[data-q]")) {
    b.addEventListener("click", () => {
      input.value = b.dataset.q ?? "";
      form.requestSubmit();
    });
  }
  need("[data-close]", dialog).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  for (const b of document.querySelectorAll("[data-ask]")) {
    b.addEventListener("click", async () => {
      document.getElementById("menu")?.hidePopover?.();
      dialog.showModal();
      input.focus();
      note.textContent = (await guideIsOn())
        ? "Answers come from an AI model and only use the facts on this site."
        : "Answers come from the facts on this page.";
    });
  }
}
