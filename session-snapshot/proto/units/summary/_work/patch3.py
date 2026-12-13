p=open('panel.js',encoding='utf-8').read()
def rep(old,new,count=1):
    global p
    assert p.count(old)==count, (p.count(old), old[:90])
    p=p.replace(old,new)

# slope chart: clipped sites -> one hollow marker + a count label (no vertical stacking)
rep('''  for (const d of dots) { if (d.me) continue; s += d.clipped ? `<circle cx="${d.px.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${r - 0.5}" fill="none" style="stroke:var(--fg-press)" stroke-width="1.5"/>` : `<circle cx="${d.px.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${r}" style="fill:var(--fg-press)" fill-opacity=".55"/>`; }''',
    '''  for (const d of dots) { if (d.me || d.clipped) continue; s += `<circle cx="${d.px.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${r}" style="fill:var(--fg-press)" fill-opacity=".55"/>`; }''')
rep('''  const cl = dots.filter((d) => d.clipped); if (cl.length) { const top = cl.reduce((a, b) => (b.y < a.y ? b : a)); s += tx(top.px - 9, top.y + 4, `${cl.length} sites > ${axisMax}°`, { anchor: "end", fill: "var(--fg-press)", size: 11, halo: true }); }''',
    '''  const cl = dots.filter((d) => d.clipped); if (cl.length) { s += `<circle cx="${w - padR - 3}" cy="${axisY - 8}" r="3" fill="none" style="stroke:var(--fg-press)" stroke-width="1.5"/>` + tx(w - padR - 11, axisY - 4.5, `${cl.length} sites above ${axisMax}°`, { anchor: "end", fill: "var(--fg-press)", size: 11, halo: true }); }''')

# wording
rep('''<div class="means">The Sun is up about ${Math.round(sunDays)} days out of 365 and Earth about 3 hours in every 5. ${P.darkRuns.length} dark spells add up to ${(hiddenHours / 24).toFixed(0)} days; ${P.outRuns.length} outages hide Earth. Times are UTC.</div>''',
    '''<div class="means">Sunlight reaches the site for about ${Math.round(sunDays)} of 365 days' worth of time, Earth for about 3 hours in every 5. ${P.darkRuns.length} dark spells add up to ${(hiddenHours / 24).toFixed(0)} days; ${P.outRuns.length} outages hide Earth. Times are UTC.</div>''')
rep('''<div class="means">95 % of the footprint is flatter than ${f1(fp.slope_p95_deg)}°. A 20 m DEM cannot see rocks or craters smaller than about 20 m. Height is from the 240 m DEM (the 20 m DEM says ${Math.round(terr.height_m).toLocaleString("en-GB")} m).</div>''',
    '''<div class="means">95 % of the footprint is flatter than ${f1(fp.slope_p95_deg)}°; roughness is the RMS bumpiness over 100 m. A 20 m DEM cannot see rocks or craters smaller than about 20 m. Height is from the 240 m DEM (the 20 m DEM says ${Math.round(terr.height_m).toLocaleString("en-GB")} m).</div>''')
rep('''<div class="sky-title"><b>Skyline seen from the site</b><span>terrain height around the full 360°</span></div>''',
    '''<div class="sky-title"><b>Skyline seen from the site</b>${chip(tl.horizon.evidence?.kind ?? "calculation")}<span>${tl.horizon.az.length} directions to ${tl.horizon.maxRangeM / 1000} km, eye ${tl.raw.observer.observer_height_m} m up</span>${chip("assumption")}</div>''')
open('panel.js','w',encoding='utf-8').write(p)
c=open('panel.css').read()
c=c.replace('.sky-title { display: flex; flex-wrap: wrap; gap: 2px 10px; align-items: baseline; }','.sky-title { display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: center; }')
open('panel.css','w').write(c)
print('patched3')
