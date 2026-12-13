"""Colour maths for the LUNARSEYE colour lens. Pure Python + numpy, no external colour packages.

Contents
  - sRGB <-> linear, WCAG 2.x relative luminance and contrast ratio
  - APCA (SAPC 0.0.98G-4g constants, W3 "APCA-W3" reference form) Lc
  - CIELAB / CIEDE2000 (Sharma, Wu, Dalal 2005)
  - Machado, Oliveira, Fernandes (2009) CVD matrices, severity 1.0, applied in LINEAR RGB
  - alpha compositing helpers
"""
from __future__ import annotations

import math
import re
from typing import Iterable, Sequence

import numpy as np

# ------------------------------------------------------------------ parsing / basic conversions

def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def rgb_to_hex(rgb: Sequence[float]) -> str:
    r, g, b = (int(round(max(0, min(255, v)))) for v in rgb[:3])
    return f"#{r:02x}{g:02x}{b:02x}"


_num = r"[-+]?\d*\.?\d+(?:e[-+]?\d+)?"


def parse_css_color(s: str) -> tuple[float, float, float, float]:
    """Return (r, g, b, a) with rgb in 0..255 (float) and a in 0..1.
    Understands #hex, rgb()/rgba() (comma or space syntax) and color(srgb r g b / a)."""
    s = s.strip().lower()
    if s in ("transparent", ""):
        return 0.0, 0.0, 0.0, 0.0
    if s.startswith("#"):
        r, g, b = hex_to_rgb(s)
        return float(r), float(g), float(b), 1.0
    m = re.match(r"rgba?\(\s*(%s)[\s,]+(%s)[\s,]+(%s)(?:\s*[,/]\s*(%s)(%%?))?\s*\)" % (_num, _num, _num, _num), s)
    if m:
        r, g, b = float(m.group(1)), float(m.group(2)), float(m.group(3))
        a = 1.0
        if m.group(4) is not None:
            a = float(m.group(4))
            if m.group(5) == "%":
                a /= 100.0
        return r, g, b, a
    m = re.match(r"color\(\s*srgb\s+(%s)\s+(%s)\s+(%s)(?:\s*/\s*(%s)(%%?))?\s*\)" % (_num, _num, _num, _num), s)
    if m:
        r, g, b = (float(m.group(i)) * 255.0 for i in (1, 2, 3))
        a = 1.0
        if m.group(4) is not None:
            a = float(m.group(4))
            if m.group(5) == "%":
                a /= 100.0
        return r, g, b, a
    raise ValueError(f"cannot parse colour {s!r}")


def srgb_to_lin(c: np.ndarray | float) -> np.ndarray | float:
    c = np.asarray(c, dtype=float) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin_to_srgb(c: np.ndarray | float) -> np.ndarray | float:
    c = np.clip(np.asarray(c, dtype=float), 0.0, 1.0)
    return 255.0 * np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def composite(fg: Sequence[float], bg: Sequence[float]) -> tuple[float, float, float]:
    """Composite fg (r,g,b,a) over an OPAQUE bg (r,g,b[,a]) in gamma-encoded sRGB, like a browser."""
    a = fg[3] if len(fg) > 3 else 1.0
    return tuple(fg[i] * a + bg[i] * (1 - a) for i in range(3))  # type: ignore[return-value]


# ------------------------------------------------------------------ WCAG 2.x

def rel_lum(rgb: Sequence[float]) -> float:
    lin = srgb_to_lin(np.asarray(rgb[:3], dtype=float))
    return float(0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2])


def contrast(c1: Sequence[float], c2: Sequence[float]) -> float:
    l1, l2 = rel_lum(c1), rel_lum(c2)
    if l1 < l2:
        l1, l2 = l2, l1
    return (l1 + 0.05) / (l2 + 0.05)


def contrast_hex(a: str, b: str) -> float:
    return contrast(hex_to_rgb(a), hex_to_rgb(b))


# ------------------------------------------------------------------ APCA (0.0.98G-4g)

def _apca_y(rgb: Sequence[float]) -> float:
    r, g, b = (max(0.0, min(255.0, float(v))) / 255.0 for v in rgb[:3])
    return 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.0721750 * b ** 2.4


def apca(text_rgb: Sequence[float], bg_rgb: Sequence[float]) -> float:
    """APCA Lc (signed: positive = dark text on light bg, negative = light text on dark bg)."""
    txt_y, bg_y = _apca_y(text_rgb), _apca_y(bg_rgb)
    blk_thrs, blk_clmp = 0.022, 1.414
    if txt_y <= blk_thrs:
        txt_y += (blk_thrs - txt_y) ** blk_clmp
    if bg_y <= blk_thrs:
        bg_y += (blk_thrs - bg_y) ** blk_clmp
    if abs(bg_y - txt_y) < 0.0005:
        return 0.0
    if bg_y > txt_y:  # dark on light
        sapc = (bg_y ** 0.56 - txt_y ** 0.57) * 1.14
        out = 0.0 if sapc < 0.1 else sapc - 0.027
    else:  # light on dark
        sapc = (bg_y ** 0.65 - txt_y ** 0.62) * 1.14
        out = 0.0 if sapc > -0.1 else sapc + 0.027
    return out * 100.0


def apca_hex(text: str, bg: str) -> float:
    return apca(hex_to_rgb(text), hex_to_rgb(bg))


def apca_min_lc(font_px: float, weight: int) -> float:
    """Very rough APCA 'Bronze' simple lookup (bodycopy / UI): the minimum |Lc| for a size/weight.
    Source: APCA font-size/weight lookup summary (Myndex), simplified to the cells that matter here.
    Returns the |Lc| at which text of that size+weight is acceptable for FLUENT reading text.
    Large / bold relaxations follow the published table: 400 wt: 12px->90(!), 14px->75, 16px->60, 18px->~55, 24px->~45, 36px->~35.
    """
    # (px, weight400_Lc, weight700_Lc)
    table = [
        (11, 100, 90), (12, 90, 80), (13, 82, 75), (14, 75, 68), (15, 68, 63), (16, 60, 55), (18, 55, 50),
        (21, 50, 46), (24, 45, 42), (28, 42, 39), (32, 40, 36), (36, 36, 34), (48, 33, 30),
    ]
    w = 700 if weight >= 600 else 400
    # step lookup: choose the first row whose px <= font_px, from the largest
    best = table[0]
    for row in table:
        if font_px >= row[0]:
            best = row
    return best[2] if w == 700 else best[1]


# ------------------------------------------------------------------ CIELAB / CIEDE2000

_D65 = np.array([0.95047, 1.0, 1.08883])
_M_RGB2XYZ = np.array([
    [0.4124564, 0.3575761, 0.1804375],
    [0.2126729, 0.7151522, 0.0721750],
    [0.0193339, 0.1191920, 0.9503041],
])


def lin_to_xyz(lin: np.ndarray) -> np.ndarray:
    return lin @ _M_RGB2XYZ.T


def xyz_to_lab(xyz: np.ndarray) -> np.ndarray:
    t = xyz / _D65
    eps, kappa = 216 / 24389, 24389 / 27
    f = np.where(t > eps, np.cbrt(t), (kappa * t + 16) / 116)
    L = 116 * f[..., 1] - 16
    a = 500 * (f[..., 0] - f[..., 1])
    b = 200 * (f[..., 1] - f[..., 2])
    return np.stack([L, a, b], axis=-1)


def srgb_to_lab(rgb: Sequence[float] | np.ndarray) -> np.ndarray:
    lin = srgb_to_lin(np.asarray(rgb, dtype=float)[..., :3])
    return xyz_to_lab(lin_to_xyz(lin))


def hex_to_lab(h: str) -> np.ndarray:
    return srgb_to_lab(np.array(hex_to_rgb(h), dtype=float))


def lstar_from_lum(y: float) -> float:
    eps, kappa = 216 / 24389, 24389 / 27
    return 116 * np.cbrt(y) - 16 if y > eps else kappa * y


def deltaE2000(lab1: Sequence[float], lab2: Sequence[float]) -> float:
    """CIEDE2000 (Sharma et al. 2005), kL=kC=kH=1."""
    L1, a1, b1 = (float(v) for v in lab1)
    L2, a2, b2 = (float(v) for v in lab2)
    C1 = math.hypot(a1, b1)
    C2 = math.hypot(a2, b2)
    Cbar = (C1 + C2) / 2
    G = 0.5 * (1 - math.sqrt(Cbar ** 7 / (Cbar ** 7 + 25 ** 7)))
    a1p, a2p = (1 + G) * a1, (1 + G) * a2
    C1p, C2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360 if (b1 or a1p) else 0.0
    h2p = math.degrees(math.atan2(b2, a2p)) % 360 if (b2 or a2p) else 0.0
    dLp = L2 - L1
    dCp = C2p - C1p
    if C1p * C2p == 0:
        dhp = 0.0
    else:
        d = h2p - h1p
        if d > 180:
            d -= 360
        elif d < -180:
            d += 360
        dhp = d
    dHp = 2 * math.sqrt(C1p * C2p) * math.sin(math.radians(dhp / 2))
    Lbp = (L1 + L2) / 2
    Cbp = (C1p + C2p) / 2
    if C1p * C2p == 0:
        hbp = h1p + h2p
    else:
        s = h1p + h2p
        if abs(h1p - h2p) <= 180:
            hbp = s / 2
        elif s < 360:
            hbp = (s + 360) / 2
        else:
            hbp = (s - 360) / 2
    T = (1 - 0.17 * math.cos(math.radians(hbp - 30)) + 0.24 * math.cos(math.radians(2 * hbp))
         + 0.32 * math.cos(math.radians(3 * hbp + 6)) - 0.20 * math.cos(math.radians(4 * hbp - 63)))
    dtheta = 30 * math.exp(-(((hbp - 275) / 25) ** 2))
    Rc = 2 * math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7))
    Sl = 1 + (0.015 * (Lbp - 50) ** 2) / math.sqrt(20 + (Lbp - 50) ** 2)
    Sc = 1 + 0.045 * Cbp
    Sh = 1 + 0.015 * Cbp * T
    Rt = -math.sin(math.radians(2 * dtheta)) * Rc
    return math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh))


def de00_hex(a: str, b: str) -> float:
    return deltaE2000(hex_to_lab(a), hex_to_lab(b))


# ------------------------------------------------------------------ CVD (Machado 2009, severity 1.0, linear RGB)

CVD_MATRICES = {
    "protanopia": np.array([
        [0.152286, 1.052583, -0.204868],
        [0.114503, 0.786281, 0.099216],
        [-0.003882, -0.048116, 1.051998],
    ]),
    "deuteranopia": np.array([
        [0.367322, 0.860646, -0.227968],
        [0.280085, 0.672501, 0.047413],
        [-0.011820, 0.042940, 0.968881],
    ]),
    "tritanopia": np.array([
        [1.255528, -0.076749, -0.178779],
        [-0.078411, 0.930809, 0.147602],
        [0.004733, 0.691367, 0.303900],
    ]),
}
CVD_KINDS = ["protanopia", "deuteranopia", "tritanopia", "achromatopsia"]


def simulate_cvd(rgb: np.ndarray, kind: str) -> np.ndarray:
    """rgb: (...,3) gamma-encoded 0..255 floats. Returns same shape, 0..255 floats.
    protan/deutan/tritan: Machado 2009 severity 1.0 in linear RGB.
    achromatopsia: linear-light luminance (Rec.709 weights) replicated to grey (rod-monochromat approximation)."""
    rgb = np.asarray(rgb, dtype=float)
    lin = srgb_to_lin(rgb[..., :3])
    if kind == "achromatopsia":
        y = lin @ np.array([0.2126729, 0.7151522, 0.0721750])
        out = np.stack([y, y, y], axis=-1)
    elif kind == "normal":
        return rgb[..., :3]
    else:
        out = lin @ CVD_MATRICES[kind].T
    return lin_to_srgb(out)


def simulate_hex(h: str, kind: str) -> str:
    return rgb_to_hex(simulate_cvd(np.array(hex_to_rgb(h), dtype=float), kind))


def pair_table(colors: dict[str, str], kinds: Iterable[str] = ("normal", *CVD_KINDS)) -> dict:
    """CIEDE2000 for all pairs of colors under each vision type. Returns {kind: {(a,b): dE}}."""
    names = list(colors)
    labs = {k: {n: srgb_to_lab(simulate_cvd(np.array(hex_to_rgb(colors[n]), dtype=float), k)) for n in names} for k in kinds}
    out: dict = {}
    for k in kinds:
        out[k] = {}
        for i in range(len(names)):
            for j in range(i + 1, len(names)):
                out[k][(names[i], names[j])] = deltaE2000(labs[k][names[i]], labs[k][names[j]])
    return out


# ------------------------------------------------------------------ OKLab (for ramp design)

def srgb_to_oklab(rgb: Sequence[float]) -> np.ndarray:
    r, g, b = srgb_to_lin(np.asarray(rgb[:3], dtype=float))
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l_, m_, s_ = np.cbrt(l), np.cbrt(m), np.cbrt(s)
    return np.array([
        0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
        1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
        0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
    ])


def oklab_to_srgb(lab: Sequence[float]) -> np.ndarray:
    L, a, b = lab
    l_ = L + 0.3963377774 * a + 0.2158037573 * b
    m_ = L - 0.1055613458 * a - 0.0638541728 * b
    s_ = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = l_ ** 3, m_ ** 3, s_ ** 3
    r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return lin_to_srgb(np.array([r, g, bb]))


def oklch_to_hex(L: float, C: float, h_deg: float) -> str:
    h = math.radians(h_deg)
    return rgb_to_hex(oklab_to_srgb([L, C * math.cos(h), C * math.sin(h)]))


if __name__ == "__main__":
    # self-checks against published values
    assert abs(contrast_hex("#ffffff", "#000000") - 21.0) < 1e-6
    assert abs(contrast_hex("#767676", "#ffffff") - 4.54) < 0.01  # classic AA grey
    # APCA reference: white on black ~ -107.9 (Lc), black on white ~ 106.0
    print("APCA black-on-white", round(apca_hex("#000000", "#ffffff"), 1), "white-on-black", round(apca_hex("#ffffff", "#000000"), 1))
    # CIEDE2000 Sharma test pair #1: (50,2.6772,-79.7751) vs (50,0,-82.7485) = 2.0425
    print("dE00 sharma #1", round(deltaE2000((50, 2.6772, -79.7751), (50, 0, -82.7485)), 4), "(expect 2.0425)")
    print("dE00 sharma #17", round(deltaE2000((50, 2.5, 0), (73, 25, -18)), 4), "(expect 27.1492)")
    # CVD sanity: pure red under protanopia becomes dark olive; white must stay white
    for k in CVD_KINDS:
        print(k, "white->", simulate_hex("#ffffff", k), "red->", simulate_hex("#ff0000", k), "green->", simulate_hex("#00ff00", k))
