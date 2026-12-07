/**
 * The HTB / TryHackMe proof strip: two quiet pills under the intro line and a line in the CV.
 * Real numbers only. A platform with no numbers is left out, and with none at all nothing renders,
 * so the plain profile links in the contact section stay the fallback.
 */

export interface TrainingProfile {
  platform: "hackthebox" | "tryhackme";
  handle: string;
  url: string;
  rank: string | null;
  points: number | null;
  solved: number | null;
  badges: number | null;
  topPercent: number | null;
}

export interface ProofItem {
  glyph: "HTB" | "THM";
  name: string;
  url: string;
  facts: string[];
}

const fmt = (n: number) => n.toLocaleString("en");
const plural = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;
const allowedUrl = (u: string) => /^https:\/\/(profile\.hackthebox\.com|app\.hackthebox\.com|tryhackme\.com)\//.test(u);

export function proofItems(profiles: readonly TrainingProfile[]): ProofItem[] {
  const out: ProofItem[] = [];
  for (const p of profiles) {
    if (!allowedUrl(p.url)) continue;
    const facts: string[] = [];
    if (p.platform === "hackthebox") {
      if (p.rank) facts.push(p.rank);
      if (p.solved) facts.push(plural(p.solved, "own", "owns"));
      if (!facts.length && p.points) facts.push(plural(p.points, "point", "points"));
      if (facts.length) out.push({ glyph: "HTB", name: "Hack The Box", url: p.url, facts });
    } else {
      // A top-percent rank only reads as proof when it is strong; otherwise rooms say more.
      const strongTop = p.topPercent != null && p.topPercent > 0 && p.topPercent <= 10;
      if (strongTop) facts.push(`Top ${p.topPercent}%`);
      if (p.solved) facts.push(plural(p.solved, "room", "rooms"));
      if (p.badges && facts.length < 2) facts.push(plural(p.badges, "badge", "badges"));
      if (facts.length) out.push({ glyph: "THM", name: "TryHackMe", url: p.url, facts });
    }
  }
  return out;
}

function pill(item: ProofItem): HTMLAnchorElement {
  const a = document.createElement("a");
  a.className = "proofpill";
  a.href = item.url;
  a.rel = "me noopener";
  a.target = "_blank";
  a.setAttribute("aria-label", `${item.name}: ${item.facts.join(", ")}`);
  const g = document.createElement("span");
  g.className = "proofglyph";
  g.textContent = item.glyph;
  g.setAttribute("aria-hidden", "true");
  const t = document.createElement("span");
  t.textContent = item.facts.join(" · ");
  a.append(g, t);
  return a;
}

export async function renderProof(): Promise<void> {
  let items: ProofItem[] = [];
  try {
    const res = await fetch("/api/training", { headers: { accept: "application/json" } });
    if (!res.ok) return;
    const body = (await res.json()) as { profiles?: TrainingProfile[] };
    items = proofItems(Array.isArray(body.profiles) ? body.profiles : []);
  } catch {
    return;
  }
  if (!items.length) return;

  const avail = document.querySelector(".avail");
  if (avail && !document.querySelector(".proof")) {
    const strip = document.createElement("p");
    strip.className = "proof";
    strip.setAttribute("aria-label", "Practice lab stats");
    strip.append(...items.map(pill));
    avail.after(strip);
  }

  const sub = document.querySelector("#cv .sub");
  if (sub && !sub.querySelector(".cvproof")) {
    const line = document.createElement("span");
    line.className = "cvproof";
    line.textContent = items.map((i) => `${i.name}: ${i.facts.join(", ")}`).join(" · ");
    sub.append(document.createElement("br"), line);
  }
}
