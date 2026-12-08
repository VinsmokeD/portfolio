"""Outline text to SVG path data with fontTools, so exported logos never depend on installed fonts."""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import os
FONTS=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","fonts")+"/"
_cache={}
def font(name):
    if name not in _cache: _cache[name]=TTFont(FONTS+name)
    return _cache[name]

def outline(text, fname="InstrumentSerif-Regular.ttf", size=100, tracking=0.0, kern=True):
    """Returns (path_d, width, ascender, descender) in px for font-size `size`, baseline at y=0."""
    f=font(fname); upm=f['head'].unitsPerEm; s=size/upm
    cmap=f.getBestCmap(); gs=f.getGlyphSet(); hmtx=f['hmtx']
    kp={}
    if kern and 'GPOS' in f:
        # pair kerning from GPOS PairPos format 1 and 2 (lookup type 2)
        gpos=f['GPOS'].table
        for lk in gpos.LookupList.Lookup:
            for st in lk.SubTable:
                if lk.LookupType==9: st=st.ExtSubTable
                if getattr(st,'LookupType',lk.LookupType)!=2: continue
                cov=st.Coverage.glyphs
                if st.Format==1:
                    for i,g1 in enumerate(cov):
                        for pv in st.PairSet[i].PairValueRecord:
                            v=pv.Value1; kp.setdefault((g1,pv.SecondGlyph), getattr(v,'XAdvance',0) or 0)
                elif st.Format==2:
                    c1=st.ClassDef1.classDefs; c2=st.ClassDef2.classDefs
                    kp.setdefault('_cls',[]).append((set(cov),c1,c2,st.Class1Record))
    def kern_of(a,b):
        if (a,b) in kp: return kp[(a,b)]
        for cov,c1,c2,recs in kp.get('_cls',[]):
            if a in cov:
                v=recs[c1.get(a,0)].Class2Record[c2.get(b,0)].Value1
                x=getattr(v,'XAdvance',0) if v else 0
                if x: return x
        return 0
    pen=SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip(".")); x=0; prev=None
    for ch in text:
        g=cmap[ord(ch)]
        if prev: x+=kern_of(prev,g)*s
        tp=TransformPen(pen,(s,0,0,-s,x,0)); gs[g].draw(tp)
        x+=hmtx[g][0]*s + tracking*size; prev=g
    x-=tracking*size
    hh=f['hhea']
    return pen.getCommands(), x, hh.ascent*s, hh.descent*s

def cap_height(fname, size):
    f=font(fname); os2=f['OS/2']; return getattr(os2,'sCapHeight',0)*size/f['head'].unitsPerEm


def outline_shaped(text, fname, size, features=None):
    """Shaped outline (Arabic, ligatures) via HarfBuzz. Returns (path_d, width, ascender, descender)."""
    import uharfbuzz as hb
    data=open(FONTS+fname,"rb").read(); face=hb.Face(data); hbf=hb.Font(face)
    buf=hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(hbf,buf,features or {"kern":True,"liga":True})
    f=font(fname); upm=f['head'].unitsPerEm; s=size/upm; gs=f.getGlyphSet(); order=f.getGlyphOrder()
    from fontTools.pens.boundsPen import BoundsPen
    pen=SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip(".")); bp=BoundsPen(gs); x=0
    for info,pos in zip(buf.glyph_infos,buf.glyph_positions):
        g=order[info.codepoint]; m=(s,0,0,-s,x+pos.x_offset*s,-pos.y_offset*s)
        gs[g].draw(TransformPen(pen,m)); gs[g].draw(TransformPen(bp,m))
        x+=pos.x_advance*s
    # bounds are in SVG space (y down): (xmin, ymin, xmax, ymax). Use these, not hhea, for viewBoxes:
    # Ruqaa stacks the opening meem above the haa, far above the ascender.
    return pen.getCommands(), x, bp.bounds
