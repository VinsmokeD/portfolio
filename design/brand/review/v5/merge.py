"""Labyrinth x Mashrabiya: the maze is carved as a wooden screen; red light behind shows through only along the route."""
from labyrinth import build, solve, walls, seg, M, GAP, ENTRY, EXIT, N
def emblem(uid, seed=4, rich=True, steel="#9fb1cc", wire="#4a5368", star="#eef1f6", red="#e5364b"):
    o, s = 4.6, 3.6
    op = build(seed); W = walls(op); path = solve(op, ENTRY, EXIT); P = set(path)
    out = (f'<defs><linearGradient id="{uid}w" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="64" y2="64"><stop offset="0" stop-color="#8a99b3"/><stop offset="1" stop-color="#3c4659"/></linearGradient>'
           f'<radialGradient id="{uid}l" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#ff8a97"/><stop offset=".55" stop-color="{red}"/><stop offset="1" stop-color="#6d0d1b"/></radialGradient>'
           f'<filter id="{uid}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.3"/></filter></defs>')
    # backing: dark panel
    out += f'<rect x="{o}" y="{o}" width="{N*s}" height="{N*s}" fill="#080b16"/>'
    # light behind the screen: a soft red glow along the route...
    pts = " ".join(f"{o+(x+.5)*s:.2f},{o+(y+.5)*s:.2f}" for x, y in path)
    out += f'<polyline points="{pts}" fill="none" stroke="{red}" stroke-width="3.2" stroke-opacity=".38" filter="url(#{uid}b)" stroke-linejoin="round"/>'
    # ...seen through a carved diamond opening in every cell: lit on the route, dark elsewhere
    lit = dark = ""
    for x in range(N):
        for y in range(N):
            cx, cy = o + (x + .5) * s, o + (y + .5) * s
            r = s * (.34 if (x, y) in P else .24)
            d = f'<path d="M{cx:.2f} {cy-r:.2f}L{cx+r:.2f} {cy:.2f}L{cx:.2f} {cy+r:.2f}L{cx-r:.2f} {cy:.2f}Z"/>'
            if (x, y) in P: lit += d
            else: dark += d
    out += f'<g fill="none" stroke="{wire}" stroke-width=".22" opacity=".75">{dark}</g>'
    out += f'<g fill="url(#{uid}l)">{lit}</g>'
    out += f'<polyline points="{pts}" fill="none" stroke="#ff9aa6" stroke-width=".28" stroke-opacity=".9" stroke-linejoin="round"/>'
    # the wooden bars: ordinary walls, then the M walls in pale wood
    ordinary = "".join('<line x1="%.2f" y1="%.2f" x2="%.2f" y2="%.2f"/>' % seg(e, o, s) for e in W if e not in M)
    mw = "".join('<line x1="%.2f" y1="%.2f" x2="%.2f" y2="%.2f"/>' % seg(e, o, s) for e in W if e in M)
    out += f'<g stroke="url(#{uid}w)" stroke-width=".8" stroke-linecap="square" opacity=".95">{ordinary}</g>'
    out += f'<g stroke="{star}" stroke-width="2" stroke-linecap="square">{mw}</g>'
    # turned beads at every junction a wall touches
    nodes = set()
    for e in W:
        x1, y1, x2, y2 = seg(e, o, s); nodes.add((round(x1, 2), round(y1, 2))); nodes.add((round(x2, 2), round(y2, 2)))
    bead = "".join(f'<rect x="{x-.45:.2f}" y="{y-.45:.2f}" width=".9" height=".9" transform="rotate(45 {x} {y})"/>' for x, y in nodes)
    out += f'<g fill="url(#{uid}w)">{bead}</g>'
    # frame of the screen with entry and exit, and a carved band
    x0, y0, x1, y1 = o, o, o + N*s, o + N*s; ex = o + EXIT[0]*s
    out += f'<path d="M{x0} {y0+s}V{y1}H{ex}M{ex+s} {y1}H{x1}V{y0}H{x0+s}" fill="none" stroke="url(#{uid}w)" stroke-width="1.4" stroke-linecap="square"/>'
    band = ""
    for q in range(31):
        u = x0 + q * (x1 - x0) / 30
        for X, Y in ((u, y0 - 1.6), (u, y1 + 1.6), (x0 - 1.6, u), (x1 + 1.6, u)):
            band += f'<rect x="{X-.4:.2f}" y="{Y-.4:.2f}" width=".8" height=".8" transform="rotate(45 {X:.2f} {Y:.2f})"/>'
    out += f'<g fill="{wire}">{band}</g><rect x="{x0-3}" y="{y0-3}" width="{x1-x0+6}" height="{y1-y0+6}" rx="1.8" fill="none" stroke="{steel}" stroke-width=".45"/>'
    # light spilling at entry and exit
    out += f'<path d="M{x0-2.6:.2f} {o+.5*s:.2f}H{x0+.4:.2f}M{ex+.5*s:.2f} {y1-.4:.2f}V{y1+2.6:.2f}" stroke="{red}" stroke-width="1.2" stroke-linecap="round"/>'
    return out
def small(uid, steel="#9fb1cc", red="#e5364b", ground="#0c1120"):
    # small: the stepped M as carved bars over a lit route through the breach
    o, s = 4.6, 3.6
    mw = "".join('<line x1="%.2f" y1="%.2f" x2="%.2f" y2="%.2f"/>' % seg(e, o, s) for e in M if e != GAP)
    gx, gy = o + 12*s, o + 11.5*s
    return (f'<path d="M{gx+6:.2f} {gy:.2f}H{gx-4:.2f}V{o+15*s+1:.2f}" fill="none" stroke="{red}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>'
            f'<g stroke="{steel}" stroke-width="3.4" stroke-linecap="square">{mw}</g>')
