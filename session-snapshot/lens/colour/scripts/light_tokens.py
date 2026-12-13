"""Step 7: derive + validate the LIGHT theme ("Keynote white") for EVERY colour token in tokens.css.
Writes  light/light-tokens.css  (:root[data-theme="light"], whole page light, 3D plate light)
        light/light-tokens-dark3d.css (same + dark 'stage' for WebGL canvases + dark scope so HUD text stays readable)
        light/light-tokens.json  (every token, computed ratios for every relevant pair, ramps)
python3 -I light_tokens.py
"""
import itertools
import json
import math
import sys

import numpy as np

sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/colour")
import colorlib as C  # noqa: E402

ROOT = "/tmp/claude-0/s/394161030896/scratchpad/lens/colour"
DARK = {  # tokens.css (verified at runtime in the inventory)
    "bg": "#05070a", "panel": "#0b0f14", "panel-raised": "#10151c", "hover": "#161d27", "plate": "#020305", "fg": "#e6eaef", "muted": "#8d97a6", "fg-hot": "#f4f7fa",
    "fg-press": "#c3cbd6", "on-fg": "#05070a", "line": "#1c232d", "line-strong": "#2a3441", "control-line": "#667180", "control-line-hover": "#8d97a6", "focus": "#e6eaef",
    "sun": "#ffd166", "earth": "#6cc3ff", "horizon": "#b08968", "terrain-fill": "#2b2622", "ok": "#46d19f", "critical": "#f0695d", "caution": "#ff9a52", "on-caution": "#1a0e05",
    "ev-model": "#b9a3ff", "scene-terrain": "#9a958d",
}
BG, PANEL, RAISED, HOVER, PLATE = "#ffffff", "#f5f5f7", "#ffffff", "#e8e8ed", "#ffffff"
SURF = {"bg": BG, "panel": PANEL, "panel-raised": RAISED, "hover": HOVER, "plate": PLATE}


def oklch_of(hexc):
    lab = C.srgb_to_oklab(np.array(C.hex_to_rgb(hexc), float))
    return float(lab[0]), float(math.hypot(lab[1], lab[2])), float(math.degrees(math.atan2(lab[2], lab[1])) % 360)


def lin_of(L, c, h):
    a, b = c * math.cos(math.radians(h)), c * math.sin(math.radians(h))
    l_ = L + 0.3963377774 * a + 0.2158037573 * b
    m_ = L - 0.1055613458 * a - 0.0638541728 * b
    s_ = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = l_ ** 3, m_ ** 3, s_ ** 3
    return np.array([+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s])


def ok_gamut(L, c, h):
    x = lin_of(L, c, h)
    return bool(np.all(x >= -1e-4) and np.all(x <= 1 + 1e-4))


def darken(hexc, min_ratio, worst_bg, dh=0.0, cscale=1.0):
    """keep hue(+dh) and chroma(*cscale); lower OKLab L until contrast vs worst_bg >= min_ratio (chroma reduced if out of gamut)."""
    L0, c0, h0 = oklch_of(hexc)
    h = h0 + dh
    c = c0 * cscale
    lo, hi = 0.15, L0  # search lightness downward from the dark-theme lightness
    best = None
    for _ in range(50):
        mid = (lo + hi) / 2
        cc = c
        while not ok_gamut(mid, cc, h) and cc > 0.004:
            cc *= 0.97
        hx = C.oklch_to_hex(mid, cc, h)
        if C.contrast_hex(hx, worst_bg) >= min_ratio:
            best = hx
            lo = mid  # can go lighter and still pass
        else:
            hi = mid
    return best or hx


HUES = ["sun", "earth", "horizon", "ok", "critical", "caution", "ev-model"]
MINTEXT = 4.65  # vs #f5f5f7 (the harder of white and panel) => >= 4.5 on every surface incl. hover #e8e8ed? (checked below)
base = {k: darken(DARK[k], MINTEXT, HOVER) for k in HUES}  # use HOVER (#e8e8ed) as the worst case so text passes on every light surface


def pair_min(colors, kinds=("normal", "protanopia", "deuteranopia", "tritanopia")):
    out = {}
    names = list(colors)
    labs = {k: {n: C.srgb_to_lab(C.simulate_cvd(np.array(C.hex_to_rgb(colors[n]), float), k)) for n in names} for k in kinds}
    for a, b in itertools.combinations(names, 2):
        out[(a, b)] = {k: C.deltaE2000(labs[k][a], labs[k][b]) for k in kinds}
    return out


# CVD-aware search: every hue gets a free (lightness margin, hue offset, chroma scale); maximise the soft-min of the pair distances
# over normal/protan/deutan/tritan. Lightness is bounded below by the 4.5:1 text rule, so this is the only freedom there is.
RANGE = {"sun": (-6, 4, .9, 1.3, 4.55, 5.6), "earth": (-6, 6, .9, 1.3, 4.55, 5.6), "horizon": (-6, 6, .9, 1.4, 4.55, 5.6), "ok": (-6, 10, .9, 1.3, 4.55, 5.6),
         "critical": (-6, 6, .9, 1.3, 4.55, 5.6), "caution": (-8, 6, .9, 1.3, 4.55, 5.6), "ev-model": (-6, 6, .9, 1.3, 4.55, 5.6)}
KINDS = ("normal", "protanopia", "deuteranopia", "tritanopia")
def build(params):
    return {k: darken(DARK[k], m, HOVER, dh, cs) for k, (dh, cs, m) in params.items()}
def softmin(cols):
    pm = pair_min(cols, kinds=KINDS)
    d = np.array([min(v.values()) for v in pm.values()])
    return -2.0 * math.log(np.sum(np.exp(-d / 2.0))), float(d.min())
rng = np.random.default_rng(11)
params = {k: (0.0, 1.0, 4.65) for k in HUES}
cur = build(params)
best_sc, best_min = softmin(cur)
base_sc, base_min = best_sc, best_min
for it in range(1400):
    k = HUES[int(rng.integers(len(HUES)))]
    lo_dh, hi_dh, lo_c, hi_c, lo_m, hi_m = RANGE[k]
    dh0, cs0, m0 = params[k]
    step = 1.0 if it < 600 else 0.35
    dh = float(np.clip(dh0 + rng.normal(0, 3.5 * step), lo_dh, hi_dh))
    cs = float(np.clip(cs0 + rng.normal(0, 0.12 * step), lo_c, hi_c))
    m = float(np.clip(m0 + rng.normal(0, 0.5 * step), lo_m, hi_m))
    cand_p = dict(params); cand_p[k] = (dh, cs, m)
    cand = dict(cur); cand[k] = darken(DARK[k], m, HOVER, dh, cs)
    sc, mn = softmin(cand)
    if sc > best_sc:
        params, cur, best_sc, best_min = cand_p, cand, sc, mn
LIGHT_HUES = cur
dark_pairs = pair_min({k: DARK[k] for k in HUES})
print("search: soft-min", round(base_sc, 2), "->", round(best_sc, 2), "; worst pair/vision dE00", round(base_min, 1), "->", round(best_min, 1))
print("params (dh deg, chroma x, contrast margin):", {k: tuple(round(x, 2) for x in v) for k, v in params.items()})


def _tint(hexc, a, over):
    return C.rgb_to_hex(C.composite((*C.hex_to_rgb(hexc), a), C.hex_to_rgb(over)))
WORST_BGS = [BG, PANEL, HOVER, _tint(LIGHT_HUES["ok"], 0.10, PANEL), _tint(LIGHT_HUES["critical"], 0.09, PANEL)]
def pick_muted(start="#6e6e73"):
    L0, c0, h0 = oklch_of(start)
    lo, hi = 0.30, L0
    best = None
    for _ in range(40):
        mid = (lo + hi) / 2
        hx = C.oklch_to_hex(mid, c0, h0)
        if min(C.contrast_hex(hx, b) for b in WORST_BGS) >= 4.52:
            best = hx; lo = mid
        else:
            hi = mid
    return best
MUTED = pick_muted()
print("muted: brief #6e6e73 ->", MUTED, "; ratios on", {b: round(C.contrast_hex(MUTED, b), 2) for b in WORST_BGS}, " | #6e6e73 ratios", {b: round(C.contrast_hex('#6e6e73', b), 2) for b in WORST_BGS})

L = {  # every colour token of tokens.css
    "bg": BG, "panel": PANEL, "panel-raised": RAISED, "hover": HOVER, "plate": PLATE,
    "hud": "rgb(255 255 255 / 0.82)", "scrim": "rgb(29 29 31 / 0.32)",
    "fg": "#1d1d1f", "muted": MUTED, "fg-hot": "#000000", "fg-press": "#48484a", "on-fg": "#ffffff",
    "line": "rgb(0 0 0 / 0.06)", "line-strong": "rgb(0 0 0 / 0.12)", "control-line": "#7d7d82", "control-line-hover": "#4b4b50", "focus": "#1d1d1f",
    **{k: LIGHT_HUES[k] for k in HUES if k != "ev-model"},
    "terrain-fill": "#e9e1d7", "on-caution": "#ffffff",
    "ev-model": LIGHT_HUES["ev-model"],
    "scene-terrain": "#9a958d",
    "site-marker": "#48484a", "site-marker-selected": "#000000", "site-halo": "#ffffff",
}
# rgba tokens -> flat colours for pair maths (composite over the surface they sit on)
def flat(tok, over=PANEL):
    v = L[tok]
    if v.startswith("rgb("):
        nums = [float(x) for x in v[4:-1].replace("/", " ").split()]
        return C.rgb_to_hex(C.composite((*nums[:3], nums[3]), C.hex_to_rgb(over)))
    return v


report = {"tokens": L, "pairs": {}}
tests = []
def t(name, fg, bg, need, kind):
    r = C.contrast_hex(fg, bg)
    tests.append({"pair": name, "fg": fg, "bg": bg, "ratio": round(r, 2), "need": need, "kind": kind, "pass": r >= need, "apca": round(C.apca_hex(fg, bg), 1)})

for sn, sh in SURF.items():
    for tk in ("fg", "muted", "fg-press"):
        t(f"{tk} text on {sn}", L[tk], sh, 4.5, "text")
    for hk in HUES:
        t(f"{hk} text on {sn}", L[hk], sh, 4.5, "text")
        t(f"{hk} mark on {sn}", L[hk], sh, 3.0, "mark")
    t(f"control-line on {sn}", L["control-line"], sh, 3.0, "ui-boundary")
    t(f"control-line-hover on {sn}", L["control-line-hover"], sh, 3.0, "ui-boundary")
    t(f"focus ring on {sn}", L["focus"], sh, 3.0, "ui-boundary")
t("on-fg on fg (primary button)", L["on-fg"], L["fg"], 4.5, "text")
t("on-fg on fg-hot (hover)", L["on-fg"], L["fg-hot"], 4.5, "text")
t("on-fg on fg-press (active)", L["on-fg"], L["fg-press"], 4.5, "text")
t("on-caution on caution (PLACEHOLDER chip)", L["on-caution"], L["caution"], 4.5, "text")
tint_ok = C.rgb_to_hex(C.composite((*C.hex_to_rgb(L["ok"]), 0.10), C.hex_to_rgb(PANEL)))
tint_cr = C.rgb_to_hex(C.composite((*C.hex_to_rgb(L["critical"]), 0.09), C.hex_to_rgb(PANEL)))
for nm, bgc in (("best cell tint (ok 10 %)", tint_ok), ("worst cell tint (critical 9 %)", tint_cr)):
    t(f"fg on {nm}", L["fg"], bgc, 4.5, "text")
    t(f"muted on {nm}", L["muted"], bgc, 4.5, "text")
t("ok mark on best tint", L["ok"], tint_ok, 3.0, "mark")
t("critical mark on worst tint", L["critical"], tint_cr, 3.0, "mark")
for hk in ("horizon",):
    t("horizon stroke on terrain-fill", L["horizon"], L["terrain-fill"], 3.0, "mark")
t("sun mark on terrain-fill", L["sun"], L["terrain-fill"], 3.0, "mark")
t("terrain-fill vs plate (ground area)", L["terrain-fill"], L["plate"], 1.15, "decorative")
t("chip DERIVED (fg-press) on panel", L["fg-press"], PANEL, 4.5, "text")
t("hairline line-strong over panel (decorative)", flat("line-strong"), PANEL, 1.1, "decorative")
report["tests"] = tests
fails = [x for x in tests if not x["pass"]]
print(f"{len(tests)} pairs tested, {len(fails)} fail")
for x in fails:
    print("  FAIL", x)

# CVD comparison dark vs light for the 7 hues
lp = pair_min({k: L[k] for k in HUES})
rows = []
for (a, b), v in lp.items():
    d = dark_pairs[(a, b)]
    rows.append({"pair": f"{a}|{b}", "light": {k: round(x, 1) for k, x in v.items()}, "dark": {k: round(x, 1) for k, x in d.items()}})
report["pair_distance_dark_vs_light"] = rows
worse = [r for r in rows if min(r["light"].values()) + 3 < min(r["dark"].values())]
print("\nhue pairs noticeably CLOSER in the light set (min dE00 over normal/protan/deutan/tritan, light+3 < dark):")
for r in worse:
    print("  ", r["pair"], "light", r["light"], "dark", r["dark"])
print("\nlight hue set:", {k: L[k] for k in HUES}, " ratios vs #f5f5f7:", {k: round(C.contrast_hex(L[k], PANEL), 2) for k in HUES}, " vs #fff:", {k: round(C.contrast_hex(L[k], BG), 2) for k in HUES})
print("min over warm pairs normal-vision dE00:", {f"{a}|{b}": round(v['normal'], 1) for (a, b), v in lp.items() if a in ('sun', 'caution', 'horizon', 'critical') and b in ('sun', 'caution', 'horizon', 'critical')})

# ---------------------------------------------------------------- ramps for the light theme (lightness inverted: more = darker/denser)
def lstar(h):
    return C.lstar_from_lum(C.rel_lum(C.hex_to_rgb(h)))


def solve(Lt, c, h):
    cc = c
    for _ in range(60):
        lo, hi = 0.0, 1.0
        for _ in range(40):
            mid = (lo + hi) / 2
            if lstar(C.oklch_to_hex(mid, cc, h)) < Lt:
                lo = mid
            else:
                hi = mid
        if ok_gamut((lo + hi) / 2, cc, h):
            return C.oklch_to_hex((lo + hi) / 2, cc, h)
        cc *= 0.96
    return C.oklch_to_hex((lo + hi) / 2, cc, h)


gL, gC, gh = oklch_of(LIGHT_HUES["sun"])
Ls = np.linspace(95.0, lstar(LIGHT_HUES["sun"]), 9)
ramp_sun_l = []
for i, Lv in enumerate(Ls):
    tt = i / 8
    ramp_sun_l.append(LIGHT_HUES["sun"] if i == 8 else solve(Lv, 0.025 + (gC - 0.025) * tt ** 1.1, 95 - (95 - gh) * tt))
Lh = np.linspace(94.0, 24.0, 9)
ramp_h_l = []
for i, Lv in enumerate(Lh):
    tt = i / 8
    s = 2 * tt - 1
    h, c = (98.0, 0.055 * abs(s) ** 0.85) if s < 0 else (252.0, 0.055 * abs(s) ** 0.85)
    ramp_h_l.append(solve(Lv, max(c, 0.004), h))
report["ramps_light"] = {"ramp_sun": ramp_sun_l, "ramp_height": ramp_h_l,
                         "sun_dLstar": [round(lstar(ramp_sun_l[i]) - lstar(ramp_sun_l[i + 1]), 1) for i in range(8)],
                         "height_dLstar": [round(lstar(ramp_h_l[i]) - lstar(ramp_h_l[i + 1]), 1) for i in range(8)],
                         "sun_first_vs_white": round(C.contrast_hex(ramp_sun_l[0], BG), 2), "height_first_vs_white": round(C.contrast_hex(ramp_h_l[0], BG), 2)}
def ramp_dist(r):
    out = {}
    for kd in ("normal", "protanopia", "deuteranopia", "tritanopia"):
        labs = [C.srgb_to_lab(C.simulate_cvd(np.array(C.hex_to_rgb(h), float), kd)) for h in r]
        out[kd] = round(min(C.deltaE2000(labs[i], labs[i + 1]) for i in range(len(r) - 1)), 1)
    return out
report["ramps_light"]["sun_min_adjacent_dE00"] = ramp_dist(ramp_sun_l)
report["ramps_light"]["height_min_adjacent_dE00"] = ramp_dist(ramp_h_l)
for kk in ("sun_dLstar", "height_dLstar"):
    report["ramps_light"][kk] = [float(x) for x in report["ramps_light"][kk]]
print("\nlight ramps:", report["ramps_light"])

# ---------------------------------------------------------------- write CSS
order = ["bg", "panel", "panel-raised", "hover", "plate", "hud", "scrim", "fg", "muted", "fg-hot", "fg-press", "on-fg", "line", "line-strong", "control-line", "control-line-hover", "focus",
         "sun", "earth", "horizon", "terrain-fill", "ok", "critical", "caution", "on-caution", "ev-model", "scene-terrain", "site-marker", "site-marker-selected", "site-halo"]
def css_block(selector, toks, header):
    lines = [header, selector + " {", "  color-scheme: light;"]
    for k in order:
        if k in toks:
            lines.append(f"  --{k}: {toks[k]};")
    lines += ["  --ev-observation: var(--fg);", "  --ev-derived_product: var(--fg-press);", "  --ev-calculation: var(--muted);", "  --ev-assumption: var(--caution);", "  --ev-placeholder: var(--caution);", "}"]
    return "\n".join(lines)


hdr = "/* LUNARSEYE light theme ('Keynote white'). Every token of tokens.css is redefined; data hues keep their hue, lightness is lowered until the text pair is >= 4.5:1 on #e8e8ed (hover, the hardest light surface) and therefore on every light surface; marks need only 3:1. Validated by light_tokens.py (see light-tokens.json). */"
open(f"{ROOT}/light/light-tokens.css", "w").write(css_block(':root[data-theme="light"]', L, hdr) + "\n")

# dark-stage variant: canvases + HUD keep the dark tokens; chart plates stay light via explicit rules
L2 = dict(L)
L2["plate"] = DARK["plate"]  # global --plate is what WebGL reads (cssColor) -> canvas clear colour stays near-black
L2["site-marker"], L2["site-marker-selected"], L2["site-halo"] = "#c3cbd6", "#f4f7fa", "#020305"
css2 = css_block(':root[data-theme="light"]', L2, hdr + "\n/* variant B: 3D stage stays dark (WebGL reads --plate), HUD/scene tools re-scope the dark tokens, 2D chart plates are re-declared light below. */")
dark_scope = ["  --hud: rgb(8 11 15 / 0.88);", "  --fg: #e6eaef;", "  --muted: #8d97a6;", "  --fg-press: #c3cbd6;", "  --fg-hot: #f4f7fa;", "  --on-fg: #05070a;", "  --line: #1c232d;", "  --line-strong: #2a3441;", "  --control-line: #667180;",
              "  --control-line-hover: #8d97a6;", "  --focus: #e6eaef;", "  --panel: #0b0f14;", "  --panel-raised: #10151c;", "  --hover: #161d27;", "  --ev-observation: var(--fg);", "  --ev-derived_product: var(--fg-press);", "  --ev-calculation: var(--muted);",
              "  --sun: #ffd166;", "  --earth: #6cc3ff;", "  --horizon: #b08968;", "  --ok: #46d19f;", "  --critical: #f0695d;", "  --caution: #ff9a52;", "  --on-caution: #1a0e05;", "  --ev-model: #b9a3ff;", "  --ev-assumption: var(--caution);", "  --ev-placeholder: var(--caution);", "  color-scheme: dark;"]
css2 += "\n:root[data-theme=\"light\"] .globe,\n:root[data-theme=\"light\"] .terrain-view {\n" + "\n".join(dark_scope) + "\n}\n"
css2 += "/* chart plates are light again (they read --plate, which variant B keeps dark for WebGL) */\n:root[data-theme=\"light\"] .sky-chart { background: #ffffff; }\n:root[data-theme=\"light\"] .disk-view .sky { fill: #ffffff; }\n:root[data-theme=\"light\"] .sky-now { stroke: #ffffff; }\n"
open(f"{ROOT}/light/light-tokens-dark3d.css", "w").write(css2)
json.dump(report, open(f"{ROOT}/light/light-tokens.json", "w"), indent=1)
print("\n" + open(f"{ROOT}/light/light-tokens.css").read())
