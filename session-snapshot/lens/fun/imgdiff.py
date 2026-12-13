# mean absolute luminance difference (0-255) and % pixels changed (>12) between two PNGs, optional clip
# usage: python3 -I imgdiff.py a.png b.png [x y w h]
import sys, json
import numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert("L"), dtype=np.float32)
b = np.asarray(Image.open(sys.argv[2]).convert("L"), dtype=np.float32)
if len(sys.argv) >= 7:
    x, y, w, h = map(int, sys.argv[3:7]); a = a[y:y+h, x:x+w]; b = b[y:y+h, x:x+w]
d = np.abs(a - b)
print(json.dumps({"mean_abs_diff": round(float(d.mean()), 3), "pct_changed": round(float((d > 12).mean()*100), 3)}))
