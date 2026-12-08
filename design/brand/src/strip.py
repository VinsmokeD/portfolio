"""Strip provenance <metadata> blocks and stray namespaces from SVGs before deploying (keeps files small)."""
import re, sys, glob, os
root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
for p in glob.glob(os.path.join(root, "**", "*.svg"), recursive=True):
    s = open(p).read()
    t = re.sub(r"<metadata\b.*?</metadata>", "", s, flags=re.S)
    t = re.sub(r'\s+xmlns:c2pa="[^"]*"', "", t)
    if t != s: open(p, "w").write(t)
