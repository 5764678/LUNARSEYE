import json, sys, numpy as np
from PIL import Image
OUT='/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/theme'
meta=json.load(open(f'{OUT}/cv/meta.json'))
def lin(c):
    c=c/255.0
    return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
def lum(rgb): return 0.2126*lin(rgb[...,0])+0.7152*lin(rgb[...,1])+0.0722*lin(rgb[...,2])
def ratio(a,b):
    la,lb=lum(a),lum(b); hi=np.maximum(la,lb); lo=np.minimum(la,lb); return (hi+0.05)/(lo+0.05)
def boxblur(x,r):
    k=2*r+1
    p=np.pad(x,r,mode='edge')
    c=np.cumsum(np.cumsum(p,axis=0),axis=1)
    c=np.pad(c,((1,0),(1,0)))
    return (c[k:,k:]-c[:-k,k:]-c[k:,:-k]+c[:-k,:-k])/(k*k)
PAL={
 'dark': {'neutral':(245,245,247),'blue':(41,151,255),'amber':(255,159,10)},
 'light':{'neutral':(29,29,31),'blue':(0,102,204),'amber':(176,92,0)},
}
rows=[]
for m in meta:
    key=m['key']; vp,theme,pos=key.split('-')
    w,h=m['w'],m['h']
    raw=np.fromfile(f'{OUT}/cv/{key}.rgba',dtype=np.uint8).reshape(h,w,4).astype(np.float64)
    B=np.asarray(Image.open(f'{OUT}/cv/{key}-B.png').convert('RGB')).astype(np.float64)
    A=np.asarray(Image.open(f'{OUT}/cv/{key}-A.png').convert('RGB')).astype(np.float64)
    if B.shape[:2]!=(h,w):
        # canvas taller than viewport (lvh) -> crop/compare top-left
        hh=min(h,B.shape[0]); raw=raw[:hh]; B=B[:hh]; A=A[:hh]; h=hh
    a=raw[...,3]/255.0; c=raw[...,:3]
    comp=a[...,None]*c+(1-a[...,None])*B
    # validate composite against real screenshot A (canvas + bg), mean abs error over drawn pixels
    drawn=a>0.02
    mae=float(np.abs(comp-A)[drawn].mean()) if drawn.any() else 0
    hp=a-boxblur(a,7)
    line=(a>=0.06)&(hp>0.04)
    res={'key':key,'vp':vp,'theme':theme,'pos':pos,'mae_vs_screenshot':round(mae,2),'drawn_px':int(drawn.sum()),'line_px':int(line.sum())}
    pal=PAL[theme]
    for cls,col in pal.items():
        d=np.sqrt(((c-np.array(col))**2).sum(-1))
        sel=line&(d<=(12 if cls!='neutral' else 12))
        if sel.sum()<5: res[cls]=None; continue
        r=ratio(comp[sel],B[sel])
        res[cls]={'n':int(sel.sum()),'p50':round(float(np.percentile(r,50)),2),'p90':round(float(np.percentile(r,90)),2),'p99':round(float(np.percentile(r,99)),2),'max':round(float(r.max()),2),'frac_ge3':round(float((r>=3).mean()),3),'frac_lt1.3':round(float((r<1.3).mean()),3)}
    # overall canvas "visible ink": all drawn px
    r_all=ratio(comp[drawn],B[drawn]) if drawn.any() else np.array([1.0])
    res['all_drawn']={'p50':round(float(np.percentile(r_all,50)),2),'p99':round(float(np.percentile(r_all,99)),2),'max':round(float(r_all.max()),2)}
    rows.append(res)
json.dump(rows,open(f'{OUT}/cv_results.json','w'),indent=1)
# summary table
def fmt(x): return '-' if x is None else f"{x['p99']}/{x['max']} n{x['n']}"
print('key | mae | neutral p99/max | blue | amber')
for r in rows:
    print(f"{r['key']:22s} mae={r['mae_vs_screenshot']:5.2f} line_px={r['line_px']:6d} N:{fmt(r['neutral'])}  B:{fmt(r['blue'])}  A:{fmt(r['amber'])}")
