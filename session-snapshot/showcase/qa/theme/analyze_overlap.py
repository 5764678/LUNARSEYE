import json, numpy as np
from PIL import Image
exec(open('analyze_text.py').read().split("idx=json.load")[0])
idx=json.load(open(f'{OUT}/tx/index.json'))
canvas_scenes={'hero0','p19','p53','p87','m1','m2','m3'}
out=[]
for e in idx:
    key=e['key']; vp,theme,scene=key.split('-')
    if scene not in canvas_scenes: continue
    items=json.load(open(f'{OUT}/tx/{key}.json'))
    C=np.asarray(Image.open(f'{OUT}/tx/{key}-C.png').convert('RGB')).astype(np.float64)
    H,W=C.shape[:2]
    for it in items:
        if it['header'] or it['kind']!='text' or it['opacity']<0.9: continue
        if it['parent'].startswith('li') and (it['sel'].startswith('h3') or it['sel'].startswith('p')): continue
        if 'sr-only' in it['sel'] or 'sr-only' in it['parent']: continue
        x,y,w,h=it['rect']
        x0,y0,x1,y1=max(0,int(np.floor(x))),max(0,int(np.floor(y))),min(W,int(np.ceil(x+w))),min(H,int(np.ceil(y+h)))
        if x1-x0<4 or y1-y0<4: continue
        px=C[y0:y1,x0:x1].reshape(-1,3)
        bg=np.median(px,axis=0)
        rr=ratio(px,np.broadcast_to(bg,px.shape))
        ink=rr>=1.25            # pixels that visibly differ from the local background = canvas lines/particles
        frac=float(ink.mean())
        r,g,b,a=it['color']; a=a*it['opacity']
        fg=a*np.array([r,g,b])+(1-a)*bg
        if ink.any():
            rf=ratio(np.broadcast_to(fg,px[ink].shape),px[ink])
            minr=float(rf.min()); p10=float(np.percentile(rf,10))
        else: minr=p10=99.0
        out.append(dict(key=key,vp=vp,theme=theme,scene=scene,text=it['text'],sel=it['sel'],size=it['size'],ink_frac=frac,ink_px=int(ink.sum()),min_fg_vs_ink=minr,p10=p10))
json.dump(out,open(f'{OUT}/overlap_results.json','w'))
import itertools
for vp in ('d1440','m390'):
    print('\n###',vp)
    for theme in ('dark','light'):
        R=[o for o in out if o['vp']==vp and o['theme']==theme]
        hit=[o for o in R if o['ink_px']>0]
        bad=[o for o in R if o['min_fg_vs_ink']<1.5]
        print(f"{theme}: {len(R)} text boxes on canvas scenes; {len(hit)} have >=1 canvas-ink pixel inside; {len(bad)} have glyph-vs-line contrast <1.5 at a crossing; mean ink fraction {np.mean([o['ink_frac'] for o in R]):.4f}")
    # list the worst light ones (high ink fraction)
    for theme in ('dark','light'):
        R=sorted([o for o in out if o['vp']==vp and o['theme']==theme],key=lambda o:-o['ink_frac'])[:8]
        print(f' top ink-covered text boxes ({theme}):')
        for o in R: print(f"   {o['scene']:5s} ink={o['ink_frac']*100:5.1f}% min_fg_vs_ink={o['min_fg_vs_ink']:.2f} size={o['size']:.0f} '{o['text'][:44]}'")
