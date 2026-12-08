"""The Screen: a carved mashrabiya screen that is also a real maze.
Its strongest bars spell the M; red light behind the screen shows only along the one route
through it, which slips through a single breach in the M's right leg.
Layers: craft from home (the lattice) / the system he builds (the maze) / his name (the M walls) /
the attack path (the light). One parametric source for every export. Colours come from tokens.json."""
import json, os, random
from collections import deque
T = {t["name"]: t["value"] for t in json.load(open(os.path.join(os.path.dirname(__file__), "..", "tokens.json")))["color"]}
NIGHT, ABYSS, STAR, STEEL, POPPY, MIST, WIRE = (T[k] for k in ("night", "abyss", "starlight", "steel", "poppy", "mist", "wire"))
f = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")

# ---- the maze: 15 x 15 cells; the M is a set of walls no route may cross except at the breach ----
N, SEED = 15, 4
O, S = 4.6, 3.6                       # origin and cell size on the 64 grid
def _m_edges():
    E = set(); L, R, top = 3, 12, 2
    for y in range(top, N): E.add(('v', L, y)); E.add(('v', R, y))
    x, y = L, top
    while x < 7: E.add(('h', x, y)); x += 1; E.add(('v', x, y)); E.add(('v', x, y + 1)); y += 2
    E.add(('h', x, y))
    x, y = R, top
    while x > 8: E.add(('h', x - 1, y)); x -= 1; E.add(('v', x, y)); E.add(('v', x, y + 1)); y += 2
    E.add(('h', x - 1, y))
    return E
MW = _m_edges()
BREACH = ('v', 12, 11)
ENTRY, EXIT = (0, 0), (7, N - 1)
def _edge(a, b):
    (x1, y1), (x2, y2) = a, b
    return ('v', max(x1, x2), y1) if x1 != x2 else ('h', x1, max(y1, y2))
def _nb(c):
    x, y = c
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        if 0 <= x + dx < N and 0 <= y + dy < N: yield (x + dx, y + dy)
def _build():
    rnd = random.Random(SEED); op = set(); seen = set()
    for st in [(0, 0), (7, N - 1)] + [(x, y) for x in range(N) for y in range(N)]:
        if st in seen: continue
        stack = [st]; seen.add(st)
        while stack:
            c = stack[-1]
            o = [n for n in _nb(c) if n not in seen and _edge(c, n) not in MW]
            if not o: stack.pop(); continue
            n = rnd.choice(o); op.add(frozenset((c, n))); seen.add(n); stack.append(n)
    op.add(frozenset(((11, 11), (12, 11))))
    return op
OPEN = _build()
def _solve():
    prev = {ENTRY: None}; q = deque([ENTRY])
    while q:
        c = q.popleft()
        for n in _nb(c):
            if n not in prev and frozenset((c, n)) in OPEN: prev[n] = c; q.append(n)
    p = [EXIT]
    while prev[p[-1]] is not None: p.append(prev[p[-1]])
    return p[::-1]
ROUTE = _solve()
WALLS = [e for e in ([('v', x + 1, y) for x in range(N - 1) for y in range(N)] + [('h', x, y + 1) for x in range(N) for y in range(N - 1)])
         if not ((e[0] == 'v' and frozenset(((e[1] - 1, e[2]), (e[1], e[2]))) in OPEN) or (e[0] == 'h' and frozenset(((e[1], e[2] - 1), (e[1], e[2]))) in OPEN))]
_d = [(1, 0)] + [(b[0] - a[0], b[1] - a[1]) for a, b in zip(ROUTE, ROUTE[1:])] + [(0, 1)]
TURNS = sum(1 for a, b in zip(_d, _d[1:]) if a != b)
def _seg(e):
    k, a, b = e
    return (O + a * S, O + b * S, O + a * S, O + (b + 1) * S) if k == 'v' else (O + a * S, O + b * S, O + (a + 1) * S, O + b * S)
def _lines(es): return "".join('<line x1="%s" y1="%s" x2="%s" y2="%s"/>' % tuple(f(v) for v in _seg(e)) for e in es)
def _diamond(cx, cy, r): return f'M{f(cx)} {f(cy-r)}L{f(cx+r)} {f(cy)}L{f(cx)} {f(cy+r)}L{f(cx-r)} {f(cy)}Z'
X1 = O + N * S
GX, GY = O + 12 * S, O + 11.5 * S

# Optical sizes: LARGE (the full screen) >= 96px; SMALL (the M and its breach) 24-96px; MICRO < 24px.
LARGE = dict(kind="screen")
SMALL = dict(kind="m", w=3.4)
MICRO = dict(kind="m", w=4.6)

def mark_body(top=STAR, bottom=POPPY, frame_col=STEEL, uid="m", kind="screen", w=3.4, cls=False, flat=False, **_):
    """top = the M bars, bottom = the light, frame_col = the carved wood."""
    c = lambda n, pl=False: f' class="{n}"' + (' pathLength="1"' if pl else '') if cls else ""
    route = " ".join(f"{f(O+(x+.5)*S)},{f(O+(y+.5)*S)}" for x, y in ROUTE)
    if kind == "m":
        return (f'<path{c("route", True)} d="M{f(GX+6)} {f(GY)}H{f(GX-4)}V{f(X1+1)}" fill="none" stroke="{bottom}" stroke-width="{f(w*.85)}" stroke-linejoin="round" stroke-linecap="round"/>'
                f'<g{c("mwalls")} stroke="{top}" stroke-width="{f(w)}" stroke-linecap="square">{_lines(e for e in MW if e != BREACH)}</g>')
    wood = frame_col if flat else f"url(#{uid}w)"
    light = bottom if flat else f"url(#{uid}l)"
    out = ""
    if not flat:
        out += (f'<defs><linearGradient id="{uid}w" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="64" y2="64"><stop offset="0" stop-color="{frame_col}"/><stop offset="1" stop-color="{WIRE}"/></linearGradient>'
                f'<radialGradient id="{uid}l" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#ff8a97"/><stop offset=".55" stop-color="{bottom}"/><stop offset="1" stop-color="#6d0d1b"/></radialGradient>'
                f'<filter id="{uid}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.3"/></filter></defs>')
        out += f'<polyline{c("glow", True)} points="{route}" fill="none" stroke="{bottom}" stroke-width="3.2" stroke-opacity=".38" filter="url(#{uid}b)" stroke-linejoin="round"/>'
    P = set(ROUTE); lit = dark = ""
    for x in range(N):
        for y in range(N):
            cx, cy = O + (x + .5) * S, O + (y + .5) * S
            if (x, y) in P: lit += f'<path d="{_diamond(cx, cy, S*.34)}"/>'
            else: dark += f'<path d="{_diamond(cx, cy, S*.24)}"/>'
    out += f'<g fill="none" stroke="{frame_col}" stroke-opacity=".45" stroke-width=".22">{dark}</g>'
    out += f'<g{c("lit")} fill="{light}">{lit}</g>'
    if not flat:
        out += f'<polyline{c("thread", True)} points="{route}" fill="none" stroke="#ff9aa6" stroke-width=".28" stroke-opacity=".9" stroke-linejoin="round"/>'
    out += f'<g{c("bars")} stroke="{wood}" stroke-width=".8" stroke-linecap="square">{_lines(e for e in WALLS if e not in MW)}</g>'
    out += f'<g{c("mwalls")} stroke="{top}" stroke-width="2" stroke-linecap="square">{_lines(e for e in WALLS if e in MW)}</g>'
    nodes = set()
    for e in WALLS:
        a, b, cc, d = _seg(e); nodes.add((round(a, 2), round(b, 2))); nodes.add((round(cc, 2), round(d, 2)))
    out += f'<g fill="{wood}">' + "".join(f'<rect x="{f(x-.45)}" y="{f(y-.45)}" width=".9" height=".9" transform="rotate(45 {f(x)} {f(y)})"/>' for x, y in sorted(nodes)) + '</g>'
    ex = O + EXIT[0] * S
    out += f'<path d="M{f(O)} {f(O+S)}V{f(X1)}H{f(ex)}M{f(ex+S)} {f(X1)}H{f(X1)}V{f(O)}H{f(O+S)}" fill="none" stroke="{wood}" stroke-width="1.4" stroke-linecap="square"/>'
    band = ""
    for q in range(31):
        u = O + q * (X1 - O) / 30
        for X, Y in ((u, O - 1.6), (u, X1 + 1.6), (O - 1.6, u), (X1 + 1.6, u)):
            band += f'<rect x="{f(X-.4)}" y="{f(Y-.4)}" width=".8" height=".8" transform="rotate(45 {f(X)} {f(Y)})"/>'
    out += f'<g fill="{WIRE if not flat else frame_col}" fill-opacity="{1 if not flat else .6}">{band}</g>'
    out += f'<rect x="{f(O-3)}" y="{f(O-3)}" width="{f(X1-O+6)}" height="{f(X1-O+6)}" rx="1.8" fill="none" stroke="{frame_col}" stroke-width=".45"/>'
    out += (f'<path{c("ends")} d="M{f(O-2.6)} {f(O+.5*S)}H{f(O+.4)}M{f(ex+.5*S)} {f(X1-.4)}V{f(X1+2.6)}" stroke="{bottom}" stroke-width="1.2" stroke-linecap="round"/>')
    return out

def bbox(o):
    """Tight content box (x, y, w, h)."""
    if o["kind"] == "m":
        w = o["w"]; x0 = O + 3 * S - w / 2 - .3; x1 = GX + 6 + w; y0 = O + 2 * S - w / 2 - .3; y1 = X1 + 1 + w
        return (f(x0), f(y0), f(x1 - x0), f(y1 - y0))
    return (f(O - 3.4), f(O - 3.4), f(X1 - O + 6.8), f(X1 - O + 6.8))

def mark(size=None, title="Mahmoud Allabadi", opt=LARGE, **k):
    x, y, w, h = bbox(opt); sz = f' width="{size}"' if size else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}"{sz} role="img" aria-label="{title}">'
            f"<title>{title}</title>{mark_body(**opt, **k)}</svg>")
