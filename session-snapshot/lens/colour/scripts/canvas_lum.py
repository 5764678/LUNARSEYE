"""Step 5: luminance distribution of the 3D canvases (globe, terrain) + dim-display simulation + shadow-lift prototype.
python3 -I canvas_lum.py
"""
import json
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/colour")
import colorlib as C  # noqa: E402

ROOT = "/tmp/claude-0/s/394161030896/scratchpad/lens/colour"
S = "/tmp/claude-0/s/394161030896/scratchpad"

IMAGES = {
    "terrain-live-default (Connecting ridge, HUD hidden)": f"{ROOT}/shots/dark-desktop-terrain-terrainview-nohud.png",
    "globe-live-default (Connecting ridge, HUD hidden)": f"{ROOT}/shots/dark-desktop-overview-globe-nohud.png",
    "terrain S/before crop (HUD present)": f"{S}/before/terrain-crop-terrainView.png",
    "globe S/before crop (HUD present)": f"{S}/before/overview-crop-globe.png",
}


def load(p):
    return np.asarray(Image.open(p).convert("RGB"), dtype=float)


def lin(img):
    return C.srgb_to_lin(img)


def Y_of(img):
    l = lin(img)
    return 0.2126729 * l[..., 0] + 0.7151522 * l[..., 1] + 0.0721750 * l[..., 2]


def Lstar(Y):
    eps, kappa = 216 / 24389, 24389 / 27
    return np.where(Y > eps, 116 * np.cbrt(Y) - 16, kappa * Y)


def stats(img, mask=None):
    Y = Y_of(img)
    Ls = Lstar(Y)
    if mask is not None:
        Y, Ls = Y[mask], Ls[mask]
    else:
        Y, Ls = Y.ravel(), Ls.ravel()
    v = np.max(img, axis=-1)[mask] if mask is not None else np.max(img, axis=-1).ravel()
    return {
        "n": int(Y.size),
        "pct_Lstar_lt10": round(100 * float(np.mean(Ls < 10)), 1),
        "pct_Y_lt_3pct": round(100 * float(np.mean(Y < 0.03)), 1),
        "pct_Y_lt_1pct": round(100 * float(np.mean(Y < 0.01)), 1),
        "pct_srgb_max_lt10": round(100 * float(np.mean(v < 10)), 1),
        "median_Lstar": round(float(np.median(Ls)), 2),
        "p5_p25_p75_p95_Lstar": [round(float(x), 2) for x in np.percentile(Ls, [5, 25, 75, 95])],
        "mean_Lstar": round(float(np.mean(Ls)), 2),
    }


def sim_display(img, brightness=0.55, veil_Y=0.007):
    """Dim display: emitted luminance scales with the backlight (brightness) and a veil of reflected room light (veil_Y,
    relative to full white at 100 % brightness = a matte laptop panel in a ~300 lux room) adds to every pixel."""
    Y = lin(img) * brightness + veil_Y
    return lin_to_srgb(np.clip(Y, 0, 1))


def lin_to_srgb(Y):
    return C.lin_to_srgb(Y)


def lift(img, g):
    """Screen-space tone curve on the encoded values (a crude stand-in for a lighting change)."""
    return 255.0 * np.power(np.clip(img / 255.0, 0, 1), g)


report = {}
for name, p in IMAGES.items():
    img = load(p)
    h, w, _ = img.shape
    rep = {"file": p, "size": [w, h]}
    mask = None
    if "HUD present" in name:
        # mask the HUD/overlay area (top-left 45 % x 30 % and top-right toggle) crudely
        mask = np.ones((h, w), bool)
        mask[: int(h * 0.36), : int(w * 0.48)] = False
        mask[: int(h * 0.12), int(w * 0.78):] = False
    rep["as_rendered"] = stats(img, mask)
    # sim: 55 % brightness + veil
    sim = sim_display(img, 0.55, 0.007)
    rep["display_55pct_veil0.7pct"] = stats(sim, mask)
    sim60 = sim_display(img, 0.60, 0.004)
    rep["display_60pct_veil0.4pct"] = stats(sim60, mask)
    # background plate sample = darkest percentile
    Y = Y_of(img)
    rep["plate_Y"] = round(float(np.percentile(Y, 0.5)), 5)
    rep["plate_srgb_min"] = [int(x) for x in img.reshape(-1, 3)[np.argmin(Y.ravel())]]
    # lit vs shadowed: lit = Y >= 3 %, shadow = Y < 1 % ; ratio of the two medians in Lstar
    Ls = Lstar(Y)
    lit = Ls > 30
    sh = Ls < 10
    rep["lit_share_pct"] = round(100 * float(lit.mean()), 1)
    rep["shadow_share_pct"] = round(100 * float(sh.mean()), 1)
    if lit.any() and sh.any():
        rep["median_Lstar_lit"] = round(float(np.median(Ls[lit])), 1)
        rep["median_Lstar_shadow"] = round(float(np.median(Ls[sh])), 2)
        rep["shadow_pixel_Lstar_std"] = round(float(np.std(Ls[sh])), 2)
    # dE between median shadow colour and the plate (CIE76 in L*a*b*) as "does the eye see the ground edge?"
    # local structure inside the shadow set: gradient magnitude of L* (JND ~ 1 L*)
    gy, gx = np.gradient(Ls)
    gm = np.hypot(gx, gy)
    rep["pct_shadow_pixels_with_local_gradient_ge_0.5Lstar_per_px"] = round(100 * float(np.mean(gm[sh] >= 0.5)), 1) if sh.any() else None
    # after the 55 % display sim: how many shadow pixels differ from the plate by >= 2 L* (visible)?
    Lsim = Lstar(Y_of(sim))
    plate_L_sim = float(np.percentile(Lsim, 0.5))
    rep["sim55_plate_Lstar"] = round(plate_L_sim, 2)
    rep["sim55_pct_pixels_within_2Lstar_of_plate"] = round(100 * float(np.mean(np.abs(Lsim - plate_L_sim) < 2)), 1)
    rep["pct_pixels_within_2Lstar_of_plate_as_rendered"] = round(100 * float(np.mean(np.abs(Ls - float(np.percentile(Ls, 0.5))) < 2)), 1)
    # gamma lifts
    for g in (0.75, 0.6, 0.5):
        lf = lift(img, g)
        rep[f"gamma_lift_{g}"] = stats(lf, mask)
        rep[f"gamma_lift_{g}_then_display55"] = stats(sim_display(lf, 0.55, 0.007), mask)
    report[name] = rep
    # visual strip: as rendered | display 55 % | gamma 0.6 lift | gamma 0.6 + display 55 %
    def tile(a):
        return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    strip = Image.new("RGB", (w * 2 + 6, h * 2 + 6), (40, 40, 40))
    strip.paste(tile(img), (0, 0))
    strip.paste(tile(sim), (w + 6, 0))
    strip.paste(tile(lift(img, 0.6)), (0, h + 6))
    strip.paste(tile(sim_display(lift(img, 0.6), 0.55, 0.007)), (w + 6, h + 6))
    key = "terrain" if "terrain" in name else "globe"
    tag = "live" if "live" in name else "before"
    sc = 1200 / strip.width
    strip.resize((1200, int(strip.height * sc)), Image.LANCZOS).save(f"{ROOT}/shots/lum-{key}-{tag}-grid.png")

json.dump(report, open(f"{ROOT}/data/canvas-luminance.json", "w"), indent=1)
for k, v in report.items():
    print("==", k, v["size"])
    for kk in ("as_rendered", "display_55pct_veil0.7pct", "gamma_lift_0.6", "gamma_lift_0.6_then_display55"):
        print("  ", kk, v[kk])
    for kk in ("plate_srgb_min", "lit_share_pct", "shadow_share_pct", "median_Lstar_lit", "median_Lstar_shadow", "shadow_pixel_Lstar_std", "pct_shadow_pixels_with_local_gradient_ge_0.5Lstar_per_px", "sim55_plate_Lstar", "sim55_pct_pixels_within_2Lstar_of_plate", "pct_pixels_within_2Lstar_of_plate_as_rendered"):
        print("  ", kk, v.get(kk))
