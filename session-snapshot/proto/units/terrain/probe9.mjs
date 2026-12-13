import fs from "node:fs";
import { R, RAD, latLonToMap } from "../../shared/geo.js";
import { NativeDem, profile, rayHeight } from "./tlib.js";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const raw = fs.readFileSync(D + "raw/ldem_75s_240m.img");
const dem = new NativeDem(new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2));
const tl = JSON.parse(fs.readFileSync(D + "timeline-connecting-ridge-year.json"));
const S = tl.site, [sx, sy] = latLonToMap(S.latitude_deg, S.longitude_deg), hs = dem.heightAtMap(sx, sy);
const ep = tl.epochs_utc;
console.log("flat-Moon longest hidden d", tl.sun.astronomical.longest_hidden_s / 86400, "terrain", tl.sun.terrain.longest_hidden_s / 86400, "flat vis", tl.sun.astronomical.visible_time_fraction, "terr vis", tl.sun.terrain.visible_time_fraction);
console.log("horizon evidence:", JSON.stringify(tl.horizon.evidence?.statement), (tl.horizon.evidence?.method || "").slice(0, 400), "max_range_m", tl.horizon.max_range_m);
const i0 = 2501, i1 = 2973;
console.log("spell az start", tl.sun.azimuth_deg[i0].toFixed(1), "end", tl.sun.azimuth_deg[i1 - 1].toFixed(1), "flat vis in spell mean", (() => { let a = 0; for (let k = i0; k < i1; k++) a += tl.sun.astronomical_visible_fraction[k]; return (a / (i1 - i0)).toFixed(3); })());
for (let i = i0; i < i1; i += 12) {
  const az = tl.sun.azimuth_deg[i], el = tl.sun.elevation_deg[i], hEl = tl.sun.terrain_horizon_elevation_deg[i];
  const P = profile(dem, S.latitude_deg, S.longitude_deg, hs, az, { maxKm: 120, stepM: 240 });
  const ray = P.s.map((s) => rayHeight(P.rO, el, s));
  let jb = -1; for (let j = 0; j < P.s.length; j++) if (P.h[j] > ray[j]) { jb = j; break; }
  // first cut beyond 1.5 km
  let jb2 = -1; for (let j = 0; j < P.s.length; j++) if (P.s[j] > 1500 && P.h[j] > ray[j]) { jb2 = j; break; }
  const R2 = P.horizon;
  console.log(ep[i].slice(5, 16), "az", az.toFixed(1).padStart(6), "el", el.toFixed(2).padStart(6), "hEl", hEl.toFixed(2).padStart(6), "gap", (hEl - el).toFixed(2), "| B1", jb < 0 ? "-" : (P.s[jb] / 1000).toFixed(1), "B1(>1.5)", jb2 < 0 ? "-" : (P.s[jb2] / 1000).toFixed(1) + "km h" + P.h[jb2].toFixed(0), "| R2", (R2.s / 1000).toFixed(1), "km h", R2.h.toFixed(0), "eps", R2.eps.toFixed(2));
}
