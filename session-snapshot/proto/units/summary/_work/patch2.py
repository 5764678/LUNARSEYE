p=open('panel.js',encoding='utf-8').read()
def rep(old,new,count=1):
    global p
    assert p.count(old)==count, (p.count(old), old[:90])
    p=p.replace(old,new)

# --- new combined slope chart (27-site dots on a 0-10 deg axis + this site's footprint range bar)
a=p.index('/* ---------------------------------------------------------------- slope range bar')
b=p.index('/* ---------------------------------------------------------------- footprint map')
new_chart='''/* ---------------------------------------------------------------- slope: the 27 sites' slope-at-site as dots (0-10 deg), and this site's footprint mean / p95 / max as a range bar */
function slopeChartSVG(w, f, values, id, axisMax = 10) {
  const h = 104, padL = 8, padR = 10, r = 3.5, axisY = 36;
  const x = d3.scaleLinear().domain([0, axisMax]).range([padL, w - padR]).clamp(true);
  const dots = values.map((d) => ({ ...d, me: d.id === id, clipped: d.v > axisMax, px: x(d.v) })).sort((a, b) => (b.me - a.me) || a.px - b.px);
  const placed = [], step = 2 * r * 0.9;
  for (const d of dots) {
    const rr = d.me ? 6.2 : r; let y = 0;
    for (let k = 0; k < 9; k++) { y = axisY - 4 - rr - k * step; if (placed.every((q) => Math.hypot(q.px - d.px, q.y - y) >= q.r + rr + 0.5)) break; }
    d.y = y; placed.push({ px: d.px, y, r: rr });
  }
  let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="slope at site of the 27 sites, and this site's footprint slope mean, p95 and max">`;
  s += `<line x1="${padL}" x2="${w - padR}" y1="${axisY}" y2="${axisY}" style="stroke:var(--control-line)"/>`;
  for (const t of [0, 5, 10]) { const px = x(t); s += `<line x1="${px}" x2="${px}" y1="${axisY}" y2="${axisY + 4}" style="stroke:var(--control-line)"/>` + tx(px, axisY + 15, `${t}°`, { anchor: t === 0 ? "start" : t === axisMax ? "end" : "middle" }); }
  for (const d of dots) { if (d.me) continue; s += d.clipped ? `<circle cx="${d.px.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${r - 0.5}" fill="none" style="stroke:var(--fg-press)" stroke-width="1.5"/>` : `<circle cx="${d.px.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${r}" style="fill:var(--fg-press)" fill-opacity=".55"/>`; }
  const me = dots.find((d) => d.me);
  s += `<circle cx="${me.px.toFixed(1)}" cy="${me.y.toFixed(1)}" r="8" style="fill:var(--plate)"/><circle cx="${me.px.toFixed(1)}" cy="${me.y.toFixed(1)}" r="6.4" fill="#f4f7fa"/><circle cx="${me.px.toFixed(1)}" cy="${me.y.toFixed(1)}" r="4.1" style="fill:var(--fg-press)"/>`;
  s += tx(me.px - 10, me.y - 7, `this site ${f1(me.v)}°`, { anchor: "end", fill: "var(--fg)", weight: 600, halo: true });
  const cl = dots.filter((d) => d.clipped); if (cl.length) { const top = cl.reduce((a, b) => (b.y < a.y ? b : a)); s += tx(top.px - 9, top.y + 4, `${cl.length} sites > ${axisMax}°`, { anchor: "end", fill: "var(--fg-press)", size: 11, halo: true }); }
  // this site's footprint range
  const y0 = 70, bh = 10;
  s += tx(w - padR, 63, "this site: the 16 cells in the ring", { anchor: "end", size: 11, fill: "var(--fg-press)" });
  s += `<rect x="${x(0)}" y="${y0}" width="${x(f.p95) - x(0)}" height="${bh}" rx="2" style="fill:var(--line-strong)"/>`;
  s += `<rect x="${x(f.mean).toFixed(1)}" y="${y0}" width="${(x(f.max) - x(f.mean)).toFixed(1)}" height="${bh}" fill="#c3cbd6" opacity=".92"/>`;
  for (const v of [f.mean, f.p95, f.max]) s += `<line x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${y0 - 3}" y2="${y0 + bh + 3}" stroke="#f4f7fa" stroke-width="2"/>`;
  s += `<line x1="${x(f.mean).toFixed(1)}" x2="${x(f.mean).toFixed(1)}" y1="${y0 + bh + 3}" y2="${y0 + bh + 8}" style="stroke:var(--control-line)"/>` + tx(x(f.mean) + 3, h - 3, `mean ${f1(f.mean)}°`, { anchor: "end", fill: "var(--fg-press)" });
  s += `<line x1="${x(f.p95).toFixed(1)}" x2="${x(f.p95).toFixed(1)}" y1="${y0 + bh + 3}" y2="${y0 + bh + 8}" style="stroke:var(--control-line)"/>` + tx(x(f.p95) - 3, h - 3, `p95 ${f1(f.p95)}° · max ${f1(f.max)}°`, { anchor: "start", fill: "var(--fg-press)" });
  return s + "</svg>";
}

'''
p=p[:a]+new_chart+p[b:]

rep('''  put("slope-range", slopeRangeSVG(wOf(W("slope-range")), { mean: fp.slope_mean_deg, p95: fp.slope_p95_deg, max: fp.slope_max_deg }, terr.slope_at_site.slope_deg));''',
    '''  put("slope-range", slopeChartSVG(wOf(W("slope-range")), { mean: fp.slope_mean_deg, p95: fp.slope_p95_deg, max: fp.slope_max_deg }, sv("slope_at_site_deg"), site.id));''')

# band spacing: label above each bar; months row without top padding
rep('const bw = wOf(W("bar-sun")), BH = 14, TOP = 18;','const bw = wOf(W("bar-sun")), BH = 14, TOP = 24;')
rep('<div class="brow"><span class="blab"></span><div class="bwrap"><div class="slot" data-slot="months" style="height:16px"></div></div></div>','<div class="brow"><span class="blab"></span><div class="bwrap m"><div class="slot" data-slot="months" style="height:16px"></div></div></div>')
rep('${tx(lx, top - 10, text, { anchor, size: 12.5, fill: "#f4f7fa", weight: 600 })}','${tx(lx, top - 11, text, { anchor, size: 12.5, fill: "#f4f7fa", weight: 600 })}')
rep('${showLegend ? tx(w, top - 10, legend,','${showLegend ? tx(w, top - 11, legend,')
# skyline: flat-horizon label above the 0 line
rep('''s += tx(w - padR - 4, y(0) + 14, "0° = flat horizon", { anchor: "end", fill: "#c3cbd6", halo: true });''','''s += tx(w - padR - 4, y(0) - 5, "0° = flat horizon", { anchor: "end", fill: "#c3cbd6", halo: true });''')
# verdict wording: tighter, no orphan line
rep('''never dark for more than <span class="mono">${days1(sunT.longest_hidden_s)}</span>; <span class="earth">Earth in view <span class="mono">${pct1(eaT.visible_time_fraction)}</span> of the time</span> (${o(rank.earth)}); <span class="terr">ground gentler than at ${gentler} of the other ${n - 1} sites</span> (slope <span class="mono">${f1(terr.slope_at_site.slope_deg)}°</span>).`;''',
    '''never dark for more than <span class="mono">${days1(sunT.longest_hidden_s)}</span>; <span class="earth">Earth in view <span class="mono">${pct1(eaT.visible_time_fraction)}</span></span> (${o(rank.earth)}); <span class="terr">ground gentler than at ${gentler} of the other ${n - 1} sites</span> (slope <span class="mono">${f1(terr.slope_at_site.slope_deg)}°</span>).`;''')
rep('<b>How to read this.</b> One dot per cited site (${n}); the white-ringed dot is this site.','<b>How to read this.</b> One dot per cited site; the white-ringed dot is this site.')
# slope note shorter
rep('''sites; median of all ${n}: ${f1(median("slope_at_site_deg"))}°. Map = slope of each 20 m cell.</div>''','''sites (median of all ${n}: ${f1(median("slope_at_site_deg"))}°). The map shows each 20 m cell.</div>''')
open('panel.js','w',encoding='utf-8').write(p)

c=open('panel.css').read()
c=c.replace('.bwrap { position: relative; padding-top: 18px; }','.bwrap { position: relative; padding-top: 24px; }\n.bwrap.m { padding-top: 3px; }')
open('panel.css','w').write(c)
print('patched2')
