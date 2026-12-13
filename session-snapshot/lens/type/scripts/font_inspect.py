import sys, json, os, glob, collections
sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/_pylib")
from fontTools.ttLib import TTFont
DL = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/dl"
files = sorted(glob.glob(DL + "/*.woff2"))
USED = "≤≥→−…°×·–—“”’±✓Δ↑↓←⇒∞≈∼√µμ"      # glyphs the UI uses or might use
SPACES = {"NBSP U+00A0":0xA0, "thin U+2009":0x2009, "narrow-nbsp U+202F":0x202F, "figure-sp U+2007":0x2007, "hair U+200A":0x200A, "en-sp U+2002":0x2002, "minus U+2212":0x2212, "word-joiner U+2060":0x2060}
for f in files:
    t = TTFont(f)
    name = os.path.basename(f).split("-s.p")[0]
    print("="*100); print(name, "bytes", os.path.getsize(f))
    head, hhea, os2, post = t["head"], t["hhea"], t["OS/2"], t["post"]
    upm = head.unitsPerEm
    cmap = t.getBestCmap()
    print(f" upm {upm} glyphs {len(t.getGlyphOrder())} cmap codepoints {len(cmap)} tables {sorted(t.keys())}")
    print(f" hhea asc/desc/gap {hhea.ascent}/{hhea.descent}/{hhea.lineGap}  typo {os2.sTypoAscender}/{os2.sTypoDescender}/{os2.sTypoLineGap}  win {os2.usWinAscent}/{os2.usWinDescent}  xHeight {getattr(os2,'sxHeight',None)} capHeight {getattr(os2,'sCapHeight',None)} xAvgCharWidth {os2.xAvgCharWidth} weight {os2.usWeightClass} fsSelection {bin(os2.fsSelection)}")
    print(f" fvar(variable axes): {'fvar' in t}  STAT: {'STAT' in t}  isFixedPitch {post.isFixedPitch}  hinted(fpgm/prep/cvt): {[k for k in ('fpgm','prep','cvt ') if k in t]}")
    # script coverage
    def cov(lo, hi): return sum(1 for c in cmap if lo <= c <= hi)
    print(f" coverage: BasicLatin {cov(0x20,0x7e)}/95  Latin1 {cov(0xa0,0xff)}  LatinExtA/B {cov(0x100,0x24f)}  Greek {cov(0x370,0x3ff)}  Cyrillic {cov(0x400,0x52f)}  GenPunct {cov(0x2000,0x206f)}  Arrows {cov(0x2190,0x21ff)}  MathOps {cov(0x2200,0x22ff)}")
    print(" UI glyphs present:", {ch: (ord(ch) in cmap) for ch in USED})
    print(" spaces/specials present:", {k: (v in cmap) for k,v in SPACES.items()})
    # advance widths of digits and a few letters
    hmtx = t["hmtx"]
    dig = {ch: hmtx[cmap[ord(ch)]][0] for ch in "0123456789"}
    print(" digit advances (default glyphs):", dig, "-> tabular by default:", len(set(dig.values())) == 1)
    letters = {ch: hmtx[cmap[ord(ch)]][0] for ch in "iIlmWMnrt .,%°"}
    print(" other advances:", letters)
    # GSUB/GPOS features
    for tag in ("GSUB", "GPOS"):
        if tag in t:
            tbl = t[tag].table
            feats = collections.OrderedDict()
            for fr in tbl.FeatureList.FeatureRecord:
                feats.setdefault(fr.FeatureTag, set()).update(fr.Feature.LookupListIndex)
            print(f" {tag} features ({len(feats)}):", " ".join(sorted(feats)))
    # what does each interesting GSUB feature do for digits / zero?
    gsub = t["GSUB"].table
    def feature_subs(tag):
        out = {}
        idxs = set()
        for fr in gsub.FeatureList.FeatureRecord:
            if fr.FeatureTag == tag: idxs.update(fr.Feature.LookupListIndex)
        for i in sorted(idxs):
            lk = gsub.LookupList.Lookup[i]
            for st in lk.SubTable:
                s = st.ExtSubTable if hasattr(st, "ExtSubTable") else st
                m = getattr(s, "mapping", None)
                if m: out.update(m)
                alt = getattr(s, "alternates", None)
                if alt: out.update({k: v for k, v in alt.items()})
                lig = getattr(s, "ligatures", None)
                if lig:
                    for first, ls in lig.items():
                        for l in ls: out[first + "+" + "+".join(l.Component)] = l.LigGlyph
        return out
    for tag in ("tnum", "pnum", "lnum", "onum", "zero", "case", "frac", "sups", "subs", "sinf", "numr", "dnom", "ordn", "ss01", "ss02", "ss03", "ss04", "ss05", "ss06", "cv01", "liga", "calt", "ccmp", "locl", "dlig"):
        s = feature_subs(tag)
        if s:
            ex = list(s.items())[:6]
            print(f"   feature {tag}: {len(s)} substitutions, e.g. {ex}")
    # width of default digit vs tnum digit vs pnum digit if present
    for tag in ("tnum", "pnum"):
        s = feature_subs(tag)
        if s:
            ws = {k: (hmtx[v if isinstance(v,str) else v[0]][0]) for k, v in list(s.items())[:10] if k in [cmap[ord(c)] for c in "0123456789"]}
            print(f"   {tag} digit widths:", ws)
    s = feature_subs("zero")
    if s:
        print("   zero ->", s, "| default zero glyph:", cmap[ord("0")])
