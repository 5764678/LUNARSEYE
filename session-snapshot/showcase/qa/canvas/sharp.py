import numpy as np
from PIL import Image
import sys
def lum(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64)
    return a @ np.array([0.2126,0.7152,0.0722])
def metrics(p, theme):
    L = lum(p)
    bg = np.median(L)
    d = np.abs(L - bg)               # distance from background level
    # separable gradient magnitude
    gx = np.abs(np.diff(L, axis=1))[:-1,:]
    gy = np.abs(np.diff(L, axis=0))[:,:-1]
    g = np.hypot(gx, gy)
    ink = d > 6                      # any line pixel
    # sharpness: peak gradient on edges and the share of 'ink' energy that is in the top contrast band
    top = np.percentile(d[ink], 99) if ink.any() else 0
    return dict(bg=round(bg,1), ink_px=int(ink.sum()), ink_energy=round(float(d.sum())/1e3,1), p99_contrast=round(float(top),1),
                p99_grad=round(float(np.percentile(g[g>2],99)),1), mean_grad_on_edges=round(float(g[g>2].mean()),2))
for theme in ['dark','light']:
    for k in ['dpr2-cap2','dpr3-cap2','dpr3-cap3']:
        p=f'/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/canvas/shots/sharp-{theme}-{k}.png'
        print(theme,k,metrics(p,theme))
