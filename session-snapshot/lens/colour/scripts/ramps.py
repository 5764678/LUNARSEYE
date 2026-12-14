"""Step 6: two sequential ramps for the dark theme (#05070a), validated by dL*, CIEDE2000 (normal + 4 CVD types), contrast vs plate/panel,
and distance to the 7 semantic hues.
  RAMP-SUN  : fraction of time in sunlight, dark -> Sun gold (single hue family, top step == --sun exactly)
  RAMP-HEIGHT: elevation / height, cividis-like (cool slate -> warm sand) with chroma capped so no step reads as Earth blue or Sun gold
python3 -I ramps.py
"""
import json
import math
import sys

import numpy as np

sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/colour")
import colorlib as C  # noqa: E402

ROOT = "/tmp/claude-0/s/394161030896/scratchpad/lens/colour"
SEM = {"sun": "#ffd166", "earth": "#6cc3ff", "horizon": "#b08968", "ok": "#46d19f", "critical": "#f0695d", "caution": "#ff9a52", "model": "#b9a3ff"}
KINDS = ["normal", "protanopia", "deuteranopia", "tritanopia", "achromatopsia"]
PLATE, BG, PANEL = "#020305", "#05070a", "#0b0f14"


def oklab_to_lin(L, a, b):
    l_ = L + 0.3963377774 * a + 0.2158037573 * b
    m_ = L - 0.1055613458 * a - 0.0638541728 * b
    s_ = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = l_ ** 3, m_ ** 3, s_ ** 3
    return np.array([+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                     -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                     -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s])


def in_gamut(L, Cc, h):
    lin = oklab_to_lin(L, Cc * math.cos(math.radians(h)), Cc * math.sin(math.radians(h)))
    return bool(np.all(lin >= -1e-4) and np.all(lin <= 1 + 1e-4))


def lstar(hexc):
    return C.lstar_from_lum(C.rel_lum(C.hex_to_rgb(hexc)))


def solve(Lstar_t, Cc, h):
    """Find the OKLab lightness that gives CIE L* = Lstar_t at the requested hue; reduce chroma until in gamut."""
    c = Cc
    for _ in range(60):
        lo, hi = 0.0, 1.0
        for _ in range(40):
            mid = (lo + hi) / 2
            hx = C.oklch_to_hex(mid, c, h)
            if lstar(hx) < Lstar_t:
                lo = mid
            else:
                hi = mid
        if in_gamut((lo + hi) / 2, c, h):
            return C.oklch_to_hex((lo + hi) / 2, c, h), c
        c *= 0.96
    return C.oklch_to_hex((lo + hi) / 2, c, h), c


def oklch_of(hexc):
    lab = C.srgb_to_oklab(np.array(C.hex_to_rgb(hexc), float))
    return float(lab[0]), float(math.hypot(lab[1], lab[2])), float(math.degrees(math.atan2(lab[2], lab[1])) % 360)


def validate(name, hexes):
    res = {"name": name, "hex": hexes, "Lstar": [round(lstar(h), 1) for h in hexes]}
    res["dLstar_steps"] = [round(res["Lstar"][i + 1] - res["Lstar"][i], 1) for i in range(len(hexes) - 1)]
    res["wcag_vs_plate"] = [round(C.contrast_hex(h, PLATE), 2) for h in hexes]
    res["wcag_vs_panel"] = [round(C.contrast_hex(h, PANEL), 2) for h in hexes]
    labs = {k: [C.srgb_to_lab(C.simulate_cvd(np.array(C.hex_to_rgb(h), float), k)) for h in hexes] for k in KINDS}
    res["adjacent_dE00"] = {k: [round(C.deltaE2000(labs[k][i], labs[k][i + 1]), 1) for i in range(len(hexes) - 1)] for k in KINDS}
    res["min_adjacent_dE00"] = {k: min(v) for k, v in res["adjacent_dE00"].items()}
    # monotone lightness under every vision type?
    res["monotone_Lstar_under"] = {k: bool(all(labs[k][i + 1][0] > labs[k][i][0] for i in range(len(hexes) - 1))) for k in KINDS}
    # distance to semantic hues (normal vision and the worst CVD)
    d = {}
    for sn, sh in SEM.items():
        per = {}
        for k in KINDS:
            sl = C.srgb_to_lab(C.simulate_cvd(np.array(C.hex_to_rgb(sh), float), k))
            per[k] = min(C.deltaE2000(labs[k][i], sl) for i in range(len(hexes)))
        d[sn] = {"min_over_steps_normal": round(per["normal"], 1), "min_over_steps_any_cvd": round(min(per.values()), 1)}
    res["nearest_semantic_dE00"] = d
    return res


# ---------------------------------------------------------------- RAMP-SUN (fraction of time in sunlight)
N = 9
gL, gC, gh = oklch_of("#ffd166")
Ls = np.linspace(17.0, lstar("#ffd166"), N)
sun = []
for i, L in enumerate(Ls):
    t = i / (N - 1)
    if i == N - 1:
        sun.append("#ffd166")
        continue
    h = 100.0 - 12.0 * t  # start a little greener than gold (keeps dark steps away from terrain brown), land on gold's hue
    c = 0.03 + (gC - 0.03) * t ** 1.15
    hx, _ = solve(L, c, h)
    sun.append(hx)
print("gold OKLCH", round(gL, 3), round(gC, 3), round(gh, 1))

# ---------------------------------------------------------------- RAMP-HEIGHT (cividis-like, chroma-capped)
M = 9
Lh = np.linspace(21.0, 91.0, M)
height = []
for i, L in enumerate(Lh):
    t = i / (M - 1)
    s = 2 * t - 1
    if s < 0:
        h, c = 252.0, 0.062 * (abs(s) ** 0.85)
    else:
        h, c = 98.0, 0.062 * (abs(s) ** 0.85)
    hx, _ = solve(L, max(c, 0.004), h)
    height.append(hx)

R = {"RAMP_SUN": validate("fraction of time in sunlight (0..100 %)", sun), "RAMP_HEIGHT": validate("elevation / height (low..high)", height)}
# reference: matplotlib cividis anchor colours as published (for a like-for-like check of lightness range)
json.dump(R, open(f"{ROOT}/data/ramps.json", "w"), indent=1)
for k, v in R.items():
    print("\n==", k, v["name"])
    print(" hex   ", v["hex"])
    print(" L*    ", v["Lstar"])
    print(" dL*   ", v["dLstar_steps"])
    print(" vs plate WCAG", v["wcag_vs_plate"])
    print(" min adjacent dE00:", v["min_adjacent_dE00"])
    print(" adjacent dE00 (normal):", v["adjacent_dE00"]["normal"])
    print(" L* monotone under:", v["monotone_Lstar_under"])
    print(" nearest semantic hue dE00 (normal / any CVD):", {s: (x["min_over_steps_normal"], x["min_over_steps_any_cvd"]) for s, x in v["nearest_semantic_dE00"].items()})

# CSS
css = ["/* Sequential ramps (dark theme). RAMP-SUN: fraction of time with the Sun above the skyline, 0 -> 100 % in 9 steps; step 8 == --sun. */"]
for i, h in enumerate(sun):
    css.append(f"  --ramp-sun-{i}: {h};")
css.append("/* RAMP-HEIGHT: height above the 1737.4 km reference sphere, low -> high in 9 steps (chroma capped at 0.062 OKLCH: never reads as Earth blue or Sun gold). */")
for i, h in enumerate(height):
    css.append(f"  --ramp-height-{i}: {h};")
open(f"{ROOT}/data/ramps.css", "w").write("\n".join(css) + "\n")
print("\n" + "\n".join(css))
print("\nCSS gradients:")
print("linear-gradient(to right, " + ", ".join(sun) + ")")
print("linear-gradient(to right, " + ", ".join(height) + ")")
