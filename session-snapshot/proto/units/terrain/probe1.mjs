import fs from "node:fs";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const tl = JSON.parse(fs.readFileSync(D + "timeline-shackleton-year.json"));
const n = tl.sample_count;
const t = tl.epochs_utc;
const vis = tl.sun.terrain_visible_fraction, flat = tl.sun.astronomical_visible_fraction;
const az = tl.sun.azimuth_deg, el = tl.sun.elevation_deg, hel = tl.sun.terrain_horizon_elevation_deg, rad = tl.sun.angular_radius_deg;
// runs of zero visible fraction
let runs = [], i0 = -1;
for (let i = 0; i < n; i++) {
  const dark = !(vis[i] > 0);
  if (dark && i0 < 0) i0 = i;
  if ((!dark || i === n - 1) && i0 >= 0) { const i1 = dark ? i + 1 : i; runs.push([i0, i1]); i0 = -1; }
}
runs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
console.log("n runs", runs.length, "longest 6:", runs.slice(0, 6).map(([a, b]) => `${t[a]} .. ${t[b - 1]} (${b - a} h = ${((b - a) / 24).toFixed(2)} d)`));
const [a, b] = runs[0];
for (const i of [a - 2, a - 1, a, a + 1, a + 24, Math.floor((a + b) / 2), b - 2, b - 1, b, b + 1, b + 2]) {
  console.log(t[i], "az", az[i].toFixed(2), "el", el[i].toFixed(3), "hEl", hel[i].toFixed(3), "r", rad[i].toFixed(3), "vis", vis[i].toFixed(3), "flat", flat[i].toFixed(3));
}
console.log("horizon el min/max", tl.horizon.min_elevation_deg, tl.horizon.max_elevation_deg, "surface h", tl.horizon.surface_height_m, "obs h", tl.horizon.observer_height_m, "max range", tl.horizon.max_range_m);
// Sun elevation stats over year
let mn = 1e9, mx = -1e9; for (let i = 0; i < n; i++) { mn = Math.min(mn, el[i]); mx = Math.max(mx, el[i]); }
console.log("sun el range over year", mn, mx);
// horizon azimuth conventions
const haz = tl.horizon.azimuth_deg, hh = tl.horizon.elevation_deg;
console.log("horizon az[0..3]", haz.slice(0, 3), "az[-1]", haz[haz.length - 1]);
// local hour: where is the horizon highest
let best = [];
for (let i = 0; i < haz.length; i++) best.push([hh[i], haz[i]]);
best.sort((p, q) => q[0] - p[0]);
console.log("top horizon", best.slice(0, 8).map(([e, a2]) => `${a2.toFixed(1)}°: ${e.toFixed(3)}`));
// Sun azimuth during the dark spell range
console.log("dark spell az range", az[a].toFixed(1), "->", az[b - 1].toFixed(1));
// Fully hidden vs partially: find vis between 0 and 1 around
for (const i of [a - 6, a - 5, a - 4, a - 3, a - 2, a - 1]) console.log("pre", t[i], "vis", vis[i].toFixed(3), "el", el[i].toFixed(3), "hEl", hel[i].toFixed(3));
for (const i of [b, b + 1, b + 2, b + 3, b + 4, b + 5, b + 6]) console.log("post", t[i], "vis", vis[i].toFixed(3), "el", el[i].toFixed(3), "hEl", hel[i].toFixed(3));
// windows listing
console.log("sun terrain visible_windows", JSON.stringify(tl.sun.terrain.visible_windows.slice(0, 3)));
console.log("windows count", tl.sun.terrain.visible_windows.length);
