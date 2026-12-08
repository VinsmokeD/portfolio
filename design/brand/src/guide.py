"""Generates guide/index.html, the published brand book. Inline SVGs come from mark.py."""
import os, sys, json, html
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from mark import mark_body, bbox, LARGE, SMALL, MICRO, ABYSS, STAR, STEEL, POPPY, MIST, NIGHT, WIRE
tk = json.load(open(os.path.join(HERE, "..", "tokens.json")))

def svg(opt, uid, cls=False, w=None, label="Mahmoud Allabadi mark", **c):
    sz = f' width="{w}"' if w else ""
    return f'<svg viewBox="{" ".join(bbox(opt))}"{sz} role="img" aria-label="{label}">{mark_body(uid=uid, cls=cls, **opt, **c)}</svg>'

def lum(h):
    r, g, b = (int(h[i:i+2], 16) / 255 for i in (1, 3, 5))
    f = lambda c: c / 12.92 if c <= .03928 else ((c + .055) / 1.055) ** 2.4
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)
def cr(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + .05) / (lb + .05)

C = {t["name"]: t for t in tk["color"]}
swatches = "".join(
    f'<li><button class="sw" data-copy="{t["value"]}" style="--c:{t["value"]}"><i></i><b>{t["name"].title()}</b><code>{t["value"]}</code></button><p>{html.escape(t["usage"])}</p></li>'
    for t in tk["color"] if t["name"] != "paper")
pairs = [("starlight", "night"), ("mist", "night"), ("steel", "night"), ("blush", "night"), ("poppy", "night"), ("poppy", "abyss"), ("abyss", "paper"), ("poppy", "paper")]
def verdict(r, a=""):
    if a == "poppy": return "24px+ text, graphics (brand rule)" if r >= 3 else "Decoration only"
    return "Text, any size" if r >= 4.5 else ("24px+ text, graphics" if r >= 3 else "Decoration only")
rows = "".join(
    f'<tr><td><span class="chip" style="background:{C[b]["value"]};color:{C[a]["value"]}">Aa</span>{a.title()} on {b}</td><td class="n">{cr(C[a]["value"], C[b]["value"]):.2f}:1</td><td>{verdict(cr(C[a]["value"], C[b]["value"]), a)}</td></tr>'
    for a, b in pairs)
m = tk["motion"]

council = [
 ("Round 1, security recruiter", "Reads as a designer with a cool site who does security. 'Builder' is vague; 'Security engineer' over-claims for a 2026 graduate.",
  "Descriptor is now Offensive security and detection engineering, and every claim on the site must be a confirmed one."),
 ("UX and accessibility lead", "Poppy fails body text on abyss and on light. Red against blue is too close for hue alone to separate teams.",
  "Blush is the only red for small text. Team colours always come with a written label."),
 ("Senior engineer", "The manifest pointed at PNGs that did not exist, path numbers carried 15 decimals, colours were hardcoded, the OG card weighed 700 KB.",
  "One tokens.json feeds mark.py, tokens.css and the page. Real PNG, ICO and maskable icons, 1-decimal paths, a 58 KB JPEG card, a strip step for deploys."),
]
council.append(("Round 2: six critics on the live site", "Scores 5 to 7 out of 10. The film has no ending: it promises a mark and never resolves into it. Proof is thin, the no-WebGL state is a black void, the signature is too small to read.", "Signature viewBox fixed (the stacked opening meem was clipped), 200px minimum set, OG card cleaned up, a System section added. Site and backend fixes sent as a ranked list."))
council.append(("Mahmoud", "Approved the eye, then rejected it: it read as Illuminati.", "A whole new mark. Six directions were drawn; the council chose the Breach. The star was dropped too: alone it can read as a flag or a religious sign."))
council.append(("Round 3: designer, symbol-safety reader, recruiter and motion", "All three picked the Breach, but warned it could read as a heart monitor, a photo icon or a stock chart.", "The spike now really breaks the frame through a gap, the steel trace stays inside, no flat lead-in, a squarer frame, a frameless favicon, cooler steel with no lavender."))
council.append(("Mahmoud, rounds 4 and 5", "The Breach was not cool or deep enough; four quieter marks (Fault line, Static, Meem, Fold) were 'so simple'. He wanted complexity and meaning.", "Three layered emblems built like crests: Labyrinth, Ridgeline, Mashrabiya. He chose to merge Labyrinth and Mashrabiya, approved the result, and asked for a light touch of mashrabiya and Jordanian/Palestinian craft across the site."))
council_html = "".join(f'<li><h3>{s}</h3><p class="q">{html.escape(q)}</p><p><b>Changed:</b> {html.escape(a)}</p></li>' for s, q, a in council)

files = [("logo/mark.svg", "Mark, large, on dark"), ("logo/mark-small.svg", "Mark, small (24 to 96px)"), ("logo/mark-micro.svg", "Mark, micro"),
         ("logo/mark-on-light.svg", "Mark on light"), ("logo/mark-mono-light.svg", "One colour, light"), ("logo/mark-mono-dark.svg", "One colour, dark"),
         ("logo/wordmark.svg", "Wordmark, display"), ("logo/wordmark-text.svg", "Wordmark, nav sizes"), ("logo/lockup-horizontal.svg", "Lockup, horizontal"),
         ("logo/lockup-horizontal-on-light.svg", "Lockup, horizontal, light"), ("logo/lockup-stacked.svg", "Lockup, stacked"), ("logo/lockup-signature.svg", "Signature lockup, bilingual"), ("logo/signature-ar.svg", "Arabic signature"), ("icons/favicon.svg", "Favicon (SVG)"),
         ("icons/site.webmanifest", "Web app manifest"), ("logo/crest.svg", "The crest"), ("pattern/mashrabiya.svg", "Mashrabiya tile"), ("pattern/stitch-band.svg", "Tatreez band"), ("tokens.css", "CSS tokens")]
files_html = "".join(f'<li><span>{d}</span><code>{p}</code><button class="ghost" data-file="assets/{p}">Copy</button></li>' for p, d in files)

page = open(os.path.join(HERE, "guide.tpl.html")).read()
for k, v in {
    "HERO": svg(LARGE, "hero", cls=True, label="The Screen, animated"),
    "ANAT": svg(LARGE, "an", w="62%"),
    "LG": svg(LARGE, "o1", w=150), "SM": svg(SMALL, "o2", w=64), "MI": svg(MICRO, "o3", w=20),
    "SM32": svg(SMALL, "o4", w=32), "MI16": svg(MICRO, "o5", w=16),
    "DRILL": svg(LARGE, "dr", cls=True, w=150, label="Mark reacting to the drill"), "DRILL1": svg(LARGE, "dl", cls=True, w=150, label="Mark drawing itself"),
    "FOCUS": svg(SMALL, "fo", cls=True, w=110, label="Mark re-firing"),
    "NAV": svg(SMALL, "nv", cls=True, w=30, label=""),
    "BAD1": svg(LARGE, "b1", w=90, top="#00e5ff", bottom="#7b5cff", frame_col="#7b5cff"),
    "BAD2": svg(LARGE, "b2", w=90), "BAD3": svg(LARGE, "b3", w=90), "BAD4": svg(LARGE, "b4", w=90),
    "SWATCHES": swatches, "CONTRAST": rows, "COUNCIL": council_html, "FILES": files_html,
    "EASE": m["ease-cinema"], "EASEC": m["ease-close"], "EASEF": m["ease-focus"],
}.items():
    page = page.replace("{{" + k + "}}", v)
os.makedirs(os.path.join(HERE, "..", "guide"), exist_ok=True)
open(os.path.join(HERE, "..", "guide", "index.html"), "w").write(page)
print("guide", len(page))
