"""Fetch a window of the PGDA LOLA 20 m south-pole DEM (the same product the LUNARSEYE API uses for slope/roughness) with HTTP byte ranges.
usage: python3 fetch_dem20.py <siteKey> <half_km>   -> writes ../../../assets/summary-dem20-<siteKey>.json
"""
import io, json, math, sys, time
import numpy as np, requests, tifffile

URL = "https://pgda.gsfc.nasa.gov/data/LOLA_20mpp/LDEM_80S_20MPP_ADJ.TIF"
R = 1_737_400.0

class RangeFile(io.RawIOBase):
    def __init__(self, url, block=1 << 20):
        self.url, self.block, self.pos, self.cache = url, block, 0, {}
        self.s = requests.Session()
        h = self.s.head(url, allow_redirects=True, timeout=60)
        self.size = int(h.headers["Content-Length"])
        self.nreq = 0; self.nbytes = 0
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos
    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else (self.pos + off if whence == 1 else self.size + off)
        return self.pos
    def _blk(self, i):
        if i not in self.cache:
            a = i * self.block; b = min(self.size, a + self.block) - 1
            for k in range(4):
                try:
                    r = self.s.get(self.url, headers={"Range": f"bytes={a}-{b}"}, timeout=120); r.raise_for_status(); break
                except Exception as e:
                    if k == 3: raise
                    time.sleep(1.5)
            self.cache[i] = r.content; self.nreq += 1; self.nbytes += len(r.content)
        return self.cache[i]
    def read(self, n=-1):
        if n < 0: n = self.size - self.pos
        end = min(self.size, self.pos + n); out = bytearray(); p = self.pos
        while p < end:
            i = p // self.block; blk = self._blk(i); o = p - i * self.block
            take = min(end - p, len(blk) - o); out += blk[o:o + take]; p += take
        self.pos = end
        return bytes(out)
    def readinto(self, b):
        d = self.read(len(b)); b[:len(d)] = d; return len(d)

def latlon_to_map(lat, lon):
    colat = math.radians(90 + lat); rho = 2 * R * math.tan(colat / 2); l = math.radians(lon)
    return rho * math.sin(l), rho * math.cos(l)

def main(key, half_km):
    sites = {s["id"]: s for s in json.load(open("/tmp/claude-0/s/394161030896/scratchpad/data/sites.json"))["sites"]}
    ids = {"shackleton": "6f10133c-c805-5f9a-bca5-2bbd2058efff", "malapert": "077362d8-ff32-5440-b9e4-8358e4f411f0", "connecting-ridge": "91d5b1cd-a013-5587-a197-97254c02e844"}
    s = sites[ids[key]]
    mx, my = latlon_to_map(s["latitude_deg"], s["longitude_deg"])
    rf = RangeFile(URL, block=1 << 20)
    tf = tifffile.TiffFile(rf)
    pg = tf.pages[0]
    print("shape", pg.shape, "dtype", pg.dtype, "tile", pg.tilewidth, pg.tilelength, "compression", pg.compression, "predictor", pg.predictor, "ntiles", len(pg.dataoffsets))
    tags = {t.name: t.value for t in pg.tags.values() if t.name in ("ModelPixelScaleTag", "ModelTiepointTag", "GeoAsciiParamsTag", "GDAL_NODATA", "GeoKeyDirectoryTag", "ModelTransformationTag")}
    print("tags", {k: (v if not hasattr(v, '__len__') or len(str(v)) < 300 else str(v)[:300]) for k, v in tags.items()})
    H, W = pg.shape[:2]
    # pixel centre convention: assume the image is centred on the pole (checked against the API window [16693,16193,14,14] for this site)
    px_per_m = 1 / 20.0
    col = W / 2 + mx * px_per_m; row = H / 2 - my * px_per_m   # row grows downward; map y up. (the API window for Shackleton peak suggests row = H/2 + 20 km/20 m => map y = -20 km  -> row = H/2 - my/20)
    print("site map xy km", mx / 1000, my / 1000, "-> col,row", col, row)
    half_px = int(half_km * 1000 / 20)
    c0 = int(round(col)) - half_px; r0 = int(round(row)) - half_px; n = 2 * half_px
    tw, tl = pg.tilewidth, pg.tilelength
    tiles_across = (W + tw - 1) // tw
    out = np.full((n, n), np.nan, dtype=np.float32)
    for tr in range(r0 // tl, (r0 + n - 1) // tl + 1):
        for tc in range(c0 // tw, (c0 + n - 1) // tw + 1):
            idx = tr * tiles_across + tc
            off, cnt = pg.dataoffsets[idx], pg.databytecounts[idx]
            rf.seek(off); raw = rf.read(cnt)
            seg, _, shp = pg.decode(raw, idx, jpegtables=pg.jpegtables)
            seg = np.asarray(seg).reshape(shp[1:3]) if seg.ndim != 2 else seg
            y0, x0 = tr * tl, tc * tw
            ya, yb = max(r0, y0), min(r0 + n, y0 + tl); xa, xb = max(c0, x0), min(c0 + n, x0 + tw)
            out[ya - r0:yb - r0, xa - c0:xb - c0] = seg[ya - y0:yb - y0, xa - x0:xb - x0]
    print("fetched", rf.nreq, "blocks", rf.nbytes / 1e6, "MB; window", c0, r0, n, n, "nan", int(np.isnan(out).sum()), "min/max", float(np.nanmin(out)), float(np.nanmax(out)))
    return out, dict(site=s["name"], col0=c0, row0=r0, n=n, spacing_m=20.0, mx=mx, my=my, col=col, row=row, dtype=str(pg.dtype))

if __name__ == "__main__":
    key = sys.argv[1]; half = float(sys.argv[2])
    arr, meta = main(key, half)
    assert not np.isnan(arr).any(), "nodata in window"
    meta["note"] = "heights in metres relative to the 1737400 m sphere as stored in the TIFF; float32 little-endian, row-major, n x n, row 0 = top (map y largest), col 0 = left (map x smallest). Pixel (col,row) -> map x = mx + (c - col)*spacing, y = my - (r - row)*spacing"
    meta["source"] = "PGDA LOLA south-pole DEM 80S-90S, 20 m/pixel (LDEM_80S_20MPP_ADJ.TIF), HTTP byte-range window (brand unit copy of the summary unit's fetch script)"
    out = "/tmp/claude-0/s/394161030896/scratchpad/proto/assets/brand-dem20-%s" % key
    arr.astype("<f4").tofile(out + ".f32"); json.dump(meta, open(out + ".json", "w"), indent=1)
    print("wrote", out, meta)
