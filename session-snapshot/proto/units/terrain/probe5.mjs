import fs from "node:fs";
import { R, RAD, latLonToMap } from "../../shared/geo.js";
import { NativeDem, profile } from "./tlib.js";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const raw = fs.readFileSync(D + "raw/ldem_75s_240m.img");
const dem = new NativeDem(new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2));
const tl = JSON.parse(fs.readFileSync(D + "timeline-shackleton-year.json"));
const S = tl.site, [mx, my] = latLonToMap(S.latitude_deg, S.longitude_deg);
const hs = dem.heightAtMap(mx, my);
const haz = tl.horizon.azimuth_deg, hel = tl.horizon.elevation_deg;
for (const startM of [0, 240, 480, 720, 1000, 2000]) {
  for (const stepM of [60, 240]) {
    let se = 0, k = 0, big = 0, sgn = 0;
    for (let i = 0; i < haz.length; i += 4) {
      const p = profile(dem, S.latitude_deg, S.longitude_deg, hs, haz[i], { maxKm: 200, stepM, startM });
      const d = p.horizon.eps - hel[i]; se += d * d; k++; sgn += d; if (Math.abs(d) > 0.05) big++;
    }
    console.log("startM", startM, "step", stepM, "rms diff", Math.sqrt(se / k).toFixed(4), "mean diff", (sgn / k).toFixed(4), "n>0.05deg", big, "/", k);
  }
}
