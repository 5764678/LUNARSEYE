import fs from "node:fs";
import { R, RAD, latLonToMap } from "../../shared/geo.js";
import { NativeDem, illuminate, clearanceAt, siteFrame, azElOf, profile, rayHeight } from "./tlib.js";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const raw = fs.readFileSync(D + "raw/ldem_75s_240m.img");
const dem = new NativeDem(new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2));
console.log("dem hMax", dem.hMax);
const sun = JSON.parse(fs.readFileSync(D + "sun-year.json"));
const sites = JSON.parse(fs.readFileSync(D + "sites.json")).sites;
const demo = { shackleton: "Peak near Shackleton", malapert: "Malapert massif", "connecting-ridge": "Connecting ridge" };
// 1) validate point clearance against API visible fraction for all hours
for (const key of Object.keys(demo)) {
  const tl = JSON.parse(fs.readFileSync(D + `timeline-${key}-year.json`));
  const S = tl.site, [mx, my] = latLonToMap(S.latitude_deg, S.longitude_deg);
  const hs = dem.heightAtMap(mx, my);
  let agree = 0, tot = 0, falseLit = 0, falseDark = 0, edge = 0;
  const t0 = Date.now();
  for (let i = 0; i < tl.sample_count; i++) {
    const g = clearanceAt(dem, mx, my, hs + 2, sun.direction_moon_me[i]);
    const mineLit = g > 0, vis = tl.sun.terrain_visible_fraction[i], apiLit = vis >= 0.5;
    tot++; if (mineLit === apiLit) agree++; else { if (mineLit) falseLit++; else falseDark++; if (vis > 0.05 && vis < 0.95) edge++; }
  }
  // also vs vis>0
  console.log(key, "site h", hs.toFixed(0), "agree", agree, "/", tot, (100 * agree / tot).toFixed(2), "% (mine lit & api not:", falseLit, " mine dark & api lit:", falseDark, " of which api partial 5-95%:", edge, ")", ((Date.now() - t0) / 1000).toFixed(1), "s");
}
