// shared/terrain.js — the real south-pole height grid (scene-384.json: LOLA LDEM_75S_240M resampled to 384x384, 653 m spacing, +-125 km)
// plus slope, hillshade, true-geometry sun illumination with CAST SHADOWS, contours, colour ramps and canvas painting helpers.
// d3 must be loaded as a global (<script src="/vendor/d3/dist/d3.min.js">) only if you call contourPaths().
import { R, RAD, mapToMoonMe, moonMeToMap, latLonToMap } from "./geo.js";
import { getJSON } from "./data.js";

export class Grid {
  constructor(raw) {
    this.raw = raw;
    this.n = raw.grid_size;                      // 384
    this.half = raw.half_extent_m;               // 125 000 m
    this.spacing = (2 * this.half) / (this.n - 1);
    this.h = Float32Array.from(raw.heights_m);   // metres above the 1 737 400 m sphere, row-major, row 0 = map y = +half
    this.hMin = raw.height_min_m; this.hMax = raw.height_max_m;
  }
  /** map-plane metres -> fractional [row, col] */
  rc(mx, my) { return [(this.half - my) / this.spacing, (mx + this.half) / this.spacing]; }
  /** grid [row, col] (may be fractional) -> map-plane metres */
  xy(row, col) { return [-this.half + col * this.spacing, this.half - row * this.spacing]; }
  at(r, c) { return this.h[r * this.n + c]; }
  /** bilinear height (m above sphere) at a map point, or null outside the grid */
  heightAtMap(mx, my) {
    const [row, col] = this.rc(mx, my);
    const n = this.n;
    if (row < 0 || col < 0 || row > n - 1 || col > n - 1) return null;
    const r0 = Math.min(n - 2, Math.floor(row)), c0 = Math.min(n - 2, Math.floor(col));
    const fr = row - r0, fc = col - c0, h = this.h;
    const a = h[r0 * n + c0], b = h[r0 * n + c0 + 1], c = h[(r0 + 1) * n + c0], d = h[(r0 + 1) * n + c0 + 1];
    return a * (1 - fc) * (1 - fr) + b * fc * (1 - fr) + c * (1 - fc) * fr + d * fc * fr;
  }
  /** Horn slope in degrees (relative to the reference sphere) and the (east, north) height gradients. */
  slope() {
    if (this._slope) return this._slope;
    const { n, h, spacing: s } = this;
    const slope = new Float32Array(n * n), gx = new Float32Array(n * n), gy = new Float32Array(n * n);
    for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) {
      const i = r * n + c;
      const a = h[i - n - 1], b = h[i - n], cc = h[i - n + 1], d = h[i - 1], f = h[i + 1], g = h[i + n - 1], hh = h[i + n], ii = h[i + n + 1];
      const dzdx = ((cc + 2 * f + ii) - (a + 2 * d + g)) / (8 * s);   // toward +x (east on the map)
      const dzdy = ((a + 2 * b + cc) - (g + 2 * hh + ii)) / (8 * s);   // toward +y (up the image = toward 0°E)
      gx[i] = dzdx; gy[i] = dzdy; slope[i] = Math.atan(Math.hypot(dzdx, dzdy)) / RAD;
    }
    this._slope = { deg: slope, gx, gy };
    return this._slope;
  }
  /**
   * Cartographic hillshade 0..1 from a synthetic light. azDeg = direction the light comes FROM, clockwise from the TOP of the map
   * (0 = up = toward 0°E, 90 = right = toward 90°E); altDeg = light elevation. exag multiplies relief. Illustrative lighting, NOT the real Sun.
   */
  hillshade({ azDeg = 315, altDeg = 40, exag = 2 } = {}) {
    const { n } = this;
    const { gx, gy } = this.slope();
    const out = new Float32Array(n * n);
    const az = azDeg * RAD, alt = altDeg * RAD;
    const L = [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)];
    for (let i = 0; i < n * n; i++) {
      const nx = -gx[i] * exag, ny = -gy[i] * exag, nz = 1, inv = 1 / Math.hypot(nx, ny, nz);
      out[i] = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) * inv);
    }
    return out;
  }
  /**
   * Real illumination by the Sun, with the true spherical geometry and CAST SHADOWS from this grid.
   * sunME = MOON_ME unit vector toward the Sun (e.g. from loadSun().at(ms).dir).
   * Returns { lambert: Float32Array 0..1 (cos of incidence, 0 where facing away), lit: Uint8Array (1 = sunlit: faces the Sun AND no terrain between it and the Sun inside the grid),
   *           sunElevDeg: Float32Array (elevation of the Sun above the local horizon of each cell, degrees) }.
   * Note: the grid only covers +-125 km, so shadows cast by terrain farther away are missed (cells near the edge look lit more often than they are).
   */
  illuminate(sunME, { minStepM = 250, growth = 1.035, maxM = 320_000 } = {}) {
    const { n, h, spacing: s } = this;
    const lambert = new Float32Array(n * n), lit = new Uint8Array(n * n), elev = new Float32Array(n * n);
    const P = new Float64Array(n * n * 3);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const [x, y] = this.xy(r, c);
      const p = mapToMoonMe(x, y, h[r * n + c]);
      const i = (r * n + c) * 3; P[i] = p[0]; P[i + 1] = p[1]; P[i + 2] = p[2];
    }
    const pAt = (r, c) => { const i = (r * n + c) * 3; return [P[i], P[i + 1], P[i + 2]]; };
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      const p = pAt(r, c);
      // outward normal from central differences of the 3D positions
      const r0 = Math.max(0, r - 1), r1 = Math.min(n - 1, r + 1), c0 = Math.max(0, c - 1), c1 = Math.min(n - 1, c + 1);
      const pr0 = pAt(r0, c), pr1 = pAt(r1, c), pc0 = pAt(r, c0), pc1 = pAt(r, c1);
      const dr = [pr1[0] - pr0[0], pr1[1] - pr0[1], pr1[2] - pr0[2]], dc = [pc1[0] - pc0[0], pc1[1] - pc0[1], pc1[2] - pc0[2]];
      let nn = [dr[1] * dc[2] - dr[2] * dc[1], dr[2] * dc[0] - dr[0] * dc[2], dr[0] * dc[1] - dr[1] * dc[0]];
      const nl = Math.hypot(...nn) || 1; nn = nn.map((v) => v / nl);
      if (nn[0] * p[0] + nn[1] * p[1] + nn[2] * p[2] < 0) nn = nn.map((v) => -v);
      const lam = nn[0] * sunME[0] + nn[1] * sunME[1] + nn[2] * sunME[2];
      lambert[idx] = Math.max(0, lam);
      const pl = Math.hypot(...p);
      const up = [p[0] / pl, p[1] / pl, p[2] / pl];
      elev[idx] = Math.asin(Math.max(-1, Math.min(1, up[0] * sunME[0] + up[1] * sunME[1] + up[2] * sunME[2]))) / RAD;
      if (lam <= 0) { lit[idx] = 0; continue; }
      // march toward the Sun; blocked when the ray is below the terrain surface at the point it passes over
      let blocked = false, t = minStepM;
      while (t < maxM) {
        const q = [p[0] + sunME[0] * t, p[1] + sunME[1] * t, p[2] + sunME[2] * t];
        const m = moonMeToMap(q);
        const hh = this.heightAtMap(m.mx, m.my);
        if (hh === null) break;                       // left the grid: assume open sky
        if (m.h < hh) { blocked = true; break; }
        if (m.h > this.hMax + 50) break;              // above every peak
        t *= growth;
      }
      lit[idx] = blocked ? 0 : 1;
    }
    return { lambert, lit, sunElevDeg: elev };
  }
  /** SVG path strings of height contours: contourPaths([0,1000,...], (col,row)=>[px,py]) -> [{level, d}]. Needs the global d3. */
  contourPaths(levels, toPx) {
    const d3 = globalThis.d3;
    const polys = d3.contours().size([this.n, this.n]).thresholds(levels)(Array.from(this.h));
    return polys.map((mp) => ({
      level: mp.value,
      d: mp.coordinates.map((poly) => poly.map((ring) => "M" + ring.map(([c, r]) => toPx(c - 0.5, r - 0.5).map((v) => v.toFixed(1)).join(",")).join("L") + "Z").join("")).join(""),
    }));
  }
}

export async function loadScene() { return new Grid(await getJSON("scene-384.json")); }

/**
 * A WIDE south-pole height grid (LOLA LDEM_75S_240M averaged 2x2 to 480 m): covers 75°S..90°S (+-457 km), so ALL 27 sites fit.
 * loadWide({cropKm: 320}) crops to +-320 km around the pole (about 80°S) to keep canvases and loops cheap. Same Grid API as loadScene().
 * Heights are metres above the 1 737 400 m sphere, rounded to 1 m. Validated against scene-384.json (rms 4.5 m).
 */
export async function loadWide({ cropKm = null } = {}) {
  const meta = await getJSON("ldem-wide-480m.json");
  const buf = await (await fetch("/data/ldem-wide-480m.i16")).arrayBuffer();
  const i16 = new Int16Array(buf);
  const N = meta.grid_size;
  let size = N, heights = Float32Array.from(i16);
  if (cropKm) {
    const m = Math.min(Math.floor((cropKm * 1000) / meta.spacing_m), (N - 2) / 2);   // cells either side of the centre (which lies between cells 952 and 953)
    size = 2 * m;
    const c0 = N / 2 - m;                                                             // 953 - m
    const out = new Float32Array(size * size);
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) out[r * size + c] = i16[(c0 + r) * N + (c0 + c)];
    heights = out;
  }
  let lo = Infinity, hi = -Infinity; for (const v of heights) { if (v < lo) lo = v; if (v > hi) hi = v; }
  return new Grid({ grid_size: size, half_extent_m: ((size - 1) / 2) * meta.spacing_m, heights_m: heights, height_min_m: lo, height_max_m: hi });
}


// ---------- colour ramps (kept inside the product's hue meanings: gold = Sun, blue = Earth, umber = terrain, greys = neutral) ----------
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
export function ramp(stops) {
  const st = stops.map(([t, c]) => [t, hex(c)]);
  return (t) => {
    t = Math.max(0, Math.min(1, t));
    for (let i = 1; i < st.length; i++) if (t <= st[i][0]) {
      const [t0, a] = st[i - 1], [t1, b] = st[i], f = (t - t0) / (t1 - t0 || 1);
      return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
    }
    return st[st.length - 1][1];
  };
}
export const RAMPS = {
  umber: ramp([[0, "#14100e"], [0.35, "#4a3a2e"], [0.7, "#b08968"], [1, "#efe2cc"]]),   // terrain height
  grey: ramp([[0, "#0a0c0f"], [0.5, "#68717d"], [1, "#f1f4f8"]]),                         // neutral: slope / shade
  gold: ramp([[0, "#1d1707"], [0.5, "#8a6d1f"], [1, "#ffd166"]]),                         // sunlight amounts only
  blue: ramp([[0, "#08141d"], [0.5, "#2c6a93"], [1, "#6cc3ff"]]),                         // Earth-visibility amounts only
};

/** Paint a per-cell function onto a canvas. colorFn(i, r, c) -> [r,g,b] (0..255) or [r,g,b,a]. scale = output pixels per grid cell (smooth). */
export function paintGrid(grid, colorFn, scale = 2) {
  const n = grid.n;
  const small = document.createElement("canvas"); small.width = n; small.height = n;
  const sctx = small.getContext("2d"), img = sctx.createImageData(n, n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c, col = colorFn(i, r, c);
    img.data[i * 4] = col[0]; img.data[i * 4 + 1] = col[1]; img.data[i * 4 + 2] = col[2]; img.data[i * 4 + 3] = col[3] ?? 255;
  }
  sctx.putImageData(img, 0, 0);
  const big = document.createElement("canvas"); big.width = Math.round(n * scale); big.height = Math.round(n * scale);
  const bctx = big.getContext("2d"); bctx.imageSmoothingEnabled = true; bctx.imageSmoothingQuality = "high";
  bctx.drawImage(small, 0, 0, big.width, big.height);
  return big;
}

export function loadImage(url) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("image failed: " + url)); im.src = url; });
}

/**
 * Re-project the NASA SVS equirectangular colour map (/data/tex/moon-color.jpg, 4096x2048, lon -180..180 east, lat 90..-90)
 * into a SOUTH POLAR STEREOGRAPHIC canvas (0°E at the top, 90°E to the right) reaching down to latMinDeg (e.g. -80).
 * Returns { canvas, halfM (map-plane half extent shown, metres), pxPerM }.
 */
export async function polarFromEquirect({ latMinDeg = -80, sizePx = 1600, url = "/data/tex/moon-color.jpg" } = {}) {
  const img = await loadImage(url);
  const W = img.naturalWidth, H = img.naturalHeight;
  const src = document.createElement("canvas"); src.width = W; src.height = H;
  const sctx = src.getContext("2d", { willReadFrequently: true }); sctx.drawImage(img, 0, 0);
  const sd = sctx.getImageData(0, 0, W, H).data;
  const [hx] = latLonToMap(latMinDeg, 90); const halfM = Math.abs(hx);
  const out = document.createElement("canvas"); out.width = sizePx; out.height = sizePx;
  const octx = out.getContext("2d"), od = octx.createImageData(sizePx, sizePx);
  const pxPerM = sizePx / (2 * halfM);
  for (let py = 0; py < sizePx; py++) for (let px = 0; px < sizePx; px++) {
    const mx = (px + 0.5) / pxPerM - halfM, my = halfM - (py + 0.5) / pxPerM;
    const rho = Math.hypot(mx, my);
    const o = (py * sizePx + px) * 4;
    const colat = 2 * Math.atan(rho / (2 * R));
    const lat = colat / RAD - 90;
    let lon = rho === 0 ? 0 : Math.atan2(mx, my) / RAD; if (lon > 180) lon -= 360;
    const u = ((lon + 180) / 360) * W - 0.5, v = ((90 - lat) / 180) * H - 0.5;
    const u0 = Math.floor(u), v0 = Math.max(0, Math.min(H - 2, Math.floor(v))), fu = u - u0, fv = v - v0;
    const ua = ((u0 % W) + W) % W, ub = (ua + 1) % W;
    for (let k = 0; k < 3; k++) {
      const a = sd[(v0 * W + ua) * 4 + k], b = sd[(v0 * W + ub) * 4 + k], c = sd[((v0 + 1) * W + ua) * 4 + k], d = sd[((v0 + 1) * W + ub) * 4 + k];
      od.data[o + k] = a * (1 - fu) * (1 - fv) + b * fu * (1 - fv) + c * (1 - fu) * fv + d * fu * fv;
    }
    od.data[o + 3] = 255;
  }
  octx.putImageData(od, 0, 0);
  return { canvas: out, halfM, pxPerM };
}
