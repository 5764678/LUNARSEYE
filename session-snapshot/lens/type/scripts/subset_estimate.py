import sys, os, glob, json, io
sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/_pylib")
from fontTools.ttLib import TTFont
from fontTools import subset
DL = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/dl"
OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/subset_out"
# glyphs actually used on the five pages (census text) + safety set
J = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/json"
used = set()
for f in glob.glob(J + "/census-*-d1440.json"):
    j = json.load(open(f))
    for n in j["nodesLite"]: used.update(n["txt"])
print("distinct characters used on the 5 pages:", len(used), "non-ASCII:", "".join(sorted(c for c in used if ord(c) > 126)))
latin = set(range(0x20, 0x7f)) | set(range(0xa0, 0x100))
punct = {0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026, 0x2009, 0x200a, 0x2007, 0x202f, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x2248, 0x2264, 0x2265, 0x00d7, 0x2713, 0x221e, 0x0394}
uni_latin = latin | punct | {ord(c) for c in used}
feat_keep = ["kern", "liga", "ccmp", "locl", "zero", "ss01", "ss02", "ss03", "ss04", "frac", "sups", "subs", "lnum", "onum", "numr", "dnom", "ordn", "mark", "mkmk", "calt", "case", "tnum", "pnum"]
def make(fn, unis, feats, hint, label):
    f = TTFont(fn)
    o = subset.Options(); o.layout_features = feats; o.hinting = hint; o.flavor = "woff2"; o.notdef_outline = True; o.name_IDs = [1, 2, 3, 4, 6]; o.glyph_names = False
    ss = subset.Subsetter(o); ss.populate(unicodes=unis); ss.subset(f)
    out = os.path.join(OUT, os.path.basename(fn).replace(".woff2", f".{label}.woff2"))
    f.flavor = "woff2"; f.save(out); return os.path.getsize(out), len(f.getGlyphOrder())
tot = {"orig": 0, "latin_hint": 0, "latin_nohint": 0, "used_nohint": 0}
print(f"{'file':32s} {'orig':>7s} {'Latin+punct hinted':>20s} {'Latin+punct no-hint':>21s} {'only used chars':>17s}")
for fn in sorted(glob.glob(DL + "/*.woff2")):
    orig = os.path.getsize(fn)
    a, ga = make(fn, uni_latin, feat_keep, True, "latin_hint")
    b, gb = make(fn, uni_latin, feat_keep, False, "latin_nohint")
    c, gc = make(fn, {ord(x) for x in used} | set(range(0x20, 0x7f)), ["kern", "liga", "ccmp", "zero", "mark"], False, "used_nohint")
    tot["orig"] += orig; tot["latin_hint"] += a; tot["latin_nohint"] += b; tot["used_nohint"] += c
    print(f"{os.path.basename(fn)[:30]:32s} {orig:7d} {a:11d} ({ga:4d}gl) {b:12d} ({gb:4d}gl) {c:9d} ({gc:4d}gl)")
print("TOTAL", tot, " KiB:", {k: round(v / 1024, 1) for k, v in tot.items()})
print("savings vs orig: latin hinted %.0f%%, latin no-hint %.0f%%, used-only %.0f%%" % tuple(100 * (1 - tot[k] / tot["orig"]) for k in ("latin_hint", "latin_nohint", "used_nohint")))
