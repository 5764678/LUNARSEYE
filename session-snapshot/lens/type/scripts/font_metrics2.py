import sys, glob, os
sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/_pylib")
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
DL = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/dl"
for name in ("IBMPlexSans_SemiBold", "IBMPlexSans_Regular", "IBMPlexMono_Regular", "IBMPlexMono_SemiBold"):
    f = [x for x in glob.glob(DL + "/*.woff2") if os.path.basename(x).startswith(name)][0]
    t = TTFont(f); cmap = t.getBestCmap(); gs = t.getGlyphSet(); hm = t["hmtx"]
    print("==", name)
    sp = {"space U+0020": 0x20, "nbsp U+00A0": 0xA0, "en U+2002": 0x2002, "figure U+2007": 0x2007, "thin U+2009": 0x2009, "hair U+200A": 0x200A, "narrow-nbsp U+202F": 0x202F, "minus U+2212": 0x2212, "hyphen": 0x2D, "endash": 0x2013, "degree": 0xB0, "percent": 0x25, "middot": 0xB7}
    print("  advances (em/1000):", {k: hm[cmap[v]][0] for k, v in sp.items() if v in cmap})
    def bounds(ch):
        g = cmap[ord(ch)]; bp = BoundsPen(gs); gs[g].draw(bp); b = bp.bounds; adv = hm[g][0]
        return (b, adv)
    for ch in "0179":
        b, adv = bounds(ch)
        if b: print(f"  digit {ch}: advance {adv}, ink x {b[0]}..{b[2]} (ink width {b[2]-b[0]}), left sidebearing {b[0]}, right sidebearing {adv-b[2]}, height {b[1]}..{b[3]}")
    # zero variants: bounds + whether inner contour exists (count contours of glyph)
    from fontTools.pens.recordingPen import RecordingPen
    for gn in ("zero", "zero.alt01", "zero.alt02"):
        if gn in t.getGlyphOrder():
            rp = RecordingPen(); gs[gn].draw(rp); contours = sum(1 for op, _ in rp.value if op == "moveTo")
            print(f"  glyph {gn}: contours {contours}  (2 = plain ring, 3 = ring + dot or slash drawn as own contour)")
