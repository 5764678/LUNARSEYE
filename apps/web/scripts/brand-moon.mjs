/**
 * Terrain shading for the share picture: the LOLA 240 m south-polar DEM (the file the API reads,
 * data/raw/lola-ldem-75s-240m) lit by the real Sun direction, with cast shadows.
 *
 * The DEM is a polar stereographic grid, 0 deg E up and 90 deg E right, the pole on pixel 1905.5
 * of 3812 (checked: this placement reproduces the API's surface height at all 27 sites to 0.0 m).
 * For each output pixel the surface normal comes from the 3D positions of its four neighbours
 * one DEM step away; the point is in shadow when a ray toward the Sun dips below the terrain
 * within 250 km. Nothing here is an estimate of the terrain: it is the DEM, the Sun and geometry.
 */
import { readFileSync } from "node:fs";

const N = 3812;
const CENTRE = 1905.5;
const STEP_KM = 0.24;
const RM_KM = 1737.4;
const RM = RM_KM * 1000;
const HEIGHT_CAP_M = 7000; // above the highest DEM height: a ray this high clears everything
const RAY_MAX_M = 250000;

export function loadDem(imgPath, lblPath) {
  const label = readFileSync(lblPath, "utf8");
  const need = (name, want) => {
    const m = new RegExp(`^\\s*${name}\\s*=\\s*([-\\d.]+)`, "m").exec(label);
    if (!m || Number(m[1]) !== want) throw new Error(`${name} in the label is ${m?.[1]}, expected ${want}`);
  };
  need("LINES", N);
  need("LINE_SAMPLES", N);
  need("SCALING_FACTOR", 0.5);
  need("MAP_SCALE", 240);
  const buf = readFileSync(imgPath);
  return new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2);
}

/** Height above the 1737.4 km sphere in metres at map (x, y) km, bilinear; NaN off the grid. */
function heightAt(dem, x, y) {
  const col = CENTRE + x / STEP_KM;
  const row = CENTRE - y / STEP_KM;
  const c0 = Math.floor(col);
  const r0 = Math.floor(row);
  if (c0 < 0 || r0 < 0 || c0 >= N - 1 || r0 >= N - 1) return NaN;
  const fc = col - c0;
  const fr = row - r0;
  const i = r0 * N + c0;
  return 0.5 * (dem[i] * (1 - fr) * (1 - fc) + dem[i + 1] * (1 - fr) * fc + dem[i + N] * fr * (1 - fc) + dem[i + N + 1] * fr * fc);
}

/** MOON_ME position in metres of map point (x, y) km on the DEM surface. */
function position(dem, x, y) {
  const rho = Math.hypot(x, y);
  const colat = 2 * Math.atan(rho / (2 * RM_KM));
  const lat = -Math.PI / 2 + colat;
  const lon = Math.atan2(x, y);
  const r = RM + heightAt(dem, x, y);
  return [r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
}

/**
 * Brightness 0..255 for a size x size picture of the disc out to `mapKm` from the pole.
 * Sunlit ground gets `ambient + gain * cos(angle to the Sun)`; ground in shadow gets `ambient`.
 */
export function shade(dem, sun, { size, mapKm, gain, ambient }) {
  const out = new Uint8Array(size * size);
  const half = size / 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = ((px + 0.5 - half) / half) * mapKm;
      const y = (-(py + 0.5 - half) / half) * mapKm;
      if (Math.hypot(x, y) > mapKm) continue;
      const p = position(dem, x, y);
      const a = position(dem, x + STEP_KM, y);
      const b = position(dem, x - STEP_KM, y);
      const c = position(dem, x, y + STEP_KM);
      const d = position(dem, x, y - STEP_KM);
      const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const len = Math.hypot(...n);
      n = n.map((k) => k / len);
      if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0) n = n.map((k) => -k);
      const cos = n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2];
      let light = 0;
      if (cos > 0 && !shadowed(dem, p, sun)) light = cos;
      out[py * size + px] = Math.round(255 * Math.min(1, ambient + gain * light));
    }
  }
  return out;
}

function shadowed(dem, p, s) {
  let t = 150;
  while (t < RAY_MAX_M) {
    const q = [p[0] + t * s[0], p[1] + t * s[1], p[2] + t * s[2]];
    const r = Math.hypot(q[0], q[1], q[2]);
    if (r - RM > HEIGHT_CAP_M) return false;
    const colat = Math.acos(Math.max(-1, Math.min(1, -q[2] / r)));
    const rho = 2 * RM_KM * Math.tan(colat / 2);
    const lon = Math.atan2(q[1], q[0]);
    const h = heightAt(dem, rho * Math.sin(lon), rho * Math.cos(lon));
    if (Number.isNaN(h)) return false;
    if (r - RM < h) return true;
    t = t * 1.03 + 100;
  }
  return false;
}
