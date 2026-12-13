"""Step 5b: prototype the terrain lighting on the REAL scene grid (data/scene-384.json, 384x384, 653 m) and
reproduce the shadow-floor numbers measured on the live screenshot, then evaluate fixes by numbers.

Pipeline mirrors the deployed scene (apps/web/src/viewport/terrain-scene.tsx):
  MeshStandardMaterial(color=#9a958d, roughness 1, metalness 0) + AmbientLight(0.09) + DirectionalLight(3.2, shadows)
  R3F Canvas default tone mapping = ACESFilmic (exposure 1) -> sRGB OETF.
three.js (r187, no legacy lights): radiance = albedo/pi * (I_ambient + sum I_dir * max(N.L,0) * lit)
"""
import json
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, "/tmp/claude-0/s/394161030896/scratchpad/lens/colour")
import colorlib as C  # noqa: E402

ROOT = "/tmp/claude-0/s/394161030896/scratchpad/lens/colour"
S = "/tmp/claude-0/s/394161030896/scratchpad"
d = json.load(open(f"{S}/data/scene-384.json"))
n = d["grid_size"]
H = np.array(d["heights_m"], float).reshape(n, n)
dx = d["vertex_spacing_m"]
R = d["reference_radius_m"]
ALB = C.srgb_to_lin(np.array(C.hex_to_rgb("#9a958d"), float))  # linear albedo (0.323, 0.300, 0.266)
ALB_Y = float(ALB @ np.array([0.2126729, 0.7151522, 0.0721750]))

gy, gx = np.gradient(H, dx)
nx, ny, nz = -gx, +gy, np.ones_like(H)  # row index grows downward (= -y), so dH/dy_up = -gy -> -dH/dy_up = +gy
nn = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
nx, ny, nz = nx / nn, ny / nn, nz / nn


def sun_vec(az, el):
    a, e = np.radians(az), np.radians(el)
    return np.array([np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)])


def ndotl(v):
    return np.clip(nx * v[0] + ny * v[1] + nz * v[2], 0, None)


def cast_shadow(az, el, K=230):
    """Ray-march along the Sun azimuth in the map plane; a cell is shadowed if any cell within K steps rises above the
    ray (flat-plane ray + spherical drop d^2/2R of the target terrain)."""
    a = np.radians(az)
    sx, sy = np.sin(a), np.cos(a)  # columns +x, rows -y
    shadow = np.zeros_like(H, bool)
    t = np.tan(np.radians(el))
    for k in range(1, K + 1):
        ox, oy = int(round(k * sx)), int(round(-k * sy))
        if ox == 0 and oy == 0:
            continue
        dist = k * dx
        r0, r1 = max(0, -oy), min(n, n - oy)
        c0, c1 = max(0, -ox), min(n, n - ox)
        if r1 <= r0 or c1 <= c0:
            break
        src = H[r0 + oy:r1 + oy, c0 + ox:c1 + ox] - dist ** 2 / (2 * R)
        here = H[r0:r1, c0:c1] + dist * t
        shadow[r0:r1, c0:c1] |= src > here
    return shadow


def aces(rgb_lin, exposure=1.0):
    x = rgb_lin * exposure / 0.6
    M1 = np.array([[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]])
    M2 = np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]])
    v = x @ M1.T
    a = v * (v + 0.0245786) - 0.000090537
    b = v * (0.983729 * v + 0.4329510) + 0.238081
    return np.clip((a / b) @ M2.T, 0, 1)


def neutral(rgb_lin):
    """Khronos PBR Neutral tone mapper (three.NeutralToneMapping), start_compression 0.8-0.04, desaturation 0.15."""
    startC, desat = 0.8 - 0.04, 0.15
    x = np.min(rgb_lin, axis=-1, keepdims=True)
    offset = np.where(x < 0.08, x - 6.25 * x * x, 0.04)
    c = rgb_lin - offset
    peak = np.max(c, axis=-1, keepdims=True)
    d_ = 1 - startC
    newPeak = 1 - d_ * d_ / (np.maximum(peak, startC) + d_ - startC)
    scaled = c * newPeak / np.maximum(peak, 1e-9)
    g = 1 - 1 / (desat * (peak - newPeak) + 1)
    mixed = scaled * (1 - g) + newPeak * g
    return np.clip(np.where(peak < startC, c, mixed), 0, 1)


def render(ambient, dirs, tone, az_sun=None, el_sun=1.42, sun_I=3.2, with_cast=True, exposure=1.0):
    """dirs = list of (az, el, intensity, casts_shadow)"""
    E = np.full(H.shape, ambient)
    for (az, el, I, casts) in dirs:
        v = sun_vec(az, el)
        sh = cast_shadow(az, el) if (casts and with_cast) else np.zeros_like(H, bool)
        E = E + I * ndotl(v) * (~sh)
    rad = (E[..., None] * ALB) / np.pi
    if tone == "aces":
        out = aces(rad, exposure)
    elif tone == "neutral":
        out = neutral(rad * exposure)
    else:  # NoToneMapping / LinearToneMapping: out = clamp(rad * exposure)
        out = np.clip(rad * exposure, 0, 1)
    return C.lin_to_srgb(out)  # 0..255 sRGB


def Ls_of(srgb):
    l = C.srgb_to_lin(srgb)
    Y = 0.2126729 * l[..., 0] + 0.7151522 * l[..., 1] + 0.0721750 * l[..., 2]
    eps, kappa = 216 / 24389, 24389 / 27
    return np.where(Y > eps, 116 * np.cbrt(Y) - 16, kappa * Y), Y


def metrics(srgb, plate="#020305"):
    Ls, Y = Ls_of(srgb)
    plL = float(Ls_of(np.array(C.hex_to_rgb(plate), float))[0])
    shadow = Ls < 10
    gy2, gx2 = np.gradient(Ls)
    return {
        "pct_Lstar_lt10": round(100 * float(np.mean(Ls < 10)), 1),
        "pct_Y_lt_3pct": round(100 * float(np.mean(Y < 0.03)), 1),
        "median_Lstar": round(float(np.median(Ls)), 1),
        "p5_Lstar": round(float(np.percentile(Ls, 5)), 1),
        "p95_Lstar": round(float(np.percentile(Ls, 95)), 1),
        "iqr_Lstar": round(float(np.percentile(Ls, 75) - np.percentile(Ls, 25)), 1),
        "dLstar_median_vs_plate": round(float(np.median(Ls)) - plL, 1),
        "floor_srgb_p5": int(round(float(np.percentile(srgb.max(axis=-1), 5)))),
        "pct_cells_within_2Lstar_of_plate": round(100 * float(np.mean(np.abs(Ls - plL) < 2)), 1),
    }


# ---------- (1) reproduce the live numbers: current model, Sun el 1.42 deg, 8 azimuths
results = {}
az_list = [0, 45, 90, 135, 180, 225, 270, 315]
cur = [render(0.09, [(az, 1.42, 3.2, True)], "aces") for az in az_list]
m_cur = [metrics(x) for x in cur]
results["A_current_ACES_amb0.09 (8 azimuths)"] = {
    "pct_Lstar_lt10_range": [min(m["pct_Lstar_lt10"] for m in m_cur), max(m["pct_Lstar_lt10"] for m in m_cur)],
    "mean_pct_Lstar_lt10": round(float(np.mean([m["pct_Lstar_lt10"] for m in m_cur])), 1),
    "median_Lstar_mean": round(float(np.mean([m["median_Lstar"] for m in m_cur])), 1),
    "floor_srgb_p5": m_cur[0]["floor_srgb_p5"],
    "shadow_share_cast_mean_pct": round(100 * float(np.mean([cast_shadow(az, 1.42).mean() for az in az_list])), 1),
}
# analytic floor of the deployed model: ambient only on a flat cell
fl = aces((ALB * 0.09 / np.pi)[None, :])[0]
results["analytic_floor_deployed"] = {"radiance_Y": round(ALB_Y * 0.09 / np.pi, 5), "ACES_srgb": [round(float(v)) for v in C.lin_to_srgb(fl)], "Lstar": round(float(Ls_of(C.lin_to_srgb(fl))[0]), 2)}

# ---------- (2) candidate fixes at the same Sun (mean over the 8 azimuths)
def mean_over_az(fn):
    ms = [metrics(fn(az)) for az in az_list]
    keys = ms[0].keys()
    return {k: round(float(np.mean([m[k] for m in ms])), 1) for k in keys}


cands = {
    "A  current: ACES, exposure 1, ambient 0.09": lambda az: render(0.09, [(az, 1.42, 3.2, True)], "aces"),
    "B  Khronos Neutral tone map, ambient 0.09 (NOT recommended: its toe is darker than ACES)": lambda az: render(0.09, [(az, 1.42, 3.2, True)], "neutral"),
    "C  NoToneMapping, exposure 1, ambient 0.09": lambda az: render(0.09, [(az, 1.42, 3.2, True)], "none"),
    "D  ACES kept, exposure 3.0, ambient 0.09 (one-line change)": lambda az: render(0.09, [(az, 1.42, 3.2, True)], "aces", exposure=3.0),
    "E  Linear (no filmic), exposure 2.0, ambient 0.11": lambda az: render(0.11, [(az, 1.42, 3.2, True)], "none", exposure=2.0),
    "F  = E + fill lamp I 0.9 @ 30deg opposite the Sun (no shadow)": lambda az: render(0.11, [(az, 1.42, 3.2, True), ((az + 180) % 360, 30, 0.9, False)], "none", exposure=2.0),
    "G  'Relief light' hillshade: lamp az 315 el 40 I 3.0, ambient 0.12, linear exp 2.0, no cast shadow": lambda az: render(0.12, [(315, 40, 3.0, False)], "none", exposure=2.0),
}
for k, fn in cands.items():
    results[k] = mean_over_az(fn)

json.dump(results, open(f"{ROOT}/data/terrain-lighting-proto.json", "w"), indent=1)
for k, v in results.items():
    print(k, v)

# ---------- (3) contact sheet at Sun az 40 deg
keys = list(cands.keys())
pick = [keys[0], keys[2], keys[3], keys[4], keys[5], keys[6]]
sheet = Image.new("RGB", (n * 3 + 8, n * 3 + 8), (60, 60, 60))
for i, k in enumerate(pick):
    sheet.paste(Image.fromarray(np.clip(cands[k](40), 0, 255).astype(np.uint8)), ((i % 3) * (n + 4), (i // 3) * (n + 4)))
# bottom row: the proposals again, dimmed to a 55 % display with a 0.7 % veil (E, F, G)
for j, k in enumerate([keys[4], keys[5], keys[6]]):
    dim = C.lin_to_srgb(np.clip(C.srgb_to_lin(np.clip(cands[k](40), 0, 255)) * 0.55 + 0.007, 0, 1))
    sheet.paste(Image.fromarray(dim.astype(np.uint8)), (j * (n + 4), 2 * (n + 4)))
sheet.save(f"{ROOT}/shots/terrain-lighting-proto-sheet.png")
print("sheet: row1 = A current | C NoTone | D ACES exp3 ; row2 = E linear exp2 | F +fill lamp | G relief light ; row3 = E,F,G at 55% display + veil")
