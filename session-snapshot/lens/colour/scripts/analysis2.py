"""Step 2b: targeted contrast pairs (non-text 3:1, chart marks, overlays on canvas with REAL sampled pixels, hover states, theoretical disabled)."""
import glob
import json
import sys
from collections import defaultdict

import numpy as np
from PIL import Image

sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/colour")
import colorlib as C  # noqa: E402

ROOT = "/tmp/claude-0/s/394161030896/scratchpad/lens/colour"
theme = sys.argv[1] if len(sys.argv) > 1 else "dark"
runs = [json.load(open(f)) for f in sorted(glob.glob(f"{ROOT}/inv/{theme}-*-*.json"))]
TOK = {k: v["hex"] for k, v in runs[0]["tokens"].items() if isinstance(v, dict) and "hex" in v}
rev = defaultdict(list)
for k, v in TOK.items():
    rev[v].append(k)
tn = lambda h: "/".join(rev.get(h, [])) or "(composite)"
out = {}

# ---------------------------------------------------------------- A. UI component boundaries (3:1)
ctl = defaultdict(lambda: {"n": 0, "pages": set()})
for r in runs:
    for b in r["collected"]["borders"]:
        s = b["sel"]
        cls = s.split(".")[0] + "".join("." + c for c in s.split(".")[1:])
        if not any(k in s for k in ("btn", "segmented", "chip", "field", "input", "site", "ev", "tag", "site-toggle", "button")):
            continue
        if b["color"] in (b["outside"],):
            continue  # transparent border
        key = (cls, b["color"], b["outside"], b["inside"], b["style"])
        ctl[key]["n"] += 1
        ctl[key]["pages"].add(r["page"])
rows = []
for (cls, col, outside, inside, style), v in ctl.items():
    rows.append({"sel": cls, "border": col, "tok": tn(col), "outside": outside, "ratio_outside": round(C.contrast_hex(col, outside), 2), "inside": inside, "ratio_inside": round(C.contrast_hex(col, inside), 2), "style": style, "pages": sorted(v["pages"])})
rows.sort(key=lambda x: x["ratio_outside"])
out["controls"] = rows
print("== operable boundaries (need 3:1 vs adjacent) ==")
for x in rows[:24]:
    print(f"{x['ratio_outside']:>5} out / {x['ratio_inside']:>5} in  {x['sel'][:34]:<34} {x['border']} ({x['tok']}) {x['style']}")

# ---------------------------------------------------------------- B. chart marks
print("\n== chart marks (SVG) vs their plate ==")
marks = {}
for r in runs:
    for s in r["collected"]["svg"]:
        if not any(k in s["sel"] for k in ("line.", "path.", "circle.", "rect.")) and "icon" in s["svg"]:
            continue
        for kind in ("stroke", "fill"):
            if kind in s:
                if kind == "fill" and s["sel"].startswith(("line", "polyline")):
                    continue
                col = s[kind]
                key = (s["sel"], kind, col, s["bg"], s["sw"] if kind == "stroke" else None, s.get("strokeOp" if kind == "stroke" else "fillOp"))
                marks.setdefault(key, set()).add(r["page"])
rowsm = []
for (sel, kind, col, bg, sw, op), pg in marks.items():
    rowsm.append({"sel": sel, "kind": kind, "color": col, "bg": bg, "ratio": round(C.contrast_hex(col, bg), 2), "sw": sw, "op": op, "pages": sorted(pg)})
rowsm.sort(key=lambda x: x["ratio"])
for x in rowsm:
    if x["ratio"] < 20:
        print(f"{x['ratio']:>5}  {x['sel'][:26]:<26} {x['kind']:<6} {x['color']} on {x['bg']} sw={x['sw']} op={x['op']} {','.join(x['pages'])}")
out["marks"] = rowsm

# ---------------------------------------------------------------- C. text on canvas with REAL pixels (HUD / scene tools)
print("\n== text over canvas: HUD (rgb(8 11 15 / .88)) over the brightest sampled canvas pixels ==")
hud = (8, 11, 15, 0.88)
def sample_region(png, box_in_png):
    im = np.asarray(Image.open(png).convert("RGB"), float)
    x, y, w, h = [int(round(v)) for v in box_in_png]
    x, y = max(0, x), max(0, y)
    reg = im[y:y + h, x:x + w]
    return reg.reshape(-1, 3)
over_rows = []
ov = next((r for r in runs if r["page"] == "overview" and r["vp"] == "desktop"), None)
tr = next((r for r in runs if r["page"] == "terrain" and r["vp"] == "desktop"), None)
cases = []
if ov and "globeBox" in ov and ov["globeBox"].get("hud"):
    g, h = ov["globeBox"]["globe"], ov["globeBox"]["hud"]
    cases.append(("overview HUD over globe", f"{ROOT}/shots/dark-desktop-overview-globe-nohud.png", [h[0] - g[0], h[1] - g[1], h[2], h[3]]))
if tr and "terrainBox" in tr:
    v = tr["terrainBox"]["view"]
    for i, o in enumerate(tr["terrainBox"]["overlays"]):
        cases.append((f"terrain overlay #{i} over 3D", f"{ROOT}/shots/dark-desktop-terrain-terrainview-nohud.png", [o[0] - v[0], o[1] - v[1], o[2], o[3]]))
text_cols = {"fg #e6eaef": "#e6eaef", "muted #8d97a6": "#8d97a6", "MODEL chip #b9a3ff": "#b9a3ff", "DERIVED chip #c3cbd6": "#c3cbd6", "caution (HUD warning) #ff9a52": "#ff9a52"}
for name, png, box in cases:
    px = sample_region(png, box)
    Y = 0.2126729 * C.srgb_to_lin(px)[:, 0] + 0.7151522 * C.srgb_to_lin(px)[:, 1] + 0.0721750 * C.srgb_to_lin(px)[:, 2]
    i95, imax = np.argsort(Y)[int(0.95 * len(Y))], np.argmax(Y)
    for label, idx in (("p95", i95), ("max", imax)):
        under = px[idx]
        eff = C.composite(hud, under)
        row = {"case": name, "sample": label, "under_srgb": [round(float(v)) for v in under], "effective_bg": C.rgb_to_hex(eff), "ratios": {k: round(C.contrast(C.hex_to_rgb(v), eff), 2) for k, v in text_cols.items()}}
        over_rows.append(row)
        print(f"{name:<28} {label}: canvas {row['under_srgb']} -> eff bg {row['effective_bg']}  " + "  ".join(f"{k.split(' ')[0]}={v}" for k, v in row["ratios"].items()))
out["overlays"] = over_rows

# ---------------------------------------------------------------- D. state pairs (hover/active/focus) from CDP-forced states
print("\n== states: text on bg, border vs outside ==")
st = {}
for r in runs:
    for label, rec in (r.get("states") or {}).items():
        for s in ("rest", "hover", "active", "focus-visible"):
            v = rec.get(s)
            if not v or "fg" not in v:
                continue
            st[(label, s)] = {"fg": v["fg"], "bg": v["bg"], "border": v["border"], "outside": v["outside"], "deco": v["deco"], "outline": v["outline"], "shadow": v["shadow"], "filter": v["filter"]}
for (label, s), v in sorted(st.items()):
    if s == "rest":
        continue
    rest = st.get((label, "rest"))
    print(f"{label:<18} {s:<13} text {C.contrast_hex(v['fg'], v['bg']):>5.2f} ({v['fg']} on {v['bg']})  border/outside {C.contrast_hex(v['border'], v['outside']):.2f}  deco={v['deco']}  outline={v['outline'][:30]}  filter={v['filter'][:20]}")
out["states"] = {f"{a}|{b}": v for (a, b), v in st.items()}

# ---------------------------------------------------------------- E. theoretical: disabled / opacity states, tinted compare cells
print("\n== theoretical pairs (not present in the default DOM) ==")
pan, bg = C.hex_to_rgb(TOK["panel"]), C.hex_to_rgb(TOK["bg"])
for lab, fgk in (("disabled .btn text fg @0.5", "fg"), ("disabled chip text muted @0.5", "muted")):
    f = C.hex_to_rgb(TOK[fgk])
    eff = C.composite((*f, 0.5), pan)
    print(f"{lab}: {C.rgb_to_hex(eff)} on panel = {C.contrast(eff, pan):.2f}:1 (WCAG exempts disabled controls; still unreadable for low vision)")
for tint, name in (("ok", "td.best (10% ok)"), ("critical", "td.worst (9% critical)")):
    a = 0.10 if tint == "ok" else 0.09
    cellbg = C.composite((*C.hex_to_rgb(TOK[tint]), a), pan)
    print(f"{name}: cell bg {C.rgb_to_hex(cellbg)}; fg {C.contrast(C.hex_to_rgb(TOK['fg']), cellbg):.2f}; muted {C.contrast(C.hex_to_rgb(TOK['muted']), cellbg):.2f}; mark {tint} {C.contrast(C.hex_to_rgb(TOK[tint]), cellbg):.2f}")
    print(f"      tint vs panel (the only 'is this cell different?' cue) = {C.contrast(cellbg, pan):.3f}:1")
for lab, a in (("sky-track gold stroke @0.28", 0.28),):
    eff = C.composite((*C.hex_to_rgb(TOK["sun"]), a), C.hex_to_rgb(TOK["plate"]))
    print(f"{lab} on plate: {C.rgb_to_hex(eff)} = {C.contrast(eff, C.hex_to_rgb(TOK['plate'])):.2f}:1 (single 1px stroke)")
for tokn in ("line", "line-strong", "control-line", "control-line-hover", "horizon", "terrain-fill"):
    print(f"{tokn:<20} vs panel {C.contrast_hex(TOK[tokn], TOK['panel']):.2f}  vs bg {C.contrast_hex(TOK[tokn], TOK['bg']):.2f}  vs plate {C.contrast_hex(TOK[tokn], TOK['plate']):.2f}")
json.dump(out, open(f"{ROOT}/data/analysis2-{theme}.json", "w"), indent=1)
