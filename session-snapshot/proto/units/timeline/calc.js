// units/timeline/calc.js — data preparation shared by the 2D and 3D mock-ups.
// Everything is computed here from the REAL timeline JSON (loadTimeline) — nothing is typed in by hand.
import { loadTimeline, runsOf } from "/shared/data.js";

export const HOUR = 3_600_000, DAY = 86_400_000;
export const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const p2 = (n) => String(n).padStart(2, "0");
export const fmtD = (ms) => { const d = new Date(ms); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
export const fmtHM = (ms) => { const d = new Date(ms); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
export const fmtDT = (ms) => `${fmtD(ms)} ${fmtHM(ms)}`;
export const days1 = (h) => (h / 24).toFixed(1);
export const degS = (v, d = 1) => `${v < 0 ? "−" : v > 0 ? "+" : ""}${Math.abs(v).toFixed(d)}°`;
export const degU = (v, d = 1) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}°`;
export const pctS = (f, d = 1) => `${(f * 100).toFixed(d)} %`;
export const thin = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
export const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
export const inText = (h) => (h < 48 ? `${Math.round(h)} h` : `${(h / 24).toFixed(1)} d`);

/** Plain-language share: the nearest of a few familiar fractions ("about three-quarters"). Generated from the number, never typed per site. */
export function fracWords(f) {
  const T = [[0.1, "about a tenth"], [0.25, "about a quarter"], [1 / 3, "about a third"], [0.5, "about half"], [2 / 3, "about two-thirds"], [0.75, "about three-quarters"], [0.8, "about four-fifths"], [0.9, "about nine-tenths"], [1, "all"]];
  return T.reduce((b, t) => (Math.abs(t[0] - f) < Math.abs(b[0] - f) ? t : b))[1];
}
const C16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export const compass16 = (az) => C16[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];

let _mc;
/** Width in CSS px of a string in the given font (fonts must be loaded first). */
export function measure(text, font) {
  _mc ??= document.createElement("canvas").getContext("2d");
  _mc.font = font;
  return _mc.measureText(text).width;
}

/**
 * Prepare one site's year (2027): hourly cells as a 365 x 24 grid, runs (spells), daily bins, summaries.
 * Visible fraction = terrain_visible_fraction (share of the body's disc above the TERRAIN skyline, 0..1).
 */
export async function prep(site) {
  const tl = await loadTimeline(site, "year");
  const D = 365, N = D * 24;
  if (tl.n < N + 1) throw new Error("expected a full year of hourly samples");
  const sunV = tl.sun.vis.length ? tl.sun.vis : tl.sun.flat;
  const earV = tl.earth.vis.length ? tl.earth.vis : tl.earth.flat;
  // runs over all 8761 samples; a run that reaches the last sample is clamped to the window end (as the API does) and flagged censored.
  const clampRun = (r) => ({ ...r, endMs: Math.min(r.endMs, tl.endMs), hours: (Math.min(r.endMs, tl.endMs) - r.startMs) / HOUR });
  const L = (test) => {
    const runs = runsOf(tl, test).map(clampRun).filter((r) => r.hours > 0);
    return { runs, longest: runs.reduce((a, b) => (!a || b.hours > a.hours ? b : a), null) };
  };
  const sunDark = L((i) => !(sunV[i] > 0));
  const sunBright = L((i) => sunV[i] > 0);
  const earHidden = L((i) => !(earV[i] > 0));
  const earVisible = L((i) => earV[i] > 0);
  const both = L((i) => sunV[i] > 0 && earV[i] > 0);
  const neither = L((i) => !(sunV[i] > 0) && !(earV[i] > 0));
  const sunFlatDark = L((i) => !(tl.sun.flat[i] > 0));

  // daily bins (first 365 days) and the hour grid
  const sunHours = new Uint8Array(D), earHours = new Uint8Array(D), bothHours = new Uint8Array(D), obsHours = new Uint8Array(D);
  let bothCount = 0, neitherCount = 0, sunCount = 0, earCount = 0;
  const los = { clear: 0, below_geometric_horizon: 0, terrain_obstructed: 0 };
  for (let d = 0; d < D; d++) for (let h = 0; h < 24; h++) {
    const i = d * 24 + h, s = sunV[i] > 0, e = earV[i] > 0;
    if (s) { sunHours[d]++; sunCount++; }
    if (e) { earHours[d]++; earCount++; }
    if (s && e) { bothHours[d]++; bothCount++; }
    if (!s && !e) neitherCount++;
    if (tl.earth.los) { const k = tl.earth.los[i]; if (k in los) los[k]++; if (!e && k === "terrain_obstructed") obsHours[d]++; }
  }
  const months = MON.map((label, m) => ({ label, d0: (Date.UTC(2027, m, 1) - tl.startMs) / DAY, d1: (Date.UTC(2027, m + 1, 1) - tl.startMs) / DAY }));

  // where Earth sits in the sky (all hours)
  let azMin = 1e9, azMax = -1e9, elMin = 1e9, elMax = -1e9;
  for (let i = 0; i < N; i++) { const a = tl.earth.az[i], e = tl.earth.el[i]; if (a < azMin) azMin = a; if (a > azMax) azMax = a; if (e < elMin) elMin = e; if (e > elMax) elMax = e; }

  // rhythm: spacing of the starts of dark spells >= 15 days (Sun) and of Earth's visible windows
  const longDark = sunDark.runs.filter((r) => r.hours >= 360 && !r.touchesStart && !r.touchesEnd);
  const sunPeriodD = median(longDark.slice(1).map((r, k) => (r.startMs - longDark[k].startMs) / DAY));
  const earPeriodD = median(earVisible.runs.slice(1).map((r, k) => (r.startMs - earVisible.runs[k].startMs) / DAY));

  const S = tl.sun.summary.terrain, SF = tl.sun.summary.flat, E = tl.earth.summary.terrain;
  const totalHours = (tl.endMs - tl.startMs) / HOUR;
  const skyBelowZero = tl.horizon.el.length ? Array.from(tl.horizon.el).filter((v) => v < 0).length / tl.horizon.el.length : null;
  return {
    site, tl, D, N, sunV, earV, months, totalHours,
    sunDark, sunBright, earHidden, earVisible, both, neither, sunFlatDark, longDark,
    sunHours, earHours, bothHours, obsHours, los,
    sunPeriodD, earPeriodD, earSky: { azMin, azMax, elMin, elMax }, skyBelowZero,
    // headline fractions straight from the API summaries (same numbers the product's Summary/Compare show)
    api: { sunFrac: S.visible_time_fraction, sunFlatFrac: SF.visible_time_fraction, earFrac: E.visible_time_fraction,
      sunLongestHiddenS: S.longest_hidden_s, sunFlatLongestHiddenS: SF.longest_hidden_s, sunLongestVisibleS: S.longest_visible_s, sunLongestVisibleCensored: S.longest_visible_censored,
      earLongestVisibleS: E.longest_visible_s, earLongestHiddenS: E.longest_hidden_s, sunMean: S.mean_visible_disk_fraction, sunFull: S.fully_visible_time_fraction },
    bothFrac: bothCount / N, neitherFrac: neitherCount / N, sunCount, earCount, bothCount, neitherCount,
    indexAt: (ms) => Math.round((ms - tl.startMs) / HOUR),
  };
}

/** First run (of a list from prep) that STARTS strictly after ms; null if none. */
export const nextStart = (runs, ms) => runs.find((r) => r.startMs > ms && !r.touchesStart) ?? null;
/** The run that contains the instant ms (or null). */
export const runAt = (runs, ms) => runs.find((r) => r.startMs <= ms && ms < r.endMs) ?? null;
