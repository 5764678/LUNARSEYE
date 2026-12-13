"""Step 3: colour-vision-deficiency analysis (Machado 2009, severity 1.0, linear RGB) + CIEDE2000.
python3 -I cvd_analysis.py
"""
import itertools
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/colour")
import colorlib as C  # noqa: E402

ROOT = "/tmp/claude-0/s/394161030896/scratchpad/lens/colour"
S = "/tmp/claude-0/s/394161030896/scratchpad"
KINDS = ["normal", "protanopia", "deuteranopia", "tritanopia", "achromatopsia"]

SEM = {"sun": "#ffd166", "earth": "#6cc3ff", "horizon": "#b08968", "ok": "#46d19f", "critical": "#f0695d", "caution": "#ff9a52", "model": "#b9a3ff"}
EXTRA = {"fg": "#e6eaef", "muted": "#8d97a6", "fg-press": "#c3cbd6", "terrain-fill": "#2b2622", "scene-terrain": "#9a958d"}
BGS = {"plate": "#020305", "bg": "#05070a", "panel": "#0b0f14"}

# pairs that the UI asks the eye to separate by colour ALONE (no label/shape/position redundancy), with where
MUST = {
    ("sun", "earth"): "sky chart tracks + dots (same circle shape, legend is colour swatches); disc tiles are labelled",
    ("sun", "horizon"): "lane 'Sun elevation' and 'Sun disc': gold line vs brown line in ONE lane (direct labels absent)",
    ("earth", "horizon"): "lane 'Earth elevation': blue line vs brown line in one lane",
    ("ok", "critical"): "compare table cell tint (10 %/9 %) + check/cross icons; confidence chips are text-labelled",
    ("caution", "critical"): "text-labelled (ASSUMED chip vs error text) - low risk",
    ("sun", "caution"): "Sun gold vs assumption orange: separate contexts (lane vs chip) - low risk",
    ("ok", "earth"): "'clear' green vs Earth blue in the At-cursor 'Line of sight' row beside Earth-blue headings - text-labelled",
}


def ctable(colors, kinds=KINDS):
    out = {}
    for k in kinds:
        labs = {n: C.srgb_to_lab(C.simulate_cvd(np.array(C.hex_to_rgb(h), float), k)) for n, h in colors.items()}
        out[k] = {f"{a}|{b}": round(C.deltaE2000(labs[a], labs[b]), 1) for a, b in itertools.combinations(colors, 2)}
        out[k].update({f"L*({n})": round(float(labs[n][0]), 1) for n in colors})
    return out


res = {}
allc = {**SEM, **EXTRA}
res["semantic_pairs"] = ctable(SEM)
res["vs_backgrounds"] = {}
for bn, bh in BGS.items():
    t = {}
    for k in KINDS:
        lb = C.srgb_to_lab(C.simulate_cvd(np.array(C.hex_to_rgb(bh), float), k))
        t[k] = {n: round(C.deltaE2000(C.srgb_to_lab(C.simulate_cvd(np.array(C.hex_to_rgb(h), float), k)), lb), 1) for n, h in {**SEM, **EXTRA}.items()}
    res["vs_backgrounds"][bn] = t
res["wcag_vs_backgrounds"] = {bn: {n: round(C.contrast_hex(h, bh), 2) for n, h in {**SEM, **EXTRA}.items()} for bn, bh in BGS.items()}
# achromatopsia: luminance contrast between data hues (what remains when hue is gone)
ach = {n: round(C.lstar_from_lum(C.rel_lum(C.hex_to_rgb(h))), 1) for n, h in allc.items()}
res["lstar_normal_vision"] = ach

# flagged pairs (< 12 under ANY vision type incl. normal)
flag = []
for a, b in itertools.combinations(SEM, 2):
    worst = min(KINDS, key=lambda k: res["semantic_pairs"][k][f"{a}|{b}"])
    w = res["semantic_pairs"][worst][f"{a}|{b}"]
    row = {"pair": f"{a} vs {b}", "min_dE00": w, "under": worst, "all": {k: res["semantic_pairs"][k][f"{a}|{b}"] for k in KINDS}, "must_be_told_by_colour": MUST.get((a, b)) or MUST.get((b, a)) or ""}
    flag.append(row)
flag.sort(key=lambda r: r["min_dE00"])
res["pairs_sorted"] = flag
json.dump(res, open(f"{ROOT}/data/cvd-palette.json", "w"), indent=1)

print("=== semantic pairs: min dE00 over vision types (and per type) ===")
for r in flag:
    mark = "<12 !!" if r["min_dE00"] < 12 else ""
    print(f"{r['pair']:<20} min {r['min_dE00']:>5} ({r['under'][:5]})  " + "  ".join(f"{k[:4]}={v}" for k, v in r["all"].items()) + f"  {mark}  {'MUST:' + r['must_be_told_by_colour'] if r['must_be_told_by_colour'] else ''}")
print("\n=== L* (normal) ===", ach)
print("\n=== each hue vs plate #020305: dE00 per vision type ===")
for n in SEM:
    print(f"{n:<9}", {k[:4]: res['vs_backgrounds']['plate'][k][n] for k in KINDS}, "WCAG", res["wcag_vs_backgrounds"]["plate"][n])

# ---------------------------------------------------------------- swatch chart
def font(sz):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/dejavu/DejaVuSans.ttf"):
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()


F, F2 = font(13), font(11)
names = list(SEM) + ["fg", "muted", "terrain-fill"]
cw, ch = 96, 64
img = Image.new("RGB", (120 + cw * len(names), 30 + ch * len(KINDS)), (5, 7, 10))
d = ImageDraw.Draw(img)
for j, n in enumerate(names):
    d.text((120 + j * cw + 6, 8), n, fill=(230, 234, 239), font=F2)
for i, k in enumerate(KINDS):
    d.text((8, 30 + i * ch + 24), k, fill=(230, 234, 239), font=F)
    for j, n in enumerate(names):
        hx = allc[n]
        sim = C.simulate_cvd(np.array(C.hex_to_rgb(hx), float), k)
        d.rectangle([120 + j * cw + 2, 30 + i * ch + 2, 120 + (j + 1) * cw - 4, 30 + (i + 1) * ch - 4], fill=tuple(int(v) for v in sim))
        L = C.lstar_from_lum(C.rel_lum(sim))
        d.text((120 + j * cw + 8, 30 + i * ch + 22), f"{C.rgb_to_hex(sim)}\nL*{L:.0f}", fill=(0, 0, 0) if L > 55 else (255, 255, 255), font=F2)
img.save(f"{ROOT}/cvd/palette-swatches.png")

# ---------------------------------------------------------------- real screenshot strips
def tile(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def strip(path, out, kinds=("normal", "deuteranopia", "tritanopia"), maxw=1100, label=True, crop=None):
    im = Image.open(path).convert("RGB")
    if crop:
        im = im.crop(crop)
    if im.width > maxw:
        im = im.resize((maxw, int(im.height * maxw / im.width)), Image.LANCZOS)
    a = np.asarray(im, float)
    tiles = [tile(C.simulate_cvd(a, k) if k != "normal" else a) for k in kinds]
    pad = 18 if label else 0
    H = sum(t.height + pad for t in tiles) + 4 * (len(tiles) - 1)
    sheet = Image.new("RGB", (tiles[0].width, H), (60, 60, 60))
    y = 0
    dd = ImageDraw.Draw(sheet)
    for k, t in zip(kinds, tiles):
        if label:
            dd.text((6, y + 2), k, fill=(255, 255, 255), font=F)
        sheet.paste(t, (0, y + pad))
        y += t.height + pad + 4
    sheet.save(out)
    return out


SH = f"{ROOT}/shots"
jobs = {
    "skychart": (f"{SH}/dark-desktop-illumination-skychart.png", None),
    "lanes": (f"{SH}/dark-desktop-overview-lanes.png", None),
    "atcursor": (f"{SH}/dark-desktop-overview-atcursor.png", None),
    "compare-table": (f"{SH}/dark-desktop-compare-comparetable.png", None),
    "terrain3d": (f"{SH}/dark-desktop-terrain-terrainview-nohud.png", None),
    "globe": (f"{SH}/dark-desktop-overview-globe-nohud.png", None),
    "summary": (f"{SH}/dark-desktop-overview-summary.png", None),
}
made = []
for name, (p, crop) in jobs.items():
    if os.path.exists(p):
        made.append(strip(p, f"{ROOT}/cvd/strip-{name}.png", kinds=("normal", "protanopia", "deuteranopia", "tritanopia", "achromatopsia") if name in ("lanes", "skychart", "atcursor", "compare-table") else ("normal", "deuteranopia", "tritanopia")))
# S/before comparators (different time/state): sky chart + lanes + compare recommendation
for name, p in {"before-skychart": f"{S}/before/illumination-crop-skyChart.png", "before-lanes": f"{S}/before/overview-crop-lanes.png", "before-compare-reco": f"{S}/before/compare-crop-recommendation.png"}.items():
    if os.path.exists(p):
        made.append(strip(p, f"{ROOT}/cvd/strip-{name}.png", kinds=("normal", "deuteranopia", "tritanopia")))
print("strips:", [os.path.basename(m) for m in made])
