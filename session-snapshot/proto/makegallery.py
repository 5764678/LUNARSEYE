#!/usr/bin/env python3
"""makegallery.py OUTDIR [units...] — builds a static gallery page (index.html + img/*.jpg) from out/<unit>/notes.json and the PNGs."""
import json, os, sys, shutil, html
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
SCR = os.path.dirname(here)
ORDER = ["globe", "terrain", "sky", "timeline", "summary", "compare", "data", "brand"]
outdir = sys.argv[1]
units = sys.argv[2:] or ORDER
img = os.path.join(outdir, "img"); os.makedirs(img, exist_ok=True)

def jpg(src, name, maxw=2200, q=86):
    if not src or not os.path.exists(src): return None
    im = Image.open(src).convert("RGB")
    if im.width > maxw: im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    p = os.path.join(img, name + ".jpg"); im.save(p, "JPEG", quality=q, optimize=True, progressive=True)
    return {"src": "img/" + name + ".jpg", "w": im.width, "h": im.height}

def before_path(b):
    return os.path.join(SCR, "before", b[len("/before/"):]) if b.startswith("/before/") else b

data = []
for u in units:
    d = os.path.join(here, "out", u)
    try: n = json.load(open(os.path.join(d, "notes.json")))
    except Exception: continue
    befores = [before_path(b) for b in n.get("before", [])]
    entry = {
        "id": u, "title": n.get("title", u), "one": n.get("one_line", ""), "problems": n.get("problems_in_current", []),
        "now": [jpg(b, f"{u}-now{i+1}", 1600) for i, b in enumerate(befores[:2])],
        "d2": jpg(os.path.join(d, "after-2d.png"), f"{u}-2d"), "d3": jpg(os.path.join(d, "after-3d.png"), f"{u}-3d"),
        "phone": jpg(os.path.join(d, "extra-phone.png"), f"{u}-phone", 900),
        "i2": n.get("improvements_2d", []), "i3": n.get("improvements_3d", []),
        "data": n.get("data_used", []), "honesty": n.get("honesty", []), "impl": n.get("implementation", {}),
    }
    entry["now"] = [x for x in entry["now"] if x]
    data.append(entry)
boards = {}
for k, f in (("overview", "00-overview"), ("p2d", "01-planned-2D"), ("p3d", "02-planned-3D")):
    boards[k] = jpg(os.path.join(here, "out", "boards", f + ".png"), "board-" + k, 3000, 84)

page = open(os.path.join(here, "gallery-template.html")).read()
page = page.replace("/*__DATA__*/null", json.dumps({"units": data, "boards": boards}, ensure_ascii=False))
open(os.path.join(outdir, "index.html"), "w").write(page)
print("gallery:", len(data), "units ->", outdir)
