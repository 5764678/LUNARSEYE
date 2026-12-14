import json, numpy as np
from PIL import Image
exec(open('analyze_cv.py').read().split("rows=[]")[0])
def components(mask):
    ys,xs=np.nonzero(mask); idx={ (y,x):i for i,(y,x) in enumerate(zip(ys,xs)) }
    parent=list(range(len(ys)))
    def find(i):
        while parent[i]!=i:
            parent[i]=parent[parent[i]]; i=parent[i]
        return i
    for (y,x),i in idx.items():
        for dy,dx in ((0,1),(1,0),(1,1),(1,-1)):
            j=idx.get((y+dy,x+dx))
            if j is not None:
                a,b=find(i),find(j)
                if a!=b: parent[a]=b
    groups={}
    for i in range(len(ys)): groups.setdefault(find(i),[]).append(i)
    return ys,xs,list(groups.values())
res=[]
for m in meta:
    key=m['key']; vp,theme,pos=key.split('-')
    if pos not in ('hero0','p03','p34','p68'): continue
    w,h=m['w'],m['h']
    raw=np.fromfile(f'{OUT}/cv/{key}.rgba',dtype=np.uint8).reshape(h,w,4).astype(np.float64)
    B=np.asarray(Image.open(f'{OUT}/cv/{key}-B.png').convert('RGB')).astype(np.float64)
    hh=min(h,B.shape[0]); raw=raw[:hh]; B=B[:hh]
    a=raw[...,3]/255.0; c=raw[...,:3]
    col=np.array(PAL[theme]['neutral'])
    neutral=(np.sqrt(((c-col)**2).sum(-1))<12)&(a>0.04)
    comp=a[...,None]*c+(1-a[...,None])*B
    r=ratio(comp,B)
    ys,xs,groups=components(neutral)
    peaks=[r[ys[g],xs[g]].max() for g in groups if len(g)<=14]
    peaks=np.array(peaks)
    res.append((key,len(peaks),np.percentile(peaks,50),np.percentile(peaks,90),peaks.max(),float((peaks>=1.5).mean()),float((peaks>=3).mean())))
print('key | n_small_blobs | peak ratio p50 | p90 | max | frac>=1.5 | frac>=3')
for r in res: print(f"{r[0]:18s} n={r[1]:4d} p50={r[2]:.2f} p90={r[3]:.2f} max={r[4]:.2f} >=1.5:{r[5]:.2f} >=3:{r[6]:.2f}")
