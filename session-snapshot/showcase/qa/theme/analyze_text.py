import json, numpy as np, collections
from PIL import Image
OUT='/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/theme'
def lin(c):
    c=np.asarray(c,dtype=np.float64)/255.0
    return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
def lum(rgb):
    rgb=np.asarray(rgb,dtype=np.float64)
    return 0.2126*lin(rgb[...,0])+0.7152*lin(rgb[...,1])+0.0722*lin(rgb[...,2])
def ratio(a,b):
    la,lb=lum(a),lum(b); hi=np.maximum(la,lb); lo=np.minimum(la,lb); return (hi+0.05)/(lo+0.05)
idx=json.load(open(f'{OUT}/tx/index.json'))
rows=[]
for e in idx:
    key=e['key']; items=json.load(open(f'{OUT}/tx/{key}.json'))
    C=np.asarray(Image.open(f'{OUT}/tx/{key}-C.png').convert('RGB')).astype(np.float64)
    H,W=C.shape[:2]
    for it in items:
        x,y,w,h=it['rect']
        x0,y0,x1,y1=max(0,int(np.floor(x))),max(0,int(np.floor(y))),min(W,int(np.ceil(x+w))),min(H,int(np.ceil(y+h)))
        if x1-x0<2 or y1-y0<2: continue
        px=C[y0:y1,x0:x1].reshape(-1,3)
        bg=np.median(px,axis=0)
        r,g,b,a=it['color']; a=a*it['opacity']
        if it['opacity']<0.9: continue   # mid-animation, skip
        if it['parent'].startswith('li') and (it['sel'].startswith('h3') or it['sel'].startswith('p')): continue  # sr-only stage list
        if 'sr-only' in it['sel'] or 'sr-only' in it['parent']: continue
        fg=np.array([r,g,b],dtype=np.float64)
        comp_med=a*fg+(1-a)*bg
        # worst case background pixel for this fg
        L=lum(px)
        fgl=lum(comp_med)
        if fgl>lum(bg): worst=px[np.argsort(L)[int(0.95*(len(L)-1))]]
        else: worst=px[np.argsort(L)[int(0.05*(len(L)-1))]]
        comp_worst=a*fg+(1-a)*worst
        large= it['size']>=24 or (it['size']>=18.66 and it['weight']>=700)
        need=3.0 if (large or it['kind']=='icon') else 4.5
        rows.append(dict(key=key,vp=key.split('-')[0],theme=key.split('-')[1],scene=key.split('-')[2],kind=it['kind'],text=it['text'],sel=it['sel'],parent=it['parent'],size=it['size'],weight=it['weight'],header=it['header'],
            alpha=round(a,3),bg=[int(v) for v in bg],fg=[int(v) for v in comp_med],r_med=float(ratio(comp_med,bg)),r_worst=float(ratio(comp_worst,worst)),need=need,spread=float(L.max()-L.min())))
json.dump(rows,open(f'{OUT}/text_results.json','w'))
print(len(rows),'measurements')
for theme in ('dark','light'):
    for vp in ('d1440','m390'):
        R=[r for r in rows if r['theme']==theme and r['vp']==vp]
        fails=[r for r in R if r['r_med']<r['need']]
        warns=[r for r in R if r['r_med']>=r['need'] and r['r_worst']<r['need']]
        print(f"\n== {theme} {vp}: {len(R)} items, {len(fails)} below threshold on median bg, {len(warns)} only on worst-case bg")
        seen=set()
        for r in sorted(fails,key=lambda r:r['r_med']):
            k=(r['text'],r['sel'])
            if k in seen: continue
            seen.add(k)
            print(f"  FAIL {r['r_med']:.2f} (<{r['need']}) worst={r['r_worst']:.2f} [{r['scene']}] {r['kind']} '{r['text']}' {r['sel']} size={r['size']} a={r['alpha']} fg={r['fg']} bg={r['bg']}")
        seen=set()
        for r in sorted(warns,key=lambda r:r['r_worst'])[:14]:
            k=(r['text'],r['sel'])
            if k in seen: continue
            seen.add(k)
            print(f"  warn worst={r['r_worst']:.2f} med={r['r_med']:.2f} (<{r['need']}) [{r['scene']}] '{r['text']}' {r['sel']} spread={r['spread']:.2f}")
