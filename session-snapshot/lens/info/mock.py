#!/usr/bin/env python3
"""INFO lens mocks (proposal, not the shipped UI). Every number is computed from the real Connecting-ridge 2027 hourly
timeline JSON (S/data/timeline-connecting-ridge-year.json). Writes mock-info.html, renders PNGs with Playwright,
then dumps exact UI strings (for the rewrite sheet) and checks for non-breaking spaces in the live DOM text."""
import json, math, base64, datetime as dt, pathlib, subprocess, re

S = pathlib.Path("/tmp/claude-0/s/394161030896/scratchpad")
OUT = S / "lens/info"
d = json.load(open(S / "data/timeline-connecting-ridge-year.json"))
ep = d["epochs_utc"]; n = len(ep)
sun, earth = d["sun"], d["earth"]
el, sky, vis = sun["elevation_deg"], sun["terrain_horizon_elevation_deg"], sun["terrain_visible_fraction"]
T, A, ET, EA = sun["terrain"], sun["astronomical"], earth["terrain"], earth["astronomical"]
MINUS, NB = "−", " "
GOLD, BLUE, HOR, GRD, OK, MUT, FG = "#ffd166", "#6cc3ff", "#b08968", "#2b2622", "#46d19f", "#8d97a6", "#e6eaef"


def parse(iso): return dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
def dm(iso, hm=False):
    t = parse(iso); s = f"{t.day} {t:%b}"
    return s + (f" {t:%H:%M}" if hm else "")
def f1(v): return f"{v:.1f}"
def dl(a, b): return round(float(f1(a)) - float(f1(b)), 1)   # delta of the DISPLAYED values, so a reader's subtraction matches
def sg(v): return ("+" if v > 0 else MINUS if v < 0 else "") + f"{abs(v):.1f}"

# ---- longest hidden run (Sun disc fully below the skyline)
runs, i = [], 0
while i < n:
    if vis[i] <= 1e-9:
        j = i
        while j + 1 < n and vis[j + 1] <= 1e-9: j += 1
        runs.append((i, j)); i = j + 1
    else:
        i += 1
i0, j0 = max(runs, key=lambda r: r[1] - r[0])
e0, e1 = ep[i0], ep[min(j0 + 1, n - 1)]
print("hidden runs:", len(runs), "| longest:", e0, "->", e1, "|", (j0 + 1 - i0), "h =", round((j0 + 1 - i0) / 24, 2), "d | JSON longest_hidden_s/86400 =", round(T["longest_hidden_s"] / 86400, 2))
print("visible windows (terrain):", len(T["visible_windows"]), "| el range", round(min(el), 2), round(max(el), 2), "| sky range", round(min(sky), 2), round(max(sky), 2))

sunlit_t, sunlit_f = T["visible_time_fraction"] * 100, A["visible_time_fraction"] * 100
disc_t, disc_f = T["mean_visible_disk_fraction"] * 100, A["mean_visible_disk_fraction"] * 100
dark_t, dark_f = T["longest_hidden_s"] / 86400, A["longest_hidden_s"] / 86400
sunny_t, sunny_f = T["longest_visible_s"] / 86400, A["longest_visible_s"] / 86400
earth_t, earth_f = ET["visible_time_fraction"] * 100, EA["visible_time_fraction"] * 100
gap_t, gap_f = ET["longest_hidden_s"] / 86400, EA["longest_hidden_s"] / 86400
print("tiles:", f1(sunlit_t), f1(sunlit_f), f1(disc_t), f1(disc_f), f1(dark_t), f1(dark_f), f1(sunny_t), f1(sunny_f), f1(earth_t), f1(earth_f), f1(gap_t), f1(gap_f))

# ---- fonts embedded (robust file:// loading)
def b64(p): return base64.b64encode(open(p, "rb").read()).decode()
fontcss = ""
for fam, fn, w in [("Plex", "IBMPlexSans-Regular", 400), ("Plex", "IBMPlexSans-Medium", 500), ("Plex", "IBMPlexSans-SemiBold", 600),
                   ("PlexMono", "IBMPlexMono-Regular", 400), ("PlexMono", "IBMPlexMono-SemiBold", 600)]:
    fontcss += "@font-face{font-family:'%s';font-weight:%d;src:url(data:font/woff2;base64,%s) format('woff2');}\n" % (fam, w, b64(S / "proto/fonts" / (fn + ".woff2")))

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#05070a;color:#e6eaef;font:400 15px/1.45 Plex,system-ui,sans-serif;width:1440px;padding:28px 40px 56px}
.note{font:500 12px/1.4 PlexMono,monospace;color:#8d97a6;letter-spacing:.06em;text-transform:uppercase;margin:0 0 12px}
.card{background:#0b0f14;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:26px 36px 30px;margin-bottom:28px}
.row{display:flex;gap:28px;align-items:flex-start}
.head{display:flex;justify-content:space-between;align-items:center;gap:24px;margin-bottom:20px}
.kicker{font:400 13px/1.4 Plex;color:#8d97a6}
.legend{display:flex;gap:20px;font:400 13px/1 Plex;color:#c6cdd6;align-items:center;white-space:nowrap}
.legend span{display:inline-flex;gap:7px;align-items:center}
.g{flex:none}
h2.hl{font:600 46px/1.08 Plex;letter-spacing:-.022em;margin-bottom:10px}
.sub{font:400 19px/1.45 Plex;color:#b9c1cc;max-width:940px}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin:26px 0 18px}
.tile{background:#05070a;border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:20px 22px 18px}
.tl{display:flex;align-items:center;gap:8px;font:500 14px/1 Plex;color:#c6cdd6;margin-bottom:14px}
.num{font:600 62px/1 Plex;letter-spacing:-.025em;font-variant-numeric:tabular-nums}
.num small{font:500 24px/1 Plex;color:#8d97a6;margin-left:7px;letter-spacing:0}
.ctx{font:400 14px/1.4 Plex;color:#8d97a6;margin-top:12px}
.ctx b{color:#c6cdd6;font-weight:500}
.lanehead{font:500 14px/1 Plex;color:#c6cdd6;margin:6px 0 4px}
.lanecap{font:400 12px/1.4 Plex;color:#8d97a6;margin-top:4px}
svg text{font-family:Plex,sans-serif}
.ax{font-size:11px;fill:#8d97a6}
h3{font:600 22px/1.2 Plex;letter-spacing:-.01em}
.tblhead{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px}
.basis{font:400 13px/1.4 Plex;color:#8d97a6}
table{border-collapse:collapse;width:100%}
th{font:500 13px/1.3 Plex;color:#8d97a6;text-align:right;padding:0 0 10px 16px;border-bottom:1px solid rgba(255,255,255,.14);vertical-align:bottom}
td{font:400 15px/1.3 Plex;padding:13px 0 13px 16px;border-bottom:1px solid rgba(255,255,255,.06);text-align:right;white-space:nowrap}
th:first-child,td:first-child{text-align:left;padding-left:0;white-space:normal}
td.v{font:600 17px/1.2 PlexMono,monospace;font-variant-numeric:tabular-nums}
td.v i{font:400 13px/1 Plex;color:#8d97a6;font-style:normal;margin-left:5px}
td.v em{font:400 12px/1 Plex;color:#8d97a6;font-style:normal;margin-right:6px}
.chip{display:inline-block;border-radius:999px;padding:3px 10px;font:500 13px/1.3 Plex;background:rgba(70,209,159,.12);color:#46d19f}
.chip.m{background:rgba(141,151,166,.14);color:#8d97a6}
.lab{font:500 15px/1.3 Plex;color:#e6eaef}
.lab small{display:block;font:400 12px/1.3 Plex;color:#8d97a6;margin-top:2px}
.phone{width:390px;border:1px solid #2a323c;border-radius:40px;padding:30px 22px 28px;background:#0b0f14}
.phone h1{font:600 22px/1.2 Plex;margin-bottom:4px}
.phone .kicker{margin-bottom:16px}
.phone h2{font:600 32px/1.1 Plex;letter-spacing:-.02em;margin-bottom:8px}
.phone .sub{font-size:15px}
.prow{padding:16px 0;border-top:1px solid rgba(255,255,255,.08)}
.prow .tl{margin-bottom:8px;font-size:13px}
.prow .num{font-size:46px}
.prow .num small{font-size:20px}
.prow .ctx{margin-top:8px;font-size:13px}
.btn{display:block;text-align:center;border:1px solid rgba(255,255,255,.22);border-radius:10px;padding:13px;margin-top:6px;font:500 15px/1 Plex;color:#e6eaef}
.exh{display:flex;align-items:center;gap:10px;font:600 18px/1.2 Plex;padding:14px 0;border-top:1px solid rgba(255,255,255,.07)}
.exh .basis{font-weight:400;margin-left:6px}
.drawer{margin-top:14px;border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:18px 22px;background:#05070a}
.drawer h4{font:600 16px/1.3 Plex;margin-bottom:6px}
.drawer p{font:400 15px/1.5 Plex;color:#c6cdd6;max-width:760px;margin-bottom:10px}
.acc{display:flex;gap:26px;font:500 14px/1 Plex;color:#8d97a6;padding-top:10px;border-top:1px solid rgba(255,255,255,.08)}
.before{color:#8d97a6;text-decoration:line-through;text-decoration-color:rgba(240,105,93,.6)}
"""


def glyph(kind, size=12):
    if kind == "data":
        inner = '<circle cx="6" cy="6" r="5" fill="%s"/>' % FG
    elif kind == "calc":
        inner = '<circle cx="6" cy="6" r="4.6" fill="none" stroke="%s" stroke-width="1.4"/><path d="M6 1.4A4.6 4.6 0 0 0 6 10.6Z" fill="%s"/>' % (FG, FG)
    else:
        inner = '<circle cx="6" cy="6" r="4.6" fill="none" stroke="%s" stroke-width="1.4" stroke-dasharray="2.3 1.7"/>' % FG
    return '<svg class="g" viewBox="0 0 12 12" width="%d" height="%d" aria-hidden="true">%s</svg>' % (size, size, inner)


LEG = ('<div class="legend"><span>%s From published data</span><span>%s Computed here</span><span>%s Our assumption</span>'
       '<span style="color:#8d97a6">Tap any number to see where it comes from</span></div>') % (glyph("data"), glyph("calc"), glyph("assumed"))


def tile(label, kind, num, unit, color, ctx):
    return ('<div class="tile"><div class="tl">%s%s</div><div class="num" style="color:%s">%s<small>%s</small></div><div class="ctx">%s</div></div>'
            % (glyph(kind), label, color, num, unit, ctx))


# ---- lane svg (real data)
W, H = 1216, 262
pl, pr, pt, pb = 44, 176, 46, 36
X = lambda k: pl + (W - pl - pr) * k / (n - 1)
lo = math.floor(min(min(el), min(sky))) - 1
hi = math.ceil(max(max(el), max(sky))) + 1
Y = lambda v: pt + (H - pt - pb) * (hi - v) / (hi - lo)
skypts = " L".join("%.1f,%.1f" % (X(k), Y(sky[k])) for k in range(n))
skypoly = "M%.1f,%.1f L%s L%.1f,%.1f Z" % (X(0), Y(lo), skypts, X(n - 1), Y(lo))


def segs(cond):
    out, cur = [], []
    for k in range(n):
        if cond(k): cur.append(k)
        else:
            if cur: out.append(cur); cur = []
    if cur: out.append(cur)
    return out


def path_of(ks):
    if len(ks) == 1: ks = ks * 2
    return "M" + " L".join("%.1f,%.1f" % (X(k), Y(el[k])) for k in ks)


vis_paths = " ".join(path_of(ks) for ks in segs(lambda k: vis[k] > 1e-9))
hid_paths = " ".join(path_of(ks) for ks in segs(lambda k: vis[k] <= 1e-9))
t0 = parse(ep[0])
grid = ""
for v in range(math.ceil(lo), math.floor(hi) + 1):
    lab = ("0°" if v == 0 else (("+%d°" % v) if v > 0 else ("%s%d°" % (MINUS, abs(v)))))
    grid += '<line x1="%d" x2="%d" y1="%.1f" y2="%.1f" stroke="rgba(255,255,255,%s)" stroke-width="1"/>' % (pl, W - pr, Y(v), Y(v), ".16" if v == 0 else ".05")
    grid += '<text class="ax" x="%d" y="%.1f" text-anchor="end">%s</text>' % (pl - 8, Y(v) + 4, lab)
months = ""
for m in range(1, 13):
    tm = dt.datetime(2027, m, 1, tzinfo=dt.timezone.utc)
    k = (tm - t0).total_seconds() / 3600.0
    months += '<line x1="%.1f" x2="%.1f" y1="%.1f" y2="%.1f" stroke="rgba(255,255,255,.18)"/><text class="ax" x="%.1f" y="%d">%s</text>' % (X(k), X(k), H - pb, H - pb + 5, X(k) + 4, H - 10, tm.strftime("%b"))
bx1, bx2 = X(i0), X(min(j0 + 1, n - 1))
dark_label = "Longest dark spell: %s days (%s to %s)" % (f1(dark_t), dm(e0), dm(e1))
labs = [["Sun", Y(el[-1]), GOLD, "Sun"], ["Skyline toward the Sun", Y(sky[-1]), HOR, "Skyline toward the Sun"], ["Flat horizon (0°)", Y(0), MUT, "Flat horizon (0°)"]]
labs.sort(key=lambda t: t[1])
for q in range(1, len(labs)):
    if labs[q][1] - labs[q - 1][1] < 17: labs[q][1] = labs[q - 1][1] + 17
rlab = "".join('<text x="%d" y="%.1f" fill="%s" font-size="12.5" font-weight="500">%s</text>' % (W - pr + 10, l[1] + 4, l[2], l[3]) for l in labs)
svg = (
    '<svg viewBox="0 0 %d %d" width="%d" height="%d">' % (W, H, W, H)
    + '<text class="ax" x="%d" y="14" >Degrees above a flat horizon</text>' % pl
    + grid
    + '<path d="%s" fill="%s"/><path d="M%s" fill="none" stroke="%s" stroke-width="1" opacity=".85"/>' % (skypoly, GRD, skypts, HOR)
    + '<rect x="%.1f" y="%d" width="%.1f" height="%d" fill="rgba(230,234,239,.07)" stroke="%s" stroke-dasharray="3 3"/>' % (bx1, pt, bx2 - bx1, H - pt - pb, MUT)
    + '<path d="%s" fill="none" stroke="#8d97a6" stroke-width="1.4" stroke-dasharray="3 3"/>' % hid_paths
    + '<path d="%s" fill="none" stroke="%s" stroke-width="1.8"/>' % (vis_paths, GOLD)
    + '<path d="M%.1f,%d V%d H%.1f V%d" fill="none" stroke="%s" stroke-width="1.4"/>' % (bx1, pt - 4, pt - 12, bx2, pt - 4, FG)
    + '<text x="%.1f" y="%d" text-anchor="middle" fill="%s" font-size="14" font-weight="600">%s</text>' % ((bx1 + bx2) / 2, pt - 19, FG, dark_label)
    + months + rlab
    + '<text class="ax" x="%d" y="%d">2027, UTC</text>' % (W - pr + 10, H - 10)
    + '</svg>')

# ---- Mock A (desktop answer strip)
d_sun = dl(sunlit_t, sunlit_f)
tilesA = (tile("Sunlit time", "calc", f1(sunlit_t), "%", GOLD, "of 2027 &middot; flat horizon <b>%s%s%%</b>" % (f1(sunlit_f), NB))
          + tile("Longest dark spell", "calc", f1(dark_t), "days", FG, "%s to %s UTC<br>flat horizon <b>%s days</b>" % (dm(e0, True), dm(e1, True), f1(dark_f)))
          + tile("Earth in view", "calc", f1(earth_t), "%", BLUE, "of 2027 &middot; longest gap <b>%s days</b>" % f1(gap_t)))
mockA = ('<section class="card" id="mockA"><p class="note">Mock A &middot; answer line, keynote stats, annotated lane (desktop Overview, proposal)</p>'
         '<div class="head"><div class="kicker">Connecting ridge &middot; 89.46&deg;S 222.51&deg;E &middot; all of 2027, one reading per hour &middot; 240&nbsp;m terrain map &middot; eye height 2&nbsp;m</div>%s</div>'
         '<h2 class="hl">In sunlight <span style="color:%s">%s%s%%</span> of 2027</h2>'
         '<p class="sub">That is %d points more than a flat horizon would give (%s%s%%). The longest dark spell lasts %s days, %s to %s.</p>'
         '<div class="tiles">%s</div>'
         '<div class="lanehead">The Sun against the skyline, all of 2027</div>%s'
         '<div class="lanecap">Gold line: Sun above the skyline. Dashed grey: Sun hidden behind it. Brown fill: the skyline in the direction of the Sun.</div></section>'
         % (LEG, GOLD, f1(sunlit_t), NB, round(d_sun), f1(sunlit_f), NB, f1(dark_t), dm(e0), dm(e1), tilesA, svg))

# ---- Mock B (real vs flat table)
def trow(lab, sub, a, b, delta, muted=False, pre=""):
    chip = '<span class="chip%s">%s</span>' % (" m" if muted else "", delta)
    return '<tr><td><div class="lab">%s<small>%s</small></div></td><td class="v">%s%s</td><td class="v">%s%s</td><td>%s</td></tr>' % (lab, sub, pre, a, pre, b, chip)

rowsB = (trow("Sunlit time", "share of 2027 with any Sun above the skyline", "%s<i>%%</i>" % f1(sunlit_t), "%s<i>%%</i>" % f1(sunlit_f), "%s points" % sg(d_sun))
         + trow("Average Sun showing", "how much of the Sun's face is above the skyline", "%s<i>%%</i>" % f1(disc_t), "%s<i>%%</i>" % f1(disc_f), "%s points" % sg(dl(disc_t, disc_f)))
         + trow("Longest dark spell", "longest unbroken time with no Sun", "%s<i>days</i>" % f1(dark_t), "%s<i>days</i>" % f1(dark_f), "%s days shorter" % f1(dl(dark_f, dark_t)))
         + trow("Longest sunny stretch", "still going when the year ended", "<em>at least</em>%s<i>days</i>" % f1(sunny_t), "<em>at least</em>%s<i>days</i>" % f1(sunny_f), "both cut off at year end", muted=True)
         + trow("Earth in view", "share of 2027 with Earth above the skyline", "%s<i>%%</i>" % f1(earth_t), "%s<i>%%</i>" % f1(earth_f), "%s points" % sg(dl(earth_t, earth_f)))
         + trow("Longest gap without Earth", "longest unbroken time Earth is out of view", "%s<i>days</i>" % f1(gap_t), "%s<i>days</i>" % f1(gap_f), "%s days shorter" % f1(dl(gap_f, gap_t))))
mockB = ('<section class="card" style="flex:1 1 auto" id="mockB"><p class="note">Mock B &middot; the "Terrain / Flat" table, columns that explain themselves (proposal)</p>'
         '<div class="tblhead"><h3>Real skyline vs a flat horizon</h3><div class="basis">Connecting ridge &middot; all of 2027 &middot; hourly</div></div>'
         '<table><thead><tr><th>What it measures</th><th>Real skyline</th><th>Flat horizon (0&deg;)</th><th>Real skyline is&hellip;</th></tr></thead><tbody>%s</tbody></table>'
         '<p class="lanecap" style="margin-top:12px">Differences use the numbers as shown. Times are good to about an hour. Flat horizon means the ground is level and nothing blocks the view.</p></section>' % rowsB)

# ---- Mock C (phone)
def prow(label, kind, num, unit, color, ctx):
    return '<div class="prow"><div class="tl">%s%s</div><div class="num" style="color:%s">%s<small>%s</small></div><div class="ctx">%s</div></div>' % (glyph(kind), label, color, num, unit, ctx)

mockC = ('<section id="mockC"><p class="note">Mock C &middot; phone first screen (390 px, proposal)</p><div class="phone">'
         '<h1>Connecting ridge</h1><div class="kicker">89.46&deg;S 222.51&deg;E &middot; all of 2027</div>'
         '<h2>In sunlight <span style="color:%s">%s%s%%</span> of 2027</h2>'
         '<p class="sub">%d points more than a flat horizon. Longest dark spell: %s days.</p>'
         '<div style="margin-top:14px">%s%s%s</div><div class="btn">Watch the year</div></div></section>'
         % (GOLD, f1(sunlit_t), NB, round(d_sun), f1(dark_t),
            prow("Sunlit time", "calc", f1(sunlit_t), "%", GOLD, "flat horizon %s%s%%" % (f1(sunlit_f), NB)),
            prow("Longest dark spell", "calc", f1(dark_t), "days", FG, "%s to %s" % (dm(e0), dm(e1))),
            prow("Earth in view", "calc", f1(earth_t), "%", BLUE, "longest gap %s days" % f1(gap_t))))

# ---- Mock D (provenance)
ev = sun["evidence"]
mockD = ('<section class="card" id="mockD"><p class="note">Mock D &middot; provenance: one glyph, one visible legend, detail on tap (proposal)</p>'
         '%s'
         '<div style="margin-top:14px">'
         '<div class="exh">%s Sun and skyline <span class="basis">All of 2027 &middot; hourly &middot; 240&nbsp;m terrain map &middot; eye height 2&nbsp;m</span></div>'
         '<div class="exh">%s Mission-fit weights <span class="basis">Our assumption &middot; change them and the score changes</span></div>'
         '<div class="exh">%s Moon picture <span class="basis">NASA colour map &middot; for looks only</span></div></div>'
         '<div class="drawer"><h4>Sunlit time &middot; %s%s%% &middot; where this comes from</h4>'
         '<p>We worked this out from NASA&rsquo;s Sun and Moon position tables and a NASA height map of the Moon. A reading counts as sunlit if any part of the Sun&rsquo;s face is above the skyline. We take one reading an hour, so times are good to about an hour.</p>'
         '<div class="acc"><span>Method &#9656;</span><span>Sources (%d) &#9656;</span><span>Limits (%d) &#9656;</span></div></div></section>'
         % (LEG, glyph("calc", 16), glyph("assumed", 16), glyph("data", 16), f1(sunlit_t), NB, len(ev["sources"]), len(ev["limitations"])))

html = ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body>'
        '<p class="note">INFO lens mocks (proposal) &middot; real Connecting ridge numbers from the 2027 hourly timeline &middot; not the shipped UI</p>'
        '%s<div class="row">%s<div style="flex:none">%s</div></div>%s</body></html>'
        % (fontcss, CSS, mockA, mockB, mockC, mockD))
(OUT / "mock-info.html").write_text(html, encoding="utf-8")

render = """import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 });
await page.goto('file://%s/mock-info.html');
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: '%s/mock-info.png', fullPage: true });
for (const id of ['mockA','mockB','mockC','mockD']) await page.locator('#'+id).screenshot({ path: '%s/mock-'+id+'.png' });
await browser.close();
console.log('rendered');
""" % (OUT, OUT, OUT)
(OUT / "render-mock.mjs").write_text(render)
r = subprocess.run(["node", str(OUT / "render-mock.mjs")], capture_output=True, text=True, timeout=120)
print("render:", r.returncode, r.stdout.strip(), r.stderr.strip()[:600])

# ---- exact UI strings (for the rewrite sheet) + NBSP check
J = OUT / "json"
for p in ["overview", "illumination", "terrain", "compare", "data"]:
    dd = json.load(open(J / f"{p}-desktop.json")); txt = dd["innerText"]
    print(f"## {p}: NBSP={txt.count(chr(0xa0))} NNBSP={txt.count(chr(0x202f))} thin={txt.count(chr(0x2009))}")
    seen, c = set(), 0
    for ln in txt.split("\n"):
        ln = ln.strip()
        if len(ln) >= 62 and ln not in seen and c < (12 if p == "data" else 24):
            seen.add(ln); c += 1; print("  -", ln[:175])
pats = [r"^Sun elevation", r"^At 2027", r"Horizon elevation", r"^Surface height", r"^Time with", r"^Slope", r"^Roughness", r"^Footprint", r"^Height", r"Speed", r"demo", r"cited", r"API ready", r"^start|^Start", r"Duration", r"^Mission fit", r"Clear lead", r"Stable", r"directed", r"^Best on", r"gives up", r"Hard limits", r"sample"]
allt = {p: json.load(open(J / f"{p}-desktop.json"))["innerText"].split("\n") for p in ["overview", "illumination", "terrain", "compare", "data"]}
print("## targeted labels")
for pt_ in pats:
    got = 0
    for p, lines in allt.items():
        for ln in lines:
            if re.search(pt_, ln.strip()) and got < 2:
                got += 1; print(f"  [{pt_}] {p}: {ln.strip()[:150]}")
