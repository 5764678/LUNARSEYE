import re
p=open('panel.js',encoding='utf-8').read()
def rep(old,new,count=1):
    global p
    assert p.count(old)==count, (p.count(old), old[:90])
    p=p.replace(old,new)

# (c) clip label to the left of the hollow dots
rep('''  if (clipLabel) { const cl = dots.filter((d) => d.clipped); if (cl.length) { const top = Math.min(...cl.map((d) => d.y)); s += tx(w - padR - 8, top - 5, clipLabel(cl.length), { anchor: "end", fill: "var(--fg-press)", size: 11, halo: true }); } }''',
'''  if (clipLabel) { const cl = dots.filter((d) => d.clipped); if (cl.length) { const top = cl.reduce((a, b) => (b.y < a.y ? b : a)); s += tx(top.px - 9, top.y + 4, clipLabel(cl.length), { anchor: "end", fill: "var(--fg-press)", size: 11, halo: true }); } }''')

# (d) slope range: label only 0 and 10
rep('''+ tx(px, ay + 16, `${t}°`, { anchor: t === 0 ? "start" : t === axisMax ? "end" : "middle" }); }''',
    '''+ (t === 5 ? "" : tx(px, ay + 16, `${t}°`, { anchor: t === 0 ? "start" : "end" })); }''')

# (e) skyline label positions
rep('''s += tx(w - padR - 4, y(0) - 5, "flat horizon", { anchor: "end", fill: "#c3cbd6", halo: true });''',
    '''s += tx(w - padR - 4, y(0) + 14, "0° = flat horizon", { anchor: "end", fill: "#c3cbd6", halo: true });''')

# (b) legends
rep('"gold = Sun visible · dark = hidden by terrain"','"gold = Sun · dark = hidden"')
rep('"blue = Earth in view · dark = out of view"','"blue = Earth · dark = out of view"')
rep('const showLegend = legend && lEnd < w - legend.length * 6.6 - 10;','const showLegend = legend && lEnd < w - legend.length * 6.4 - 14;')

# (a) band margin trick removed
rep('''    W(name).style.marginTop = `${TOP}px`;\n''','')

# (h) howto / means / footer shortening
rep('''<div class="howto"><span><b>How to read this.</b> Each dot is one of the ${n} cited sites; the white-ringed dot is this one. Ranks compare one number at a time, never an overall score.</span></div>''',
    '''<div class="howto"><span><b>How to read this.</b> One dot per cited site (${n}); the white-ringed dot is this site.</span></div>''')
rep('''<div class="means">Sunlight is there about ${Math.round(sunDays)} days out of 365; Earth about 3 hours in every 5. ${P.darkRuns.length} dark spells hide the Sun for ${(hiddenHours / 24).toFixed(0)} days in total; ${P.outRuns.length} outages hide Earth. Times are UTC.</div>''',
    '''<div class="means">The Sun is up about ${Math.round(sunDays)} days out of 365 and Earth about 3 hours in every 5. ${P.darkRuns.length} dark spells add up to ${(hiddenHours / 24).toFixed(0)} days; ${P.outRuns.length} outages hide Earth. Times are UTC.</div>''')
rep('''<div class="means">95 % of the ${fp.cell_count} footprint cells are flatter than ${f1(fp.slope_p95_deg)}°; the steepest is ${f1(fp.slope_max_deg)}°. The 20 m DEM cannot see rocks or craters smaller than about 20 m. Height: 240 m regional DEM; the 20 m DEM says ${Math.round(terr.height_m).toLocaleString("en-GB")} m.</div>''',
    '''<div class="means">95 % of the footprint is flatter than ${f1(fp.slope_p95_deg)}°. A 20 m DEM cannot see rocks or craters smaller than about 20 m. Height is from the 240 m DEM (the 20 m DEM says ${Math.round(terr.height_m).toLocaleString("en-GB")} m).</div>''')
rep('''<div><b>Rank rule.</b> Position among the ${n} cited sites on one number (ties share a rank). Better = more sunlight, more Earth, shorter darkness and outage, gentler slope, smoother ground (the compare table's direction). Height has no direction.</div>
    <div><b>Honesty.</b> Earth in view is geometric line of sight, not a radio link. Coordinates are DEM tile centres, not landing points. The ring radius is an adjustable assumption.</div>''',
'''<div><b>Rank rule.</b> Position among the ${n} cited sites on one number, ties share a rank. Higher rank = more sunlight, more Earth, shorter darkness or outage, gentler slope, smoother ground (the compare table's direction). No overall score.</div>
    <div><b>Honesty.</b> Earth in view is geometric line of sight, not a radio link. Coordinates are DEM tile centres, not landing points.</div>''')

# (g) hero row-2 cells: number with the dates beside it
rep('''        <div class="big-num sun-text">${(sunT.longest_hidden_s / 86400).toFixed(1)}<small>days</small></div>
        <div class="mnote mono">${utc(ld.startMs)} → ${utc(ld.endMs)}</div>''',
'''        <div class="mrow" data-pin="spell"><div class="big-num sun-text">${(sunT.longest_hidden_s / 86400).toFixed(1)}<small>days</small></div>
          <div class="mnote mono dates">${utc(ld.startMs)}<br>→ ${utc(ld.endMs)}</div></div>''')
rep('''        <div class="big-num earth-text">${(eaT.longest_hidden_s / 86400).toFixed(1)}<small>days</small></div>
        <div class="mnote mono">${utc(lo.startMs)} → ${utc(lo.endMs)}</div>''',
'''        <div class="mrow"><div class="big-num earth-text">${(eaT.longest_hidden_s / 86400).toFixed(1)}<small>days</small></div>
          <div class="mnote mono dates">${utc(lo.startMs)}<br>→ ${utc(lo.endMs)}</div></div>''')

# (f) degree sign as full-size unit
rep('''<div class="big-num md">${f1(terr.slope_at_site.slope_deg)}<small>°</small></div>''','''<div class="big-num md">${f1(terr.slope_at_site.slope_deg)}<small class="deg">°</small></div>''')
rep('''<div class="mnote">Gentler than <b>${gentler} of the other ${n - 1}</b> sites (median ${f1(median("slope_at_site_deg"))}°). Map: slope of each 20 m cell.</div>''',
    '''<div class="mnote">Gentler than <b>${gentler} of the other ${n - 1}</b> sites; median of all ${n}: ${f1(median("slope_at_site_deg"))}°. Map = slope of each 20 m cell.</div>''')
open('panel.js','w',encoding='utf-8').write(p)

c=open('panel.css').read()
c=c.replace('.bwrap { position: relative; }','.bwrap { position: relative; padding-top: 18px; }')
c=c.replace('.panel .big-num.md { font-size: 32px; }','.panel .big-num.md { font-size: 32px; }\n.panel .big-num small.deg { font: 600 28px/1 var(--font-mono); color: var(--fg); margin-left: 1px; }\n.mnote.dates { line-height: 1.3; white-space: nowrap; }')
open('panel.css','w').write(c)
print("patched")
