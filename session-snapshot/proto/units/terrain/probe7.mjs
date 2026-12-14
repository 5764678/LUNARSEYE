import fs from "node:fs";
import { R, RAD, latLonToMap } from "../../shared/geo.js";
import { NativeDem, profile, rayHeight, siteFrame, azElOf, mapDirOfAz } from "./tlib.js";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const raw = fs.readFileSync(D + "raw/ldem_75s_240m.img");
const dem = new NativeDem(new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2));
const sun = JSON.parse(fs.readFileSync(D + "sun-year.json"));
const tl = JSON.parse(fs.readFileSync(D + "timeline-shackleton-year.json"));
const S = tl.site, [sx, sy] = latLonToMap(S.latitude_deg, S.longitude_deg), hs = dem.heightAtMap(sx, sy);
const iso = "2027-04-26T07:00:00Z", i = sun.epochs_utc.indexOf(iso);
const f = siteFrame(S.latitude_deg, S.longitude_deg);
const ae = azElOf(f, sun.direction_moon_me[i]);
console.log("Earth at instant: az", tl.earth.azimuth_deg[i].toFixed(2), "el", tl.earth.elevation_deg[i].toFixed(3), "r", tl.earth.angular_radius_deg[i].toFixed(3), "los", tl.earth.line_of_sight[i], "vis", tl.earth.terrain_visible_fraction[i], "hEl", tl.earth.terrain_horizon_elevation_deg[i]);
const P = profile(dem, S.latitude_deg, S.longitude_deg, hs, ae.az, { maxKm: 80, stepM: 240 });
let line = "";
for (let j = 0; j < P.s.length; j += 21) line += `${(P.s[j] / 1000).toFixed(1)}km h${P.h[j].toFixed(0)} e${P.eps[j].toFixed(2)} ray${rayHeight(P.rO, ae.el, P.s[j]).toFixed(0)} | `;
console.log(line);
let hmin = 1e9, hmax = -1e9; for (let j = 0; j < P.s.length && P.s[j] < 50000; j++) { hmin = Math.min(hmin, P.h[j]); hmax = Math.max(hmax, P.h[j]); }
console.log("profile 0..50 km h range", hmin, hmax);
// map direction and the positions of R1,R2
const dirm = mapDirOfAz(S.longitude_deg, ae.az);
console.log("map dir of az", dirm, "R2 pos", (sx + dirm[0] * 36240) / 1000, (sy + dirm[1] * 36240) / 1000, "vs profile mx,my", P.horizon.mx / 1000, P.horizon.my / 1000);
// dark spell sun track
const a = tl.epochs_utc.indexOf("2027-04-23T11:00:00Z"), b = tl.epochs_utc.indexOf("2027-04-29T03:00:00Z");
console.log("spell idx", a, b, b - a + 1, "h; sun az/el start", tl.sun.azimuth_deg[a].toFixed(1), tl.sun.elevation_deg[a].toFixed(2), "end", tl.sun.azimuth_deg[b].toFixed(1), tl.sun.elevation_deg[b].toFixed(2));
// percentile of site height in 1042 crop
const g = dem.crop(1042); let below = 0; for (const v of g.h) if (v < 1645.28) below++;
console.log("percentile below 1645.28:", (100 * below / g.h.length).toFixed(1), "scene hmin/hmax", g.hMin, g.hMax);
// area of crop in km2 and polygon: fraction of circle
// Connecting & Malapert terrain json
for (const k of ["malapert", "connecting-ridge"]) { const t = JSON.parse(fs.readFileSync(D + `terrain-${k}.json`)); console.log(k, t.height_m, t.slope_at_site.slope_deg, t.footprint.slope_p95_deg, t.footprint.roughness_rms_m); }
