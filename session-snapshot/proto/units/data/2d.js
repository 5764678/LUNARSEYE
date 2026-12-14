// units/data/2d.js - "Data & provenance" 2D mock-up. All numbers come from facts.js (real saved API responses + the saved raw LDEM file).
import { loadFacts, mb, nf, pc } from "/units/data/facts.js";
import { loadWide, paintGrid, RAMPS } from "/shared/terrain.js";

const NO_PINS = !!window.NO_PINS;
const F = await loadFacts();
await Promise.all([
  document.fonts.load('600 14px "IBM Plex Sans"'), document.fonts.load('400 13px "IBM Plex Sans"'), document.fonts.load('500 13px "IBM Plex Sans"'),
  document.fonts.load('400 12px "IBM Plex Mono"'), document.fonts.load('600 12px "IBM Plex Mono"'),
]);

const TAG = { observation: "OBS", derived_product: "DERIVED", model: "MODEL", calculation: "CALC", assumption: "ASSUMED", placeholder: "PLACEHOLDER" };
const chip = (k, extra = "") => `<span class="ev ev-${k} sm ${extra}">${TAG[k]}</span>`;
const copyIcon = `<span class="copy" title="Copy the full SHA-256"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5"/></svg></span>`;
const checkIcon = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>`;
const D = F.byId;
const ldem = D["lola-ldem-75s-240m"], naif = D["naif-generic-kernels-lunar"], svs = D["nasa-svs-cgi-moon-kit"], pgda = D["pgda-lola-20mpp-80s"];
const nObs = (F.kinds.observation ?? 0) + (F.evidenceKinds.observation ?? 0) + (F.cmp.kinds.observation ?? 0);
const author = (d) => { const m = d.citation.match(/^([A-Za-z-]+),[^()]*\((\d{4})\)/); return m ? `${m[1]} ${m[2]}` : null; };
const etag = F.dem[F.key].etag.match(/"([0-9a-f]+)-/)?.[1] ?? "";
const pcts = Object.values(F.demBytesPct);
const E = F.ex;
const sceneKm = F.scene.half_m / 1000;
const nSiteRefs = (F.siteEv.sources?.length ?? 1) - 1; // references cited next to PGDA product 78 in sites.json

/* ============================== skeleton ============================== */
const stage = document.getElementById("stage");
stage.innerHTML = `
<span class="planned-chip">Planned design</span>
<header class="hd" id="hd">
  <div>
    <div class="kicker">Data &amp; provenance · where do these numbers come from, and how far can I trust them?</div>
    <h1 id="headline">Every number traces to <b>${F.nDatasets}</b> NASA datasets. <b>${F.nHashed}</b> of <b>${F.nFiles}</b> files are <span style="white-space:nowrap">SHA-256-pinned</span> and ${nObs === 0 ? "<b>none</b> is a raw measurement" : `<b>${nObs}</b> are raw measurements`}. <span class="ev ev-calculation sm" style="vertical-align:3px" title="counted from the dataset registry">CALC</span></h1>
    <p class="lede">The <b>${mb(F.remoteBytes)}</b> PGDA terrain file is never downloaded whole: each site reads a small window (<b>${Math.min(...pcts).toFixed(2)}–${Math.max(...pcts).toFixed(2)} %</b> of the file), so it carries no hash and is identified by its server ETag, date and size instead.</p>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="v">${F.nDatasets}</div><div class="l">datasets</div></div>
    <div class="kpi"><div class="v">${F.nFiles}</div><div class="l">files</div></div>
    <div class="kpi"><div class="v">${F.nHashed}<small>/${F.nFiles}</small></div><div class="l">SHA-256 pinned</div></div>
    <div class="kpi"><div class="v">${(F.bytesStored / 1e6).toFixed(1)}<small>MB</small></div><div class="l">stored on disk</div></div>
  </div>
</header>

<section class="sec lin" id="lin">
  <div class="sh">
    <div>
      <h2 id="lin-title">From raw data to the numbers you see</h2>
      <p class="trace-line"><span class="k">Follow one number</span>Sunlit <b>${pc(E.sunFrac)}</b> of 2027 at ${E.site} = <b>${nf(E.sunHours)}</b> of ${nf(E.steps)} hours with any Sun above the terrain horizon${E.matchesApi ? " (the API's own figure agrees)" : ""}. Inputs: the <b>horizon mask</b> (LDEM) and the <b>Sun direction</b> (SPICE).</p>
    </div>
    <div class="howto"><span><b>How to read this</b> Left to right: NASA files, what LUNARSEYE makes from them, the pages that show them. A line label says what was done; the tag says how far to trust it. The gold line is the path of the number above.</span></div>
  </div>
  <div class="lin-stage" id="lin-stage"></div>
</section>

<div class="band">
  <section class="sec ladder" id="ladder">
    <div class="sh"><div><h2>How far to trust a number</h2><div class="sub">Every value carries one tag, ordered from most to least trusted. Definitions are the product's own.</div></div></div>
    <div class="lhead"><span></span><span>Tag</span><span>What it means</span><span>The code requires</span><span style="text-align:right">In the saved responses</span></div>
    <div class="rows" id="rows"></div>
  </section>
  <section class="sec cover" id="cover">
    <div class="sh"><div><h2>What each file covers</h2><div class="sub">Polar view · 0°E at the top</div></div></div>
    <div class="mapwrap" id="mapwrap"></div>
    <div class="cap" id="mapcap"></div>
  </section>
</div>

<section class="sec verify" id="verify"></section>
<div id="pinlayer"></div>`;

/* ============================== lineage ============================== */
const W = 1092; // inner width of the lineage card
const srcHash = (d) => {
  const f = d.main;
  if (d.nHashed === 0) return `<div class="hashrow"><span class="lab">ETag</span><span class="sha"><b>${etag}…</b></span>${copyIcon}<span class="flag-no">no SHA-256</span></div>`;
  const lab = d.nFiles > 1 && d.id.startsWith("naif") ? f.name : "sha256";
  return `<div class="hashrow"><span class="lab">${lab}</span><span class="sha"><b>${f.stub}</b></span>${copyIcon}<span class="flag-ok">verified</span></div>`;
};
const COLS = { S: [0, 280], P: [372, 218], E: [676, 170], V: [880, 212] };
const N = {};
const put = (id, col, y, h, cls, html) => { N[id] = { id, x: COLS[col][0], y, w: COLS[col][1], h, cls, html }; };
const ter = F.terr[F.key], dem = F.dem[F.key];
put("S4", "S", 0, 106, "src terrain", `<div class="t"><span>PGDA LOLA polar DEM</span>${chip(pgda.evidence_kind)}</div>
      <div class="l2">${pgda.cover[0]}°S–${pgda.cover[1]}°S · ${pgda.res_m} m/px · ${mb(pgda.files[0].size_bytes)}</div>
      <div class="l3">NASA GSFC PGDA · never stored whole</div>${srcHash(pgda)}
      <div class="l3">Public data · cite ${author(pgda)} + the data DOI</div>`);
put("S1", "S", 112, 106, "src terrain", `<div class="t"><span>LOLA polar DEM</span>${chip(ldem.evidence_kind)}</div>
      <div class="l2">${ldem.cover[0]}°S–${ldem.cover[1]}°S · ${ldem.res_m} m/px · ${nf(ldem.samples)}² px</div>
      <div class="l3">${ldem.nFiles} files · ${mb(ldem.bytesLocal)} · NASA PDS Geosciences</div>${srcHash(ldem)}
      <div class="l3">Public data · cite ${author(ldem)} + the PDS set</div>`);
put("S2", "S", 224, 106, "src", `<div class="t"><span>NAIF SPICE kernels</span>${chip(naif.evidence_kind)}</div>
      <div class="l2">DE440 ephemeris + Moon orientation</div>
      <div class="l3">${naif.nFiles} files · ${mb(naif.bytesLocal)} · NASA NAIF, JPL</div>${srcHash(naif)}
      <div class="l3">Public data · cite Acton 1996 + Park 2021</div>`);
put("S3", "S", 336, 106, "src", `<div class="t"><span>NASA SVS Moon colour map</span>${chip(svs.evidence_kind)}</div>
      <div class="l2">Whole Moon · ${F.texMan.width}×${F.texMan.height} · visual only</div>
      <div class="l3">1 file · ${mb(svs.bytesLocal)} · NASA SVS, Goddard</div>${srcHash(svs)}
      <div class="l3">Free with a credit line · never an analysis input</div>`);
put("S5", "S", 459, 88, "src cited", `<div class="t"><span>Site catalogue (${F.sites.length} sites)</span>${chip("derived_product")}</div>
      <div class="l2">PGDA product 78 · 5 m/px tile centres</div>
      <div class="l3w">+ ${nSiteRefs} references · cited in sites.json, <b>not in the registry</b></div>`);
put("C", "P", 11, 84, "prod", `<div class="t"><span>Slope &amp; roughness</span>${chip("calculation")}</div>
      <div class="l2">${ter.footprint.radius_m} m footprint · ${dem.window_col_row_width_height[2]}×${dem.window_col_row_width_height[3]} px</div><div class="l3">a window of the PGDA file</div><div class="api">/v1/sites/{id}/terrain</div>`);
put("A", "P", 101, 84, "prod", `<div class="t"><span>Terrain grid</span>${chip("derived_product")}</div>
      <div class="l2">${F.scene.n} × ${F.scene.n} · ${Math.round(F.scene.spacing_m)} m apart</div><div class="l3">±${sceneKm} km · display only</div><div class="api">/v1/terrain/scene</div>`);
put("B", "P", 191, 84, "prod", `<div class="t"><span>Horizon mask</span>${chip("calculation")}</div>
      <div class="l2">${nf(E.horizonN)} azimuths · ${E.horizonStepDeg}° step</div><div class="l3">rays out to ${E.rayKm} km</div><div class="api">/v1/sites/{id}/timeline</div>`);
put("D", "P", 281, 84, "prod", `<div class="t"><span>Sun &amp; Earth</span>${chip("model")}</div>
      <div class="l2">${nf(F.sunEph.n)} hourly directions</div><div class="l3">also lights the globe &amp; 3D scene</div><div class="api">/v1/sun</div>`);
put("G", "P", 371, 84, "prod", `<div class="t"><span>Globe colour map</span>${chip("derived_product")}</div>
      <div class="l2">${F.texMan.width} × ${F.texMan.height} JPEG</div><div class="l3">visual only</div><div class="api">textures/moon/manifest.json</div>`);
put("H", "P", 461, 84, "prod", `<div class="t"><span>Site pins</span>${chip("derived_product")}</div>
      <div class="l2">${F.sites.length} DEM tile centres</div><div class="l3">not landing points</div><div class="api">/v1/sites</div>`);
put("E", "E", 216, 124, "prod res on-trace", `<div class="t"><span>Sun &amp; Earth visibility</span>${chip("calculation")}</div>
      <div class="l2">hourly share of each disc above the horizon</div><div class="l3" style="margin-top:4px"><span class="sw sun"></span>Sun <span class="sw earth" style="margin-left:6px"></span>Earth</div><div class="api">/v1/sites/{id}/timeline</div>`);
const bigrow = (num, cls, tag) => `<div class="bigrow"><span class="big ${cls}">${num}</span>${tag}</div>`;
put("V3", "V", 0, 112, "view", `<div class="t"><span>Terrain</span></div><div class="l3">3D scene + slope table</div>
      ${bigrow(`${E.slope.toFixed(1)}°`, "", chip("calculation"))}<div class="l3">slope at site (${E.slopeBaseline} m baseline)</div>`);
put("V2", "V", 118, 112, "view", `<div class="t"><span>Illumination &amp; Earth</span></div><div class="l3">sky chart + windows</div>
      ${bigrow(`${E.darkDays.toFixed(1)} d`, "num-gold", chip("calculation"))}<div class="l3">longest dark spell</div><div class="l3"><span class="num-blue mono-n" style="font-weight:600">${pc(E.earthFrac)}</span> of the year Earth is in view</div>`);
put("V4", "V", 236, 112, "view", `<div class="t"><span>Compare</span></div><div class="l3">${F.cmp.nSites} sites × ${F.cmp.columns} measures + fit score</div>
      ${bigrow(pc(E.sunFrac), "num-gold", chip("calculation"))}<div class="l3">sunlit, this site's cell</div><div class="l3 fit"><b class="mono-n">${(E.score.score * 100).toFixed(1)}</b> fit score ${chip("assumption")}</div>`);
put("V1", "V", 354, 112, "view", `<div class="t"><span>Overview</span></div><div class="l3">globe + timeline lanes</div>
      ${bigrow(pc(E.sunFrac), "num-gold", chip("calculation"))}<div class="l3">time with direct sunlight</div>`);
const Rt = (id) => N[id].x + N[id].w, Lf = (id) => N[id].x, cyy = (id) => N[id].y + N[id].h / 2;
const TOP = 26;
const stageH = Math.max(...Object.values(N).map((n) => n.y + n.h));
const ls = document.getElementById("lin-stage");
ls.style.height = `${stageH + TOP}px`;
ls.insertAdjacentHTML("beforeend", `
  <div class="colhead" style="left:0;width:${COLS.S[1]}px">NASA files · where it starts</div>
  <div class="colhead" style="left:${COLS.P[0]}px;width:${COLS.E[0] + COLS.E[1] - COLS.P[0]}px">What LUNARSEYE makes · the tag = trust</div>
  <div class="colhead" style="left:${COLS.V[0]}px;width:${COLS.V[1]}px">What you see in the app</div>`);
const svgNS = "http://www.w3.org/2000/svg";
const svg = document.createElementNS(svgNS, "svg");
svg.setAttribute("class", "edges"); svg.setAttribute("width", W); svg.setAttribute("height", stageH + TOP);
svg.innerHTML = `<defs>
  <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 1L10 5L0 9z" fill="#8d97a6"/></marker>
  <marker id="ahg" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L10 5L0 9z" fill="#ffd166"/></marker></defs>`;
ls.appendChild(svg);
for (const n of Object.values(N)) {
  const el = document.createElement("div");
  el.className = `node ${n.cls}`; el.id = "n-" + n.id;
  el.style.cssText = `left:${n.x}px;top:${n.y + TOP}px;width:${n.w}px;height:${n.h}px`;
  el.innerHTML = n.html; ls.appendChild(el);
}
/** rounded orthogonal polyline */
function rpath(pts, r = 7) {
  let d = `M${pts[0][0]},${pts[0][1] + TOP}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1), rr = Math.min(r, l1 / 2, l2 / 2);
    d += ` L${x1 - ((x1 - x0) / l1) * rr},${y1 - ((y1 - y0) / l1) * rr + TOP} Q${x1},${y1 + TOP} ${x1 + ((x2 - x1) / l2) * rr},${y1 + ((y2 - y1) / l2) * rr + TOP}`;
  }
  const last = pts[pts.length - 1];
  return d + ` L${last[0]},${last[1] + TOP}`;
}
const LANE = Rt("S1") + 10, JOIN = (Rt("B") + Lf("E")) / 2, BUS = 864;
const sp = (s, t, label, gold) => { // source -> product: short jog next to the source, label pill on the final run
  const sy = cyy(s), ty = cyy(t);
  const pts = Math.abs(sy - ty) < 3 ? [[Rt(s), sy], [Lf(t), ty]] : [[Rt(s), sy], [LANE, sy], [LANE, ty], [Lf(t), ty]];
  return { pts, gold, pill: { text: label, x: (LANE + Lf(t)) / 2, y: ty } };
};
const yE1 = cyy("E") - 26, yE2 = cyy("E") + 26; // entry heights of the two gold inputs on the left of the visibility node
const edges = [
  sp("S4", "C", "Horn slope"), sp("S1", "A", "resample"), sp("S3", "G", "to JPEG"), sp("S5", "H", "lat/lon"),
  { pts: [[Rt("C"), cyy("C")], [Lf("V3"), cyy("C")]] },
  { pts: [[Rt("A"), cyy("A")], [844, cyy("A")], [844, cyy("V3") + 28], [Lf("V3"), cyy("V3") + 28]] },
  { pts: [[Rt("G"), cyy("G")], [Lf("V1"), cyy("G")]] },
  { pts: [[Rt("H"), cyy("H")], [838, cyy("H")], [838, cyy("V1") + 36], [Lf("V1"), cyy("V1") + 36]] },
  sp("S1", "B", "ray-march", true), sp("S2", "D", "SPICE", true),
  { pts: [[Rt("B"), cyy("B")], [JOIN, cyy("B")], [JOIN, yE1], [Lf("E"), yE1]], gold: true },
  { pts: [[Rt("D"), cyy("D")], [JOIN, cyy("D")], [JOIN, yE2], [Lf("E"), yE2]], gold: true, pill: { text: "combine", x: JOIN, y: cyy("E") } },
  { pts: [[Rt("E"), cyy("E")], [BUS, cyy("E")], [BUS, cyy("V2")], [Lf("V2"), cyy("V2")]], gold: true },
  { pts: [[Rt("E"), cyy("E")], [BUS, cyy("E")], [BUS, cyy("V4")], [Lf("V4"), cyy("V4")]], gold: true },
  { pts: [[Rt("E"), cyy("E")], [BUS, cyy("E")], [BUS, cyy("V1") - 16], [Lf("V1"), cyy("V1") - 16]], gold: true },
];
for (const e of edges.filter((x) => !x.gold)) svg.insertAdjacentHTML("beforeend", `<path d="${rpath(e.pts)}" fill="none" stroke="#667180" stroke-width="1.4" marker-end="url(#ah)"/>`);
for (const e of edges.filter((x) => x.gold)) svg.insertAdjacentHTML("beforeend", `<path d="${rpath(e.pts)}" fill="none" stroke="#ffd166" stroke-width="2.6" marker-end="url(#ahg)"/>`);
for (const e of edges.filter((x) => x.pill)) {
  const p = e.pill, w = Math.round(p.text.length * 6.9 + 16), h = 20;
  svg.insertAdjacentHTML("beforeend", `<g><rect class="pillbg" x="${p.x - w / 2}" y="${p.y + TOP - h / 2}" width="${w}" height="${h}" rx="10" ${e.gold ? 'style="stroke:#ffd166"' : ""}/><text class="pilltx" x="${p.x}" y="${p.y + TOP + 4}" text-anchor="middle">${p.text}</text></g>`);
}

/* ============================== ladder ============================== */
const LADDER = [
  { k: "observation", def: "Measured data as distributed by the instrument team.", need: "cites at least one source", n: String(nObs), u: "datasets or values: none is raw" },
  { k: "derived_product", def: "Archived products derived from observations by the producing team.", need: "cites at least one source", n: `${F.kinds.derived_product} of ${F.nDatasets}`, u: `datasets · + ${F.sites.length} site positions` },
  { k: "model", def: "Output of a physical or ephemeris model distributed by an authority.", need: "cites at least one source", n: `${F.kinds.model} of ${F.nDatasets}`, u: `dataset · Sun &amp; Earth directions` },
  { k: "calculation", def: "A value computed by LUNARSEYE from other evidence.", need: "names its method", n: nf(F.cmp.kinds.calculation ?? 0), u: `values · ${F.cmp.nSites} sites × ${F.cmp.columns} measures` },
  { k: "assumption", def: "A value adopted by configuration or convention without observational support in the current analysis.", need: "states the assumption", n: String(F.cmp.ranked), u: `fit scores · ${F.cmp.assumptionLines} weights and scales` },
  { k: "placeholder", def: "Stand-in content. Never valid evidence for a mission decision.", need: "never decision-grade", n: String((F.kinds.placeholder ?? 0) + (F.evidenceKinds.placeholder ?? 0) + (F.cmp.kinds.placeholder ?? 0)), u: "real NASA colour map loaded" },
  { k: "nc", def: "Not computed. A missing source is shown as plain N/C, never as a chip.", need: "plain text, no chip", n: String(F.cmp.empty), u: `of ${nf(F.cmp.cells)} values are empty` },
];
const RH = LADDER.length * 46;
document.getElementById("rows").innerHTML = LADDER.map((r, i) => `<div class="lrow">
  <span class="axis">${i === 0 ? `<svg width="16" height="${RH}" viewBox="0 0 16 ${RH}" style="position:absolute;left:1px;top:0"><defs><linearGradient id="trustgrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${RH}"><stop offset="0" stop-color="#e6eaef"/><stop offset="0.55" stop-color="#8d97a6"/><stop offset="1" stop-color="#ff9a52"/></linearGradient></defs><rect x="6.5" y="4" width="3" height="${RH - 16}" rx="1.5" fill="url(#trustgrad)"/><path d="M2.5 ${RH - 14}L8 ${RH - 3}L13.5 ${RH - 14}z" fill="#ff9a52"/></svg><span class="axlab">most trusted → least</span>` : ""}</span>
  <span class="lt">${r.k === "nc" ? `<abbr class="nc" title="Not computed">N/C</abbr>` : `<span class="ev ev-${r.k}" style="cursor:default">${TAG[r.k]}</span>`}</span>
  <span class="def">${r.def}</span><span class="need">${r.need}</span>
  <span class="cnt"><div class="n">${r.n}</div><div class="u">${r.u}</div></span></div>`).join("");

/* ============================== coverage map ============================== */
{
  const wrap = document.getElementById("mapwrap");
  const SZW = 400, SZH = 340, cx = 200, cy = 170, r = 150, DPR = 2;
  const grid = await loadWide();
  const hs = grid.hillshade({ azDeg: 315, altDeg: 35, exag: 3 });
  const big = paintGrid(grid, (i) => { const c = RAMPS.grey(0.05 + 0.5 * hs[i]); return [c[0], c[1], c[2]]; }, (2 * r * DPR) / grid.n);
  const cv = document.createElement("canvas"); cv.width = SZW * DPR; cv.height = SZH * DPR; cv.style.cssText = `width:${SZW}px;height:${SZH}px`;
  const ctx = cv.getContext("2d");
  ctx.save(); ctx.beginPath(); ctx.arc(cx * DPR, cy * DPR, r * DPR, 0, 2 * Math.PI); ctx.clip();
  ctx.drawImage(big, (cx - r) * DPR, (cy - r) * DPR, 2 * r * DPR, 2 * r * DPR); ctx.restore();
  wrap.appendChild(cv);
  const k = r / F.rho75; // px per metre
  const rr = (m) => m * k;
  const a = (deg) => ((deg - 90) * Math.PI) / 180; // 0°E at the top, 90°E to the right
  const ring = (rad, extra) => `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" ${extra}/>`;
  const latRho = (lat) => 2 * 1737400 * Math.tan(((90 + lat) * Math.PI) / 360);
  let s = "";
  for (let m = 0; m < 360; m += 45) s += `<line x1="${cx}" y1="${cy}" x2="${cx + r * Math.cos(a(m))}" y2="${cy + r * Math.sin(a(m))}" stroke="#e6eaef" stroke-opacity="0.13" stroke-width="1"/>`;
  s += ring(rr(latRho(-85)), 'stroke="#e6eaef" stroke-opacity="0.14" stroke-width="1"');
  s += ring(r, 'stroke="#b08968" stroke-width="2"');
  s += ring(rr(F.rho80), 'stroke="#b08968" stroke-width="1.8" stroke-dasharray="5 4"');
  s += ring(rr(F.farSite.rho), 'stroke="#c3cbd6" stroke-opacity="0.7" stroke-width="1" stroke-dasharray="2 3"');
  const sq = rr(F.sceneHalf);
  s += `<rect x="${cx - sq}" y="${cy - sq}" width="${2 * sq}" height="${2 * sq}" fill="none" stroke="#f4f7fa" stroke-width="1.6"/>`;
  for (const st of F.siteR.filter((x) => !x.demo)) s += `<circle cx="${cx + st.x * k}" cy="${cy - st.y * k}" r="2.6" fill="#c3cbd6" stroke="#020305" stroke-width="1.1"/>`;
  for (const st of F.siteR.filter((x) => x.demo)) s += `<circle cx="${cx + st.x * k}" cy="${cy - st.y * k}" r="4.2" fill="#f4f7fa" stroke="#020305" stroke-width="1.6"/>`;
  const cr = F.siteR.find((x) => x.name === E.site);
  s += `<circle cx="${cx + cr.x * k}" cy="${cy - cr.y * k}" r="7.4" fill="none" stroke="#ffd166" stroke-width="2"/>`;
  s += `<path d="M${cx - 5} ${cy}H${cx + 5}M${cx} ${cy - 5}V${cy + 5}" stroke="#f4f7fa" stroke-width="1.4"/>`;
  const lab = (t, x, y, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="11" fill="#8d97a6" font-family="IBM Plex Mono">${t}</text>`;
  s += lab("0°E", cx, cy - r - 6) + lab("90°E", cx + r + 6, cy + 4, "start") + lab("180°", cx, cy + r + 15) + lab("270°E", cx - r - 6, cy + 4, "end");
  const pill = (t, x, y, w, stroke = "#667180") => `<g><rect x="${x - w / 2}" y="${y - 10}" width="${w}" height="20" rx="10" fill="#0b0f14" stroke="${stroke}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11.5" fill="#e6eaef" font-family="IBM Plex Mono">${t}</text></g>`;
  const P = (deg, rad) => ({ x: cx + rad * Math.cos(a(deg)), y: cy + rad * Math.sin(a(deg)) });
  const crx = cx + cr.x * k, cry = cy - cr.y * k;
  const lead = (x1, y1, x2, y2, c) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="1"/>`;
  const p75 = P(-40, r), p80 = P(205, rr(F.rho80)), pf = P(150, rr(F.farSite.rho));
  s += lead(p75.x, p75.y, 118, 30, "#b08968") + pill(`75°S · LDEM ${ldem.res_m} m/px`, 100, 24, 176, "#b08968");
  s += lead(p80.x, p80.y, 104, 304, "#b08968") + pill(`80°S · PGDA ${pgda.res_m} m/px`, 100, 314, 176, "#b08968");
  s += lead(cx + sq, cy - sq, cx + sq + 34, cy - sq - 26, "#f4f7fa") + pill(`scene ±${sceneKm} km`, cx + sq + 78, cy - sq - 32, 118, "#f4f7fa");
  s += lead(pf.x, pf.y, pf.x + 26, pf.y + 30, "#c3cbd6") + pill(`27 sites ≤ ${(F.farSite.rho / 1000).toFixed(0)} km`, pf.x + 58, pf.y + 40, 130, "#c3cbd6");
  s += lead(crx - 3, cry + 6, 168, 226, "#ffd166") + `<g><rect x="108" y="226" width="124" height="20" rx="10" fill="#0b0f14" stroke="#ffd166"/><text x="170" y="240" text-anchor="middle" font-size="11.5" fill="#ffd166" font-family="IBM Plex Mono">${E.site}</text></g>`;
  const svgm = document.createElementNS(svgNS, "svg"); svgm.setAttribute("width", SZW); svgm.setAttribute("height", SZH); svgm.innerHTML = s;
  wrap.appendChild(svgm);
  document.querySelector("#cover .sh").insertAdjacentHTML("beforeend", `<span class="illus-chip" style="position:static;font-size:11px;padding:4px 7px;white-space:nowrap">shading = illustration</span>`);
  document.getElementById("mapcap").innerHTML = `<b>${F.sitesIn75} of ${F.siteR.length}</b> sites lie within <b>${(F.farSite.rho / 1000).toFixed(0)} km</b> of the pole; <b>${F.sitesInScene}</b> are inside the ±${sceneKm} km 3D scene (white square). The SVS colour map covers the whole Moon and is visual only.`;
}

/* ============================== verify ============================== */
{
  const f = F.ldemFile, c = F.check;
  const grp = (h) => h.match(/.{8}/g);
  const hexBlock = (h, cls = "") => { const g = grp(h); return `<div class="hex64 ${cls}"><span class="stubhex">${g[0]}</span> ${g.slice(1, 4).join(" ")}<br>${g.slice(4).join(" ")}</div>`; };
  const ok = c && c.ok && c.sizeOk;
  document.getElementById("verify").innerHTML = `
  <div class="vhead"><h2>Verify it yourself</h2><div class="sub">The same check the product runs: hash the file, then compare it with the pinned value. This page ran steps 2 and 3 live on the saved file.</div></div>
  <div class="vsteps">
    <div class="step"><div class="st"><span class="sn">1</span>Fetch the file</div><code class="cmd"><span class="p">$ </span>${ldem.acquire_command}</code><div class="note">Stored under <span class="mono">data/raw/${ldem.id}/</span></div></div>
    <div class="step"><div class="st"><span class="sn">2</span>Hash it</div><code class="cmd"><span class="p">$ </span>shasum -a 256 data/raw/${ldem.id}/${f.name}</code><div class="note">${nf(f.size_bytes)} bytes, as the registry says${c ? ` · measured ${nf(c.bytes)}` : ""}</div></div>
    <div class="step wide"><div class="st"><span class="sn">3</span>Compare with the pin</div>
      <div class="cmp"><span class="k">pinned</span>${hexBlock(f.sha256)}</div>
      ${c ? `<div class="cmp"><span class="k">computed</span>${hexBlock(c.hex)}</div><div class="okline ${ok ? "" : "bad"}">${checkIcon}<span>${ok ? "Identical" : "MISMATCH"} · the first 8 characters are the stub on the cards</span></div>` : ""}</div>
    <div class="step"><div class="st"><span class="sn">4</span>Or check every file</div><code class="cmd"><span class="p">$ </span>uv run lunaris-data verify ${ldem.id}</code><div class="note">re-hashes each file against its acquisition record</div></div>
  </div>`;
}

/* ============================== self-check: nothing clipped or overflowing ============================== */
const bad = [];
{
  const sel = ".node, .kpi, .step, .cmd, .howto, .cap, .hd h1, .lede, .trace-line, .sec, .cmp";
  for (const el of stage.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) bad.push(`${el.className}#${el.id}: scroll ${el.scrollWidth}x${el.scrollHeight} > client ${el.clientWidth}x${el.clientHeight}`);
    if (!el.matches(".node, .kpi, .howto, .cmd")) continue;
    for (const ch of el.querySelectorAll("*")) {
      const c = ch.getBoundingClientRect();
      if (c.width && (c.right > r.right + 0.5 || c.bottom > r.bottom + 0.5 || c.left < r.left - 0.5)) bad.push(`${el.id || el.className} > ${ch.className || ch.tagName}: "${(ch.textContent || "").slice(0, 40)}" sticks out (${(c.right - r.right).toFixed(1)}px right, ${(c.bottom - r.bottom).toFixed(1)}px down)`);
    }
  }
  const small = [...stage.querySelectorAll("*")].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11);
  for (const e of small) bad.push(`font < 11px: ${e.className} "${e.textContent.slice(0, 30)}" ${getComputedStyle(e).fontSize}`);
}
console.log("OVERFLOW " + (bad.length ? bad.join(" || ") : "none"));

/* ============================== pins ============================== */
const rel = (el, fx = 0, fy = 0, dx = 0, dy = 0) => { const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect(); return [a.left - b.left + a.width * fx + dx, a.top - b.top + a.height * fy + dy]; };
const h1 = document.getElementById("headline");
const PIN_DEFS = [
  { n: 1, title: "A headline that states the takeaway", text: `One sentence with computed counts: ${F.nDatasets} datasets, ${F.nHashed} of ${F.nFiles} files hash-pinned, none a raw measurement.`, at: () => rel(h1, 1, 0, 12, 14) },
  { n: 2, title: "A lineage diagram instead of four text cards", text: "NASA files, what LUNARSEYE makes from them, and the pages that show it; each line says what was done, using only what the evidence blocks state.", at: () => rel(document.getElementById("lin"), 0, 0, 8, 8) },
  { n: 3, title: "Source cards that show everything at a glance", text: "Resolution, size, short SHA-256 with a copy button, provider and licence sit on the card instead of inside a collapsed section.", at: () => rel(document.getElementById("n-S1"), 1, 0, 4, -2) },
  { n: 4, title: "Follow one number", text: `The gold line traces ${pc(E.sunFrac)} sunlit at ${E.site} (${nf(E.sunHours)} of ${nf(E.steps)} hours) back to its two inputs: the horizon mask from LDEM and the Sun direction from SPICE.`, at: () => rel(document.getElementById("n-E"), 1, 0, 4, -4) },
  { n: 5, title: "The one unhashed file is called out", text: `The ${mb(F.remoteBytes)} PGDA file has no SHA-256, so the card shows its ETag and says it is never stored whole.`, at: () => rel(document.getElementById("n-S4"), 1, 0, 4, -2) },
  { n: 6, title: "A source the registry does not list", text: `Site coordinates come from PGDA product 78 tiles plus ${nSiteRefs} references cited in sites.json but missing from the four-dataset registry.`, at: () => rel(document.getElementById("n-S5"), 1, 0, 4, -2) },
  { n: 7, title: "An evidence ladder with real counts", text: "The six tags and N/C, ordered by trust, with the product's own definitions, what the code requires, and how many saved values carry each.", at: () => rel(document.getElementById("ladder"), 0, 0, 8, 8) },
  { n: 8, title: "A coverage map", text: "Shows what each file covers on the pole, where the 27 sites sit, and how much of that the 3D scene holds.", at: () => rel(document.getElementById("cover"), 0, 0, 8, 8) },
  { n: 9, title: "Verify it yourself", text: "The real commands, the pinned hash next to the hash computed live from the saved LDEM file.", at: () => rel(document.getElementById("verify"), 0, 0, 8, 8) },
];
const sb = stage.getBoundingClientRect();
const pinOut = PIN_DEFS.map((p) => { const [x, y] = p.at(); return { n: p.n, title: p.title, text: p.text, x, y }; });
if (!NO_PINS) {
  const layer = document.getElementById("pinlayer");
  for (const p of pinOut) layer.insertAdjacentHTML("beforeend", `<span class="pin" style="left:${p.x}px;top:${p.y}px">${p.n}</span>`);
}
for (const p of pinOut) console.log("PIN " + JSON.stringify({ n: p.n, title: p.title, text: p.text, pin: { x: +(p.x / sb.width).toFixed(4), y: +(p.y / sb.height).toFixed(4) } }));
console.log("SIZE " + JSON.stringify({ w: sb.width, h: sb.height }));
console.log("FACTS " + JSON.stringify({
  nDatasets: F.nDatasets, nFiles: F.nFiles, nHashed: F.nHashed, bytesStored: F.bytesStored, bytesRemote: F.bytesRemote, kinds: F.kinds, evidenceKinds: F.evidenceKinds, cmp: { cells: F.cmp.cells, kinds: F.cmp.kinds, empty: F.cmp.empty, ranked: F.cmp.ranked, assumptionLines: F.cmp.assumptionLines, columns: F.cmp.columns, nSites: F.cmp.nSites },
  demBytesPct: F.demBytesPct, sitesInScene: F.sitesInScene, sitesIn80: F.sitesIn80, sitesIn75: F.sitesIn75, farSite: [F.farSite.name, F.farSite.rho], ex: { ...F.ex, score: F.ex.score.score }, check: F.check && { ok: F.check.ok, sizeOk: F.check.sizeOk, hex: F.check.hex, bytes: F.check.bytes },
}));
window.__READY__ = true;
