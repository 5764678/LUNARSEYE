# Find the site-marker dots (bright #c3cbd6 / #f4f7fa discs with a near-black halo) in a screenshot clip.
# usage: python3 -I detect_markers.py <png> <x> <y> <w> <h>   -> JSON list of {x,y,area,selected} in page CSS px (dsf=1)
import sys, json
import numpy as np
from PIL import Image
path, X, Y, W, H = sys.argv[1], *map(int, sys.argv[2:6])
im = np.asarray(Image.open(path).convert("RGB"), dtype=np.int16)[Y:Y+H, X:X+W]
lum = (0.2126*im[...,0] + 0.7152*im[...,1] + 0.0722*im[...,2])
def near(c, tol): return (np.abs(im - np.array(c)).max(axis=2) <= tol)
mask_u = near((195,203,214), 16)
mask_s = near((244,247,250), 8)
mask = mask_u | mask_s
seen = np.zeros(mask.shape, bool)
out = []
ys, xs = np.nonzero(mask)
for y0, x0 in zip(ys, xs):
    if seen[y0, x0]: continue
    stack = [(y0, x0)]; seen[y0, x0] = True; pts = []
    while stack:
        y, x = stack.pop(); pts.append((y, x))
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                yy, xx = y+dy, x+dx
                if 0 <= yy < mask.shape[0] and 0 <= xx < mask.shape[1] and mask[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True; stack.append((yy, xx))
    a = len(pts)
    if a < 6 or a > 260: continue
    cy = sum(p[0] for p in pts)/a; cx = sum(p[1] for p in pts)/a
    r = (a/3.14159)**0.5
    # halo check: ring at radius r+3..r+5 should be dark
    ring = []
    for ang in range(0, 360, 20):
        for rr in (r+3, r+4.5):
            yy = int(round(cy + rr*np.sin(np.radians(ang)))); xx = int(round(cx + rr*np.cos(np.radians(ang))))
            if 0 <= yy < lum.shape[0] and 0 <= xx < lum.shape[1]: ring.append(lum[yy, xx])
    dark = (np.array(ring) < 45).mean() if ring else 0
    if dark < 0.5: continue
    sel = bool(mask_s[int(cy), int(cx)])
    out.append({"x": round(X+cx, 1), "y": round(Y+cy, 1), "area": a, "selected": sel, "halo_dark": round(float(dark), 2)})
print(json.dumps(out))
