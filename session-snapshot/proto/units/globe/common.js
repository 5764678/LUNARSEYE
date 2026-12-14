// units/globe/common.js — data + numbers shared by the 2D map and the 3D Moon of the "globe" unit.
// Everything that ends up as a number on the pictures is computed here from the REAL saved API responses.
import { loadSites, loadSiteStats, loadSun, loadTimeline } from "/shared/data.js";
import { moonMeToMap, R, RAD } from "/shared/geo.js";
import { RAMPS } from "/shared/terrain.js";

/** The instant both pictures show: the app's default start, so before/after are directly comparable (sub-solar 1.01°S 263.12°E). */
export const INSTANT_ISO = "2027-01-01T00:00:00Z";
export const INSTANT_MS = Date.parse(INSTANT_ISO);
/** The selected / hero site on every picture: the app's default site (ADDENDUM A1/C1). */
export const HERO_KEY = "connecting-ridge", HERO_NAME = "Connecting ridge";
/** 3D camera: angle between the camera direction (seen from the Moon's centre) and the south polar axis, and the camera longitude. */
export const CAM = { offAxisDeg: 35, lonDeg: 180 };
/** Radius (km, map plane) of the magnified centre lens on the 2D map. */
export const ZOOM_KM = 66;

/** Map-plane radius (m) of a southern latitude ring. */
export const rhoOfLat = (latDeg) => 2 * R * Math.tan(((90 + latDeg) * RAD) / 2);

export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Topocentric azimuth (deg clockwise from local north) + elevation (deg) at a site -> MOON_ME unit vector. */
export function azElToME(latDeg, lonDeg, azDeg, elDeg) {
  const p = latDeg * RAD, l = lonDeg * RAD, a = azDeg * RAD, e = elDeg * RAD;
  const up = [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
  const north = [-Math.sin(p) * Math.cos(l), -Math.sin(p) * Math.sin(l), Math.cos(p)];
  const east = [-Math.sin(l), Math.cos(l), 0];
  return [0, 1, 2].map((i) => Math.cos(e) * (Math.cos(a) * north[i] + Math.sin(a) * east[i]) + Math.sin(e) * up[i]);
}

/** Segments (arrays of [mapX, mapY] in metres) of the smooth-sphere terminator (great circle n.d = 0) inside the south polar cap rhoMaxM. */
export function terminatorSegments(d, rhoMaxM, steps = 7200) {
  const u = norm3(cross3([0, 0, 1], d)), v = cross3(d, u);
  const segs = []; let cur = [];
  for (let k = 0; k <= steps; k++) {
    const th = (k / steps) * 2 * Math.PI;
    const n = [Math.cos(th) * u[0] + Math.sin(th) * v[0], Math.cos(th) * u[1] + Math.sin(th) * v[1], Math.cos(th) * u[2] + Math.sin(th) * v[2]];
    let ok = n[2] < 0;
    let m = null;
    if (ok) { m = moonMeToMap([n[0] * R, n[1] * R, n[2] * R]); ok = Math.hypot(m.mx, m.my) <= rhoMaxM; }
    if (ok) cur.push([m.mx, m.my]); else if (cur.length) { segs.push(cur); cur = []; }
  }
  if (cur.length) segs.push(cur);
  return segs;
}

// ---- colour helpers (gold ramp = sunlight amounts, the product's RAMPS.gold) ----
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
export const luminance = (rgb) => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
export const contrast = (a, b) => { const la = luminance(a), lb = luminance(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
export const css = (rgb) => `rgb(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`;
const INK_DARK = [5, 7, 10], INK_LIGHT = [244, 247, 250];
export const inkOn = (rgb) => (contrast(rgb, INK_DARK) >= contrast(rgb, INK_LIGHT) ? INK_DARK : INK_LIGHT);

/**
 * Loads everything the two pictures need.
 * rows: the 27 sites ranked by sun_illuminated_fraction (1 = sunniest) with map position, distance from the pole, Earth fraction and the gold colour.
 */
export async function loadGlobeData() {
  const [sites, stats, sun] = await Promise.all([loadSites(), loadSiteStats(), loadSun("year")]);
  const rows = sites.map((s) => {
    const st = stats.get(s.id);
    const colat = (90 + s.lat) * RAD;
    return {
      id: s.id, name: s.name, lat: s.lat, lon: s.lon, x: s.x, y: s.y, demo: s.demo, region: s.region,
      mapKm: Math.hypot(s.x, s.y) / 1000, groundKm: (R * colat) / 1000,
      sunFrac: st.sun_illuminated_fraction, earthFrac: st.earth_visible_fraction,
      sunLongestHiddenD: st.sun_longest_hidden_s / 86400, sunLongestVisibleD: st.sun_longest_visible_s / 86400, earthOutageD: st.earth_longest_outage_s / 86400,
      hero: s.name === HERO_NAME, evKind: st.cells.sun_illuminated_fraction.evidence.kind,
    };
  });
  rows.sort((a, b) => b.sunFrac - a.sunFrac || a.name.localeCompare(b.name));
  rows.forEach((r, i) => (r.rank = i + 1));
  const vals = rows.map((r) => r.sunFrac);
  const vmin = Math.min(...vals), vmax = Math.max(...vals);
  for (const r of rows) {
    r.t = (r.sunFrac - vmin) / (vmax - vmin);
    r.rgb = RAMPS.gold(r.t); r.fill = css(r.rgb); r.ink = css(inkOn(r.rgb));
  }
  const asc = [...vals].sort((a, b) => a - b);
  const median = asc[(asc.length - 1) >> 1];
  const farthest = rows.reduce((a, b) => (b.mapKm > a.mapKm ? b : a));
  const nearest = rows.reduce((a, b) => (b.mapKm < a.mapKm ? b : a));
  const maxColatRad = Math.max(...rows.map((r) => (90 + r.lat) * RAD));

  // Sun at the stated instant (JPL DE440 through SPICE, from sun-year.json) and the Earth direction derived from the demo-site timelines
  const sAt = sun.at(INSTANT_MS);
  const demoKeys = ["shackleton", "malapert", "connecting-ridge"];
  const tls = await Promise.all(demoKeys.map((k) => loadTimeline(k, "30d")));
  const t0ok = tls.every((tl) => tl.t[0] === INSTANT_MS);
  const eVecs = tls.map((tl) => azElToME(tl.site.latitude_deg, tl.site.longitude_deg, tl.earth.az[0], tl.earth.el[0]));
  const sVecs = tls.map((tl) => azElToME(tl.site.latitude_deg, tl.site.longitude_deg, tl.sun.az[0], tl.sun.el[0]));
  const eAvg = norm3([0, 1, 2].map((i) => eVecs.reduce((a, v) => a + v[i], 0) / eVecs.length));
  const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot3(a, b)))) / RAD;
  const sunErr = Math.max(...sVecs.map((v) => angle(v, sAt.dir)));
  const earthSpread = Math.max(...eVecs.map((v) => angle(v, eAvg)));
  const mapDirOf = (d) => { const h = Math.hypot(d[0], d[1]); return [d[1] / h, d[0] / h]; };   // map x = MOON_ME y, map y = MOON_ME x
  const hi = Math.max(0, demoKeys.indexOf(HERO_KEY)), htl = tls[hi], hEarthMap = mapDirOf(eVecs[hi]);
  const out = {
    rows, n: rows.length, heroRow: rows.find((r) => r.hero),
    hero: {
      key: HERO_KEY, name: htl.site.name, lat: htl.site.latitude_deg, lon: htl.site.longitude_deg,
      sun: { az: htl.sun.az[0], el: htl.sun.el[0], skyline: htl.sun.hEl[0], vis: htl.sun.vis[0], vec: sVecs[hi] },
      earth: { az: htl.earth.az[0], el: htl.earth.el[0], skyline: htl.earth.hEl[0], vis: htl.earth.vis[0], los: htl.earth.los ? htl.earth.los[0] : null, vec: eVecs[hi], mapAngleDeg: Math.atan2(hEarthMap[0], hEarthMap[1]) / RAD },
    }, vmin, vmax, median, ratio: vmax / vmin,
    over50: rows.filter((r) => r.sunFrac > 0.5).length,
    maxRow: rows[0], minRow: rows[rows.length - 1], farthest, nearest,
    capFracAll: (1 - Math.cos(maxColatRad)) / 2,                    // share of the Moon's surface inside the cap that holds all 27 tiles
    capFracRim: (1 - Math.cos(10 * RAD)) / 2,                       // share of the surface south of 80°S
    capRimDiamKm: 2 * (R / 1000) * 10 * RAD,
    maxColatDeg: maxColatRad / RAD,
    sun: { dir: sAt.dir, subLat: sAt.subLat, subLon: sAt.subLon, mapDir: mapDirOf(sAt.dir), evKind: sun.raw.evidence.kind,
           elAtSites: tls.map((tl) => ({ name: tl.site.name, el: tl.sun.el[0], az: tl.sun.az[0] })) },
    earth: { dir: eAvg, subLat: Math.asin(eAvg[2]) / RAD, subLon: Math.atan2(eAvg[1], eAvg[0]) / RAD, mapDir: mapDirOf(eAvg), evKind: tls[0].earth.geometryEvidence.kind,
             elAtSites: tls.map((tl) => ({ name: tl.site.name, el: tl.earth.el[0], los: tl.earth.los ? tl.earth.los[0] : null })) },
    checks: { t0ok, sunAngleErrDeg: sunErr, earthSpreadDeg: earthSpread },
  };
  out.earth.mapAngleDeg = Math.atan2(out.earth.mapDir[0], out.earth.mapDir[1]) / RAD;     // clockwise from map-up
  out.sun.mapAngleDeg = ((Math.atan2(out.sun.mapDir[0], out.sun.mapDir[1]) / RAD) + 360) % 360;
  return out;
}

/**
 * Greedy label placer for map annotations.
 * items: [{ax, ay (anchor px), w, h, angles?}]; dots: [{x,y,r}] obstacles; rects: [{x0,y0,x1,y1}] obstacles; inside(x,y) -> bool (allowed region)
 * returns [{x0,y0,x1,y1, cx, cy}] per item (same order) — leader from the anchor to the nearest point of the box.
 */
export function placeLabels(items, { dots = [], rects = [], inside = () => true, radii = [20, 34, 50, 70, 96, 124] } = {}) {
  const placed = [];
  const ovl = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const circleHit = (b, c) => { const nx = Math.max(b.x0, Math.min(c.x, b.x1)), ny = Math.max(b.y0, Math.min(c.y, b.y1)); return Math.hypot(nx - c.x, ny - c.y) < c.r + 2; };
  return items.map((it) => {
    let best = null;
    for (const rad of radii) for (const ang of it.angles ?? [-45, 0, 45, 90, 135, 180, -135, -90, -20, 20, 160, -160, 70, 110, -70, -110]) {
      const a = (ang * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
      const px = it.ax + dx * rad, py = it.ay + dy * rad;
      const x0 = dx > 0.4 ? px : dx < -0.4 ? px - it.w : px - it.w / 2;
      const y0 = dy > 0.4 ? py : dy < -0.4 ? py - it.h : py - it.h / 2;
      const box = { x0, y0, x1: x0 + it.w, y1: y0 + it.h };
      let pen = rad * 0.35;
      for (const p of placed) pen += ovl(box, p) * 12;
      for (const r of rects) pen += ovl(box, r) * 12;
      for (const c of dots) if (circleHit(box, c)) pen += 600;
      for (const [x, y] of [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]]) if (!inside(x, y)) pen += 900;
      if (!best || pen < best.pen) best = { ...box, pen };
    }
    placed.push(best);
    return { ...best, cx: (best.x0 + best.x1) / 2, cy: (best.y0 + best.y1) / 2 };
  });
}
