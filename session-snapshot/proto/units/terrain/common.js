// units/terrain/common.js — data loading and every computed number for the terrain mock-ups (shared by 2d.html and 3d.html).
// Nothing is typed in by hand: heights come from the native LOLA 240 m raster, the Sun/Earth directions from the app's timeline + sun JSON,
// the site statistics from terrain-<site>.json and the compare rows, the longest dark spell from the timeline.
// Everything is keyed by SITE_KEY, so another site can be shown by changing one constant.
import { loadSites, loadTimeline, loadSun, getJSON, runsOf, longest, loadSiteStats } from "/shared/data.js";
import { NativeDem, illuminate, profile, rayHeight, siteFrame, mapDirOfAz, clearanceAt, SP, C0 } from "./tlib.js";

export const SITE_KEY = "connecting-ridge";                    // hero site (the live app's default selection)
export const KEYS = { shackleton: "Peak near Shackleton", malapert: "Malapert massif", "connecting-ridge": "Connecting ridge" };
export const CROP_N = 1042;                                   // native 240 m cells per side: +-124.9 km around the pole = the live app's +-125 km scene square
export const SCENE_HALF_M = 125000;

export async function loadAll({ illum = true } = {}) {
  const buf = await (await fetch("/data/raw/ldem_75s_240m.img")).arrayBuffer();
  const dem = new NativeDem(new Int16Array(buf));
  const demoKeys = Object.keys(KEYS);
  const [sites, tls, sunApi, tjs, stats] = await Promise.all([
    loadSites(),
    Promise.all(demoKeys.map((k) => loadTimeline(k, "year"))),
    loadSun("year"),
    Promise.all(demoKeys.map((k) => getJSON(`terrain-${k}.json`))),
    loadSiteStats(),
  ]);
  const ki = demoKeys.indexOf(SITE_KEY), tl = tls[ki], tj = tjs[ki];
  const site = sites.find((s) => s.name === KEYS[SITE_KEY]);
  const hDem = dem.heightAtMap(site.x, site.y);

  // ---- the longest dark spell (terrain horizon) and its mid-point hour = the instant shown on every picture ----
  const spell = longest(runsOf(tl, (i) => !(tl.sun.vis[i] > 0)));
  const idx = Math.floor((spell.i0 + spell.i1 - 1) / 2);
  const instantMs = tl.t[idx];
  const spellHours = spell.n * (tl.stepMs / 3_600_000);
  const apiHiddenS = tl.sun.summary.terrain.longest_hidden_s, flatHiddenS = tl.sun.summary.flat.longest_hidden_s;
  const az = tl.sun.az[idx], el = tl.sun.el[idx], rSun = tl.sun.r[idx], hEl = tl.sun.hEl[idx];
  const sunNow = sunApi.at(instantMs);
  const flatVisFrac = tl.sun.flat.reduce((a, b) => a + (b > 0 ? 1 : 0), 0) / tl.n;      // share of hours the Sun is above a flat 0 deg horizon
  const terrVisFrac = tl.sun.vis.reduce((a, b) => a + (b > 0 ? 1 : 0), 0) / tl.n;       // share of hours any of the Sun is above the terrain skyline
  // how far under the skyline the Sun stays during the spell (centre of the disc, degrees)
  let gMin = 1e9, gMax = -1e9, eMin = 1e9, eMax = -1e9, kMin = 1e9, kMax = -1e9, flatLitInSpell = 0;
  for (let i = spell.i0; i < spell.i1; i++) {
    const gp = tl.sun.hEl[i] - tl.sun.el[i];
    gMin = Math.min(gMin, gp); gMax = Math.max(gMax, gp);
    eMin = Math.min(eMin, tl.sun.el[i]); eMax = Math.max(eMax, tl.sun.el[i]);
    kMin = Math.min(kMin, tl.sun.hEl[i]); kMax = Math.max(kMax, tl.sun.hEl[i]);
    if (tl.sun.flat[i] > 0) flatLitInSpell++;
  }
  const spellInfo = { gMin, gMax, eMin, eMax, kMin, kMax, flatLitInSpell, azStart: tl.sun.az[spell.i0], azEnd: tl.sun.az[spell.i1 - 1], startMs: spell.startMs, endMs: spell.endMs };

  // ---- terrain profile toward the Sun, sampled like the app's horizon (every 240 m from 240 m) ----
  const P = profile(dem, site.lat, site.lon, hDem, az, { maxKm: 200, stepM: 240 });
  const ray = P.s.map((s) => rayHeight(P.rO, el, s));
  const first = (from) => { for (let j = 0; j < P.s.length; j++) if (P.s[j] >= from && P.h[j] > ray[j]) return j; return -1; };
  const jb = first(0), jb2 = first(1500);                       // first ground above the Sun ray; and the first beyond 1.5 km
  let jr = jb2;                                                 // crest of the far rim that cuts the ray
  if (jr >= 0) for (;;) { const n = P.s.length; if (jr + 1 < n && P.h[jr + 1] > P.h[jr]) jr++; else if (jr + 2 < n && P.h[jr + 2] > P.h[jr]) jr += 2; else if (jr + 3 < n && P.h[jr + 3] > P.h[jr]) jr += 3; else break; }
  const pt = (j) => (j < 0 ? null : { j, s: P.s[j], h: P.h[j], eps: P.eps[j], mx: P.mx[j], my: P.my[j], ray: ray[j] });
  const B1 = pt(jb), B2 = pt(jb2), RIM = pt(jr), SKY = pt(P.horizon.i);   // first contact, second contact, far-rim crest, ground that sets the skyline
  const mdir = mapDirOfAz(site.lon, az);

  // ---- the scene grid + real illumination at the instant (cast shadows from the WHOLE native raster) ----
  const grid = dem.crop(CROP_N);
  const ill = illum ? illuminate(grid, dem, sunNow.dir) : null;
  let litCells = 0; if (ill) for (const v of ill.lit) litCells += v;
  const litFrac = ill ? litCells / ill.lit.length : null;
  const elPole = Math.asin(-sunNow.dir[2]) * 180 / Math.PI;     // Sun elevation at the south pole itself

  // ---- sites: which are inside the +-125 km square, and are they in sunlight right now? (demo trio: the app's own timeline; others: same ray march) ----
  const demoIdx = Object.fromEntries(Object.keys(KEYS).map((k, i) => [KEYS[k], i]));
  const siteList = sites.map((s) => {
    const h = dem.heightAtMap(s.x, s.y);
    let lit, visFrac = null;
    if (s.name in demoIdx) { visFrac = tls[demoIdx[s.name]].sun.vis[idx]; lit = visFrac > 0; }
    else lit = h !== null && clearanceAt(dem, s.x, s.y, h + 2, sunNow.dir) > 0;
    const rho = Math.hypot(s.x, s.y);
    return { ...s, h, lit, visFrac, rho, inScene: Math.abs(s.x) < SCENE_HALF_M && Math.abs(s.y) < SCENE_HALF_M, selected: s.name === KEYS[SITE_KEY], isDemo: s.demo, st: stats.get(s.id) ?? null };
  });
  const me = siteList.find((s) => s.selected);

  // ---- the 27-site context for the gauges: values, rank among the OTHER 26 sites, median ----
  const metric = (key) => {
    const all = siteList.map((s) => ({ id: s.id, name: s.name, v: s.st ? s.st[key] : null })).filter((d) => d.v !== null && d.v !== undefined);
    const mine = me.st ? me.st[key] : null;
    const sorted = all.map((d) => d.v).sort((a, b) => a - b);
    const med = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    const below = all.filter((d) => d.id !== me.id && d.v < mine).length, others = all.length - 1;
    return { key, all, mine, med, below, above: others - below, others, min: sorted[0], max: sorted[sorted.length - 1] };
  };
  const ctx = { height: metric("surface_height_m"), slope: metric("slope_at_site_deg"), p95: metric("slope_p95_deg"), rough: metric("roughness_rms_m"), hmin: metric("horizon_min_deg"), hmax: metric("horizon_max_deg") };
  let below = 0; for (const v of grid.h) if (v < tj.height_m) below++;

  // ---- the three named points on the Sun line, all from profile()/rayHeight() (same letters and numbers on every picture) ----
  //  A = ridge top beside the site: first ground sample above the ray (it also sets the skyline);  B = where the ray is next blocked (beyond 1.5 km);  C = highest crest behind B.
  const riseA = B1 ? B1.h - B1.ray : null, marginB = B2 ? B2.h - B2.ray : null;
  const ladder = { sun: el, crest: RIM ? RIM.eps : null, ridgeTop: B1 ? B1.eps : null, skyline: hEl };
  let beside = null;                                              // catalogue site next to B (so "lands beside ..." is data, not prose)
  if (B2) { let bd = 4000; for (const s of siteList) { const d = Math.hypot(s.x - B2.mx, s.y - B2.my); if (d < bd && !s.selected) { bd = d; beside = { name: s.name, d }; } } }
  const nearSite = (mx, my, within = 4000) => { let best = null; for (const s of siteList) { const d = Math.hypot(s.x - mx, s.y - my); if (d < within && (!best || d < best.d)) best = { site: s, d }; } return best; };

  return {
    dem, grid, ill, litFrac, sites: siteList, me, sunApi, sunNow, tl, tls, tj, stats, ctx, idx, instantMs, site, hDem, frame: siteFrame(site.lat, site.lon),
    az, el, rSun, hEl, gap: hEl - el, P, ray, B1, B2, RIM, SKY, mdir, riseA, marginB, ladder, beside, nearSite, spell, spellHours, spellInfo, apiHiddenS, flatHiddenS, flatVisFrac, terrVisFrac, elPole,
    heightPercentile: below / grid.h.length,
    earth: { az: tl.earth.az[idx], el: tl.earth.el[idx], r: tl.earth.r[idx], los: tl.earth.los ? tl.earth.los[idx] : null, visFrac: tl.earth.summary.terrain.visible_time_fraction, longestOutageS: tl.earth.summary.terrain.longest_hidden_s },
  };
}

// ---------- tiny formatters ----------
export const f0 = (v) => Math.round(v).toLocaleString("en-US").replace("-", "−");
export const f1 = (v) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(1);
export const f2 = (v) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(2);
export const sgn1 = (v) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1);
export const fm = (v) => `${v < 0 ? "−" : ""}${Math.abs(Math.round(v)).toLocaleString("en-US")} m`;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fdate = (ms) => { const d = new Date(ms); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
export const fdt = (ms) => { const d = new Date(ms); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`; };
export const fdtShort = (ms) => { const d = new Date(ms); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
export const shortName = (n) => n.replace("Leibnitz beta plateau, extended boundaries", "Leibnitz β plateau (ext.)").replace("Leibnitz beta plateau", "Leibnitz β plateau").replace("de Gerlache-Kocher massif", "de Gerlache–Kocher massif");
/** merge sites that share one coordinate (the live app hides one under the other): [{...first, label, count}] */
export function mergeCoincident(list) {
  const out = [];
  for (const s of list) {
    const o = out.find((q) => Math.hypot(q.x - s.x, q.y - s.y) < 50);
    if (o) { o.count++; o.names.push(s.name); } else out.push({ ...s, count: 1, names: [s.name] });
  }
  return out.map((s) => ({ ...s, label: s.count > 1 ? `${shortName(s.names[0]).replace(/ \(ext\.\)/, "")} · ${s.count} sites` : shortName(s.name) }));
}

// ---------- height colour ramp, shared by the 2D map, the 3D mesh and every colour bar ----------
// umber -> grey-brown (never cream): the top of the ramp must not look like "sunlit". Lit ground is gold (sunlight), height is brown.
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const STOPS = [[0, "#4a3b2e"], [0.5, "#7d6650"], [1, "#b3a18c"]].map(([t, c]) => [t, hexRgb(c)]);
/** t in 0..1 -> [r,g,b] 0..255 */
export function heightRamp(t) {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) { const [t0, c0] = STOPS[i - 1], [t1, c1] = STOPS[i], u = (t - t0) / (t1 - t0); return c0.map((v, k) => v + (c1[k] - v) * u); }
  return STOPS[STOPS.length - 1][1].slice();
}
/** the 20 m PGDA window around Connecting ridge (the product behind slope and roughness): 400 x 400 float32, copied to assets/terrain-dem20-*. */
export async function loadDem20() {
  const [meta, buf] = await Promise.all([fetch("/assets/terrain-dem20-connecting-ridge.json").then((r) => r.json()), fetch("/assets/terrain-dem20-connecting-ridge.f32").then((r) => r.arrayBuffer())]);
  const a = new Float32Array(buf), N = meta.n, S = meta.spacing_m, col = meta.col - meta.col0, row = meta.row - meta.row0;   // site position in window cell units (cell k covers [k, k+1))
  const H = (r, c) => a[r * N + c];
  const slope = (r, c) => {                                                    // Horn 3x3, baseline 2 cells = 40 m (as in the API's method text)
    const dx = (H(r - 1, c + 1) + 2 * H(r, c + 1) + H(r + 1, c + 1) - H(r - 1, c - 1) - 2 * H(r, c - 1) - H(r + 1, c - 1)) / (8 * S);
    const dy = (H(r + 1, c - 1) + 2 * H(r + 1, c) + H(r + 1, c + 1) - H(r - 1, c - 1) - 2 * H(r - 1, c) - H(r - 1, c + 1)) / (8 * S);
    return Math.atan(Math.hypot(dx, dy)) * 180 / Math.PI;
  };
  return { meta, N, S, col, row, H, slope };
}
