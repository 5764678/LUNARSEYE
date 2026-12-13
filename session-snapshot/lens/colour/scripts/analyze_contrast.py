"""Step 2: CONTRAST TABLE from the measured inventory (inv/*.json).
Usage: python3 -I analyze_contrast.py [theme]   (theme = dark | light | lightdark3d)
Writes data/contrast-<theme>.json and data/contrast-<theme>.md
"""
import glob
import json
import os
import sys
from collections import defaultdict

sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/colour")
import colorlib as C  # noqa: E402

ROOT = "/tmp/claude-0/s/394161030896/scratchpad/lens/colour"
theme = sys.argv[1] if len(sys.argv) > 1 else "dark"


def tok_hex_map(tokens):
    return {k: v["hex"] for k, v in tokens.items() if isinstance(v, dict) and "hex" in v and v.get("alpha", 1) == 1}


files = sorted(glob.glob(f"{ROOT}/inv/{theme}-*-*.json"))
files = [f for f in files if not f.endswith("run.log")]
runs = [json.load(open(f)) for f in files]
if not runs:
    sys.exit("no inventory for theme " + theme)
tokens = runs[0]["tokens"]
TOK = tok_hex_map(tokens)
rev = defaultdict(list)
for k, v in TOK.items():
    rev[v].append(k)

# ---------------------------------------------------------------- text pairs
pairs = {}
for r in runs:
    for t in r["collected"]["texts"]:
        key = (t["fg"], t["bg"], t["fs"], t["fw"], t["kind"], "dis" if t["disabled"] else "")
        e = pairs.setdefault(key, {"fg": t["fg"], "bg": t["bg"], "fs": t["fs"], "fw": t["fw"], "kind": t["kind"], "disabled": t["disabled"],
                                   "n": 0, "pages": set(), "vps": set(), "regions": set(), "samples": [], "flags": set(), "behind": set(), "fam": t["fam"]})
        e["n"] += 1
        e["pages"].add(r["page"])
        e["vps"].add(r["vp"])
        e["regions"].add(t["region"])
        e["flags"].update(t["flags"])
        if t["behind"]:
            e["behind"].update(t["behind"])
        if len(e["samples"]) < 3 and t["text"] not in [s[0] for s in e["samples"]]:
            e["samples"].append((t["text"][:28], t["sel"]))

rows = []
for e in pairs.values():
    fgrgb, bgrgb = C.hex_to_rgb(e["fg"]), C.hex_to_rgb(e["bg"])
    ratio = C.contrast(fgrgb, bgrgb)
    lc = C.apca(fgrgb, bgrgb)
    large = e["fs"] >= 24 or (e["fs"] >= 18.66 and e["fw"] >= 700)
    need = 3.0 if large else 4.5
    rows.append({
        "fg": e["fg"], "bg": e["bg"], "fg_tok": "/".join(rev.get(e["fg"], [])) or "-", "bg_tok": "/".join(rev.get(e["bg"], [])) or "-",
        "ratio": round(ratio, 2), "lc": round(lc, 1), "fs": e["fs"], "fw": e["fw"], "large": large, "need": need,
        "pass": ratio >= need, "kind": e["kind"], "disabled": e["disabled"], "n": e["n"], "pages": sorted(e["pages"]), "vps": sorted(e["vps"]),
        "regions": sorted(e["regions"]), "samples": e["samples"], "flags": sorted(e["flags"]), "behind": sorted(e["behind"]), "fam": e["fam"],
        "apca_min": C.apca_min_lc(e["fs"], e["fw"]),
    })
rows.sort(key=lambda r: r["ratio"] / r["need"])

# ---------------------------------------------------------------- non text: borders / svg / graphics / focus / decos
nt = []
for r in runs:
    c = r["collected"]
    for b in c["borders"]:
        for adj, label in ((b["outside"], "outside"), (b["inside"], "inside")):
            nt.append({"kind": "border", "page": r["page"], "vp": r["vp"], "sel": b["sel"], "region": b["region"], "color": b["color"], "adj": adj, "adjwhich": label,
                       "ratio": round(C.contrast_hex(b["color"], adj), 2), "w": b["w"], "h": b["h"], "bw": b["width"], "style": b["style"]})
    for s in c["svg"]:
        if "stroke" in s:
            nt.append({"kind": "svg-stroke", "page": r["page"], "vp": r["vp"], "sel": s["sel"], "region": s["region"], "color": s["stroke"], "adj": s["bg"], "adjwhich": "bg",
                       "ratio": round(C.contrast_hex(s["stroke"], s["bg"]), 2), "sw": s["sw"], "op": s.get("strokeOp"), "raw": s.get("strokeRaw"), "dash": s["dash"], "svg": s["svg"]})
        if "fill" in s:
            nt.append({"kind": "svg-fill", "page": r["page"], "vp": r["vp"], "sel": s["sel"], "region": s["region"], "color": s["fill"], "adj": s["bg"], "adjwhich": "bg",
                       "ratio": round(C.contrast_hex(s["fill"], s["bg"]), 2), "op": s.get("fillOp"), "raw": s.get("fillRaw"), "svg": s["svg"]})
    for g in c["graphics"]:
        nt.append({"kind": "graphic", "page": r["page"], "vp": r["vp"], "sel": g["sel"], "region": g["region"], "color": g["color"], "adj": g["outside"], "adjwhich": "outside",
                   "ratio": round(C.contrast_hex(g["color"], g["outside"]), 2), "w": g["w"], "h": g["h"]})
    for f in r.get("focus", []):
        if f["outline"]:
            col = f["outline"].split()[2]
            nt.append({"kind": "focus-ring", "page": r["page"], "vp": r["vp"], "sel": f["sel"] + " '" + f["text"] + "'", "region": "-", "color": col, "adj": f["outside"], "adjwhich": "outside",
                       "ratio": round(C.contrast_hex(col, f["outside"]), 2)})
        if f.get("chipOutline"):
            col = f["chipOutline"].split()[2]
            nt.append({"kind": "focus-ring", "page": r["page"], "vp": r["vp"], "sel": "chip wrapper", "region": "-", "color": col, "adj": f["outside"], "adjwhich": "outside",
                       "ratio": round(C.contrast_hex(col, f["outside"]), 2)})
    for d in c["decos"]:
        nt.append({"kind": "underline", "page": r["page"], "vp": r["vp"], "sel": d["sel"] + " '" + d["text"] + "'", "region": d["region"], "color": d["color"], "adj": d["bg"], "adjwhich": "bg",
                   "ratio": round(C.contrast_hex(d["color"], d["bg"]), 2), "style": d["style"]})

# de-duplicate non-text by (kind, color, adj, adjwhich, sel-class)
nt_u = {}
for x in nt:
    k = (x["kind"], x["color"], x["adj"], x["adjwhich"], x["sel"].split("'")[0].strip(), x.get("sw"), x.get("op"))
    if k not in nt_u:
        nt_u[k] = dict(x, n=0, pages=set())
    nt_u[k]["n"] += 1
    nt_u[k]["pages"].add(x["page"])
nt_rows = sorted(nt_u.values(), key=lambda x: x["ratio"])
for x in nt_rows:
    x["pages"] = sorted(x["pages"])

# hover / active / focus-visible states (desktop only)
states = []
for r in runs:
    for label, rec in (r.get("states") or {}).items():
        rest = rec.get("rest")
        for st in ("rest", "hover", "active", "focus-visible"):
            s = rec.get(st)
            if not s or "fg" not in s:
                continue
            states.append({"page": r["page"], "target": label, "state": st, "fg": s["fg"], "bg": s["bg"], "border": s["border"], "outside": s["outside"],
                           "ratio_text": round(C.contrast_hex(s["fg"], s["bg"]), 2), "ratio_border_outside": round(C.contrast_hex(s["border"], s["outside"]), 2),
                           "ratio_border_inside": round(C.contrast_hex(s["border"], s["bg"]), 2), "deco": s["deco"], "outline": s["outline"], "shadow": s["shadow"], "filter": s["filter"], "text": s["text"]})
st_u = {}
for s in states:
    st_u[(s["target"], s["state"], s["fg"], s["bg"], s["border"])] = s

# ---------------------------------------------------------------- token matrix
text_toks = ["fg", "fg-hot", "fg-press", "muted", "sun", "earth", "horizon", "ok", "critical", "caution", "ev-model", "control-line", "control-line-hover", "line-strong", "line", "on-fg", "on-caution", "scene-terrain"]
surf_toks = ["bg", "panel", "panel-raised", "hover", "plate", "terrain-fill", "fg", "caution"]
matrix = {}
for a in text_toks:
    if a not in TOK:
        continue
    matrix[a] = {}
    for b in surf_toks:
        if b not in TOK:
            continue
        matrix[a][b] = {"ratio": round(C.contrast_hex(TOK[a], TOK[b]), 2), "lc": round(C.apca_hex(TOK[a], TOK[b]), 1)}

out = {"theme": theme, "files": [os.path.basename(f) for f in files], "tokens": TOK, "text_rows": rows, "nontext_rows": nt_rows, "states": list(st_u.values()), "matrix": matrix}
json.dump(out, open(f"{ROOT}/data/contrast-{theme}.json", "w"), indent=1)

# ---------------------------------------------------------------- markdown summary
L = []
nfail = [r for r in rows if not r["pass"] and not r["disabled"]]
L.append(f"# Contrast table ({theme}) - {len(rows)} distinct text/background/size pairs from {sum(r['n'] for r in rows)} text nodes; {len(nfail)} fail WCAG 2.x AA\n")
L.append("| ratio | need | APCA Lc | fg (token) | bg (token) | px/wt | n | pages | samples |")
L.append("|---|---|---|---|---|---|---|---|---|")
for r in rows[:60]:
    L.append(f"| {r['ratio']:.2f} {'FAIL' if not r['pass'] else 'ok'} | {r['need']} | {r['lc']} | {r['fg']} ({r['fg_tok']}) | {r['bg']} ({r['bg_tok']}) | {r['fs']:g}/{r['fw']} {r['kind'][:4]}{' dis' if r['disabled'] else ''}{' BEHIND:' + ','.join(r['behind']) if r['behind'] else ''}{' FLAGS:' + ','.join(r['flags']) if r['flags'] else ''} | {r['n']} | {','.join(r['pages'])} | {'; '.join(s[0] for s in r['samples'])} |")
L.append("\n## Non-text (3:1) - worst 45\n")
L.append("| ratio | kind | colour | adjacent | where | sel | n |")
L.append("|---|---|---|---|---|---|---|")
for x in nt_rows[:45]:
    L.append(f"| {x['ratio']:.2f} | {x['kind']} | {x['color']} | {x['adj']} ({x['adjwhich']}) | {','.join(x['pages'])} | {x['sel'][:50]} {x.get('raw','') or ''} sw={x.get('sw','')} op={x.get('op','')} | {x['n']} |")
open(f"{ROOT}/data/contrast-{theme}.md", "w").write("\n".join(L))
print("\n".join(L[:80]))
print("...\nfails:", len(nfail), "of", len(rows))
