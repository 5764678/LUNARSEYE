import json, os
from PIL import Image, ImageDraw, ImageFont
c = json.load(open('candidates.json'))
ids = list(c.keys())
def sheet(ids, out, cols=4, cell=(420, 300), bg=(24,24,26)):
    rows = (len(ids)+cols-1)//cols
    W = cols*cell[0]; H = rows*(cell[1]+34)
    im = Image.new('RGB', (W, H), bg)
    d = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
    except Exception:
        font = ImageFont.load_default()
    for i, nid in enumerate(ids):
        p = f'thumbs/{nid}.jpg'
        x = (i%cols)*cell[0]; y = (i//cols)*(cell[1]+34)
        try:
            t = Image.open(p).convert('RGB')
            sw, sh = t.size
            t.thumbnail((cell[0]-8, cell[1]-4))
            im.paste(t, (x+4+(cell[0]-8-t.size[0])//2, y+2))
            label = f"{nid[:34]} {sw}x{sh}"
        except Exception as e:
            label = f"{nid} ERR {e}"
        d.text((x+6, y+cell[1]+2), label, fill=(235,235,235), font=font)
        d.text((x+6, y+cell[1]+18), (c[nid]['credit'] or '-').replace('<br />', ' ')[:60], fill=(160,160,160), font=font)
    im.save(out, quality=88)
sheet(ids[:12], 'sheet1.jpg')
sheet(ids[12:], 'sheet2.jpg')
print('ok')
