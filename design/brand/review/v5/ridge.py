"""Ridgeline: stacked profiles of a twin-peaked ridge; the front line forms the M, one line runs red."""
import math
def prof(x, k=1.0):
    a = math.exp(-abs(x - .33) / (.11 * k)); b = .93 * math.exp(-abs(x - .67) / (.11 * k))
    return max(a, b) + .06 * math.exp(-((x - .5) / .05) ** 2)
def noise(x, i):
    return (.035 * math.sin(37 * x + i * 1.7) + .025 * math.sin(91 * x + i * 2.9) + .015 * math.sin(173 * x + i * .7))
def emblem(uid, n=30, rich=True, x0=6, x1=58, top=14, bot=52, steel="#9fb1cc", wire="#4a5368", red="#e5364b", ground="#0a0f1e", red_i=None):
    red_i = int(n * .55) if red_i is None else red_i
    out = ""
    if rich:
        out += f'<defs><linearGradient id="{uid}fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{wire}"/><stop offset="1" stop-color="{steel}"/></linearGradient></defs>'
    for i in range(n):
        t = i / (n - 1)                   # 0 back .. 1 front
        base = top + (bot - top) * t
        amp = 4 + 30 * t ** 1.6
        P = []
        steps = 140
        for j in range(steps + 1):
            u = j / steps; x = x0 + (x1 - x0) * u
            env = math.sin(math.pi * u) ** .6
            y = base - amp * (prof(u, 1 + .6 * (1 - t)) + noise(u, i) * (1 - .7 * t)) * env
            P.append((x, y))
        d = "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in P)
        fill = d + f" L{x1} {bot+3} L{x0} {bot+3} Z"
        col = red if i == red_i else (steel if i == n - 1 else (f"url(#{uid}fade)" if rich else steel))
        op = 1 if i in (red_i, n - 1) else (.35 + .5 * t)
        w = 1.0 if i == n - 1 else (.7 if i == red_i else .3)
        out += f'<path d="{fill}" fill="{ground}"/><path d="{d}" fill="none" stroke="{col}" stroke-opacity="{op:.2f}" stroke-width="{w}" stroke-linejoin="round"/>'
    return out
def small(uid, steel="#9fb1cc", red="#e5364b", ground="#05070d"):
    return emblem(uid, n=4, rich=False, top=26, bot=54, red_i=1, steel=steel, red=red, ground=ground).replace('stroke-width="0.3"', 'stroke-width="2.4"').replace('stroke-width="1.0"', 'stroke-width="4"').replace('stroke-width="0.7"', 'stroke-width="3"')
