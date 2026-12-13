// units/summary/relief.js — the real 20 m LOLA height window around the site as a small relief model (three.js), for 3d.html.
// Everything is computed from the saved DEM window (/assets/summary-dem20-<site>.f32, PGDA LDEM_80S_20MPP_ADJ, fetched by byte range) and the API data.
// Scene frame = the site's local tangent frame in METRES: x = east, y = up (0 at the site), z = south (so north = -z). Azimuth is clockwise from north.
import { THREE } from "/shared/three-kit.js";
import { RAMPS } from "/shared/terrain.js";
import { R, RAD } from "/shared/geo.js";

export const HALF = 150;            // half window in cells: 300 x 300 cells of 20 m = 6 km
export const SLOPE_LO = 0.45;        // grey ramp floor (flat ground is a mid-dark grey, so a shadow is always darker than any slope grey)
export const SHADE = 0.72;           // darkening of a fully shadowed texel (neutral near-black overlay)
export const SLOPE_MAX = 25;        // degrees at which the grey slope ramp saturates (disc median 12.7 deg, 95th percentile 20.5 deg; the 2D footprint map saturates at 10 deg: its cells are gentler)
export const MINOR = 50, MAJOR = 250; // contour interval, metres

/** Local frame of the site: map-plane cell offsets -> (east, up, south) metres. */
export function makeFrame(dem) {
  const { mx, my } = dem.meta, rho = Math.hypot(mx, my);
  const N = [mx / rho, my / rho];             // local north = away from the pole, in map-plane coordinates (x -> 90E, y -> 0E)
  const E = [N[1], -N[0]];                    // east = north turned clockwise by 90 deg (as seen from above the surface)
  const hSite = dem.bil(dem.z, dem.cx, dem.cy);
  const enu = (r, c, h) => {                 // cell centre (r, c) (may be fractional), height h (m above the reference sphere)
    const dxm = (c + 0.5 - dem.cx) * 20, dym = -(r + 0.5 - dem.cy) * 20;
    const e = dxm * E[0] + dym * E[1], n = dxm * N[0] + dym * N[1];
    return [e, h - hSite - (e * e + n * n) / (2 * R), -n];   // curvature drop relative to the tangent plane at the site
  };
  const azOf = (e, n) => (((Math.atan2(e, n) / RAD) % 360) + 360) % 360;
  return { N, E, hSite, enu, azOf, rho };
}

/** Cropped window (for the texture and the statistics) + a ROUND relief model ("puck") sampled on a polar grid with 20 m radial spacing. */
export function buildRelief(dem, fr, { half = HALF, radius = 2980, dr = 20, nTheta = 1080 } = {}) {
  const n = dem.n, c0 = Math.round(dem.cx) - half, r0 = Math.round(dem.cy) - half, m = 2 * half;
  const vals = new Float32Array(m * m);
  for (let rr = 0; rr < m; rr++) for (let cc = 0; cc < m; cc++) vals[rr * m + cc] = dem.z[(r0 + rr) * n + c0 + cc];
  const hSite = fr.hSite;
  // statistics over the cells whose centres lie inside the disc
  let lo = Infinity, hi = -Infinity, below = 0, cnt = 0, pLo = null, pHi = null, sumDrop = 0;
  for (let rr = 0; rr < m; rr++) for (let cc = 0; cc < m; cc++) {
    const r = r0 + rr, c = c0 + cc, p = fr.enu(r, c, vals[rr * m + cc]);
    if (Math.hypot(p[0], p[2]) > radius) continue;
    const h = vals[rr * m + cc]; cnt++; sumDrop += hSite - h; if (h < hSite) below++;
    if (h < lo) { lo = h; pLo = p; } if (h > hi) { hi = h; pHi = p; }
  }
  // polar mesh: vertex 0 = centre, then NR rings of nTheta vertices
  const NR = Math.round(radius / dr), pos = [], uv = [], hts = [];
  const sample = (dxm, dym) => {
    const X = dem.cx + dxm / 20, Y = dem.cy - dym / 20, h = dem.bil(dem.z, X, Y), p = fr.enu(Y - 0.5, X - 0.5, h);
    return { p, h, u: (X - 0.5 - c0) / (m - 1), v: 1 - (Y - 0.5 - r0) / (m - 1) };
  };
  const push = (dxm, dym) => { const s = sample(dxm, dym); pos.push(...s.p); uv.push(s.u, s.v); hts.push(s.h); };
  push(0, 0);
  for (let i = 1; i <= NR; i++) for (let j = 0; j < nTheta; j++) { const t = (j / nTheta) * 2 * Math.PI; push(i * dr * Math.cos(t), i * dr * Math.sin(t)); }
  const idx = [], V = (i, j) => (i === 0 ? 0 : 1 + (i - 1) * nTheta + (j % nTheta));
  for (let j = 0; j < nTheta; j++) idx.push(0, V(1, j), V(1, j + 1));
  for (let i = 1; i < NR; i++) for (let j = 0; j < nTheta; j++) { const a = V(i, j), b = V(i, j + 1), d = V(i + 1, j), e = V(i + 1, j + 1); idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nrm = g.getAttribute("normal"); let sy = 0; for (let k = 0; k < nrm.count; k += 97) sy += nrm.getY(k);
  if (sy < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); }
  // cylindrical wall = the terrain profile on the rim, down to a flat base (darker toward the base)
  const baseY = lo - hSite - 90, wp = [], wc = [], wi = [];
  for (let j = 0; j < nTheta; j++) { const k = V(NR, j) * 3; wp.push(pos[k], pos[k + 1], pos[k + 2], pos[k], baseY, pos[k + 2]); wc.push(0.07, 0.06, 0.052, 0.02, 0.017, 0.015); }
  for (let j = 0; j < nTheta; j++) { const a = 2 * j, b = 2 * ((j + 1) % nTheta); wi.push(a, a + 1, b, b, a + 1, b + 1); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute("color", new THREE.Float32BufferAttribute(wc, 3)); wg.setIndex(wi); wg.computeVertexNormals();
  const rim = []; for (let j = 0; j < nTheta; j += 6) { const k = V(NR, j) * 3; rim.push([pos[k], pos[k + 1], pos[k + 2]]); }
  const info = { m, c0, r0, vals, minH: lo, maxH: hi, hi: { p: pHi, h: hi }, lo: { p: pLo, h: lo }, baseY, radius, belowShare: below / cnt, meanDrop: sumDrop / cnt, cells: cnt, spanM: 2 * radius, rim };
  return { geometry: g, wallGeometry: wg, info, pos };
}

/** Cast shadows of the REAL Sun on the 20 m DEM window (true spherical drop, penumbra from the Sun's real angular radius).
 *  The window is resampled on a grid rotated so that +u points at the Sun, and every line is swept once per elevation sample across the
 *  Sun's disc (nSun elevations, chord-weighted): a point is lit at that elevation when no terrain between it and the Sun reaches the ray.
 *  Returns { at(e, n) -> lit fraction 0..1 of the Sun's disc, grid } in the site frame (e east, n north, metres). */
export function sunShade(dem, fr, { az, el, rad, reach = 3000, du = 4, dv = 5, uFar = 5900, nSun = 9, eye = 0 }) {
  const a = az * RAD, su = [Math.sin(a), Math.cos(a)], sv = [Math.cos(a), -Math.sin(a)];   // unit vectors (east, north): toward the Sun, and across
  const uMin = -reach - 24, nu = Math.ceil((uFar - uMin) / du) + 1, nv = Math.ceil((2 * reach + 24) / dv) + 1, vMin = -reach - 12;
  const nuT = Math.ceil((reach + 24 - uMin) / du) + 1;              // only u <= reach + 24 are targets; the rest are casters
  const lim = dem.n - 2, hSite = fr.hSite, E = fr.E, N = fr.N;
  const lit = new Uint8Array(nuT * nv), h = new Float32Array(nu);
  const offs = [], w = []; for (let k = 0; k < nSun; k++) { const x = nSun === 1 ? 0 : (k / (nSun - 1)) * 2 - 1; offs.push(x * rad); w.push(Math.sqrt(Math.max(0, 1 - x * x)) + 1e-3); }
  const tn = offs.map((o) => Math.tan((el + o) * RAD)), wsum = w.reduce((s, x) => s + x, 0), ceil = new Float64Array(nSun);
  for (let j = 0; j < nv; j++) {
    const v = vMin + j * dv;
    for (let i = 0; i < nu; i++) {                                    // heights (relative to the site's tangent plane) along the line v
      const u = uMin + i * du, e = u * su[0] + v * sv[0], n = u * su[1] + v * sv[1];
      const dxm = e * E[0] + n * N[0], dym = e * E[1] + n * N[1], X = dem.cx + dxm / 20, Y = dem.cy - dym / 20;
      h[i] = X < 1 || Y < 1 || X > lim || Y > lim ? -1e9 : dem.bil(dem.z, X, Y) - hSite - (e * e + n * n) / (2 * R);
    }
    ceil.fill(-1e9); let prev = -1e9;
    for (let i = nu - 1; i >= 0; i--) {                               // sweep away from the Sun, carrying the lowest ray that still clears everything so far
      for (let k = 0; k < nSun; k++) ceil[k] = Math.max(ceil[k], prev) - tn[k] * du;
      if (i < nuT) { let s = 0; for (let k = 0; k < nSun; k++) if (h[i] + eye >= ceil[k] - 0.05) s += w[k]; lit[j * nuT + i] = Math.round((255 * s) / wsum); }
      prev = h[i];
    }
  }
  const at = (e, n) => {
    const u = e * su[0] + n * su[1], v = e * sv[0] + n * sv[1];
    const fi = Math.min(nuT - 1.001, Math.max(0, (u - uMin) / du)), fj = Math.min(nv - 1.001, Math.max(0, (v - vMin) / dv));
    const i = Math.floor(fi), j = Math.floor(fj), tx = fi - i, ty = fj - j, g = (jj, ii) => lit[jj * nuT + ii];
    return (g(j, i) * (1 - tx) * (1 - ty) + g(j, i + 1) * tx * (1 - ty) + g(j + 1, i) * (1 - tx) * ty + g(j + 1, i + 1) * tx * ty) / 255;
  };
  return { at, nu, nv, nuT };
}

/** Texture of the window: (1) slope in greys (UNLIT, brightness = slope only), (2) a neutral near-black overlay where the real Sun is hidden by terrain,
 *  (3) brown height contours. Brightness therefore carries one meaning per layer: grey = slope, dark patch = shadow. */
export function reliefTexture(dem, info, { size = 2048, shade = null, fr = null } = {}) {
  const { m, c0, r0, vals } = info, n = dem.n;
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  const ctx = cv.getContext("2d"), img = ctx.createImageData(size, size);
  const sl = dem.slope;
  for (let y = 0; y < size; y++) {
    const fy = (y / (size - 1)) * (m - 1) + r0, ry = Math.min(n - 2, Math.floor(fy)), ty = fy - ry;
    for (let x = 0; x < size; x++) {
      const fx = (x / (size - 1)) * (m - 1) + c0, rx = Math.min(n - 2, Math.floor(fx)), tx = fx - rx, i = ry * n + rx;
      const s = sl[i] * (1 - tx) * (1 - ty) + sl[i + 1] * tx * (1 - ty) + sl[i + n] * (1 - tx) * ty + sl[i + n + 1] * tx * ty;
      const col = RAMPS.grey(SLOPE_LO + (1 - SLOPE_LO) * Math.min(1, s / SLOPE_MAX)), o = (y * size + x) * 4;
      let k = 0;
      if (shade) { const dxm = (fx + 0.5 - dem.cx) * 20, dym = -(fy + 0.5 - dem.cy) * 20; k = SHADE * (1 - shade.at(dxm * fr.E[0] + dym * fr.E[1], dxm * fr.N[0] + dym * fr.N[1])); }
      img.data[o] = col[0] * (1 - k) + 4 * k; img.data[o + 1] = col[1] * (1 - k) + 5 * k; img.data[o + 2] = col[2] * (1 - k) + 8 * k; img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // contours (heights are metres above the reference sphere; the labels on the picture say so)
  const d3 = globalThis.d3, lv = [];
  for (let h = Math.ceil(info.minH / MINOR) * MINOR; h <= info.maxH; h += MINOR) lv.push(h);
  const cs = d3.contours().size([m, m]).thresholds(lv)(Array.from(vals));
  const k = size / (m - 1), X = (v) => (v - 0.5) * k;
  ctx.save(); ctx.beginPath(); ctx.rect(1.2 * k, 1.2 * k, size - 2.4 * k, size - 2.4 * k); ctx.clip(); ctx.lineJoin = "round";
  for (const pass of ["minor", "major"]) for (const c of cs) {
    const major = Math.round(c.value) % MAJOR === 0; if ((pass === "major") !== major) continue;
    ctx.beginPath();
    for (const poly of c.coordinates) for (const ring of poly) ring.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), X(y)) : ctx.moveTo(X(x), X(y))));
    ctx.strokeStyle = major ? "rgba(226,190,150,.96)" : "rgba(176,137,104,.62)"; ctx.lineWidth = major ? 7 : 3.6; ctx.stroke();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  return { tex, canvas: cv, levels: lv };
}

/** Footprint cells (16) and ring following the surface, for the inset only. */
export function footprintObjects(dem, fr, radiusM, { lift = 1.6 } = {}) {
  const cells = dem.footprint(radiusM), group = new THREE.Group();
  const hAt = (r, c) => dem.bil(dem.z, c, r);                       // r, c in pixel-corner units
  const quad = (r, c) => {
    const a = fr.enu(r - 0.5 + 0.06, c - 0.5 + 0.06, hAt(r + 0.06, c + 0.06)), b = fr.enu(r - 0.5 + 0.06, c + 0.5 - 0.06, hAt(r + 0.06, c + 1 - 0.06));
    const d = fr.enu(r + 0.5 - 0.06, c - 0.5 + 0.06, hAt(r + 1 - 0.06, c + 0.06)), e = fr.enu(r + 0.5 - 0.06, c + 0.5 - 0.06, hAt(r + 1 - 0.06, c + 1 - 0.06));
    return [a, b, d, e].map((p) => [p[0], p[1] + lift, p[2]]);
  };
  const vp = [], vi = [];
  cells.forEach(({ r, c }, i) => { const q = quad(r, c); q.forEach((p) => vp.push(...p)); const s = i * 4; vi.push(s, s + 2, s + 1, s + 1, s + 2, s + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(vp, 3)); g.setIndex(vi);
  const tiles = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf4f7fa, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
  tiles.renderOrder = 3; group.add(tiles);
  // 50 m ring as a thin tube that follows the ground
  const pts = []; const K = 120;
  for (let i = 0; i < K; i++) { const a = (i / K) * 2 * Math.PI, dxm = radiusM * Math.sin(a), dym = radiusM * Math.cos(a); const c = dem.cx + dxm / 20 - 0.5, r = dem.cy - dym / 20 - 0.5; const p = fr.enu(r, c, dem.bil(dem.z, c + 0.5, r + 0.5)); pts.push(new THREE.Vector3(p[0], p[1] + lift + 0.4, p[2])); }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const halo = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 2.6, 6, true), new THREE.MeshBasicMaterial({ color: 0x020305 }));
  const ring = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 1.9, 6, true), new THREE.MeshBasicMaterial({ color: 0xf4f7fa }));
  group.add(halo, ring);
  return { group, cells };
}

/** Pin (pole + ball + dark halo) in metres. */
export function pinM({ pole = 300, head = 38, color = "#f4f7fa", halo = "#020305" } = {}) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(head * 0.1, head * 0.1, pole, 8), new THREE.MeshBasicMaterial({ color }));
  stem.position.y = pole / 2;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(head, 20, 14), new THREE.MeshBasicMaterial({ color }));
  ball.position.y = pole + head * 0.4;
  const hl = new THREE.Mesh(new THREE.SphereGeometry(head * 1.5, 20, 14), new THREE.MeshBasicMaterial({ color: halo, side: THREE.BackSide }));
  hl.position.copy(ball.position);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(head * 0.22, head * 0.22, pole, 8), new THREE.MeshBasicMaterial({ color: halo, side: THREE.BackSide }));
  sh.position.y = pole / 2;
  g.add(sh, stem, hl, ball);
  return g;
}
