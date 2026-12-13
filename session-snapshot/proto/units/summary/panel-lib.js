// units/summary/panel-lib.js — data + helpers shared by 2d.html and 3d.html of the "summary" unit.
// Every number is computed here from the real API responses in /data (and the 20 m DEM window in /assets, fetched from PGDA by byte range).
import { loadSites, loadSiteStats, loadTimeline, runsOf, longest, getJSON, fmtDate } from "/shared/data.js";
import { latLonToMap, RAD } from "/shared/geo.js";

export const NBSP = " ", MINUS = "−";
export const KEY = "connecting-ridge";                // the selected site of this mock-up = the app's default site (Connecting ridge)
export const f1 = (v, d = 1) => (v < 0 ? MINUS : "") + Math.abs(v).toFixed(d);
export const pct1 = (f, d = 1) => `${(f * 100).toFixed(d)}${NBSP}%`;
export const days1 = (s) => `${(s / 86400).toFixed(1)}${NBSP}d`;
export const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
export const EVKIND = { calculation: ["ev-calculation", "CALC"], derived_product: ["ev-derived_product", "DERIVED"], model: ["ev-model", "MODEL"], assumption: ["ev-assumption", "ASSUMED"], placeholder: ["ev-placeholder", "PLACEHOLDER"], observation: ["ev-observation", "OBS"] };
export const chip = (kind) => { const [c, t] = EVKIND[kind] ?? EVKIND.calculation; return `<span class="ev ${c}">${t}</span>`; };
export const utc = (ms, o = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" }) =>
  new Date(ms).toLocaleString("en-GB", o).replace(",", "");
export const utcDay = (ms) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const COMPASS16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export const compass16 = (az) => COMPASS16[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];

/** Rank of site `id` among `values` [{id, v}] on one metric. better = "higher" | "lower". tol = values closer than tol are ties. */
export function rankOf(values, id, better, tol = 1e-6) {
  const q = (v) => Math.round(v / tol);
  const mine = q(values.find((x) => x.id === id).v);
  const strictlyBetter = values.filter((x) => (better === "higher" ? q(x.v) > mine : q(x.v) < mine)).length;
  const strictlyWorse = values.filter((x) => (better === "higher" ? q(x.v) < mine : q(x.v) > mine)).length;
  const ties = values.filter((x) => q(x.v) === mine && x.id !== id).length;
  return { rank: strictlyBetter + 1, ties, n: values.length, worseThan: strictlyWorse, better };
}

/** Plain-words band for a rank — the rule is printed on the panel footer (never an unexplained adjective). */
export function band(rank, n) {
  if (rank === 1) return "the best";
  if (rank <= 3) return "one of the top 3";
  if (rank <= n / 3) return "in the top third";
  if (rank <= (2 * n) / 3) return "in the middle third";
  return "in the bottom third";
}

/** Horn slope (deg) over a float grid with ground spacing s (m) — same finite differences as the API (Horn 1981). Edge cells are NaN. */
export function hornSlope(z, n, s) {
  const out = new Float32Array(n * n).fill(NaN), gx = new Float32Array(n * n), gy = new Float32Array(n * n);
  for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) {
    const i = r * n + c;
    const a = z[i - n - 1], b = z[i - n], cc = z[i - n + 1], d = z[i - 1], f = z[i + 1], g = z[i + n - 1], h = z[i + n], k = z[i + n + 1];
    const dx = ((cc + 2 * f + k) - (a + 2 * d + g)) / (8 * s), dy = ((a + 2 * b + cc) - (g + 2 * h + k)) / (8 * s);   // dy: toward the TOP of the image
    gx[i] = dx; gy[i] = dy; out[i] = Math.atan(Math.hypot(dx, dy)) / RAD;
  }
  return { deg: out, gx, gy };
}

/** The 20 m DEM window around the site (PGDA LOLA LDEM_80S_20MPP_ADJ, fetched by byte range, see _work/fetch_dem20.py). */
export async function loadDem20(key = KEY) {
  const meta = await (await fetch(`/assets/summary-dem20-${key}.json`)).json();
  const buf = await (await fetch(`/assets/summary-dem20-${key}.f32`)).arrayBuffer();
  const z = new Float32Array(buf), n = meta.n;
  const R = 1737400, k = 1 + (Math.hypot(meta.mx, meta.my) / (2 * R)) ** 2, s = 20 / k;
  const { deg, gx, gy } = hornSlope(z, n, s);
  const cx = meta.col - meta.col0, cy = meta.row - meta.row0;           // site in pixel-corner units inside the window (cell i spans i..i+1)
  const bil = (arr, x, y) => { x -= 0.5; y -= 0.5; const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; const v = (r, c) => arr[r * n + c];
    return v(y0, x0) * (1 - fx) * (1 - fy) + v(y0, x0 + 1) * fx * (1 - fy) + v(y0 + 1, x0) * (1 - fx) * fy + v(y0 + 1, x0 + 1) * fx * fy; };
  // footprint = cells whose centres lie within radius of the site (same rule as the API: 16 cells for 50 m)
  const footprint = (radiusM) => { const out = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const dx = (c + 0.5 - cx) * 20, dy = (r + 0.5 - cy) * 20; if (Math.hypot(dx, dy) <= radiusM) out.push({ r, c, dx, dy }); } return out; };
  return { meta, z, n, slope: deg, gx, gy, cx, cy, bil, footprint, spacing: s };
}

/** Everything the panel needs for one site (default: the app's default site, Connecting ridge). */
export async function loadPanel(key = KEY) {
  const [sites, stats, tl, tl30, terr, cmp0] = await Promise.all([
    loadSites(), loadSiteStats(), loadTimeline(key, "year"), loadTimeline(key, "30d"), getJSON(`terrain-${key}.json`), getJSON("compare-all-0.json"),
  ]);
  const site = sites.find((s) => s.id === tl.site.id);
  const id = site.id, n = stats.size;
  const cols = Object.fromEntries(cmp0.columns.map((c) => [c.key, c]));
  const vals = (k) => [...stats.entries()].map(([sid, s]) => ({ id: sid, name: s.name, v: s[k] })).filter((x) => x.v != null);
  const rk = (k, tol) => rankOf(vals(k), id, cols[k].better ?? "higher", tol);
  const rank = {
    sun: rk("sun_illuminated_fraction", 1e-4), disc: rk("sun_mean_visible_disk_fraction", 1e-4), earth: rk("earth_visible_fraction", 1e-4),
    dark: rk("sun_longest_hidden_s", 3600), outage: rk("earth_longest_outage_s", 3600),
    slope: rk("slope_at_site_deg", 1e-3), p95: rk("slope_p95_deg", 1e-3), rough: rk("roughness_rms_m", 1e-3), height: rk("surface_height_m", 0.5),
  };
  const sunVis = (i) => tl.sun.vis[i] > 0, earthVis = (i) => tl.earth.vis[i] > 0;
  const darkRuns = runsOf(tl, (i) => !sunVis(i)), outRuns = runsOf(tl, (i) => !earthVis(i)), passRuns = runsOf(tl, earthVis), litRuns = runsOf(tl, sunVis);
  const neitherRuns = runsOf(tl, (i) => !sunVis(i) && !earthVis(i));
  let both = 0, sunOnly = 0, earthOnly = 0, neither = 0;
  for (let i = 0; i < tl.n; i++) { const s = sunVis(i), e = earthVis(i); if (s && e) both++; else if (s) sunOnly++; else if (e) earthOnly++; else neither++; }
  const joint = { both: both / tl.n, sunOnly: sunOnly / tl.n, earthOnly: earthOnly / tl.n, neither: neither / tl.n, longestNeither: longest(neitherRuns) };
  const el = tl.horizon.el, az = tl.horizon.az;
  let iMax = 0, iMin = 0, neg = 0, sum = 0;
  for (let k = 0; k < el.length; k++) { if (el[k] > el[iMax]) iMax = k; if (el[k] < el[iMin]) iMin = k; if (el[k] < 0) neg++; sum += el[k]; }
  const sky = { iMax, iMin, maxEl: el[iMax], maxAz: az[iMax], minEl: el[iMin], minAz: az[iMin], negShare: neg / el.length, mean: sum / el.length };
  const horizonAt = (a) => el[Math.round((((a % 360) + 360) % 360) / (360 / el.length)) % el.length];
  const dem = await loadDem20(key);
  const otherKeys = ["shackleton", "malapert", "connecting-ridge"].filter((k) => k !== key);
  const others = await Promise.all(otherKeys.map(async (k) => ({ key: k, tl: await loadTimeline(k, "year") })));
  return { key, site, sites, stats, n, tl, tl30, terr, cols, vals, rank, darkRuns, outRuns, passRuns, litRuns, joint, sky, horizonAt,
    longestDark: longest(darkRuns), longestOut: longest(outRuns), longestPass: longest(passRuns), dem, me: stats.get(id), others };
}

export { runsOf, longest, fmtDate, latLonToMap };
