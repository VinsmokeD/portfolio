"""favicon.ico (16, 32, 48) from the rendered PNGs. Run after render.mjs. An .ico file may hold PNGs as they are."""
import os
import struct

ICONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "icons")
SIZES = (16, 32, 48)

pngs = []
for size in SIZES:
    with open(os.path.join(ICONS, f"favicon-{size}.png"), "rb") as f:
        png = f.read()
    # Width and height are the first two fields of a PNG's header block.
    if png[:8] != b"\x89PNG\r\n\x1a\n" or struct.unpack(">II", png[16:24]) != (size, size):
        raise SystemExit(f"favicon-{size}.png is not a {size} x {size} PNG")
    pngs.append(png)

entries, offset = b"", 6 + 16 * len(pngs)
for size, png in zip(SIZES, pngs):
    entries += struct.pack("<BBBBHHII", size, size, 0, 0, 1, 32, len(png), offset)
    offset += len(png)
with open(os.path.join(ICONS, "favicon.ico"), "wb") as f:
    f.write(struct.pack("<HHH", 0, 1, len(pngs)) + entries + b"".join(pngs))
print("ico")
