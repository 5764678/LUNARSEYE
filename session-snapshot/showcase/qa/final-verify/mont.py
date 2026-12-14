import sys
from PIL import Image, ImageDraw
out, cols, tw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
files = sys.argv[4:]
ims = []
for f in files:
    im = Image.open(f).convert('RGB')
    r = tw / im.width
    im = im.resize((tw, int(im.height * r)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 190, 14], fill=(0, 0, 0))
    d.text((3, 2), f.split('/')[-1][:32], fill=(255, 255, 255))
    ims.append(im)
rows = [ims[i:i+cols] for i in range(0, len(ims), cols)]
rh = [max(i.height for i in r) for r in rows]
W = cols * tw + (cols + 1) * 6
H = sum(rh) + (len(rows) + 1) * 6
c = Image.new('RGB', (W, H), (90, 90, 90))
y = 6
for r, h in zip(rows, rh):
    x = 6
    for i in r:
        c.paste(i, (x, y)); x += tw + 6
    y += h + 6
c.save(out)
print(out, c.size)
