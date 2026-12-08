import sys, os, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import labyrinth, ridge, lattice
B = "/mnt/project-files/brand"
def clean(s): s = s[s.index("<svg"):]; return re.sub(r'<metadata.*?</metadata>|<c2pa:.*?</c2pa:[^>]+>', '', s, flags=re.S).replace(' xmlns:c2pa="http://c2pa.org/manifest"', '')
WM = clean(open(B + "/assets/logo/wordmark-text.svg").read())
SIG = clean(open(B + "/assets/logo/signature-ar.svg").read())
SIGS = clean(open(B + "/assets/logo/signature-ar-steel.svg").read())
def svg(body, cls="", vb="0 0 64 64", label=""):
    return f'<svg class="{cls}" viewBox="{vb}" role="img" aria-label="{label}" xmlns="http://www.w3.org/2000/svg">{body}</svg>'
def seal(body, uid, idx, motto):
    """Crest frame: the emblem inside a ruled border carrying name, discipline and motto."""
    m = "#98a2b3"
    t = (f'<rect x="-9" y="-9" width="82" height="82" rx="3" fill="none" stroke="#4a5368" stroke-width=".35"/>'
         f'<rect x="-11" y="-11" width="86" height="86" rx="4" fill="none" stroke="#9fb1cc" stroke-opacity=".55" stroke-width=".25"/>'
         f'<g font-family="JetBrains Mono" font-size="1.9" fill="{m}" letter-spacing=".45">'
         f'<text x="32" y="-5.2" text-anchor="middle" fill="#eef1f6">MAHMOUD ALLABADI</text>'
         f'<text x="-5.4" y="32" text-anchor="middle" transform="rotate(-90 -5.4 32)">OFFENSIVE SECURITY</text>'
         f'<text x="69.4" y="32" text-anchor="middle" transform="rotate(90 69.4 32)">DETECTION ENGINEERING</text>'
         f'<text x="-7" y="-5.2">N°{idx:02d}</text><text x="71" y="-5.2" text-anchor="end">MMXXVI</text>'
         f'<text x="-7" y="71.4">{motto[0]}</text><text x="71" y="71.4" text-anchor="end">{motto[1]}</text></g>'
         f'<svg x="22" y="65.6" width="20" height="7.5">{SIGS[SIGS.index(">")+1:SIGS.rindex("</svg>")] if False else ""}</svg>')
    return svg(t + body, "hero", "-13 -13 90 90", f"{uid} emblem")
sigvb = re.search(r'viewBox="([^"]+)"', SIGS).group(1)
siginner = SIGS[SIGS.index(">") + 1:SIGS.rindex("</svg>")]
def seal_sig():
    return f'<svg x="23" y="66.4" width="18" height="6.2" viewBox="{sigvb}" preserveAspectRatio="xMidYMid meet">{siginner}</svg>'

lab, _ = labyrinth.emblem("Lh", seed=4)
DIRS = [
 ("labyrinth", "Labyrinth", "There is always one way through.",
  ["A fifteen-by-fifteen maze, generated rather than drawn. Its heaviest walls are his M, built in steps like square-Kufic brickwork on old Levantine walls.",
   "A red route enters at the top-left corner and threads the whole system. It slips through the single breach in the M's right leg and leaves at the bottom.",
   "Blue built the walls and red found the gap. Every wall is real and every turn is solvable: it is an actual maze with one solution."],
  ["The maze", "the system he builds"], ["The white M", "his name, as the strongest walls"], ["The red route", "the attack path"], ["The breach", "the one gap that matters"],
  lab, labyrinth.small, ("51 TURNS", "1 BREACH")),
 ("ridgeline", "Ridgeline", "The terrain of a signal.",
  ["Thirty stacked profiles of one ridge. Read them as the twin sandstone peaks of Wadi Rum in southern Jordan at dusk, with the haze piling up behind.",
   "Or read them as traces on a monitor, stacked over time, the way a detection engineer watches a system breathe.",
   "The front ridge is his M. One trace halfway back runs red: the moment something in the logs climbed where it should not."],
  ["The ridges", "Jordan: the twin peaks of Wadi Rum"], ["The stacked traces", "telemetry over time"], ["The front line", "his M"], ["The red trace", "the anomaly that got caught"],
  ridge.emblem("Rh"), ridge.small, ("29.57 N", "35.42 E")),
 ("mashrabiya", "Mashrabiya", "Seen without being seen.",
  ["The carved wooden screen of old Levantine houses let the people inside watch the street without being watched. That is defence, built as craft.",
   "Behind this screen a red light burns, and the openings it shines through spell his M: offence, glimpsed through the defender's lattice.",
   "Up close it is a grid of nodes and links, like a network diagram. From across the room it is one letter of light."],
  ["The lattice", "defence: see out, keep watch"], ["The nodes and links", "a network"], ["The red light", "offence, behind the screen"], ["The M", "only shows where the light gets through"],
  lattice.emblem("Mh"), lattice.small, ("SEE OUT", "NOT IN")),
]
ON_LIGHT = dict(steel="#0c1120", red="#e5364b")
boards = ""; over = ""
for i, (k, name, tag, story, *layers, hero, small, motto) in enumerate(DIRS):
    heroS = seal(hero + seal_sig(), name, i + 1, motto)
    lay = "".join(f"<li><b>{a}</b><span>{b}</span></li>" for a, b in layers)
    flat = svg(small(f"{k}f"), "flat"); s32 = svg(small(f"{k}3"), "s32"); s16 = svg(small(f"{k}1"), "s16")
    light = svg(small(f"{k}l", **ON_LIGHT) if k != "ridgeline" else small(f"{k}l", steel="#0c1120", ground="#eef1f6"), "flat")
    nav = svg(small(f"{k}n"), "navm")
    paras = "".join(f"<p>{p}</p>" for p in story)
    boards += f'''
<section class="board" id="{k}">
  <div class="stage"><div class="glow"></div>{heroS}</div>
  <div class="copy">
    <p class="num">0{i+1} / 03</p><h2>{name}</h2><p class="tag">{tag}</p>
    <div class="story">{paras}</div>
    <ul class="layers">{lay}</ul>
    <div class="apps">
      <div class="tile dark">{flat}<span>Small version</span></div>
      <div class="tile light">{light}<span>On light</span></div>
      <div class="tile dark sm">{s32}{s16}<span>32 and 16 px</span></div>
    </div>
    <div class="navbar">{nav}<div class="wm">{WM}</div><div class="sig">{SIG}</div></div>
  </div>
</section>'''
    over += f'<a class="ov" href="#{k}">{svg(hero, "ovm")}<b>0{i+1} {name}</b><i>{tag}</i></a>'
F = os.environ.get("FONTBASE", "fonts/")
CSS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "board5.css")).read().replace("{F}", F)
html = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Three emblems</title><style>{CSS}</style></head><body>
<header class="intro"><h1>Three emblems, each with layers</h1><p>Each one is built like a crest. There's a working emblem in the middle, and a ruled border around it carrying his name, his two disciplines, a motto and the Arabic signature. Each emblem has four layers of meaning that show up one at a time as you look longer. Each also has a simple version for favicons and the nav. They share the night palette and the single red. None of them uses eyes, stars, pyramids, rays, or religious or political signs.</p></header>
<nav class="grid">{over}</nav>{boards}
<p class="foot">Round 5, 7 December 2026. The emblems are generated from code, so the maze really solves and the ridges are real profiles. Pick one, or name parts of two to merge.</p>
</body></html>'''
out = os.environ.get("OUT", os.path.join(os.path.dirname(os.path.abspath(__file__)), "index.html"))
open(out, "w").write(html); print(out, len(html))
