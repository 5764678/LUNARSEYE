import io, json, base64
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
W = '/tmp/claude-0/s/394161030896/scratchpad/showcase/assets-work/'
OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/assets-out/'
im = Image.open(W + 'orig/PIA15817.jpg').convert('RGB')
m = 4  # trim 4 px: the original has a 1-px bright artefact on its last row/column
im = im.crop((m, m, im.width - m, im.height - m))
print('cropped', im.size)
L = 1920
r = im.resize((L, L), Image.LANCZOS)
a = np.asarray(r)
print('edge rows means (first2,last2):', [round(float(a[i].mean()),1) for i in (0,1,-2,-1)], 'cols:', [round(float(a[:,i].mean()),1) for i in (0,1,-2,-1)])
best = None
for q in (76, 75, 74, 73, 72):
    b = io.BytesIO(); r.save(b, 'JPEG', quality=q, optimize=True, progressive=True)
    n = len(b.getvalue()); print('q', q, n)
    if best is None and n <= 446000:
        best = (q, b.getvalue())
q, data = best
open(OUT + 'apod-fallback.jpg', 'wb').write(data)
print('chosen q', q, 'bytes', len(data))
# average colour (mean sRGB of final pixels)
f = Image.open(OUT + 'apod-fallback.jpg').convert('RGB')
fa = np.asarray(f).astype(np.float64)
avg = [int(round(v)) for v in fa.reshape(-1, 3).mean(0)]
print('average_rgb', avg)
# LQIP
best_l = None
for opt in (True, False):
    for q2 in (40,):
        s = f.resize((24, 24), Image.LANCZOS)
        bb = io.BytesIO(); s.save(bb, 'JPEG', quality=q2, optimize=opt, progressive=False)
        uri = 'data:image/jpeg;base64,' + base64.b64encode(bb.getvalue()).decode()
        print('lqip opt', opt, 'q', q2, 'jpeg bytes', len(bb.getvalue()), 'uri chars', len(uri))
        if best_l is None or len(uri) < len(best_l): best_l = uri
open(W + 'lqip.txt', 'w').write(best_l)
json.dump({'q': q, 'bytes': len(data), 'avg': avg, 'size': f.size}, open(W + 'final_stats.json', 'w'))
# nebula location (blurred luminance, largest bright connected component)
g = np.asarray(f.convert('L').resize((240, 240), Image.BOX)).astype(np.float32) / 255
gb = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(np.float32) / 255
for thr in (0.10, 0.14, 0.18):
    mask = gb > thr
    seen = np.zeros_like(mask); best_c = []
    H, Wd = mask.shape
    for y0 in range(H):
        for x0 in range(Wd):
            if mask[y0, x0] and not seen[y0, x0]:
                st = [(y0, x0)]; seen[y0, x0] = True; comp = []
                while st:
                    y, x = st.pop(); comp.append((y, x))
                    for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
                        yy, xx = y+dy, x+dx
                        if 0 <= yy < H and 0 <= xx < Wd and mask[yy, xx] and not seen[yy, xx]:
                            seen[yy, xx] = True; st.append((yy, xx))
                if len(comp) > len(best_c): best_c = comp
    ys = np.array([c[0] for c in best_c]); xs = np.array([c[1] for c in best_c])
    wts = np.array([gb[c[0], c[1]] for c in best_c])
    print(f'thr {thr}: comp px {len(best_c)} bbox x[{xs.min()/H:.3f},{xs.max()/H:.3f}] y[{ys.min()/H:.3f},{ys.max()/H:.3f}] centroid x={np.average(xs, weights=wts)/H:.3f} y={np.average(ys, weights=wts)/H:.3f}')
