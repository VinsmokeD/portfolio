"""Build every brand asset into ../assets.  Run:  python3 src/build.py && node src/render.mjs
SVGs are written here; render.mjs rasterises PNGs (icons, social) with headless Chrome; icons.py packs favicon.ico."""
import os, json, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from mark import mark_body, bbox, LARGE, SMALL, MICRO, NIGHT, ABYSS, STAR, STEEL, POPPY, MIST, WIRE, f
from text import outline, outline_shaped, cap_height
OUT = os.path.join(HERE, "..", "assets")
for d in ("logo", "icons", "social"): os.makedirs(os.path.join(OUT, d), exist_ok=True)
SERIF, MONO = "InstrumentSerif-Regular.ttf", "JetBrainsMono-Medium.ttf"
NAME = "Mahmoud Allabadi"
NAME_AR = "محمود اللبدي"   # spelling confirmed by Mahmoud, 7 Dec 2026
RUQAA = "ArefRuqaa-Regular.ttf"
DESCRIPTOR = "OFFENSIVE SECURITY  ·  DETECTION ENGINEERING"

def save(rel, svg):
    open(os.path.join(OUT, rel), "w").write(svg + "\n")

def svg(vb, body, title=NAME):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="{title}"><title>{title}</title>{body}</svg>'

def placed(opt, x, y, h, uid, **colors):
    """Mark of optical size `opt`, scaled so its content box is `h` tall, top-left at (x, y)."""
    bx, by, bw, bh = (float(v) for v in bbox(opt)); s = h / bh
    return f'<g transform="translate({f(x - bx*s)} {f(y - by*s)}) scale({s:.4f})">{mark_body(uid=uid, **opt, **colors)}</g>', bw * s

ON_DARK = dict(top=STAR, bottom=POPPY, frame_col=STEEL)
ON_LIGHT = dict(top=ABYSS, bottom=POPPY, frame_col="#5a6478")
MONO_L = dict(top=STAR, bottom=STAR, frame_col=STAR, flat=True)
MONO_D = dict(top=ABYSS, bottom=ABYSS, frame_col=ABYSS, flat=True)

# 1. Marks, three optical sizes x four colourways
for oname, opt in (("", LARGE), ("-small", SMALL), ("-micro", MICRO)):
    for cname, c in (("", ON_DARK), ("-on-light", ON_LIGHT), ("-mono-light", MONO_L), ("-mono-dark", MONO_D)):
        save(f"logo/mark{cname}{oname}.svg", svg(" ".join(bbox(opt)), mark_body(uid="m", **opt, **c)))

# 2. Wordmark, outlined. Display tracking default; a +10 (0.01em) cut for nav sizes.
WS = 100
d, ww, asc, desc = outline(NAME, SERIF, WS, tracking=-0.006)
dn, wn, _, _ = outline(NAME, SERIF, WS, tracking=0.01)
CH = cap_height(SERIF, WS); TOP = -asc * 0.80   # ascenders of h/d/l/b
for suffix, (path, width) in (("", (d, ww)), ("-text", (dn, wn))):
    for cname, col in (("", STAR), ("-on-light", ABYSS)):
        save(f"logo/wordmark{suffix}{cname}.svg", svg(f"-2 {f(TOP-2)} {f(width+4)} {f(-TOP+4)}", f'<path d="{path}" fill="{col}"/>'))

# 3. Horizontal lockup: mark (SMALL, the M and its breach) = 1.15 cap height tall, centred on cap middle, gap 0.5 x mark height
def lockup_h(colors, text):
    mh = CH * 1.62; g, mw = placed(SMALL, 0, -mh + 1.5, mh, "h", **colors); gap = mh * 0.34
    body = g + f'<path transform="translate({f(mw+gap)} 0)" d="{d}" fill="{text}"/>'
    y0 = min(-mh, TOP) - 3
    return svg(f"-3 {f(y0)} {f(mw+gap+ww+6)} {f(-y0+4)}", body)
save("logo/lockup-horizontal.svg", lockup_h(ON_DARK, STAR))
save("logo/lockup-horizontal-on-light.svg", lockup_h(ON_LIGHT, ABYSS))

# 4. Stacked lockup: mark 40% of wordmark width, descriptor in tracked mono
_, w23, _, _ = outline(DESCRIPTOR, MONO, 23, tracking=0.16)
sd, sw, _, _ = outline(DESCRIPTOR, MONO, 23 * min(1, ww * 0.96 / w23), tracking=0.16)  # never wider than the name
def lockup_v(colors, text, sub):
    bx, by, bw, bh = (float(v) for v in bbox(LARGE)); mw = ww * 0.26; mh = bh * mw / bw
    g, _ = placed(LARGE, (ww - mw) / 2, 0, mh, "v", **colors)
    base = mh + CH * 0.55 + CH
    body = g + f'<path transform="translate(0 {f(base)})" d="{d}" fill="{text}"/>'
    body += f'<path transform="translate({f((ww-sw)/2)} {f(base + CH*0.78)})" d="{sd}" fill="{sub}"/>'
    return svg(f"-12 -8 {f(ww+24)} {f(base + CH*0.78 + 14)}", body)
save("logo/lockup-stacked.svg", lockup_v(ON_DARK, STAR, MIST))
save("logo/lockup-stacked-on-light.svg", lockup_v(ON_LIGHT, ABYSS, "#4a5578"))

# 4b. Arabic signature (Aref Ruqaa) and the bilingual signature lockup
ad, aw, (ax0, ay0, ax1, ay1) = outline_shaped(NAME_AR, RUQAA, 100)
for cname, col in (("", STAR), ("-on-light", ABYSS), ("-steel", STEEL)):
    save(f"logo/signature-ar{cname}.svg", svg(f"{f(ax0-4)} {f(ay0-4)} {f(ax1-ax0+8)} {f(ay1-ay0+8)}", f'<path d="{ad}" fill="{col}"/>', NAME_AR))
def lockup_sig(colors, text, sig):
    """Horizontal lockup with the Arabic signature hung under the name, right-aligned like a signed letter."""
    mh = CH * 1.62; g, mw = placed(SMALL, 0, -mh + 1.5, mh, "s", **colors); gap = mh * 0.34
    x0 = mw + gap; sc = 0.40; sw_ = (ax1 - ax0) * sc; base = CH * 0.30 - ay0 * sc
    body = g + f'<path transform="translate({f(x0)} 0)" d="{d}" fill="{text}"/>'
    body += f'<path transform="translate({f(x0 + ww - sw_ - ax0*sc)} {f(base)}) scale({sc})" d="{ad}" fill="{sig}"/>'
    y0 = min(-mh, TOP) - 3
    return svg(f"-3 {f(y0)} {f(x0+ww+6)} {f(-y0 + base + ay1*sc + 6)}", body, f"{NAME} {NAME_AR}")
save("logo/lockup-signature.svg", lockup_sig(ON_DARK, STAR, STAR))
save("logo/lockup-signature-on-light.svg", lockup_sig(ON_LIGHT, ABYSS, ABYSS))

# 5. Icons. favicon.svg uses MICRO (it is drawn at 16-32px); app tiles use SMALL.
def tile(opt, bg=ABYSS, rx=14, fill=0.86, maskable=False, uid="t"):
    bx, by, bw, bh = (float(v) for v in bbox(opt)); k = 64 * fill * (0.8 if maskable else 1) / max(bw, bh); w, h = bw * k, bh * k
    g, _ = placed(opt, (64 - w) / 2, (64 - h) / 2, h, uid, **ON_DARK)
    return svg("0 0 64 64", f'<rect width="64" height="64" rx="{0 if maskable else rx}" fill="{bg}"/>' + g)
save("icons/favicon.svg", tile(MICRO, fill=0.78))
save("icons/favicon-micro-tile.svg", tile(MICRO, fill=0.78))   # source for 16/32 PNG + ICO
save("icons/tile.svg", tile(SMALL, fill=0.8))
save("icons/tile-square.svg", tile(SMALL, rx=0, fill=0.8))                # apple-touch (iOS rounds it)
save("icons/tile-maskable.svg", tile(SMALL, maskable=True))
_mf = json.dumps({"id": "/", "name": NAME, "short_name": "Allabadi",
           "description": "Mahmoud Allabadi: offensive security and detection engineering.",
           "start_url": "/", "scope": "/", "display": "standalone",
           "theme_color": NIGHT, "background_color": NIGHT,
           "icons": [{"src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
                     {"src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
                     {"src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
                     {"src": "/icons/favicon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any"}]}, indent=2)
open(os.path.join(OUT, "icons", "site.webmanifest"), "w").write(_mf + "\n")


# 7. Craft patterns (site theme): a mashrabiya lattice tile and a tatreez-inspired stitch band.
os.makedirs(os.path.join(OUT, "pattern"), exist_ok=True)
STONE = next(c["value"] for c in json.load(open(os.path.join(HERE, "..", "tokens.json")))["color"] if c["name"] == "stone")
def lattice_tile(col, op=1.0, size=24):
    """Seamless 24x24 tile: diagonal turned-wood bars with a bead at each crossing and a carved diamond in each opening."""
    h = size / 2; b = ""
    for k in (-1, 0, 1, 2):
        o = k * size
        b += f'<line x1="{o}" y1="0" x2="{o+size}" y2="{size}"/><line x1="{o+size}" y1="0" x2="{o}" y2="{size}"/>'
    beads = "".join(f'<rect x="{f(x-1.1)}" y="{f(y-1.1)}" width="2.2" height="2.2" transform="rotate(45 {f(x)} {f(y)})"/>' for x, y in ((0,0),(size,0),(0,size),(size,size),(h,h)))
    holes = "".join(f'<path d="M{f(x)} {f(y-1.6)}L{f(x+1.6)} {f(y)}L{f(x)} {f(y+1.6)}L{f(x-1.6)} {f(y)}Z"/>' for x, y in ((h,0),(0,h),(size,h),(h,size)))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}" aria-hidden="true">'
            f'<g opacity="{op}"><g stroke="{col}" stroke-width="1.1" fill="none">{b}</g><g fill="{col}">{beads}</g>'
            f'<g fill="none" stroke="{col}" stroke-width=".5">{holes}</g></g></svg>')
for name, col, op in (("mashrabiya", STEEL, .14), ("mashrabiya-stone", STONE, .16), ("mashrabiya-solid", STEEL, 1)):
    open(os.path.join(OUT, "pattern", f"{name}.svg"), "w").write(lattice_tile(col, op) + "\n")
def stitch_band(red, accent, unit=2):
    """Tatreez-inspired band, cross-stitch on a 2px grid, seamless when repeated sideways:
    a chain of hollow diamonds (red) joined by a zig-zag (stone) between two running rows.
    No stars, no symbols: only diamonds and zig-zags, the plainest motifs of the craft."""
    W, H, mid = 24, 11, 5
    def x(i, j, c):
        cx, cy, r = (i + .5) * unit, (j + .5) * unit, unit * .36
        return f'<path d="M{f(cx-r)} {f(cy-r)}L{f(cx+r)} {f(cy+r)}M{f(cx+r)} {f(cy-r)}L{f(cx-r)} {f(cy+r)}" stroke="{c}" stroke-width=".42" stroke-linecap="round"/>'
    out = ""
    for i in range(0, W, 2): out += x(i, 0, accent) + x(i, H - 1, accent)
    for c0 in (5, 17):                                      # hollow diamond, radius 3, stone heart
        for d in range(-3, 4):
            k = 3 - abs(d)
            out += x(c0 + d, mid - k, red)
            if k: out += x(c0 + d, mid + k, red)
        out += x(c0, mid, accent)
    for i, j in ((9, mid), (10, mid - 1), (11, mid), (12, mid + 1), (13, mid), (21, mid), (22, mid - 1), (23, mid), (0, mid + 1), (1, mid)):
        out += x(i, j, accent)                              # zig-zag links between the diamonds
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W*unit} {H*unit}" width="{W*unit}" height="{H*unit}" aria-hidden="true">{out}</svg>'
open(os.path.join(OUT, "pattern", "stitch-band.svg"), "w").write(stitch_band(POPPY, STONE) + "\n")
open(os.path.join(OUT, "pattern", "stitch-band-on-light.svg"), "w").write(stitch_band(POPPY, "#8a6e4b") + "\n")

# 8. The crest: the full Screen inside a ruled border carrying name, disciplines, a count and the signature. Text outlined.
def crest(colors, text, sub, sig):
    body = mark_body(uid="c", **LARGE, **colors)
    def label(t, size, col, x, y, anchor="middle", rot=0, tr=.24):
        dd, w_, _, _ = outline(t, MONO, size, tracking=tr)
        dx = {"middle": -w_/2, "start": 0, "end": -w_}[anchor]
        rt = f" rotate({rot})" if rot else ""
        return f'<path transform="translate({f(x)} {f(y)}){rt} translate({f(dx)} 0)" d="{dd}" fill="{col}"/>'
    from mark import TURNS
    t = (f'<rect x="-9" y="-9" width="82" height="82" rx="3" fill="none" stroke="{WIRE}" stroke-width=".35"/>'
         f'<rect x="-11" y="-11" width="86" height="86" rx="4" fill="none" stroke="{STEEL}" stroke-opacity=".55" stroke-width=".25"/>')
    t += label("MAHMOUD ALLABADI", 1.9, text, 32, -5.2)
    t += label("OFFENSIVE SECURITY", 1.9, sub, -5.4, 32, rot=-90)
    t += label("DETECTION ENGINEERING", 1.9, sub, 69.4, 32, rot=90)
    sc = 6.2 / (ay1 - ay0); sw_ = (ax1 - ax0) * sc
    t += f'<path transform="translate({f(32 - sw_/2 - ax0*sc)} {f(66.4 - ay0*sc)}) scale({sc:.4f})" d="{ad}" fill="{sig}"/>'
    return svg("-13 -13 90 90", t + body, f"{NAME}, the Screen crest")
save("logo/crest.svg", crest(ON_DARK, STAR, MIST, STAR))
save("logo/crest-on-light.svg", crest(ON_LIGHT, ABYSS, "#4a5578", ABYSS))

# 6. tokens.css generated from tokens.json
tk = json.load(open(os.path.join(HERE, "..", "tokens.json")))
css = ["/* Mahmoud Allabadi brand tokens, generated from tokens.json by src/build.py. Do not edit. */", ":root{"]
css += [f"  --color-{c['name']}:{c['value']};" for c in tk["color"]]
css += [f"  --font-{k}:\"{v['family']}\";" for k, v in tk["type"].items()]
css += [f"  --{k}:{v};" for k, v in tk["motion"].items()]
css += ["}"]
open(os.path.join(OUT, "tokens.css"), "w").write("\n".join(css) + "\n")
print("svg + tokens built")
