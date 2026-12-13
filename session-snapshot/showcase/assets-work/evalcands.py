import numpy as np
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
ids = ['PIA09962','PIA15817','PIA03653','PIA25433','PIA12071']
font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
def crop_ratio(im, ratio, pos=(0.5,0.5)):
    w,h = im.size
    if w/h > ratio:
        nw = int(h*ratio); x = int((w-nw)*pos[0]); return im.crop((x,0,x+nw,h))
    nh = int(w/ratio); y = int((h-nh)*pos[1]); return im.crop((0,y,w,y+nh))
rows=[]
stats=[]
for i in ids:
    im = Image.open(f'orig/{i}.jpg').convert('RGB')
    sm = im.copy(); sm.thumbnail((900,900))
    a = np.asarray(sm).astype(np.float32)/255
    lin = 0.2126*a[...,0]+0.7152*a[...,1]+0.0722*a[...,2]
    mx = a.max(-1); mn = a.min(-1); sat = np.where(mx>0,(mx-mn)/np.maximum(mx,1e-6),0)
    s = dict(id=i, size=im.size, mean_luma=float(lin.mean()), near_black=float((lin<0.06).mean()), p95=float(np.percentile(lin,95)), p50=float(np.percentile(lin,50)), mean_sat=float(sat.mean()))
    stats.append(s); print({k:(round(v,3) if isinstance(v,float) else v) for k,v in s.items()})
    # panels
    pw = 520
    c169 = crop_ratio(sm, 1.6).resize((pw, int(pw/1.6)))
    c45 = crop_ratio(sm, 0.8).resize((int(260/0.8*0.8)+0, 325))
    row = Image.new('RGB', (pw+20+pw+20+260+40+20, 345), (0,0,0))
    # black page with elevated card #0E0E11
    card_dark = Image.new('RGB',(pw+20, 345),(14,14,17)); card_dark.paste(c169,(10,10)); 
    card_light = Image.new('RGB',(pw+20, 345),(245,245,247)); card_light.paste(c169,(10,10))
    tall_light = Image.new('RGB',(260+20+0, 345),(245,245,247)); tall_light.paste(c45.resize((260,325)),(10,10))
    row.paste(card_dark,(0,0)); row.paste(card_light,(pw+20,0)); row.paste(tall_light,(2*(pw+20),0))
    d = ImageDraw.Draw(row); d.text((14, 14), i, fill=(255,255,255), font=font)
    rows.append(row)
W = rows[0].size[0]; H = sum(r.size[1] for r in rows)
sheet = Image.new('RGB',(W,H),(0,0,0)); y=0
for r in rows: sheet.paste(r,(0,y)); y+=r.size[1]
sheet.save('compare.jpg', quality=88); print(sheet.size)
