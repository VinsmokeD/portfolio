import os, sys, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("OUT", "/dev/null")
import board5                      # reuses seal(), svg(), signature and CSS
from board5 import svg, seal, seal_sig, WM, SIG
import merge
hero = merge.emblem("Xh")
S = merge.small
layers = [("The carved screen", "defence, a craft from home: see out, keep watch"),
          ("The maze in the wood", "the system he builds, every wall real"),
          ("The white M", "his name, as the strongest walls"),
          ("The light behind", "offence: it shows only along the route and through the one breach")]
story = ["The mashrabiya is the carved wooden screen of old Levantine houses. It let the people inside watch the street without being seen, which makes it defence built as craft.",
         "Here the screen is carved as a real 15-by-15 maze, and its strongest bars are his M. Each cell has a small diamond opening, the way mashrabiya work is cut.",
         "A red light burns behind the screen, but you only see it through the openings along one route. That route enters at the top-left, makes 51 turns, slips through the single breach in the M's right leg and leaves at the bottom.",
         "Blue carved the screen and red found the way through. From across the room it reads as one letter, and up close it is a puzzle you can actually solve."]
lay = "".join(f"<li><b>{a}</b><span>{b}</span></li>" for a, b in layers)
paras = "".join(f"<p>{p}</p>" for p in story)
body = f'''
<section class="board" id="merge">
  <div class="stage"><div class="glow"></div>{seal(hero + seal_sig(), "The Screen", 1, ("51 TURNS", "1 BREACH"))}</div>
  <div class="copy">
    <p class="num">Labyrinth x Mashrabiya</p><h2>The Screen</h2><p class="tag">Carved to keep watch. Solved anyway.</p>
    <div class="story">{paras}</div>
    <ul class="layers">{lay}</ul>
    <div class="apps">
      <div class="tile dark">{svg(S("mf"), "flat")}<span>Small version</span></div>
      <div class="tile light">{svg(S("ml", steel="#0c1120"), "flat")}<span>On light</span></div>
      <div class="tile dark sm">{svg(S("m3"), "s32")}{svg(S("m1"), "s16")}<span>32 and 16 px</span></div>
    </div>
    <div class="navbar">{svg(S("mn"), "navm")}<div class="wm">{WM}</div><div class="sig">{SIG}</div></div>
  </div>
</section>'''
F = os.environ.get("FONTBASE2", "fonts/")
CSS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "board5.css")).read().replace("{F}", F)
html = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Screen</title><style>{CSS}</style></head><body>
<header class="intro"><h1>The Screen</h1><p>This is your merge of Labyrinth and Mashrabiya: a carved Levantine screen that is also a real maze, with red light showing through only along the attack path. Below it are the small version, how it sits on light backgrounds and in the nav, and the crest border.</p></header>
{body}
<p class="foot">Round 5 merge, 7 December 2026. Generated from brand/review/v5/merge.py. If you like it, it becomes the full brand: icons, tokens, the brand book and the site's finale.</p>
</body></html>'''
out = os.environ.get("OUT2", os.path.join(os.path.dirname(os.path.abspath(__file__)), "merge.html"))
open(out, "w").write(html); print(out, len(html))
