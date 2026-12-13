import fs from "node:fs";
import { R, RAD, latLonToMap, mapToLatLon } from "../../shared/geo.js";
import { NativeDem, profile, rayHeight, siteFrame, azElOf, mapDirOfAz } from "./tlib.js";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const raw = fs.readFileSync(D + "raw/ldem_75s_240m.img");
const dem = new NativeDem(new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2));
const sun = JSON.parse(fs.readFileSync(D + "sun-year.json"));
const tl = JSON.parse(fs.readFileSync(D + "timeline-connecting-ridge-year.json"));
const sites = JSON.parse(fs.readFileSync(D + "sites.json")).sites;
const S = tl.site, [sx, sy] = latLonToMap(S.latitude_deg, S.longitude_deg), hs = dem.heightAtMap(sx, sy);
console.log("site", S.name, S.latitude_deg, S.longitude_deg, "map km", (sx / 1000).toFixed(2), (sy / 1000).toFixed(2), "rho km", (Math.hypot(sx, sy) / 1000).toFixed(2), "DEM h", hs.toFixed(1));
const n = tl.sample_count, vis = tl.sun.terrain_visible_fraction, ep = tl.epochs_utc;
// runs of vis==0
let best = null, i0 = -1;
for (let i = 0; i < n; i++) { const on = !(vis[i] > 0); if (on && i0 < 0) i0 = i; if ((!on || i === n - 1) && i0 >= 0) { const i1 = on ? i + 1 : i; if (!best || i1 - i0 > best.n) best = { i0, i1, n: i1 - i0 }; i0 = -1; } }
console.log("longest dark", best, ep[best.i0], "->", ep[best.i1 - 1], "hours", best.n, "days", (best.n / 24).toFixed(2), "api", tl.sun.terrain.longest_hidden_s / 86400);
const mid = Math.floor((best.i0 + best.i1 - 1) / 2);
for (const i of [mid - 1, mid, mid + 1, ep.indexOf("2027-04-24T12:00:00Z")]) {
  const az = tl.sun.azimuth_deg[i], el = tl.sun.elevation_deg[i], r = tl.sun.angular_radius_deg[i], hEl = tl.sun.terrain_horizon_elevation_deg[i];
  console.log(i, ep[i], "az", az.toFixed(2), "el", el.toFixed(3), "r", r.toFixed(3), "horizon@az", hEl.toFixed(3), "gap", (hEl - el).toFixed(2), "vis", vis[i], "| earth az", tl.earth.azimuth_deg[i].toFixed(1), "el", tl.earth.elevation_deg[i].toFixed(2), tl.earth.line_of_sight[i], tl.earth.terrain_visible_fraction[i]);
}
const i = mid, az = tl.sun.azimuth_deg[i], el = tl.sun.elevation_deg[i];
const P = profile(dem, S.latitude_deg, S.longitude_deg, hs, az, { maxKm: 200, stepM: 240 });
const ray = P.s.map((s) => rayHeight(P.rO, el, s));
let jb = -1; for (let j = 0; j < P.s.length; j++) if (P.h[j] > ray[j]) { jb = j; break; }
let jr1 = jb; if (jb >= 0) for (;;) { let nxt = -1; for (let k = 1; k <= 4 && jr1 + k < P.s.length; k++) if (P.eps[jr1 + k] > P.eps[jr1]) { nxt = jr1 + k; break; } if (nxt < 0) break; jr1 = nxt; }
const f = (j) => j < 0 ? null : { km: (P.s[j] / 1000).toFixed(2), h: P.h[j].toFixed(0), eps: P.eps[j].toFixed(2), mx: (P.mx[j] / 1000).toFixed(1), my: (P.my[j] / 1000).toFixed(1) };
console.log("B1 (ray first cut)", f(jb), "R1 (crest)", f(jr1), "R2 (horizon)", f(P.horizon.i));
let line = ""; for (let j = 0; j < P.s.length && P.s[j] < 60000; j += 12) line += `${(P.s[j] / 1000).toFixed(1)}:h${P.h[j].toFixed(0)}/e${P.eps[j].toFixed(2)}/r${ray[j].toFixed(0)} `;
console.log(line);
const f0 = siteFrame(S.latitude_deg, S.longitude_deg);
console.log("--- sites ---");
for (const s of sites) {
  const [x, y] = latLonToMap(s.latitude_deg, s.longitude_deg), d = Math.hypot(x - sx, y - sy) / 1000, rho = Math.hypot(x, y) / 1000;
  console.log(s.name.padEnd(46), "rho", rho.toFixed(1).padStart(6), "dist from CR", d.toFixed(1).padStart(6), "inScene", Math.abs(x) < 125000 && Math.abs(y) < 125000, "demo", !!s.catalog?.demo_trio, "xy", (x / 1000).toFixed(1), (y / 1000).toFixed(1));
}
// the sun path in the dark spell: az range
let azMin = 1e9, azMax = -1e9, elMin = 1e9, elMax = -1e9; for (let k = best.i0; k < best.i1; k++) { azMin = Math.min(azMin, tl.sun.azimuth_deg[k]); azMax = Math.max(azMax, tl.sun.azimuth_deg[k]); elMin = Math.min(elMin, tl.sun.elevation_deg[k]); elMax = Math.max(elMax, tl.sun.elevation_deg[k]); }
console.log("spell sun az", azMin.toFixed(1), azMax.toFixed(1), "el", elMin.toFixed(2), elMax.toFixed(2));
console.log("hor min/max", tl.horizon.min_elevation_deg, tl.horizon.max_elevation_deg, "obs", JSON.stringify(tl.observer));
console.log("sun summary", JSON.stringify({ t: tl.sun.terrain.visible_time_fraction, a: tl.sun.astronomical.visible_time_fraction, m: tl.sun.terrain.mean_visible_disk_fraction, lh: tl.sun.terrain.longest_hidden_s / 86400, w: tl.sun.terrain.visible_windows.length }));
console.log("earth summary", JSON.stringify({ t: tl.earth.terrain?.visible_time_fraction, lh: tl.earth.terrain?.longest_hidden_s / 86400, w: tl.earth.terrain?.visible_windows.length }));
