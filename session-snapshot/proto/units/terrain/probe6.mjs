import fs from "node:fs";
import { R, RAD, latLonToMap, mapToLatLon } from "../../shared/geo.js";
import { NativeDem, illuminate, clearanceAt, siteFrame, azElOf, profile, rayHeight, mapDirOfAz } from "./tlib.js";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const raw = fs.readFileSync(D + "raw/ldem_75s_240m.img");
const dem = new NativeDem(new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2));
const sun = JSON.parse(fs.readFileSync(D + "sun-year.json"));
const sitesAll = JSON.parse(fs.readFileSync(D + "sites.json")).sites;
const tls = {}; for (const k of ["shackleton", "malapert", "connecting-ridge"]) tls[k] = JSON.parse(fs.readFileSync(D + `timeline-${k}-year.json`));
const S = tls.shackleton.site;
const [sx, sy] = latLonToMap(S.latitude_deg, S.longitude_deg), hs = dem.heightAtMap(sx, sy);
const grid = dem.crop(1042);
console.log("crop", grid.n, "half", grid.half, "cx,cy", grid.cx, grid.cy, "h range", grid.hMin, grid.hMax);
for (const iso of ["2027-04-23T11:00:00Z", "2027-04-26T07:00:00Z", "2027-04-29T09:00:00Z"]) {
  const i = sun.epochs_utc.indexOf(iso); const s = sun.direction_moon_me[i];
  const t0 = Date.now(); const ill = grid.illuminate ? null : null;
  const L = illuminate(grid, dem, s); const dt = (Date.now() - t0) / 1000;
  let litc = 0; for (const v of L.lit) litc += v;
  const line = [];
  for (const k of Object.keys(tls)) {
    const tl = tls[k], [mx, my] = latLonToMap(tl.site.latitude_deg, tl.site.longitude_deg);
    const [r, c] = grid.rc(mx, my);
    line.push(`${k}: api vis ${tl.sun.terrain_visible_fraction[i].toFixed(2)} el ${tl.sun.elevation_deg[i].toFixed(2)} az ${tl.sun.azimuth_deg[i].toFixed(0)} mine margin ${L.margin[Math.round(r) * grid.n + Math.round(c)].toFixed(4)}`);
  }
  console.log(iso, "illuminate", dt.toFixed(1), "s; lit", (100 * litc / L.lit.length).toFixed(1), "%; subsolar", sun.subsolar_latitude_deg[i].toFixed(2), sun.subsolar_longitude_deg[i].toFixed(1));
  console.log("   ", line.join("\n    "));
  // profile
  const f = siteFrame(S.latitude_deg, S.longitude_deg);
  const ae = azElOf(f, s);
  const P = profile(dem, S.latitude_deg, S.longitude_deg, hs, ae.az, { maxKm: 200, stepM: 240 });
  const ray = P.s.map((sM) => rayHeight(P.rO, ae.el, sM));
  let first = -1; for (let j = 0; j < P.s.length; j++) if (P.h[j] > ray[j]) { first = j; break; }
  console.log("    az/el", ae.az.toFixed(2), ae.el.toFixed(3), "horizon eps", P.horizon.eps.toFixed(3), "at", (P.horizon.s / 1000).toFixed(2), "km h", P.horizon.h.toFixed(0), "; ray first blocked at", first < 0 ? "never" : (P.s[first] / 1000).toFixed(2) + " km (ground " + P.h[first].toFixed(0) + " ray " + ray[first].toFixed(0) + ")");
  // local maxima of eps list (top ridges)
  const peaks = []; for (let j = 2; j < P.s.length - 2; j++) if (P.eps[j] > P.eps[j - 1] && P.eps[j] >= P.eps[j + 1] && P.eps[j] > P.eps[j - 2] && P.eps[j] >= P.eps[j + 2]) peaks.push([P.eps[j], P.s[j] / 1000, P.h[j]]);
  peaks.sort((a, b) => b[0] - a[0]);
  console.log("    top eps-peaks (eps, km, h):", peaks.slice(0, 5).map((p) => p.map((v) => v.toFixed(2)).join("/")).join("  "));
}
// sites in scene
const inScene = sitesAll.filter((s) => { const [x, y] = latLonToMap(s.latitude_deg, s.longitude_deg); return Math.abs(x) < 125000 && Math.abs(y) < 125000; });
console.log("sites in +-125 km:", inScene.length, "of", sitesAll.length);
for (const s of sitesAll) { const [x, y] = latLonToMap(s.latitude_deg, s.longitude_deg); console.log((Math.abs(x) < 125000 && Math.abs(y) < 125000 ? " IN " : " out"), s.name.padEnd(36), (x / 1000).toFixed(1).padStart(8), (y / 1000).toFixed(1).padStart(8), "dist from Peak", (Math.hypot(x - sx, y - sy) / 1000).toFixed(1)); }
