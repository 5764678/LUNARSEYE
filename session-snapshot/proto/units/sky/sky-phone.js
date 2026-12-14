// units/sky/sky-phone.js — the phone version: the "sky dial" (north up, azimuth around, elevation outward, skyline = the dial's ragged edge). Everything computed from the real timeline.
import * as L from "./sky-lib.js";
import { skyDial } from "./sky-dial.js";
import { discView } from "./sky2d.js";
const { C, esc, sgn, absdeg, pctF, fmtD, fmtDT, fmtDTU, SITE_LABEL, SITE_NOUN, CALC, MODEL, DERIVED, dotSVG, hatchDefs, uid } = L;

export async function renderPhone(opts = {}) {
  const o = { site: "connecting-ridge", win: "year", cursor: "2027-04-15T18:00:00Z", ...opts };
  await Promise.all(['400 14px "IBM Plex Sans"', '500 14px "IBM Plex Sans"', '600 14px "IBM Plex Sans"', '400 12px "IBM Plex Mono"', '500 12px "IBM Plex Mono"', '600 12px "IBM Plex Mono"'].map((f) => document.fonts.load(f)));
  L.initTokens();
  const X = await L.loadSky(o.site, o.win, o.cursor);
  const { tl, S, E, ci } = X, sN = X.sunNow, eN = X.earthNow, ds = X.longestSunDark, de = X.longestEarthDark;
  const name = SITE_LABEL[o.site];
  const winTxt = { "30d": "these 30 days", "90d": "these 90 days", year: "2027" }[o.win];
  const N = (v, cls = "") => `<span class="n ${cls}">${v}</span>`;
  const dial = skyDial(X, { size: 366, margin: 26, labels: true, dotR: 3.8, trailW: 2.8 });
  const gl = (vis) => { const h = uid("gh"); return `<svg width="17" height="17" viewBox="-8 -8 16 16" style="background:none"><defs>${hatchDefs(h, C.sun, 3.6, 1.1)}</defs>${dotSVG(0, 0, vis, C.sun, h, 5.6)}</svg>`; };
  // ---- the two body cards (same wording rules as the 2D)
  let sunP1, sunP2 = "";
  if (sN.vis >= 1) sunP1 = "The whole disc is above the skyline."; else if (sN.vis > 0) sunP1 = `${((1 - sN.vis) * 100).toFixed(0)} % of the disc is hidden behind the ridge.`; else sunP1 = `The ridge line is ${(sN.hEl - (sN.el + sN.r)).toFixed(2)}° above the Sun's upper edge, so none of the disc shows.`;
  const sp = X.sunSpellNow; if (sp) sunP2 = `Hidden since <b>${fmtDT(tl.t[sp.a])}</b> UTC; back in view <b>${fmtDT(tl.t[sp.b] + tl.stepMs)}</b> UTC, in ${L.fmtDur((tl.t[sp.b] + tl.stepMs - X.cursorMs) / 3600000)}.`;
  let earthP1, earthP2 = "", hideIdx = -1, fullIdx = -1, untilIdx;
  if (eN.vis >= 1) earthP1 = "The whole disc is above the skyline.";
  else if (eN.vis > 0) { const trend = E.el[Math.min(X.i1, ci + 1)] - E.el[ci]; earthP1 = `${((1 - eN.vis) * 100).toFixed(0)} % of the disc is cut off by the ridge; the Earth is ${trend < 0 ? "sinking behind it" : "rising above it"}.`; if (trend < 0 && X.earthNextHidden > 0) { hideIdx = X.earthNextHidden; untilIdx = Math.min(X.i1, hideIdx + 24); earthP2 = `Fully hidden from <b>${fmtDT(tl.t[hideIdx])}</b> UTC (in ${L.fmtDur((tl.t[hideIdx] - X.cursorMs) / 3600000)}).`; } }
  else { earthP1 = eN.los === "below_geometric_horizon" ? "Hidden by the Moon itself: the ground curves away below the horizon line." : "Hidden behind terrain."; }
  const sunView = discView(X, "sun", { size: 150 }), earthView = discView(X, "earth", { size: 150, untilIdx, hideIdx, fullIdx });
  const hatchBg = (c) => `repeating-linear-gradient(135deg, ${c} 0 3px, ${C.plate} 3px 6px)`;
  const bar = (title, segs) => `<div class="sk-share"><div class="sharehead"><span>${title}</span>${CALC}</div><div class="bar">${segs.filter((q) => q.f > 0).map((q) => `<i style="flex:${q.f};background:${q.bg}"></i>`).join("")}</div><div class="leg">${segs.map((q) => `<span><b style="background:${q.bg}"></b>${q.label} <em>${(q.f * 100).toFixed(1)} %</em></span>`).join("")}</div></div>`;
  const sunBar = bar(`Sun over ${winTxt}`, [{ f: X.sunSum.fully_visible_time_fraction, label: "whole", bg: C.sun }, { f: X.sunSum.visible_time_fraction - X.sunSum.fully_visible_time_fraction, label: "partly hidden", bg: hatchBg(C.sun) }, { f: 1 - X.sunSum.visible_time_fraction, label: "hidden", bg: C["line-strong"] }]);
  const earthBar = bar(`Earth over ${winTxt}`, [{ f: X.earthSum.fully_visible_time_fraction, label: "whole", bg: C.earth }, { f: X.losSplit.clear - X.earthSum.fully_visible_time_fraction, label: "cut by ridge", bg: hatchBg(C.earth) }, { f: X.losSplit.blocked, label: "blocked by terrain", bg: C.horizon }, { f: X.losSplit.below, label: "below horizon", bg: C["line-strong"] }]);
  const stage = document.getElementById("stage");
  stage.innerHTML = `
  <span class="planned-chip">Planned design</span>
  <div class="p-title">Sky from ${esc(name)} ${CALC}</div>
  <p class="p-sub">${Math.abs(tl.site.latitude_deg).toFixed(3)}°${tl.site.latitude_deg < 0 ? "S" : "N"} · ${tl.site.longitude_deg.toFixed(3)}°E ${DERIVED} DEM tile centre, not a landing point</p>
  <p class="p-head" id="phead">The Sun hugs the horizon: it never climbs above ${N(absdeg(X.sunMaxEl, 2), "sun")} and the skyline hides it for up to ${N((ds.n / 24).toFixed(1), "ground")} days in a row ${CALC}</p>
  <div class="p-ctrl"><div class="segmented" role="group" aria-label="Window"><button aria-pressed="${o.win === "30d"}">30 days</button><button aria-pressed="${o.win === "90d"}">90 days</button><button aria-pressed="${o.win === "year"}">Year 2027</button></div><span class="p-epoch">${fmtD(X.cursorMs)} ${L.hh(X.cursorMs)}:00 UTC</span></div>
  <div class="p-dial" id="pdial">${dial.svg}</div>
  <div class="howto" id="phow"><div><b>How to read this</b> Looking down on the sky: <b>north is up</b>, compass direction runs around, height runs <b>outward</b> (stretched ×${dial.stretch.toFixed(0)}). The brown shape is the skyline: a body inside it is hidden. One dot = one day; the Sun runs <b>anticlockwise</b>.
    <ul><li>${gl(1)} whole disc</li><li>${gl(0.5)} part hidden</li><li>${gl(0)} hidden (hatched)</li><li><svg width="17" height="17" viewBox="-8 -8 16 16" style="background:none"><circle r="6" fill="none" stroke="${C["fg-hot"]}" stroke-width="2"/></svg> time cursor</li></ul></div></div>
  <div class="p-read" id="pread"><div class="rt"><span>At the cursor</span><b>${fmtDTU(X.cursorMs)}</b></div>
    <div><b class="k sun-text">SUN</b> az <em>${sN.az.toFixed(1)}°</em> · el <em>${sgn(sN.el, 2)}</em> · <em>${(sN.vis * 100).toFixed(0)} %</em> visible</div>
    <div><b class="k earth-text">EARTH</b> az <em>${eN.az.toFixed(1)}°</em> · el <em>${sgn(eN.el, 2)}</em> · <em>${(eN.vis * 100).toFixed(0)} %</em> visible</div></div>
  <div class="p-card" id="psun"><div class="dh"><span class="sun-text">Sun</span><span class="dim" style="font-weight:400">at the cursor</span>${MODEL}${CALC}<span class="kick">true size · disc ${(2 * sN.r).toFixed(2)}° wide</span></div>
    <div class="body">${sunView.svg}<div><div class="big"><span class="num sun-text">${(sN.vis * 100).toFixed(0)}<small>%</small></span><span class="cap">of the Sun is visible</span></div><p>${sunP1}</p><p class="dim">${sunP2}</p></div></div>${sunBar}</div>
  <div class="p-card" id="pearth"><div class="dh"><span class="earth-text">Earth</span><span class="dim" style="font-weight:400">at the cursor</span>${MODEL}${CALC}<span class="kick">true size · disc ${(2 * eN.r).toFixed(2)}° wide</span></div>
    <div class="body">${earthView.svg}<div><div class="big"><span class="num earth-text">${(eN.vis * 100).toFixed(0)}<small>%</small></span><span class="cap">of the Earth is visible</span></div><p>${earthP1}</p><p class="dim">${earthP2}</p></div></div>${earthBar}</div>
  <p class="p-foot"><b>Earth visibility is geometric line of sight only</b> — not a radio link. Sun in view ${pctF(X.sunSum.visible_time_fraction)} and Earth ${pctF(X.earthSum.visible_time_fraction)} of ${winTxt}; both ${pctF(X.bothFrac)}, neither ${pctF(X.neitherFrac)}. Skyline: LOLA 240 m DEM, rays to ${X.H.maxRangeM / 1000} km.</p>`;
  const st = stage.getBoundingClientRect();
  const frac = (sel, fx_ = 0.5, fy_ = 0.5) => { const e = document.querySelector(sel).getBoundingClientRect(); return { x: +((e.left - st.left + e.width * fx_) / st.width).toFixed(3), y: +((e.top - st.top + e.height * fy_) / st.height).toFixed(3) }; };
  window.__PINSP = { headline: frac("#phead"), dial: frac("#pdial"), howto: frac("#phow"), readout: frac("#pread"), sun: frac("#psun"), earth: frac("#pearth") };
  console.log("[sky-phone] stretch", dial.stretch.toFixed(2), "height", Math.round(st.height), "pins", JSON.stringify(window.__PINSP));
  window.__READY__ = true;
}
