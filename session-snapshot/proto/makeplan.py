#!/usr/bin/env python3
"""makeplan.py — writes PLAN.md (human-readable plan) from out/<unit>/notes.json.  usage: makeplan.py OUTFILE [units...]"""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
ORDER = ["globe", "terrain", "sky", "timeline", "summary", "compare", "data", "brand"]
out = sys.argv[1]
units = sys.argv[2:] or ORDER
def lst(items, fmt="- {}"):
    return "\n".join(fmt.format(i) for i in items)
parts = []
parts.append("""# LUNARSEYE — picture & infographic improvement plan

**Status: plan only.** No application code was changed. Every planned picture in this folder is a mock-up rendered from the app's real data
(LOLA terrain, computed Sun/Earth geometry, the saved API responses). Illustrative parts are labelled on the pictures.

* `00-overview.png` — the whole plan on one page: now → planned 2D → planned 3D for every picture.
* `01-planned-2D.png`, `02-planned-3D.png` — all planned 2D / 3D pictures, larger, with numbered notes.
* `unit-NN-<name>.png` — one detailed board per picture (what is wrong today, what changes, how to build it).
* `pictures/<name>/after-2d.png`, `after-3d.png` — the individual full-resolution mock-ups.

Colour is data in this product (gold = sunlight, blue = Earth in view, brown = terrain, green/red/orange only for limits and assumptions, purple = model).
The plan keeps that rule, keeps the evidence tags (OBS / DERIVED / MODEL / CALC / ASSUMED / PLACEHOLDER) on every number, and adds six rules every picture follows:
a plain-words headline computed from the data; labels on the picture instead of a legend; a "how to read this" box; trust tags on numbers; one colour = one meaning; 2D to read and 3D to explore, carrying the same numbers.
""")
for k, u in enumerate(units, 1):
    p = os.path.join(here, "out", u, "notes.json")
    if not os.path.exists(p):
        parts.append(f"## {k}. {u}\n\n_(not built)_\n"); continue
    n = json.load(open(p))
    impl = n.get("implementation", {}) or {}
    s = [f"## {k}. {n.get('title', u)}", "", f"*{n.get('one_line', '')}*", ""]
    if n.get("problems_in_current"):
        s += ["**What is hard to read today**", lst(n["problems_in_current"]), ""]
    for key, label in (("improvements_2d", "Planned — 2D"), ("improvements_3d", "Planned — 3D")):
        items = n.get(key) or []
        if items:
            s += [f"**{label}**"] + [f"{i.get('n', j+1)}. **{i.get('title', '')}** — {i.get('text', '')}" for j, i in enumerate(items)] + [""]
    if n.get("data_used"):
        s += ["**Real data behind it**", lst(n["data_used"]), ""]
    if n.get("honesty"):
        s += ["**Honest labels**", lst(n["honesty"]), ""]
    if impl:
        s += ["**How to build it**",
              f"- Effort: {impl.get('effort', '?')}",
              "- Files to change: " + (", ".join(f"`{f}`" for f in impl.get("files_to_change", [])) or "—"),
              "- New components: " + (", ".join(impl.get("new_components", [])) or "—"),
              "- New data needed: " + (", ".join(impl.get("new_data_needed", [])) or "none"),
              "- Risks: " + ("; ".join(impl.get("risks", [])) or "—"), ""]
    parts.append("\n".join(s))
open(out, "w").write("\n".join(parts))
print("wrote", out)
