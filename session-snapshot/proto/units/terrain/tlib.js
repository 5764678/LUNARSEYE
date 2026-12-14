// units/terrain/tlib.js — core maths for the "terrain" mock-ups. Dual use: runs in the browser pages AND in node (for the checks in probe*.mjs).
// No DOM here. Everything is computed from the REAL native LOLA 240 m raster (/data/raw/ldem_75s_240m.img, 3812 x 3812 int16, 0.5 m per DN, polar stereographic,
// pole between cells 1905 and 1906) — the very product the app's scene grid and its horizon masks are derived from.
//
// Why a unit-local copy instead of shared/terrain.js:
//   * the shared Grid is pole-centred only (no crop around a site), and
//   * Grid.illuminate() stops marching at the edge of the 384x384 grid ("open sky" beyond), so shadows cast from outside are missed, and it is ~10x slower
//     than needed. Here the ray march runs on the whole native raster (+-457 km) and returns a CONTINUOUS margin (so edges can be anti-aliased).
import { R, RAD, mapToMoonMe, latLonToMap } from "../../shared/geo.js";
import { Grid } from "../../shared/terrain.js";

const TWO_R = 2 * R;
export const SP = 240;                 // native grid spacing, m
export const NN = 3812;                // native grid size
export const C0 = (NN - 1) / 2;        // pole position in cell units (1905.5)

export class NativeDem {
  constructor(i16) {
    this.i16 = i16;
    let mx = -32768; for (let i = 0; i < i16.length; i += 7) if (i16[i] > mx) mx = i16[i];
    this.hMax = mx * 0.5 + 10;
  }
  /** bilinear height (m above the 1 737 400 m sphere) at a map-plane point, null outside the raster */
  heightAtMap(mx, my) {
    const col = mx / SP + C0, row = C0 - my / SP;
    if (row < 0 || col < 0 || row > NN - 1.0001 || col > NN - 1.0001) return null;
    const r0 = row | 0, c0 = col | 0, fr = row - r0, fc = col - c0, i = r0 * NN + c0, a = this.i16;
    return 0.5 * (a[i] * (1 - fc) * (1 - fr) + a[i + 1] * fc * (1 - fr) + a[i + NN] * (1 - fc) * fr + a[i + NN + 1] * fc * fr);
  }
  /** A CropGrid of n x n native cells centred on the pole (centred = true) or whose top-left native cell is (r0,c0). */
  crop(n, r0 = null, c0 = null) {
    if (r0 === null) { r0 = Math.round(C0 - (n - 1) / 2); c0 = r0; }
    const h = new Float32Array(n * n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) h[r * n + c] = this.i16[(r0 + r) * NN + c0 + c] * 0.5;
    // map position of the window centre
    const cx = (c0 + (n - 1) / 2 - C0) * SP, cy = (C0 - (r0 + (n - 1) / 2)) * SP;
    return new CropGrid(h, n, cx, cy);
  }
}

/** A window of the native raster with the shared Grid API (slope, hillshade, heightAtMap, contourPaths), positioned anywhere in the map plane. */
export class CropGrid extends Grid {
  constructor(h, n, cx, cy) {
    let lo = Infinity, hi = -Infinity; for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
    super({ grid_size: n, half_extent_m: ((n - 1) / 2) * SP, heights_m: h, height_min_m: lo, height_max_m: hi });
    this.cx = cx; this.cy = cy;
  }
  rc(mx, my) { return [(this.half - (my - this.cy)) / this.spacing, (mx - this.cx + this.half) / this.spacing]; }
  xy(row, col) { return [this.cx - this.half + col * this.spacing, this.cy + this.half - row * this.spacing]; }
}

/**
 * Real illumination by the Sun with the true spherical geometry; shadows are cast by the WHOLE native raster (not just the crop).
 * sunME: MOON_ME unit vector toward the Sun. Returns, per cell of g:
 *   margin   Float32 (radians-ish): >0 sunlit, <0 in shadow, ~0 on the shadow edge (continuous, so it can be interpolated for crisp edges);
 *            = min(cos of the incidence angle, smallest clearance of the Sun ray over the terrain / distance);
 *   lit      Uint8 (margin > 0);   lambert Float32 (cos incidence, >= 0);   sunElevDeg Float32 (Sun elevation above the cell's own horizontal plane).
 * The Sun is a point (centre of the disc); the penumbra of a 0.27 deg disc is < one 240 m cell for features closer than ~25 km.
 */
export function illuminate(g, dem, sunME, { stepM = 240, rel = 0.012, maxM = 420_000 } = {}) {
  const n = g.n, h = g.h;
  const margin = new Float32Array(n * n), lit = new Uint8Array(n * n), lambert = new Float32Array(n * n), elev = new Float32Array(n * n);
  const P = new Float64Array(n * n * 3);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const [x, y] = g.xy(r, c), p = mapToMoonMe(x, y, h[r * n + c]), i = (r * n + c) * 3;
    P[i] = p[0]; P[i + 1] = p[1]; P[i + 2] = p[2];
  }
  const sx = sunME[0], sy = sunME[1], sz = sunME[2], hTop = dem.hMax + 50;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const idx = r * n + c, k = idx * 3, px = P[k], py = P[k + 1], pz = P[k + 2];
    const r0 = r > 0 ? r - 1 : r, r1 = r < n - 1 ? r + 1 : r, c0 = c > 0 ? c - 1 : c, c1 = c < n - 1 ? c + 1 : c;
    const a = (r1 * n + c) * 3, b = (r0 * n + c) * 3, d = (r * n + c1) * 3, e = (r * n + c0) * 3;
    const drx = P[a] - P[b], dry = P[a + 1] - P[b + 1], drz = P[a + 2] - P[b + 2];
    const dcx = P[d] - P[e], dcy = P[d + 1] - P[e + 1], dcz = P[d + 2] - P[e + 2];
    let nx = dry * dcz - drz * dcy, ny = drz * dcx - drx * dcz, nz = drx * dcy - dry * dcx;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    if (nx * px + ny * py + nz * pz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const lam = nx * sx + ny * sy + nz * sz;
    lambert[idx] = lam > 0 ? lam : 0;
    const pl = Math.hypot(px, py, pz);
    elev[idx] = Math.asin(Math.max(-1, Math.min(1, (px * sx + py * sy + pz * sz) / pl))) / RAD;
    if (lam <= 0) { margin[idx] = lam; continue; }
    let t = stepM, gapMin = Infinity;
    while (t < maxM) {
      const qx = px + sx * t, qy = py + sy * t, qz = pz + sz * t, rq = Math.sqrt(qx * qx + qy * qy + qz * qz), den = rq - qz;
      const hh = dem.heightAtMap((TWO_R * qy) / den, (TWO_R * qx) / den);
      if (hh === null) break;
      const hr = rq - R, gap = (hr - hh) / t;
      if (gap < gapMin) gapMin = gap;
      if (gap < 0) break;
      if (hr > hTop) break;
      t += Math.max(stepM, rel * t);
    }
    const m = gapMin < lam ? gapMin : lam;
    margin[idx] = m; lit[idx] = m > 0 ? 1 : 0;
  }
  return { margin, lit, lambert, sunElevDeg: elev };
}

/** Is a single point (map plane m, height m above sphere + eye height) in sunlight? true Sun-centre test, same march as above. Returns the min clearance (>0 lit). */
export function clearanceAt(dem, mx, my, hEye, sunME, { stepM = 240, rel = 0.012, maxM = 420_000 } = {}) {
  const p = mapToMoonMe(mx, my, hEye);
  const sx = sunME[0], sy = sunME[1], sz = sunME[2], hTop = dem.hMax + 50;
  let t = stepM, gapMin = Infinity;
  while (t < maxM) {
    const qx = p[0] + sx * t, qy = p[1] + sy * t, qz = p[2] + sz * t, rq = Math.sqrt(qx * qx + qy * qy + qz * qz), den = rq - qz;
    const hh = dem.heightAtMap((TWO_R * qy) / den, (TWO_R * qx) / den);
    if (hh === null) break;
    const gap = (rq - R - hh) / t;
    if (gap < gapMin) gapMin = gap;
    if (gap < 0) break;
    if (rq - R > hTop) break;
    t += Math.max(stepM, rel * t);
  }
  return gapMin;
}

// ---------- the site's local frame ----------
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** MOON_ME unit vectors of the site's local frame (up, east, north) from planetocentric lat/lon (deg). */
export function siteFrame(latDeg, lonDeg) {
  const la = latDeg * RAD, lo = lonDeg * RAD;
  return {
    up: [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)],
    east: [-Math.sin(lo), Math.cos(lo), 0],
    north: [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)],
  };
}
/** azimuth (deg clockwise from local north, 0..360) and elevation (deg above the local horizontal) of a MOON_ME direction seen from a site. */
export function azElOf(frame, dir) {
  return { az: (Math.atan2(dot(dir, frame.east), dot(dir, frame.north)) / RAD + 360) % 360, el: Math.asin(Math.max(-1, Math.min(1, dot(dir, frame.up)))) / RAD };
}
/** MOON_ME unit vector toward (az, el) seen from a site. */
export function dirOf(frame, azDeg, elDeg) {
  const a = azDeg * RAD, e = elDeg * RAD, ce = Math.cos(e);
  return [0, 1, 2].map((k) => ce * (Math.cos(a) * frame.north[k] + Math.sin(a) * frame.east[k]) + Math.sin(e) * frame.up[k]);
}
/** unit direction (in the MAP plane, x toward 90E, y toward 0E) of local azimuth az at a site. Conformal projection => angles are true. */
export function mapDirOfAz(lonDeg, azDeg) {
  const lo = lonDeg * RAD, a = azDeg * RAD;
  const N = [Math.sin(lo), Math.cos(lo)], E = [Math.cos(lo), -Math.sin(lo)];
  return [Math.cos(a) * N[0] + Math.sin(a) * E[0], Math.cos(a) * N[1] + Math.sin(a) * E[1]];
}

/**
 * Terrain profile along the great circle leaving a site at azimuth azDeg, sampled every stepM up to maxKm.
 * For each sample: s (m along the surface), h (m above the sphere), map position, the elevation angle eps (deg) of that ground point seen from the observer's eye
 * (eye = ground + eyeM), measured from the observer's horizontal plane (so the Moon's curvature is included), and lat/lon.
 * horizon = the sample with the largest eps (the ridge that sets the terrain horizon in this direction).
 */
export function profile(dem, lat, lon, siteH, azDeg, { maxKm = 200, stepM = 120, eyeM = 2, startM = 0 } = {}) {
  const f = siteFrame(lat, lon);
  const az = azDeg * RAD;
  const dir = [0, 1, 2].map((k) => Math.cos(az) * f.north[k] + Math.sin(az) * f.east[k]);
  const rO = R + siteH + eyeM;
  const s = [], h = [], eps = [], mxA = [], myA = [];
  let best = null;
  for (let sM = Math.max(stepM, startM); sM <= maxKm * 1000; sM += stepM) {
    const th = sM / R;
    const px = R * (Math.cos(th) * f.up[0] + Math.sin(th) * dir[0]), py = R * (Math.cos(th) * f.up[1] + Math.sin(th) * dir[1]), pz = R * (Math.cos(th) * f.up[2] + Math.sin(th) * dir[2]);
    const rr = Math.sqrt(px * px + py * py + pz * pz), den = rr - pz;
    const mx = (TWO_R * py) / den, my = (TWO_R * px) / den;
    const hh = dem.heightAtMap(mx, my);
    if (hh === null) break;
    const rp = R + hh, e = Math.atan2(rp * Math.cos(th) - rO, rp * Math.sin(th)) / RAD;
    s.push(sM); h.push(hh); eps.push(e); mxA.push(mx); myA.push(my);
    if (!best || e > best.eps) best = { i: s.length - 1, s: sM, h: hh, eps: e, mx, my };
  }
  return { s, h, eps, mx: mxA, my: myA, horizon: best, rO };
}

/** Height (m above the sphere) of the straight line leaving the eye at elevation elDeg (above the local horizontal), at arc distance s (m). */
export function rayHeight(rO, elDeg, sM) {
  const e = elDeg * RAD, th = sM / R;
  return (rO * Math.cos(e)) / Math.cos(th + e) - R;
}
