import fs from "node:fs";
import { R, RAD, latLonToMap, mapToLatLon, moonMeToMap, mapToMoonMe } from "../../shared/geo.js";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const M = 3812, SP = 240, C = (M - 1) / 2;
const raw = fs.readFileSync(D + "raw/ldem_75s_240m.img");
const i16 = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
// native grid: row r, col c  <->  map x = (c - C)*SP, y = (C - r)*SP
function hAt(mx, my) {
  const col = mx / SP + C, row = C - my / SP;
  if (row < 0 || col < 0 || row > M - 1 || col > M - 1) return null;
  const r0 = Math.min(M - 2, Math.floor(row)), c0 = Math.min(M - 2, Math.floor(col));
  const fr = row - r0, fc = col - c0;
  const a = i16[r0 * M + c0], b = i16[r0 * M + c0 + 1], c = i16[(r0 + 1) * M + c0], d = i16[(r0 + 1) * M + c0 + 1];
  return 0.5 * (a * (1 - fc) * (1 - fr) + b * fc * (1 - fr) + c * (1 - fc) * fr + d * fc * fr);
}
const tl = JSON.parse(fs.readFileSync(D + "timeline-shackleton-year.json"));
const S = tl.site; const lat = S.latitude_deg, lon = S.longitude_deg;
const [sx, sy] = latLonToMap(lat, lon);
const hSite = hAt(sx, sy);
console.log("site map (km)", (sx / 1000).toFixed(2), (sy / 1000).toFixed(2), "rho", (Math.hypot(sx, sy) / 1000).toFixed(2), "h native", hSite.toFixed(1), "API surface", tl.observer.surface_height_m.toFixed(1), "terrain json", 1645.28);
// local frame
const la = lat * RAD, lo = lon * RAD;
const up = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
const east = [-Math.sin(lo), Math.cos(lo), 0];
const north = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Sun direction from sun-year.json
const sun = JSON.parse(fs.readFileSync(D + "sun-year.json"));
console.log("sun keys", Object.keys(sun), "n", sun.epochs_utc.length, "first", sun.epochs_utc[0], sun.epochs_utc[1]);
const idx = tl.epochs_utc.indexOf("2027-04-26T07:00:00Z");
const sidx = sun.epochs_utc.indexOf("2027-04-26T07:00:00Z");
console.log("idx", idx, "sun idx", sidx, sun.epochs_utc[sidx]);
const s = sun.direction_moon_me[sidx];
const e = Math.asin(dot(s, up)) / RAD, a = Math.atan2(dot(s, east), dot(s, north)) / RAD;
console.log("computed az/el from sun-year", ((a + 360) % 360).toFixed(2), e.toFixed(3), " vs timeline", tl.sun.azimuth_deg[idx].toFixed(2), tl.sun.elevation_deg[idx].toFixed(3));
console.log("subsolar", sun.subsolar_latitude_deg[sidx], sun.subsolar_longitude_deg[sidx], "sun dist keys", Object.keys(sun).join(","));

// profile along az
function profile(azDeg, maxKm = 200, step = 120) {
  const az = azDeg * RAD;
  const dir = [0, 1, 2].map((k) => Math.cos(az) * north[k] + Math.sin(az) * east[k]);
  const rO = R + hSite + 2;
  const out = [];
  let best = { eps: -90, s: 0 };
  for (let sM = step; sM <= maxKm * 1000; sM += step) {
    const th = sM / R;
    const p = [0, 1, 2].map((k) => Math.cos(th) * up[k] + Math.sin(th) * dir[k]);
    const m = moonMeToMap([p[0] * R, p[1] * R, p[2] * R]);
    const h = hAt(m.mx, m.my);
    if (h === null) break;
    const rp = R + h;
    const xt = rp * Math.sin(th), yt = rp * Math.cos(th) - rO;
    const eps = Math.atan2(yt, xt) / RAD;
    out.push({ s: sM, h, eps, mx: m.mx, my: m.my });
    if (eps > best.eps) best = { eps, s: sM, h, mx: m.mx, my: m.my };
  }
  return { out, best };
}
// compare with API horizon mask
const haz = tl.horizon.azimuth_deg, hel = tl.horizon.elevation_deg;
let se = 0, k = 0, worst = [];
for (let i = 0; i < haz.length; i += 8) {
  const p = profile(haz[i], 200, 120);
  const d = p.best.eps - hel[i];
  se += d * d; k++; worst.push([Math.abs(d), haz[i], p.best.eps, hel[i], p.best.s / 1000]);
}
worst.sort((x, y) => y[0] - x[0]);
console.log("horizon mask vs mine: rms diff deg", Math.sqrt(se / k).toFixed(4), "worst:", worst.slice(0, 5).map((w) => `az ${w[1]} mine ${w[2].toFixed(3)} api ${w[3].toFixed(3)} @${w[4].toFixed(1)}km`));
// the mid-spell az
for (const az of [175.75, 210.29, 141.17]) {
  const p = profile(az, 200, 60);
  const apiIdx = Math.round(az / 0.25) % 1440;
  console.log("az", az, "my horizon", p.best.eps.toFixed(3), "at", (p.best.s / 1000).toFixed(1), "km, h", p.best.h.toFixed(0), "m   API mask", hel[apiIdx].toFixed(3));
}
