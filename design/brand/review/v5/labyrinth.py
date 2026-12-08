"""Labyrinth: a maze whose heaviest walls form a stepped M; the red path breaches it once."""
import random
from collections import deque
N = 15
# M wall as a set of blocked edges. Edge between cell (x,y) and (x+1,y) = ('v', x+1, y) ; between (x,y),(x,y+1) = ('h', x, y+1)
def m_edges():
    E = set()
    L, R, top, vy = 3, 12, 2, 9          # legs at vertical grid lines x=3 and x=12, from y=top to N
    for y in range(top, N): E.add(('v', L, y)); E.add(('v', R, y))
    # stepped diagonals from (L,top) down to centre (7.5, vy) and back up to (R,top)
    x, y = L, top
    steps = []
    while x < 7:
        E.add(('h', x, y)); x += 1; E.add(('v', x, y)); E.add(('v', x, y+1)); y += 2   # step right, down two
    E.add(('h', x, y))
    x2, y2 = R, top
    while x2 > 8:
        E.add(('h', x2 - 1, y2)); x2 -= 1; E.add(('v', x2, y2)); E.add(('v', x2, y2+1)); y2 += 2
    E.add(('h', x2 - 1, y2))
    return E
M = m_edges()
GAP = ('v', 12, 11)   # the breach: one opening in the right leg
def blocked(a, b):
    (x1, y1), (x2, y2) = a, b
    if x1 != x2: e = ('v', max(x1, x2), y1)
    else: e = ('h', x1, max(y1, y2))
    return e in M and e != GAP
def nbrs(c):
    x, y = c
    for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
        nx, ny = x+dx, y+dy
        if 0 <= nx < N and 0 <= ny < N: yield (nx, ny)
def build(seed=7):
    rnd = random.Random(seed)
    open_ = set()
    seen = set()
    # DFS from every unseen cell, never crossing the M wall (gap included as blocked here)
    def blk(a, b):
        (x1, y1), (x2, y2) = a, b
        e = ('v', max(x1, x2), y1) if x1 != x2 else ('h', x1, max(y1, y2))
        return e in M
    for start in [(0, 0), (7, N-1)] + [(x, y) for x in range(N) for y in range(N)]:
        if start in seen: continue
        stack = [start]; seen.add(start)
        while stack:
            c = stack[-1]
            opts = [n for n in nbrs(c) if n not in seen and not blk(c, n)]
            if not opts: stack.pop(); continue
            n = rnd.choice(opts); open_.add(frozenset((c, n))); seen.add(n); stack.append(n)
    open_.add(frozenset(((11, 11), (12, 11))))   # the breach
    return open_
def solve(open_, a, b):
    prev = {a: None}; q = deque([a])
    while q:
        c = q.popleft()
        if c == b: break
        for n in nbrs(c):
            if n not in prev and frozenset((c, n)) in open_: prev[n] = c; q.append(n)
    p = [b]
    while prev[p[-1]] is not None: p.append(prev[p[-1]])
    return p[::-1]
ENTRY, EXIT = (0, 0), (7, N - 1)
def walls(open_):
    W = []
    for x in range(N):
        for y in range(N):
            if x + 1 < N and frozenset(((x, y), (x+1, y))) not in open_: W.append(('v', x+1, y))
            if y + 1 < N and frozenset(((x, y), (x, y+1))) not in open_: W.append(('h', x, y+1))
    return W
def seg(e, o, s):
    k, a, b = e
    if k == 'v': return (o + a*s, o + b*s, o + a*s, o + (b+1)*s)
    return (o + a*s, o + b*s, o + (a+1)*s, o + b*s)

def emblem(uid, rich=True, seed=7, steel="#9fb1cc", wire="#4a5368", star="#eef1f6", red="#e5364b"):
    o, s = 4.6, 3.6          # origin, cell size -> maze spans 4.6..58.6
    op = build(seed); W = walls(op); path = solve(op, ENTRY, EXIT)
    out = ""
    if rich:
        out += (f'<defs><filter id="{uid}g" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".9"/></filter>'
                f'<radialGradient id="{uid}bg" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#121a33"/><stop offset="1" stop-color="#05070d"/></radialGradient></defs>')
        out += f'<rect x="{o-1.4}" y="{o-1.4}" width="{N*s+2.8}" height="{N*s+2.8}" rx="2" fill="url(#{uid}bg)"/>'
    ordinary = "".join('<line x1="%.2f" y1="%.2f" x2="%.2f" y2="%.2f"/>' % seg(e, o, s) for e in W if e not in M)
    mw = "".join('<line x1="%.2f" y1="%.2f" x2="%.2f" y2="%.2f"/>' % seg(e, o, s) for e in W if e in M)
    out += f'<g stroke="{wire}" stroke-width=".55" stroke-linecap="square">{ordinary}</g>'
    # outer wall with entry (top-left) and exit (bottom, middle)
    x0, y0, x1, y1 = o, o, o + N*s, o + N*s
    ex = o + EXIT[0]*s
    border = (f'M{x0} {y0+s}V{y1}H{ex}M{ex+s} {y1}H{x1}V{y0}H{x0+s}')
    out += f'<path d="{border}" fill="none" stroke="{steel}" stroke-width="1" stroke-linecap="square"/>'
    out += f'<g stroke="{star}" stroke-width="1.5" stroke-linecap="square">{mw}</g>'
    pts = " ".join(f"{o+(x+.5)*s:.2f},{o+(y+.5)*s:.2f}" for x, y in path)
    pts = f"{o-2.4:.2f},{o+.5*s:.2f} " + pts + f" {o+(EXIT[0]+.5)*s:.2f},{o+N*s+2.4:.2f}"
    if rich:
        out += f'<polyline points="{pts}" fill="none" stroke="{red}" stroke-width="1.8" stroke-opacity=".28" filter="url(#{uid}g)" stroke-linejoin="round"/>'
    out += f'<polyline class="path" points="{pts}" fill="none" stroke="{red}" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round"/>'
    return out, len(path)

def small(uid, steel="#9fb1cc", red="#e5364b", sw=3.4):
    # the stepped M alone, its right leg breached; the red path slips through and exits below
    o, s = 4.6, 3.6
    mw = "".join('<line x1="%.2f" y1="%.2f" x2="%.2f" y2="%.2f"/>' % seg(e, o, s) for e in M if e != GAP)
    gx, gy = o + 12*s, o + 11.5*s
    return (f'<g stroke="{steel}" stroke-width="{sw}" stroke-linecap="square">{mw}</g>'
            f'<path d="M{gx+5.5:.2f} {gy:.2f}H{gx-4:.2f}V{o+15*s+1:.2f}" fill="none" stroke="{red}" stroke-width="{sw*0.8:.2f}" stroke-linejoin="round" stroke-linecap="round"/>')
if __name__ == "__main__":
    for sd in range(1, 13):
        b, n = emblem("t", seed=sd); print(sd, n)
