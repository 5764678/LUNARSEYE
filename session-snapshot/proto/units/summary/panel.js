// units/summary/panel.js — builds the redesigned side panel into #stage (2d.html at 520 px and, unchanged, at 390 px for the phone view).
// Every number below is computed in code from the real API data in /data (and the 20 m DEM window in /assets).
import { loadPanel, f1, pct1, days1, ord, chip, utc, utcDay, band, NBSP, MINUS, compass16 } from "./panel-lib.js";
import { RAMPS, loadScene } from "/shared/terrain.js";
import { fmtLat, fmtLon } from "/shared/geo.js";
import { textW, ringSVG, stripSVG, stripInfo, skyDots, dumbbellSVG, paintBarcode, monthAxisSVG, spellOverlaySVG, slopeBarSVG, footmapSVG, rampLegendSVG, buildSky, miniSkySVG, windowsSVG, stackBarSVG, esc } from "./charts.js";

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const signed = (v, unit, d = 1) => `${v < 0 ? MINUS : "+"}${Math.abs(v).toFixed(d)}${NBSP}${unit}`;
const pctS = (f) => `${(f * 100).toFixed(1)}${NBSP}%`;
const dS = (s) => `${(s / 86400).toFixed(1)}${NBSP}d`;
const r1 = (v) => Math.round(v * 10) / 10, pctR = (f) => r1(f * 100), dR = (s) => r1(s / 86400);   // displayed values: every change chip is the difference of the numbers printed beside it
const nf = (v) => Math.round(v).toLocaleString("en-GB");

export async function buildPanel(root) {
  await Promise.all([document.fonts.ready, ...['600 13px "IBM Plex Mono"', '400 13px "IBM Plex Mono"', '400 13px "IBM Plex Sans"', '500 13px "IBM Plex Sans"', '600 13px "IBM Plex Sans"'].map((f) => document.fonts.load(f))]);
  const P = await loadPanel();
  const grid = await loadScene();
  const { tl, tl30, terr, rank, site, n, sky, joint } = P;
  const sunT = tl.sun.summary.terrain, sunF = tl.sun.summary.flat, eaT = tl.earth.summary.terrain, eaF = tl.earth.summary.flat;
  const fp = terr.footprint, evK = (o) => o?.evidence?.kind ?? "calculation";
  const ld = P.longestDark, lo = P.longestOut;
  const o = (r) => `${r.ties ? "tied " : ""}${ord(r.rank)} of ${r.n}`;
  const median = (k) => { const a = P.vals(k).map((v) => v.v).sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
  const earthNever = P.vals("earth_visible_fraction").filter((v) => v.v === 0).length;
  const heightM = P.me.surface_height_m, tanSlope = Math.tan(terr.slope_at_site.slope_deg * Math.PI / 180);
  let lower = 0; for (let i = 0; i < grid.h.length; i++) if (grid.h[i] < heightM) lower++;
  const lowerShare = lower / grid.h.length;
  const gainPts = pctR(sunT.visible_time_fraction) - pctR(sunF.visible_time_fraction), helps = gainPts > 0;
  const cursorMs = tl.t[0], cEl = tl.sun.el[0], cSky = P.horizonAt(tl.sun.az[0]), eEl = tl.earth.el[0], eSky = P.horizonAt(tl.earth.az[0]);
  const tm = (ms) => utc(ms, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

  /* ---------- generated sentences (all numbers from the data; the word rule is printed in the footer) ---------- */
  const sunBand = band(rank.sun.rank, n), slopeBand = band(rank.slope.rank, n);
  const verdict = `<span class="sun">${cap(sunBand)} for sunlight (${o(rank.sun)})</span> — the Sun is above the skyline <span class="mono">${pctS(sunT.visible_time_fraction)}</span> of 2027 (<span class="mono">${signed(gainPts, "pts")}</span> vs a flat Moon), longest dark spell <span class="mono">${dS(sunT.longest_hidden_s)}</span>; <span class="earth">Earth in view <span class="mono">${pctS(eaT.visible_time_fraction)}</span></span> (${o(rank.earth)}); <span class="terr">ground ${slopeBand}</span> for gentleness (slope <span class="mono">${f1(terr.slope_at_site.slope_deg)}°</span>, ${o(rank.slope)}).`;
  const flip = helps
    ? `Terrain helps here: the skyline dips below the flat horizon in <span class="mono">${(sky.negShare * 100).toFixed(0)} %</span> of directions, because the site stands higher than <span class="mono">${(lowerShare * 100).toFixed(0)} %</span> of the ground in the ${nf(2 * grid.half / 1000)} km square around it (<span class="mono">${nf(heightM)} m</span> above the reference sphere).`
    : `Terrain hurts here: the skyline climbs to <span class="mono">+${sky.maxEl.toFixed(1)}°</span> and blocks the Sun.`;
  const longRuns = P.darkRuns.filter((r) => r.n >= 240), lastWin = sunT.visible_windows.at(-1);
  const meansHero = `In plain words: some of the Sun's disc was up for ${pctS(sunT.visible_time_fraction)} of the ${nf(tl.n)} hours of 2027, in ${sunT.visible_windows.length} sunlit windows. ${longRuns.length} dark spells of ${Math.min(...longRuns.map((r) => r.n / 24)).toFixed(1)}–${Math.max(...longRuns.map((r) => r.n / 24)).toFixed(1)} d (${utcDay(longRuns[0].startMs)} → ${utcDay(longRuns.at(-1).endMs)})${lastWin.censored_end ? `; from ${utcDay(Date.parse(lastWin.start_utc))} the Sun stays up to the end of 2027 (at least ${days1(lastWin.duration_s)})` : ""}. Earth has ${P.passRuns.length} passes (longest ${days1(P.longestPass.n * 3600)}); neither body was up for at most ${days1(joint.longestNeither.n * 3600)} in a row (from ${utc(joint.longestNeither.startMs)}). Times are UTC.`;

  /* ---------- terrain-vs-flat rows (the live panel's ten numbers + rank among the 27 where the compare table has one) ---------- */
  const rowsSun = [
    { label: "Mean visible Sun disc", t: sunT.mean_visible_disk_fraction, f: sunF.mean_visible_disk_fraction, kind: "pct", rank: rank.disc },
    { label: "Time with direct sunlight", t: sunT.visible_time_fraction, f: sunF.visible_time_fraction, kind: "pct", rank: rank.sun },
    { label: "Longest darkness", t: sunT.longest_hidden_s, f: sunF.longest_hidden_s, kind: "d365", rank: rank.dark },
    { label: "Longest sunlit run", t: sunT.longest_visible_s, f: sunF.longest_visible_s, kind: "d365", bound: sunT.longest_visible_censored && sunF.longest_visible_censored },
  ];
  const rowsEarth = [
    { label: "Mean visible Earth disc", t: eaT.mean_visible_disk_fraction, f: eaF.mean_visible_disk_fraction, kind: "pct" },
    { label: "Time with Earth in view", t: eaT.visible_time_fraction, f: eaF.visible_time_fraction, kind: "pct", rank: rank.earth },
    { label: "Longest Earth outage", t: eaT.longest_hidden_s, f: eaF.longest_hidden_s, kind: "d30", rank: rank.outage },
    { label: "Longest Earth pass", t: eaT.longest_visible_s, f: eaF.longest_visible_s, kind: "d30", bound: eaT.longest_visible_censored && eaF.longest_visible_censored },
  ];
  const SPEC = { pct: { domain: [0, 1], ticks: [0.5], end: ["0", "100 %"] }, d365: { domain: [0, 365 * 86400], ticks: [100 * 86400, 200 * 86400, 300 * 86400], end: ["0", "365 d"] }, d30: { domain: [0, 30 * 86400], ticks: [10 * 86400, 20 * 86400], end: ["0", "30 d"] } };
  const dbRows = []; // chart payloads filled after layout
  const mkRows = (rows, hue) => rows.map((r) => {
    const pct = r.kind === "pct", tV = pct ? pctS(r.t) : dS(r.t), fV = pct ? pctS(r.f) : dS(r.f), idx = dbRows.push({ ...r, hue }) - 1;
    const delta = r.bound ? `<span class="delta lb">bounds</span>` : `<span class="delta">${pct ? signed(pctR(r.t) - pctR(r.f), "pts") : signed(dR(r.t) - dR(r.f), "d")}</span>`;
    const pill = r.rank ? `<span class="rankpill">${o(r.rank)}</span>` : r.bound ? `<span class="rankpill dimp">cut by year end</span>` : "";
    const lb = r.bound ? `<span class="lbmark">≥</span>${NBSP}` : "";
    return `<div class="drow"><div class="dl"><span class="dname">${r.label}</span>${pill}</div><div class="dbody"><div class="slot" data-db="${idx}"></div><div class="dvals"><span class="vc" data-cap="terrain"><b class="tv ${hue === "sun" ? "sun-text" : "earth-text"}">${lb}${tV}</b></span><span class="vc" data-cap="flat Moon"><span class="fv">${lb}${fV}</span></span><span class="vc" data-cap="change">${delta}</span></div></div></div>`;
  }).join("");

  /* disc-share split (whole disc / part / none) for the Sun, and the line-of-sight split for Earth */
  const share3 = (c) => { const nn = c[0] + c[1] + c[2], raw = c.map((x) => (x / nn) * 1000), fl = raw.map(Math.floor); let rem = 1000 - fl.reduce((a, b) => a + b, 0); raw.map((r, i) => [r - fl[i], i]).sort((a, b) => b[0] - a[0]).slice(0, rem).forEach(([, i]) => fl[i]++); return fl.map((v) => `${(v / 10).toFixed(1)}${NBSP}%`); };
  // all three shares come from the same hourly series (fully lit / partly lit / dark), so each bar adds up to 100 %
  const sunSplit = (arr) => { let w = 0, pt = 0, d = 0; for (const v of arr) { if (v >= 0.9999) w++; else if (v > 1e-6) pt++; else d++; } return { whole: w / arr.length, part: pt / arr.length, dark: d / arr.length, lab: share3([w, pt, d]) }; };
  const sT = sunSplit(tl.sun.vis), sF = sunSplit(tl.sun.flat), los = { clear: 0, below: 0, blocked: 0 };
  for (const v of tl.earth.los ?? []) los[v === "clear" ? "clear" : v === "terrain_obstructed" ? "blocked" : "below"]++;
  const losN = (tl.earth.los ?? []).length || 1;

  /* other demo skylines */
  const others = P.others.map(({ key, tl: t2 }) => {
    const sT2 = t2.sun.summary.terrain.visible_time_fraction, sF2 = t2.sun.summary.flat.visible_time_fraction;
    let neg = 0; for (const e of t2.horizon.el) if (e < 0) neg++;
    return { name: t2.site.name, tl: t2, neg: neg / t2.horizon.el.length, pts: (sT2 - sF2) * 100, min: t2.horizon.minEl, max: t2.horizon.maxEl };
  });

  root.innerHTML = `
  <span class="planned-chip">Planned design</span>
  <header class="p-head" data-pin="hdr">
    <div class="p-title"><h2 class="p-name">${esc(site.name)}</h2><span class="p-tag">demo site</span></div>
    <div class="p-coords"><span>${fmtLat(site.lat)} · ${fmtLon(site.lon)}</span>${chip("derived_product")}</div>
    <div class="p-sub">Artemis III region (2022): ${esc(site.region)} · PGDA ${esc(site.pgda)} · year 2027, hourly, UTC</div>
  </header>

  <section class="verdict-card" data-pin="verdict">
    <p class="verdict">${verdict}</p>
    <div class="howto"><span><b>How to read this.</b> Dots = the ${n} cited sites; the <b>white-ringed dot is this site</b>, the dashed line the median. ● = with terrain, ○ = flat Moon.</span></div>
  </section>

  <section class="mcard hero">
    <div class="mhead"><span class="mtitle">Sun and Earth, every hour of 2027</span>${chip(evK(tl.sun))}<span class="msub">${nf(tl.n)} samples · real skyline</span></div>
    <div class="grid2">
      <div class="hcell">
        <div class="hl"><span class="sun-text">Sunlit time</span><span class="rankpill">${o(rank.sun)}</span></div>
        <div class="mrow" data-pin="ring"><div class="slot" data-slot="ring-sun" style="width:68px;flex:none"></div>
          <div class="mnum"><div class="big-num sun-text">${(sunT.visible_time_fraction * 100).toFixed(1)}<small>%</small></div><div class="mlabel">Sun above the skyline</div><div class="mnote">flat Moon <b>${pctS(sunF.visible_time_fraction)}</b></div><div><span class="delta">${signed(gainPts, "pts")}</span></div></div></div>
        <div class="mnote caveat">Any hour with part of the Sun's disc up counts as sunlit.</div>
        <div class="slot" data-slot="strip-sunlit" data-pin="strip"></div>
      </div>
      <div class="hcell">
        <div class="hl"><span class="earth-text">Earth in view</span><span class="rankpill">${o(rank.earth)}</span></div>
        <div class="mrow"><div class="slot" data-slot="ring-earth" style="width:68px;flex:none"></div>
          <div class="mnum"><div class="big-num earth-text">${(eaT.visible_time_fraction * 100).toFixed(1)}<small>%</small></div><div class="mlabel">Earth above the skyline</div><div class="mnote">flat Moon <b>${pctS(eaF.visible_time_fraction)}</b></div><div><span class="delta">${signed(pctR(eaT.visible_time_fraction) - pctR(eaF.visible_time_fraction), "pts")}</span></div></div></div>
        <div class="mnote caveat">Geometric line of sight only, not a radio link.</div>
        <div class="slot" data-slot="strip-earth"></div>
      </div>
    </div>
    <div class="band" data-pin="barcode">
      <div class="brow"><span class="blab sun-text">Sun</span><div class="bwrap" data-wrap="sun"><div class="slot bar" data-slot="bar-sun"></div></div></div>
      <div class="brow"><span class="blab earth-text">Earth</span><div class="bwrap" data-wrap="earth"><div class="slot bar" data-slot="bar-earth"></div></div></div>
      <div class="brow"><span class="blab"></span><div class="bwrap m"><div class="slot" data-slot="months" style="height:20px"></div></div></div>
    </div>
    <div class="grid2">
      <div class="hcell">
        <div class="hl"><span class="sun-text">Longest dark spell</span><span class="rankpill">${o(rank.dark)}</span></div>
        <div class="mrow" style="flex-wrap:wrap" data-pin="spell"><div class="big-num sun-text">${(sunT.longest_hidden_s / 86400).toFixed(1)}<small>days</small></div>
          <div class="mnote mono">${utc(ld.startMs)}<br>→ ${utc(ld.endMs)}</div></div>
        <div class="mnote">flat Moon <b>${dS(sunF.longest_hidden_s)}</b> · <span class="delta">${signed(dR(sunT.longest_hidden_s) - dR(sunF.longest_hidden_s), "d")}</span></div>
        <div class="slot" data-slot="strip-dark"></div>
      </div>
      <div class="hcell">
        <div class="hl"><span class="earth-text">Longest Earth outage</span><span class="rankpill">${o(rank.outage)}</span></div>
        <div class="mrow" style="flex-wrap:wrap"><div class="big-num earth-text">${(eaT.longest_hidden_s / 86400).toFixed(1)}<small>days</small></div>
          <div class="mnote mono">${utc(lo.startMs)}<br>→ ${utc(lo.endMs)}</div></div>
        <div class="mnote">flat Moon <b>${dS(eaF.longest_hidden_s)}</b> · <span class="delta">${signed(dR(eaT.longest_hidden_s) - dR(eaF.longest_hidden_s), "d")}</span></div>
        <div class="slot" data-slot="strip-outage"></div>
      </div>
    </div>
    <div class="joint" data-pin="joint">
      <div class="hl"><span>Sun and Earth together <span class="msub" style="font-weight:400">· from the two series</span></span></div>
      <div class="slot" data-slot="joint-bar"></div>
      <div class="jlegend">
        <span><i class="sw" style="background:repeating-linear-gradient(135deg,var(--sun) 0 4px,var(--earth) 4px 8px)"></i>both <b>${pctS(joint.both)}</b></span>
        <span><i class="sw" style="background:var(--sun)"></i>Sun only <b>${pctS(joint.sunOnly)}</b></span>
        <span><i class="sw" style="background:var(--earth)"></i>Earth only <b>${pctS(joint.earthOnly)}</b></span>
        <span><i class="sw" style="background:var(--plate);border:1px solid var(--control-line)"></i>neither <b>${pctS(joint.neither)}</b></span>
      </div>
    </div>
    <div class="means">${meansHero}</div>
  </section>

  <section class="mcard cmp" data-pin="cmp">
    <div class="mhead"><span class="mtitle">What the terrain changes</span>${chip(evK(tl.sun))}<span class="msub">real skyline vs a smooth Moon, year 2027</span></div>
    <div class="defs">
      <div><b><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" style="fill:var(--fg-press)"/></svg>Terrain</b>the real skyline seen from the site (LOLA 240 m DEM, out to ${tl.horizon.maxRangeM / 1000} km)</div>
      <div><b><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.4" fill="none" style="stroke:var(--fg-press)" stroke-width="2"/></svg>Flat Moon</b>a smooth sphere: the horizon sits at 0° in every direction</div>
    </div>
    <p class="flipline">${flip}</p>
    <div class="dgroup" data-pin="cmp-table">
      <div class="dghead"><span class="sun-text mtitle" style="font-size:14.5px">Sunlight</span>${chip(evK(tl.sun))}<div class="dcols"><span>terrain</span><span>flat Moon</span><span>change</span></div></div>
      ${mkRows(rowsSun, "sun")}
      <div class="stk-wrap">
        <div class="stk"><span>Terrain</span><div class="slot" data-slot="stk-sun-t"></div></div>
        <div class="stk"><span>Flat Moon</span><div class="slot" data-slot="stk-sun-f"></div></div>
      </div>
      <div class="dnote">Bars: share of the 2027 hours with the <b>whole Sun disc up (solid)</b>, <b>part of it (hatched)</b> or <b>none (empty)</b>. “≥ ${days1(sunT.longest_visible_s)}” = still lit when 2027 ends, so only a lower bound.</div>
    </div>
    <div class="dgroup">
      <div class="dghead"><span class="earth-text mtitle" style="font-size:14.5px">Earth line of sight</span>${chip(evK(tl.earth))}<div class="dcols"><span>terrain</span><span>flat Moon</span><span>change</span></div></div>
      ${mkRows(rowsEarth, "earth")}
      <div class="dnote">Earth is out of view when it sits below the horizon (${pctS(los.below / losN)} of the hours) or behind terrain (${pctS(los.blocked / losN)}). <b>Geometric line of sight only; not a radio link.</b></div>
    </div>

    <div class="skywrap" data-pin="sky">
      <div class="sub-h"><span>The sky from the site: one dot per day of 2027</span>${chip(tl.horizon.evidence?.kind ?? "calculation")}<span class="msub">${nf(tl.horizon.az.length)} directions · eye ${tl.raw.observer.observer_height_m} m up</span>${chip("assumption")}</div>
      <div class="slot" data-slot="sky"></div>
      <div class="dnote" style="padding-top:0"><b>Filled dot = in view, hollow = hidden</b> (one dot per day, 00:00 UTC; for Earth the faint ribbon below the skyline is hidden). Hatched = sky a flat Moon would hide but this skyline shows. At the cursor (${tm(cursorMs)}): the Sun, az ${tl.sun.az[0].toFixed(1)}° el ${signed(cEl, "°", 1).replace(NBSP, "")}, is ${Math.abs(cEl - cSky).toFixed(1)}° ${cEl >= cSky ? "above" : "below"} the skyline (${signed(cSky, "°", 1).replace(NBSP, "")}): ${tl.sun.vis[0] > 0 ? "in view" : "hidden"}. Earth, az ${tl.earth.az[0].toFixed(1)}° el ${signed(eEl, "°", 1).replace(NBSP, "")}, is ${Math.abs(eEl - eSky).toFixed(1)}° ${eEl >= eSky ? "above" : "below"} it (${signed(eSky, "°", 1).replace(NBSP, "")}): ${tl.earth.vis[0] > 0 ? "in view" : "hidden"}.</div>
      <div class="plainrows">
        <div><span class="k">Horizon</span><span class="v"><b>${signed(sky.minEl, "°", 2).replace(NBSP, "")} to ${signed(sky.maxEl, "°", 2).replace(NBSP, "")}</b> · ${(sky.negShare * 100).toFixed(0)} % of directions below 0°</span></div>
        <div><span class="k">Surface height</span><span class="v"><b>${nf(heightM)} m</b> above the reference sphere (${ord(rank.height.rank)} highest of ${n})</span></div>
      </div>
    </div>
    <div class="skywrap">
      <div class="sub-h"><span>Same Moon, other skylines</span><span class="msub">demo sites · same scale · dashed = flat horizon (0°)</span></div>
      <div class="others">${others.map((d, i) => `<figure><div class="slot" data-slot="oth-${i}"></div><figcaption><b>${esc(d.name)}</b><br>${d.neg > 0.995 ? (d.neg * 100).toFixed(1) : (d.neg * 100).toFixed(0)} % of directions below 0°<br>Sun <b>${signed(d.pts, "pts")}</b> vs flat Moon</figcaption></figure>`).join("")}</div>
    </div>
  </section>

  <section class="mcard ground-card">
    <div class="mhead"><span class="mtitle terr-text">The ground at the site</span>${chip(evK(terr))}<span class="msub">${fp.cell_count} DEM cells in a ${fp.radius_m} m ring</span>${chip("assumption")}</div>
    <div class="gA">
      <figure class="fmap" data-pin="footmap"><div class="slot" data-slot="footmap" style="width:150px;height:150px"></div><div class="slot" data-slot="ramp" style="width:150px"></div></figure>
      <div class="gslope">
        <div class="hl"><span>Slope at the site</span><span class="rankpill">${o(rank.slope)}</span></div>
        <div class="mrow" style="gap:8px;flex-wrap:wrap"><div class="big-num md">${f1(terr.slope_at_site.slope_deg)}<small class="deg">°</small></div><div class="mnote" style="max-width:150px">= <b>${(tanSlope * 100).toFixed(1)} m</b> rise per 100 m</div></div>
        <div class="mnote">Steeper than <b>${rank.slope.worseThan > 0 ? n - 1 - rank.slope.worseThan : 0} of the other ${n - 1}</b> sites (median of all ${n}: ${f1(median("slope_at_site_deg"))}°).</div>
        <div class="slot" data-slot="strip-slope" data-pin="slope"></div>
      </div>
    </div>
    <div class="hcell"><div class="mnote" style="margin-bottom:-2px">Inside the ${fp.radius_m} m ring (the ${fp.cell_count} cells on the map): 95 % of the ground is flatter than <b>${f1(fp.slope_p95_deg)}°</b>.</div><div class="slot" data-slot="slope-bar"></div></div>
    <div class="grid2">
      <div class="hcell"><div class="hl"><span>Bumpiness <b class="num">${f1(fp.roughness_rms_m, 2)} m</b></span><span class="rankpill">${o(rank.rough)}</span></div><div class="mnote">after removing the tilt (RMS over a ${fp.roughness_baseline_m} m ruler = the map's scale bar)</div><div class="slot" data-slot="strip-rough"></div></div>
      <div class="hcell"><div class="hl"><span>Height <b class="num">${nf(heightM)} m</b></span><span class="rankpill">${ord(rank.height.rank)} highest</span></div><div class="mnote">${(heightM / 1000).toFixed(2)} km above the reference sphere · 20 m DEM says ${nf(terr.height_m)} m</div><div class="slot" data-slot="strip-height"></div></div>
    </div>
    <div class="means">Cells are 20 m wide: rocks and craters smaller than that are invisible to slope and bumpiness. Footprint figures (mean ${f1(fp.slope_mean_deg)}°, p95 ${f1(fp.slope_p95_deg)}°, max ${f1(fp.slope_max_deg)}°) come from the 20 m LOLA DEM, the skyline and the height from the 240 m one.</div>
  </section>

  <section class="mcard win-card" data-pin="win">
    <div class="mhead"><span class="mtitle">Dark spells and the next 30 days</span>${chip(evK(tl30.sun))}<span class="msub">spells longer than 1 day in 2027, then from the cursor</span></div>
    <div class="spells" id="spells"></div>
    <div class="slot" data-slot="win"></div>
    <div class="win-list" id="winlist"></div>
  </section>

  <section class="foot" data-pin="foot">
    <div><b>Rank rule.</b> Position among the ${n} cited sites on one number, ties share a rank. Rank 1 = most sunlight, most Earth, shortest darkness or outage, gentlest slope, smoothest ground, highest ground. Words: 1st “the best”, 2nd–3rd “one of the top 3”, then thirds. Descriptive only, no overall score. The compare table has no 27-site value for Earth's mean disc or pass length, and runs cut by the year end are lower bounds, so those rows show no rank.</div>
    <div><b>Honesty.</b> Earth in view is geometric line of sight, not a radio link. Coordinates are DEM tile centres, not landing points. The skyline is computed from a 240 m DEM; the footprint map uses the 20 m DEM.</div>
    <div class="chips"><span class="k">${chip("calculation")} computed</span><span class="k">${chip("derived_product")} catalogue value</span><span class="k">${chip("assumption")} adjustable input</span></div>
  </section>`;

  /* ----- fill the slots now that the layout (and so the widths) exist ----- */
  const W = (name) => root.querySelector(`[data-slot="${name}"]`);
  const wOf = (el) => Math.floor(el.getBoundingClientRect().width);
  const put = (name, html) => { const el = W(name); el.innerHTML = html; return el; };
  const sv = (k) => P.vals(k), days = (arr) => arr.map((d) => ({ ...d, v: d.v / 86400 }));

  put("ring-sun", ringSVG(sunT.visible_time_fraction, sunF.visible_time_fraction, "sun"));
  put("ring-earth", ringSVG(eaT.visible_time_fraction, eaF.visible_time_fraction, "earth"));

  const bw = wOf(W("bar-sun")), BH = 14, TOP = 26;
  for (const [name, wrapName, vis, ramp, run, text, legend] of [
    ["bar-sun", "sun", tl.sun.vis, RAMPS.gold, ld, `${days1(ld.n * 3600)} · ${utcDay(ld.startMs)} → ${utcDay(ld.endMs)}`, "gold = Sun · dark = hidden"],
    ["bar-earth", "earth", tl.earth.vis, RAMPS.blue, lo, `${days1(lo.n * 3600)} · ${utcDay(lo.startMs)} → ${utcDay(lo.endMs)}`, "blue = Earth · dark = out of view"],
  ]) {
    const c = document.createElement("canvas"); W(name).appendChild(c); paintBarcode(c, vis, tl.n, ramp, bw, BH);
    root.querySelector(`[data-wrap="${wrapName}"]`).insertAdjacentHTML("beforeend", spellOverlaySVG(bw, TOP, BH, tl.startMs, tl.endMs, run, text, legend));
  }
  put("months", monthAxisSVG(bw, tl.startMs, tl.endMs));

  const halfW = wOf(W("strip-sunlit"));
  const md = (k, scale = 1) => median(k) / scale;
  const pairStrips = (a, b) => { if (window.innerWidth <= 440) return [stripSVG(a), stripSVG(b)]; const nb = (c) => (c.label ? 18 : 0) + (c.note || c.noteLeft ? 17 : 0); stripSVG(a); const ha = stripInfo.dotH; stripSVG(b); const m = Math.max(ha, stripInfo.dotH), bb = Math.max(nb(a), nb(b)); return [stripSVG({ ...a, minDotH: m, minBandH: bb }), stripSVG({ ...b, minDotH: m, minBandH: bb })]; };
  const pct3 = [{ v: 0, label: "0 %" }, { v: 0.5, label: "50 %" }, { v: 1, label: "100 %" }];
  const dTicks = [{ v: 10, label: "10" }, { v: 30, label: "30" }, { v: 100, label: "100" }, { v: 365, label: "365 d" }];
  const [hs1, hs2] = pairStrips({ w: halfW, values: sv("sun_illuminated_fraction"), id: site.id, domain: [0, 1], ticks: pct3, hue: "sun", median: md("sun_illuminated_fraction") }, { w: halfW, values: sv("earth_visible_fraction"), id: site.id, domain: [0, 1], ticks: pct3, hue: "earth", median: md("earth_visible_fraction") });
  put("strip-sunlit", hs1); put("strip-earth", hs2);
  const [hs3, hs4] = pairStrips({ w: halfW, values: days(sv("sun_longest_hidden_s")), id: site.id, domain: [4, 400], scale: "log", ticks: dTicks, hue: "sun", noteLeft: "log scale", median: md("sun_longest_hidden_s", 86400) }, { w: halfW, values: days(sv("earth_longest_outage_s")), id: site.id, domain: [5, 420], scale: "log", ticks: dTicks, hue: "earth", clipAt: 364, noteLeft: "log scale", note: `${earthNever} sites never in view ○`, median: md("earth_longest_outage_s", 86400) });
  put("strip-dark", hs3); put("strip-outage", hs4);

  /* dumbbells */
  root.querySelectorAll("[data-db]").forEach((el) => {
    const r = dbRows[+el.dataset.db], sp = SPEC[r.kind];
    el.innerHTML = dumbbellSVG({ w: wOf(el), flat: r.f, terr: r.t, domain: sp.domain, hue: r.hue, bound: !!r.bound, ticks: sp.ticks, endLabels: sp.end });
  });
  const pat = `<pattern id="hatchp" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--sun)" stroke-width="2.2" stroke-opacity=".9"/></pattern>`;
  const patB = `<pattern id="hatchb" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--earth)" stroke-width="2.2" stroke-opacity=".9"/></pattern>`;
  const stkW = wOf(W("stk-sun-t"));
  const sunSegs = (s) => [{ v: s.whole, fill: "var(--sun)", label: s.lab[0] }, { v: s.part, fill: "var(--plate)", pattern: "hatchp", stroke: "var(--sun)", label: "", caption: `part of the disc up ${s.lab[1]}` }, { v: s.dark, fill: "var(--plate)", stroke: "var(--control-line)", label: s.lab[2], textFill: "var(--fg-press)" }];
  put("stk-sun-t", stackBarSVG(stkW, sunSegs(sT), 20, pat)); put("stk-sun-f", stackBarSVG(stkW, sunSegs(sF), 20, pat));
  // legend of the sun split lives in the note under the bars: whole disc (solid) / part (hatched) / dark (empty)
  const jw = wOf(W("joint-bar")), JS = `<pattern id="gb" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="8" style="fill:var(--sun)"/><rect x="4" width="4" height="8" style="fill:var(--earth)"/></pattern>`;
  put("joint-bar", stackBarSVG(jw, [{ v: joint.both, fill: "var(--plate)", pattern: "gb", label: "" }, { v: joint.sunOnly, fill: "var(--sun)", label: "" }, { v: joint.earthOnly, fill: "var(--earth)", label: "" }, { v: joint.neither, fill: "var(--plate)", stroke: "var(--control-line)", label: "" }], 20, JS));

  buildSky(W("sky"), P, wOf(W("sky")), { cursor: 0 });
  const ow = wOf(W("oth-0"));
  others.forEach((d, i) => put(`oth-${i}`, miniSkySVG(d.tl, ow, 56)));

  const gw = wOf(W("strip-slope"));
  put("footmap", footmapSVG(P, 150)); put("ramp", rampLegendSVG(150));
  put("strip-slope", stripSVG({ w: gw, values: sv("slope_at_site_deg"), id: site.id, domain: [0, 10], ticks: [0, 5, 10].map((v) => ({ v, label: `${v}°` })), hue: "grey", clipAt: 10, label: `this site ${f1(terr.slope_at_site.slope_deg)}°`, note: `${sv("slope_at_site_deg").filter((v) => v.v >= 10).length} sites steeper than 10° ○`, median: median("slope_at_site_deg") }));
  put("slope-bar", slopeBarSVG(wOf(W("slope-bar")), { mean: fp.slope_mean_deg, p95: fp.slope_p95_deg, max: fp.slope_max_deg }));
  const hw = wOf(W("strip-rough"));
  const [gs1, gs2] = pairStrips({ w: hw, values: sv("roughness_rms_m"), id: site.id, domain: [0, 1.3], ticks: [0, 0.5, 1.0].map((v) => ({ v, label: v === 0 ? "0" : `${v.toFixed(1)} m` })), hue: "grey", label: `this site ${f1(fp.roughness_rms_m, 2)} m`, median: median("roughness_rms_m") }, { w: hw, values: sv("surface_height_m"), id: site.id, domain: [-4200, 6700], ticks: [-4000, 0, 4000].map((v) => ({ v, label: v === 0 ? "0" : `${v < 0 ? MINUS : "+"}${Math.abs(v / 1000)} km` })), hue: "horizon", label: `this site ${nf(heightM)} m`, median: median("surface_height_m") });
  put("strip-rough", gs1); put("strip-height", gs2);

  put("win", windowsSVG(P, wOf(W("win"))));
  const maxRun = Math.max(...P.darkRuns.filter((r) => r.n >= 24).map((r) => r.n));
  root.querySelector("#spells").innerHTML = P.darkRuns.filter((r) => r.n >= 24).map((r) => `<div class="sp${r === ld ? " top" : ""}"><span>${utcDay(r.startMs)} → ${utcDay(r.endMs)}</span><span class="bar"><i style="width:${((r.n / maxRun) * 100).toFixed(1)}%"></i></span><span class="dur">${(r.n / 24).toFixed(1)} d</span></div>`).join("");
  const winText = (w) => `${utc(Date.parse(w.start_utc))} → ${utc(Date.parse(w.end_utc))}`;
  const rowsHtml = (name, col, wins) => wins.map((w, i) => `<div><span class="k" style="color:${col}">${i === 0 ? name : ""}</span><span class="d">${winText(w)}${w.censored_start && w.censored_end ? " · both ends cut" : w.censored_start ? " · began earlier" : w.censored_end ? " · goes on" : ""}</span><span class="dim">${days1(w.duration_s)}</span></div>`).join("");
  root.querySelector("#winlist").innerHTML = rowsHtml("Sun", "var(--sun)", tl30.sun.summary.terrain.visible_windows) + rowsHtml("Earth", "var(--earth)", tl30.earth.summary.terrain.visible_windows);

  /* ----- numbers for the critic (console) ----- */
  const L = (k, v) => console.log(`NUM ${k} = ${v}`);
  L("sun_disc_t_f", `${sunT.mean_visible_disk_fraction} ${sunF.mean_visible_disk_fraction}`); L("sun_lit_t_f", `${sunT.visible_time_fraction} ${sunF.visible_time_fraction}`);
  L("dark_t_f_d", `${sunT.longest_hidden_s / 86400} ${sunF.longest_hidden_s / 86400}`); L("lit_run_t_f_d", `${sunT.longest_visible_s / 86400} ${sunF.longest_visible_s / 86400} censored ${sunT.longest_visible_censored} ${sunF.longest_visible_censored}`);
  L("earth_disc_t_f", `${eaT.mean_visible_disk_fraction} ${eaF.mean_visible_disk_fraction}`); L("earth_view_t_f", `${eaT.visible_time_fraction} ${eaF.visible_time_fraction}`);
  L("outage_t_f_d", `${eaT.longest_hidden_s / 86400} ${eaF.longest_hidden_s / 86400}`); L("pass_t_f_d", `${eaT.longest_visible_s / 86400} ${eaF.longest_visible_s / 86400}`);
  L("horizon_min_max", `${sky.minEl} ${sky.maxEl} neg ${sky.negShare}`); L("height_m", heightM); L("height_api_20m", terr.height_m);
  L("longest_dark", `${ld.n} h ${new Date(ld.startMs).toISOString()} -> ${new Date(ld.endMs).toISOString()}`); L("longest_out", `${lo.n} h ${new Date(lo.startMs).toISOString()} -> ${new Date(lo.endMs).toISOString()}`);
  L("dark_runs", `${P.darkRuns.length} (>=24h: ${P.darkRuns.filter((r) => r.n >= 24).length}); sunlit windows ${sunT.visible_windows.length}`);
  L("joint", JSON.stringify({ both: joint.both, sunOnly: joint.sunOnly, earthOnly: joint.earthOnly, neither: joint.neither, longestNeither_h: joint.longestNeither.n, start: new Date(joint.longestNeither.startMs).toISOString() }));
  L("sun_split_t", JSON.stringify(sT)); L("sun_split_f", JSON.stringify(sF)); L("sun_split_summary_t", JSON.stringify({ whole: sunT.fully_visible_time_fraction, any: sunT.visible_time_fraction })); L("earth_los", JSON.stringify(los));
  for (const [k, r] of Object.entries(rank)) L(`rank_${k}`, `${r.rank} of ${r.n} ties ${r.ties} worseThan ${r.worseThan}`);
  L("earth_never_sites", earthNever); L("lower_share_scene", lowerShare);
  const cells = P.dem.footprint(fp.radius_m), sl = cells.map((c) => P.dem.slope[c.r * P.dem.n + c.c]).sort((a, b) => a - b);
  L("footprint_cells_dem", cells.length); L("footprint_slope_mean_dem", (sl.reduce((a, b) => a + b, 0) / sl.length).toFixed(4)); L("footprint_slope_max_dem", sl[sl.length - 1].toFixed(4)); L("footprint_slope_api", `${fp.slope_mean_deg} ${fp.slope_p95_deg} ${fp.slope_max_deg}`);
  L("height_dem20_bilinear", P.dem.bil(P.dem.z, P.dem.cx, P.dem.cy).toFixed(2));
  L("slope_median_27", median("slope_at_site_deg")); L("tan_slope_pct", tanSlope * 100); L("cursor", `${tm(cursorMs)} sun az/el ${tl.sun.az[0]} ${cEl} vis ${tl.sun.vis[0]} skyline ${cSky}; earth ${tl.earth.az[0]} ${eEl} vis ${tl.earth.vis[0]} skyline ${eSky}`);
  L("others", JSON.stringify(others.map((d) => ({ n: d.name, neg: d.neg, pts: d.pts }))));
  P.qa = qa(root);
  return P;
}

/** Layout self-check: text running outside its card, text under 12 px, SVG text overlapping other text or dots. */
export function qa(root) {
  const out = [], R = root.getBoundingClientRect(), ov = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), seen = new Set();
  while (walker.nextNode()) {
    const t = walker.currentNode; if (!t.nodeValue.trim()) continue;
    const el = t.parentElement; if (el.closest("svg") || el.closest("script") || seen.has(t)) continue; seen.add(t);
    const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 11.99) out.push(`FONT ${fs}px "${t.nodeValue.trim().slice(0, 30)}"`);
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.width === 0) continue; const card = el.closest(".mcard, .verdict-card, .foot, .p-head, .defs > div");
    if (b.right > R.right + 0.5 || b.left < R.left - 0.5) out.push(`CLIP-X "${t.nodeValue.trim().slice(0, 30)}"`);
    if (card) { const c = card.getBoundingClientRect(); if (b.right > c.right - 2 || b.left < c.left + 2) out.push(`CARD-X "${t.nodeValue.trim().slice(0, 30)}" ${b.right.toFixed(0)} vs ${c.right.toFixed(0)}`); }
  }
  root.querySelectorAll("svg").forEach((svg) => {
    const sr = svg.getBoundingClientRect(), texts = [...svg.querySelectorAll("text")].map((t) => ({ s: t.textContent, b: t.getBoundingClientRect(), fs: parseFloat(getComputedStyle(t).fontSize) }));
    for (const a of texts) {
      if (a.fs < 11.99) out.push(`SVGFONT ${a.fs}px "${a.s}"`);
      if (a.b.left < sr.left - 0.5 || a.b.right > sr.right + 0.5 || a.b.top < sr.top - 0.5 || a.b.bottom > sr.bottom + 0.5) out.push(`SVGCLIP "${a.s}" ${(a.b.left - sr.left).toFixed(1)}..${(a.b.right - sr.left).toFixed(1)} of ${sr.width.toFixed(0)} y ${(a.b.top - sr.top).toFixed(1)}..${(a.b.bottom - sr.top).toFixed(1)} of ${sr.height.toFixed(0)}`);
    }
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (ov(texts[i].b, texts[j].b) > 5) out.push(`SVGTEXT-OVERLAP "${texts[i].s}" x "${texts[j].s}"`);
    svg.querySelectorAll("circle").forEach((c) => { const cb = c.getBoundingClientRect(); if (cb.width > 22) return; for (const a of texts) if (ov(a.b, cb) > 6) out.push(`TEXT-DOT "${a.s}"`); });
  });
  root.querySelectorAll(".dvals, .dghead, .dl, .hl").forEach((d) => { const k = [...d.children].map((c) => c.getBoundingClientRect()); for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) if (ov(k[i], k[j]) > 2) out.push(`HTML-OVERLAP in "${d.textContent.trim().slice(0, 40)}"`); });
  const sky = root.querySelector('[data-slot="sky"]');
  if (sky) { const sr = sky.getBoundingClientRect(); sky.querySelectorAll("svg text").forEach((t) => { const b = t.getBoundingClientRect(); for (const d of skyDots) if (sr.left + d.x + d.r > b.left && sr.left + d.x - d.r < b.right && sr.top + d.y + d.r > b.top && sr.top + d.y - d.r < b.bottom) { out.push(`SKY-TEXT-DOT "${t.textContent}" dot at ${d.x.toFixed(0)},${d.y.toFixed(0)}`); break; } }); }
  return out;
}

/** Pin anchors as fractions of the stage box (for notes.json). */
export function collectPins(root, list) {
  const R = root.getBoundingClientRect();
  return list.map(([n, sel, dx, dy, title]) => {
    const el = root.querySelector(sel); const r = el.getBoundingClientRect();
    return { n, title, x: +(((r.left - R.left) + dx) / R.width).toFixed(3), y: +(((r.top - R.top) + dy) / R.height).toFixed(3) };
  });
}
