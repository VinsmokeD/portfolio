"""Mashrabiya: a turned-wood lattice; red light behind it shows through only where his M is."""
import math
def dist_seg(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; t = max(0, min(1, ((px-ax)*dx + (py-ay)*dy) / (dx*dx + dy*dy)))
    return math.hypot(px - ax - t*dx, py - ay - t*dy)
MPOLY = [(17, 53), (17, 13), (32, 36), (47, 13), (47, 53)]
def dM(x, y): return min(dist_seg(x, y, *MPOLY[i], *MPOLY[i+1]) for i in range(len(MPOLY)-1))
def emblem(uid, step=3.4, rich=True, box=(6, 6, 58, 58), steel="#9fb1cc", wire="#4a5368", red="#e5364b", ground="#05070d", bar=.38, beads=True, thick=4.6):
    x0, y0, x1, y1 = box
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    out = f'<defs><clipPath id="{uid}c"><rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="1.5"/></clipPath>'
    if rich:
        out += (f'<radialGradient id="{uid}l" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff6b7c"/><stop offset=".6" stop-color="{red}"/><stop offset="1" stop-color="#7a0f1e"/></radialGradient>'
                f'<linearGradient id="{uid}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4d0e2"/><stop offset="1" stop-color="#5d6c86"/></linearGradient>'
                f'<filter id="{uid}b"><feGaussianBlur stdDeviation="1.2"/></filter>')
    out += '</defs>'
    out += f'<g clip-path="url(#{uid}c)"><rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" fill="#0a0e1b"/>'
    # openings: diamonds centred between lattice nodes (nodes on a rotated square grid)
    h = step
    ops = ""
    k = int((x1 - x0) / h) + 4
    for i in range(-k, k):
        for j in range(-k, k):
            # diamond centre in rotated grid
            X = cx + (i - j) * h / 2 * 1.0 + h / 2 * 0
            Y = cy + (i + j) * h / 2
            if not (x0 - h < X < x1 + h and y0 - h < Y < y1 + h): continue
            d = dM(X, Y)
            if d < thick:
                a = 1 - (d / thick) ** 2
                r = h / 2 * (.7 + .3 * a)
                fill = f"url(#{uid}l)" if rich else red
                ops += f'<path d="M{X:.2f} {Y-r:.2f}L{X+r:.2f} {Y:.2f}L{X:.2f} {Y+r:.2f}L{X-r:.2f} {Y:.2f}Z" fill="{fill}" opacity="{.25+.75*a:.2f}"/>'
    if rich:
        out += f'<g filter="url(#{uid}b)" opacity=".8">{ops}</g>'
    out += ops
    # lattice bars at +-45 degrees through nodes
    bars = ""
    span = (x1 - x0) * 2
    for i in range(-k, k):
        o = i * h / 2 * 2 ** .5 * (2 ** .5)  # spacing along the normal = h/sqrt2 ... keep nodes aligned
    for i in range(-2 * k, 2 * k):
        c = cx + i * h  # lines x - y = const and x + y = const through diamond vertices
        bars += f'<line x1="{c-span:.2f}" y1="{cy-span:.2f}" x2="{c+span:.2f}" y2="{cy+span:.2f}"/>'
        bars += f'<line x1="{c-span:.2f}" y1="{cy+span:.2f}" x2="{c+span:.2f}" y2="{cy-span:.2f}"/>'
    wood = f"url(#{uid}w)" if rich else steel
    out += f'<g stroke="{wood}" stroke-width="{bar}">{bars}</g>'
    if beads:
        bd = ""
        for i in range(-2 * k, 2 * k):
            for j in range(-2 * k, 2 * k):
                X = cx + (i + j) * h / 2; Y = cy + (j - i) * h / 2
                if (i + j) % 2: continue
                if x0 - 1 < X < x1 + 1 and y0 - 1 < Y < y1 + 1:
                    bd += f'<rect x="{X-.4:.2f}" y="{Y-.4:.2f}" width=".8" height=".8" transform="rotate(45 {X:.2f} {Y:.2f})"/>'
        out += f'<g fill="{wood}">{bd}</g>'
    out += '</g>'
    out += f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="1.5" fill="none" stroke="{steel}" stroke-width="1.1"/>'
    if rich:
        # carved border band: a run of small turned squares between two rules
        band = ""
        for q in range(0, 27):
            u = x0 + 1 + q * (x1 - x0 - 2) / 26
            for (X, Y) in ((u, y0 - 1.3), (u, y1 + 1.3), (x0 - 1.3, u), (x1 + 1.3, u)):
                band += f'<rect x="{X-.45:.2f}" y="{Y-.45:.2f}" width=".9" height=".9" transform="rotate(45 {X:.2f} {Y:.2f})"/>'
        out += f'<g fill="{wire}">{band}</g>'
        out += f'<rect x="{x0-2.6}" y="{y0-2.6}" width="{x1-x0+5.2}" height="{y1-y0+5.2}" rx="2.8" fill="none" stroke="{steel}" stroke-width=".5"/>'
    if False:
        out += f'<rect x="{x0-2.2}" y="{y0-2.2}" width="{x1-x0+4.4}" height="{y1-y0+4.4}" rx="2.6" fill="none" stroke="{wire}" stroke-width=".45"/>'
    return out
def small(uid, steel="#9fb1cc", red="#e5364b"):
    return emblem(uid, step=7.0, rich=False, bar=1.6, beads=False, thick=6.5, steel=steel, red=red)
