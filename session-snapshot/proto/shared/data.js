// shared/data.js — loaders and helpers for the REAL LUNARSEYE API responses saved in /data (served by render.mjs).
// Nothing here invents data. Everything is derived from the saved responses.
import { latLonToMap } from "./geo.js";

export const SITE_IDS = {
  shackleton: "6f10133c-c805-5f9a-bca5-2bbd2058efff", // "Peak near Shackleton"
  malapert: "077362d8-ff32-5440-b9e4-8358e4f411f0", // "Malapert massif"
  "connecting-ridge": "91d5b1cd-a013-5587-a197-97254c02e844", // "Connecting ridge"
};

export async function getJSON(name) {
  const r = await fetch("/data/" + name);
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  return r.json();
}

/** The 27 catalogue sites: {id, name, lat, lon, demo, region, pgda, x, y (map-plane metres)}. */
export async function loadSites() {
  const raw = await getJSON("sites.json");
  return raw.sites.map((s) => {
    const [x, y] = latLonToMap(s.latitude_deg, s.longitude_deg);
    return {
      id: s.id, name: s.name, lat: s.latitude_deg, lon: s.longitude_deg,
      demo: !!s.catalog?.demo_trio, region: s.catalog?.artemis_iii_2022_region ?? null, pgda: s.catalog?.pgda_site_id ?? null, x, y,
    };
  });
}

/**
 * Per-site headline numbers for ALL 27 sites from the compare API (year 2027, footprint 50 m):
 * Map siteId -> {surface_height_m, slope_at_site_deg, slope_p95_deg, roughness_rms_m, horizon_min_deg, horizon_max_deg,
 *                sun_mean_visible_disk_fraction, sun_illuminated_fraction, sun_longest_hidden_s, sun_longest_visible_s,
 *                earth_visible_fraction, earth_longest_outage_s}  (null where the API gave null).
 * Cell objects from the API carry evidence; the raw cell is kept under .cells[key].
 */
export async function loadSiteStats() {
  const out = new Map();
  for (const i of [0, 1, 2]) {
    const c = await getJSON(`compare-all-${i}.json`);
    for (const row of c.rows) {
      const flat = { name: row.name, cells: row.cells };
      for (const [k, cell] of Object.entries(row.cells)) flat[k] = cell?.value ?? null;
      out.set(row.site_id, flat);
    }
  }
  return out;
}

const bodyOf = (b) => ({
  az: Float32Array.from(b.azimuth_deg),            // degrees clockwise from local north
  el: Float32Array.from(b.elevation_deg),          // degrees above the (astronomical) horizon of the site
  r: Float32Array.from(b.angular_radius_deg),      // apparent disc radius, degrees
  vis: Float32Array.from(b.terrain_visible_fraction ?? []),   // visible fraction of the disc above the TERRAIN horizon, 0..1 (empty if no terrain horizon)
  flat: Float32Array.from(b.astronomical_visible_fraction),   // visible fraction above a flat 0° horizon, 0..1
  hEl: Float32Array.from(b.terrain_horizon_elevation_deg ?? []), // terrain horizon elevation at the body's azimuth, degrees
  los: b.line_of_sight ?? null,                    // Earth only: array of "clear" | "terrain_obstructed" | "below_geometric_horizon"
  trunc: b.terrain_truncated ?? [],
  summary: { terrain: b.terrain, flat: b.astronomical },      // HorizonSummary objects (mean_visible_disk_fraction, visible_time_fraction, fully_visible_time_fraction, longest_visible_s, longest_hidden_s, visible_windows[])
  evidence: b.evidence, geometryEvidence: b.geometry_evidence, raw: b,
});

/**
 * A site timeline. key: "shackleton" | "malapert" | "connecting-ridge"; win: "year" (8761 hourly samples, 2027) | "90d" | "30d".
 * Returns { site, n, t (Float64Array epoch ms), stepMs, startMs, endMs, horizon:{az,el,truncated,minEl,maxEl}, sun, earth, observer, raw }.
 */
export async function loadTimeline(key = "shackleton", win = "year") {
  const raw = await getJSON(`timeline-${key}-${win}.json`);
  const n = raw.sample_count;
  const t = Float64Array.from(raw.epochs_utc, (s) => Date.parse(s));
  const stepMs = raw.step_s * 1000;
  const h = raw.horizon;
  return {
    site: raw.site, observer: raw.observer, n, t, stepMs, startMs: Date.parse(raw.start_utc), endMs: Date.parse(raw.end_utc),
    horizon: { az: Float32Array.from(h.azimuth_deg ?? []), el: Float32Array.from(h.elevation_deg ?? []), truncated: h.truncated ?? [], minEl: h.min_elevation_deg, maxEl: h.max_elevation_deg, maxRangeM: h.max_range_m, surfaceHeightM: h.surface_height_m, observerHeightM: h.observer_height_m, evidence: h.evidence },
    sun: bodyOf(raw.sun), earth: bodyOf(raw.earth), raw,
  };
}

/** Maximal runs where test(i) is true -> [{i0, i1 (exclusive), n, startMs, endMs}] (endMs = time of last sample + step). */
export function runsOf(tl, test) {
  const out = [];
  let i0 = -1;
  for (let i = 0; i < tl.n; i++) {
    const on = test(i);
    if (on && i0 < 0) i0 = i;
    if ((!on || i === tl.n - 1) && i0 >= 0) {
      const i1 = on ? i + 1 : i;
      out.push({ i0, i1, n: i1 - i0, startMs: tl.t[i0], endMs: tl.t[i1 - 1] + tl.stepMs, touchesStart: i0 === 0, touchesEnd: i1 === tl.n });
      i0 = -1;
    }
  }
  return out;
}
export const longest = (runs) => runs.reduce((a, b) => (!a || b.n > a.n ? b : a), null);

/** Per UTC day: {ms, iso, hoursLit (samples with any visible disc, x step in hours), meanVis (0..1 mean visible disc fraction)}. body = tl.sun | tl.earth. */
export function dailyBins(tl, body, useTerrain = true) {
  const series = useTerrain && body.vis.length ? body.vis : body.flat;
  const days = new Map();
  const stepH = tl.stepMs / 3_600_000;
  for (let i = 0; i < tl.n; i++) {
    const d = Math.floor(tl.t[i] / 86_400_000);
    let b = days.get(d);
    if (!b) { b = { ms: d * 86_400_000, iso: new Date(d * 86_400_000).toISOString().slice(0, 10), hoursLit: 0, sum: 0, k: 0 }; days.set(d, b); }
    if (series[i] > 0) b.hoursLit += stepH;
    b.sum += series[i]; b.k++;
  }
  return [...days.values()].map((b) => ({ ms: b.ms, iso: b.iso, hoursLit: b.hoursLit, meanVis: b.sum / b.k }));
}

export const DAY = 86_400_000;
export const fmtDate = (ms, opts = { month: "short", day: "numeric", timeZone: "UTC" }) => new Date(ms).toLocaleDateString("en-GB", opts);
export const fmtDays = (ms) => `${(ms / DAY).toFixed(1)} d`;
export const pct = (f, d = 1) => `${(f * 100).toFixed(d)} %`;
export const deg = (v, d = 1) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}°`;

/** Sun direction (MOON_ME unit vector) at an epoch (ms), linear-interpolated from sun-<year|90d|30d>.json. */
export async function loadSun(win = "year") {
  const raw = await getJSON(`sun-${win}.json`);
  const t = Float64Array.from(raw.epochs_utc, (s) => Date.parse(s));
  return {
    raw, t, n: t.length, dir: raw.direction_moon_me, subLat: raw.subsolar_latitude_deg, subLon: raw.subsolar_longitude_deg,
    at(ms) {
      let lo = 0, hi = t.length - 1;
      if (ms <= t[0]) return { dir: this.dir[0], subLat: this.subLat[0], subLon: this.subLon[0] };
      if (ms >= t[hi]) return { dir: this.dir[hi], subLat: this.subLat[hi], subLon: this.subLon[hi] };
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= ms) lo = m; else hi = m; }
      const f = (ms - t[lo]) / (t[hi] - t[lo]);
      const a = this.dir[lo], b = this.dir[hi];
      const v = [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
      const L = Math.hypot(...v);
      return { dir: v.map((x) => x / L), subLat: this.subLat[lo] + f * (this.subLat[hi] - this.subLat[lo]), subLon: this.subLon[lo] };
    },
  };
}
