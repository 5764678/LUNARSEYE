#!/usr/bin/env python3
"""INFO lens: visual-weight ranking of the blocks above the fold (1440x900 CSS px, screenshots at DPR 2).
Two proxies per block: (1) share of emitted light (sum of linear luminance), (2) share of centre-surround contrast
energy (difference of Gaussians on luminance, sigma 2 and 16 CSS px) - an intensity-channel saliency a la Itti-Koch.
Neither is eye tracking: they say where the pixels are loud, not where people look."""
import json, sys
import numpy as np
from PIL import Image

B = "/tmp/claude-0/s/394161030896/scratchpad/before/"
OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/info/"


def srgb_to_lin(a):
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def gauss(img, sigma):
    r = int(3 * sigma + 1)
    x = np.arange(-r, r + 1)
    k = np.exp(-(x ** 2) / (2 * sigma ** 2)); k /= k.sum()
    pad = np.pad(img, ((r, r), (r, r)), mode="edge")
    tmp = np.zeros_like(pad)
    for i, w in enumerate(k):
        tmp += w * np.roll(pad, i - r, axis=1)
    out = np.zeros_like(pad)
    for i, w in enumerate(k):
        out += w * np.roll(tmp, i - r, axis=0)
    return out[r:-r, r:-r]


def analyse(png, blocks, tag):
    im = Image.open(B + png).convert("RGB")
    W, H = im.size
    im4 = im.resize((W // 4, H // 4), Image.LANCZOS)   # 1 px = 2 CSS px
    a = np.asarray(im4, dtype=np.float64)
    lin = srgb_to_lin(a)
    Y = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
    S = np.abs(gauss(Y, 1.0) - gauss(Y, 8.0))
    tot_light, tot_s = Y.sum(), S.sum()
    rows = []
    for name, (x, y, w, h) in blocks.items():
        x0, y0, x1, y1 = [int(round(v / 2)) for v in (x, y, x + w, y + h)]
        x1, y1 = min(x1, Y.shape[1]), min(y1, Y.shape[0])
        area = (x1 - x0) * (y1 - y0)
        rows.append(dict(block=name, area_pct=round(100 * area / (Y.shape[0] * Y.shape[1]), 1),
                         light_pct=round(100 * Y[y0:y1, x0:x1].sum() / tot_light, 1),
                         contrast_pct=round(100 * S[y0:y1, x0:x1].sum() / tot_s, 1)))
    # heat map for visual check
    hm = (255 * np.clip(S / np.percentile(S, 99.5), 0, 1)).astype(np.uint8)
    Image.fromarray(hm).resize((W // 2, H // 2)).save(OUT + f"saliency-{tag}.png")
    return rows


PAGES = {
    "overview": ("overview-desktop-fold.png", {
        "nav": (0, 0, 1440, 44), "site list (sidebar)": (0, 44, 288, 856), "intro + 3 buttons": (288, 44, 1152, 126),
        "globe + HUD": (288, 170, 752, 549), "summary tables": (1040, 170, 400, 549),
        "time controls": (288, 719, 1152, 56), "lanes (1.3 of 4)": (288, 775, 1152, 125)}),
    "illumination": ("illumination-desktop-fold.png", {
        "nav": (0, 0, 1440, 44), "site list (sidebar)": (0, 44, 288, 856), "page title": (288, 44, 1152, 50),
        "sky chart": (288, 95, 1152, 365), "legend + caption": (288, 460, 1152, 55),
        "time controls": (288, 515, 1152, 55), "Sunlight / Earth tables": (288, 583, 1152, 317)}),
    "terrain": ("terrain-desktop-fold.png", {
        "nav": (0, 0, 1440, 44), "site list (sidebar)": (0, 44, 288, 856), "3D scene (+HUD, +toggle)": (288, 44, 1152, 518),
        "time controls": (288, 562, 1152, 60), "terrain table": (288, 625, 576, 275), "assumptions form": (864, 625, 576, 275)}),
    "compare": ("compare-desktop-fold.png", {
        "nav": (0, 0, 1440, 44), "title + window switch": (0, 44, 1440, 94), "mission questions": (0, 138, 1440, 305),
        "sites chips": (0, 457, 1440, 187), "recommendation": (0, 657, 1440, 243)}),
    "data": ("data-desktop-fold.png", {
        "nav": (0, 0, 1440, 44), "title": (0, 44, 1440, 52), "dataset card 1": (0, 96, 1440, 172),
        "dataset card 2": (0, 281, 1440, 173), "dataset card 3": (0, 468, 1440, 154), "dataset card 4": (0, 635, 1440, 173)}),
}
res = {}
for page, (png, blocks) in PAGES.items():
    rows = analyse(png, blocks, page)
    res[page] = rows
    print(f"\n== {page}  ({png})")
    print(f"{'block':28s} {'area%':>6s} {'light%':>7s} {'contrast%':>10s}")
    for r in sorted(rows, key=lambda r: -r["contrast_pct"]):
        print(f"{r['block']:28s} {r['area_pct']:6.1f} {r['light_pct']:7.1f} {r['contrast_pct']:10.1f}")
json.dump(res, open(OUT + "saliency.json", "w"), indent=1)
