// units/compare/lib.js — data layer shared by 2d.html and 3d.html of the "compare" unit.
// Everything here is computed from the REAL API responses in /data (compare-demo-trio.json, compare-all-{0,1,2}.json, sites.json, timeline-*-year.json).
// Nothing is typed in by hand except plain-language LABELS (copy) and layout constants.
import { getJSON, loadSites, loadTimeline, runsOf, longest, DAY } from "/shared/data.js";

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
export const MINUS = "−";

/** Plain-language copy per measure key (labels only; every number comes from the data). group: sun | earth | ground | horizon. */
export const MEASURE_COPY = {
  sun_mean_visible_disk_fraction: { plain: "Sun disc visible (average)", short: ["Sun disc", "visible"], group: "sun" },
  sun_illuminated_fraction: { plain: "Time in sunlight", short: ["Sunlit", ""], group: "sun" },
  sun_longest_hidden_s: { plain: "Longest dark spell", short: ["Longest", "dark spell"], group: "sun" },
  sun_longest_visible_s: { plain: "Longest sunlit stretch", short: ["", ""], group: "sun" },
  earth_visible_fraction: { plain: "Time with Earth in view", short: ["Earth in view", ""], group: "earth" },
  earth_longest_outage_s: { plain: "Longest gap without Earth", short: ["Longest gap", "without Earth"], group: "earth" },
  slope_at_site_deg: { plain: "Slope at the site", short: ["Slope", "at site"], group: "ground" },
  slope_p95_deg: { plain: "Steep patches (95th-pct slope)", short: ["Steep patches", "(p95 slope)"], group: "ground" },
  roughness_rms_m: { plain: "Ground roughness (RMS)", short: ["Roughness", ""], group: "ground" },
  surface_height_m: { plain: "Height above sphere", short: ["", ""], group: "horizon" },
  horizon_min_deg: { plain: "Lowest horizon", short: ["", ""], group: "horizon" },
  horizon_max_deg: { plain: "Highest horizon", short: ["", ""], group: "horizon" },
  horizon_truncated_azimuths: { plain: "Horizon cut-off directions", short: ["", ""], group: "horizon" },
};
export const NEED_COPY = {
  power: { name: "Sunlight & power", hue: "sun" },
  comms: { name: "Earth line of sight", hue: "earth" },
  landing: { name: "Landing safety", hue: "ground" },
};
export const PRIORITY_LABEL = { none: "not needed", low: "nice to have", medium: "important", high: "critical" };
const PRIORITY_ORDER = ["none", "low", "medium", "high"];

/** Format one cell the way the live app does (compare.tsx formatCell), plus a lower-bound flag. */
export function formatCell(key, cell, unit) {
  const v = cell?.value;
  if (v === null || v === undefined) return { text: "n/a", censored: false };
  const censored = (cell.limitations ?? []).some((l) => l.startsWith("Longest run touches the window edge"));
  switch (unit) {
    case "fraction": return { text: `${(v * 100).toFixed(1)} %`, censored };
    case "s": return { text: `${censored ? "≥ " : ""}${(v / 86400).toFixed(1)} d`, censored };
    case "deg": return { text: key.startsWith("horizon") ? `${v < 0 ? MINUS : ""}${Math.abs(v).toFixed(2)}°` : `${v.toFixed(2)}°`, censored };
    case "m": return { text: `${v.toFixed(key === "roughness_rms_m" ? 3 : 0)} m`, censored };
    default: return { text: String(Math.round(v)), censored };
  }
}

export async function loadCompare() {
  const [trio, a0, a1, a2, sites] = await Promise.all([
    getJSON("compare-demo-trio.json"), getJSON("compare-all-0.json"), getJSON("compare-all-1.json"), getJSON("compare-all-2.json"), loadSites(),
  ]);
  const rec = trio.summary.recommendation;
  const scales = rec.scales;
  const needsMeta = rec.needs;
  const checks = [];

  // The scores use FIXED reference scales, so scores from separate API calls are directly comparable.
  // Check that all four responses carry the same needs, weights and scales before pooling the 27 sites.
  const sig = (r) => JSON.stringify([r.needs.map((n) => [n.need, n.weight, n.priority]), r.scales.map((s) => [s.key, s.weight, s.worst, s.best])]);
  const sameScales = [a0, a1, a2].every((a) => sig(a.summary.recommendation) === sig(rec));
  checks.push(`all four compare responses share identical needs/weights/scales: ${sameScales}`);

  const meta = new Map(sites.map((s) => [s.id, s]));
  const norm = (s, v) => clamp01((v - s.worst) / (s.best - s.worst));

  // Pool the three 9-site batches into one list of 27 with the score decomposed per measure.
  const pooled = [];
  for (const a of [a0, a1, a2]) {
    const ranking = new Map(a.summary.recommendation.ranking.map((e) => [e.site_id, e]));
    for (const row of a.rows) {
      const e = ranking.get(row.site_id);
      const values = {}, cells = {};
      for (const [k, c] of Object.entries(row.cells)) { values[k] = c.value; cells[k] = c; }
      const parts = scales.map((s) => {
        const value = values[s.key];
        const n = norm(s, value);
        return { key: s.key, need: s.need, weight: s.weight, maxPts: s.weight * 100, norm: n, pts: s.weight * n * 100, value };
      });
      const needPts = {};
      for (const p of parts) needPts[p.need] = (needPts[p.need] ?? 0) + p.pts;
      const total = parts.reduce((t, p) => t + p.pts, 0);
      const m = meta.get(row.site_id);
      pooled.push({
        id: row.site_id, name: row.name, lat: row.latitude_deg, lon: row.longitude_deg, x: m.x, y: m.y, demo: m.demo,
        values, cells, parts, needPts, pts: total, score: e.score, needScores: e.need_scores, apiRank: e.rank,
        rhoKm: Math.hypot(m.x, m.y) / 1000,
      });
    }
  }
  const worstErr = Math.max(...pooled.map((p) => Math.abs(p.pts / 100 - p.score)));
  const worstNeedErr = Math.max(...pooled.flatMap((p) => needsMeta.map((n) => Math.abs(p.needPts[n.need] / (n.weight * 100) - p.needScores[n.need] * 1))));
  checks.push(`decomposition: ${pooled.length} sites; max |sum of 8 weighted measures - API score| = ${worstErr.toExponential(2)}; max |need points / weight - API need score| = ${worstNeedErr.toExponential(2)}`);

  pooled.sort((a, b) => b.score - a.score);
  pooled.forEach((p) => { p.rank27 = 1 + pooled.filter((q) => q.score > p.score + 1e-9).length; p.tied27 = pooled.filter((q) => Math.abs(q.score - p.score) <= 1e-9).length > 1; });

  // The compared set (demo trio) in the live app's own order, with the live app's ranking inside the set.
  const byId = new Map(pooled.map((p) => [p.id, p]));
  const trioRank = rec.ranking.map((e) => ({ ...byId.get(e.site_id), rankInSet: e.rank, status: e.status }));
  for (const t of trioRank) byId.get(t.id).rankInSet = t.rankInSet;
  const trioScoresMatch = rec.ranking.every((e) => Math.abs(byId.get(e.site_id).score - e.score) < 1e-12);
  checks.push(`trio scores in the 9-site batch equal the trio-only response: ${trioScoresMatch}`);

  // Leaders / trails (verdict inputs of the live Trade-offs card)
  const leaders = new Map(trio.summary.leaders.map((l) => [l.key, l]));
  const trails = new Map(trio.summary.sites.map((s) => [s.site_id, new Set(s.trails)]));
  const leads = new Map(trio.summary.sites.map((s) => [s.site_id, new Set(s.leads)]));
  const directedN = trio.summary.sites[0].directed_compared;

  // Matrix rows: the 13 API columns, in decision order (scored measures first, context last)
  const colByKey = new Map(trio.columns.map((c) => [c.key, c]));
  const scaleByKey = new Map(scales.map((s) => [s.key, s]));
  const ORDER = ["sun_mean_visible_disk_fraction", "sun_illuminated_fraction", "sun_longest_hidden_s", "sun_longest_visible_s",
    "earth_visible_fraction", "earth_longest_outage_s", "slope_at_site_deg", "slope_p95_deg", "roughness_rms_m",
    "surface_height_m", "horizon_min_deg", "horizon_max_deg", "horizon_truncated_azimuths"];
  const measures = ORDER.map((key) => {
    const col = colByKey.get(key), copy = MEASURE_COPY[key], sc = scaleByKey.get(key) ?? null;
    const all = pooled.map((p) => p.values[key]);
    return { key, col, copy, scale: sc, group: copy.group, better: col.better, unit: col.unit, min: Math.min(...all), max: Math.max(...all), all };
  });

  // Robustness: what the API carries is tested / held / flips[]. The six tests are "each priority one step down and one step up" (method step 5).
  const robustLabels = [];
  for (const n of needsMeta) {
    const i = PRIORITY_ORDER.indexOf(n.priority);
    for (const j of [i + 1, i - 1]) if (j >= 0 && j < PRIORITY_ORDER.length) robustLabels.push({ need: n.need, label: n.label, to: PRIORITY_ORDER[j], change: `${n.label} set to ${PRIORITY_LABEL[PRIORITY_ORDER[j]]}` });
  }
  checks.push(`derived priority tests: ${robustLabels.length} (API says tested ${rec.robustness.tested}, held ${rec.robustness.held})`);

  return { trio, rec, scales, needs: needsMeta, pooled, byId, trioRank, leaders, trails, leads, directedN, measures, robustLabels, a0, a1, a2, sites, checks, window: { start: trio.start_utc, end: trio.end_utc, n: trio.sample_count } };
}

/** Year timeline of a demo-trio site -> per-UTC-day lit fractions for the Sun and Earth, and the longest runs with dates. */
export async function loadYear(key) {
  const tl = await loadTimeline(key, "year");
  const days = 365;
  const sun = new Float32Array(days), earth = new Float32Array(days), cnt = new Float32Array(days);
  const sunOn = (i) => tl.sun.vis[i] > 0;
  const earthOn = (i) => tl.earth.los[i] === "clear";
  for (let i = 0; i < tl.n; i++) {
    const d = Math.min(days - 1, Math.floor((tl.t[i] - tl.startMs) / DAY));
    cnt[d]++;
    if (sunOn(i)) sun[d]++;
    if (earthOn(i)) earth[d]++;
  }
  for (let d = 0; d < days; d++) { sun[d] /= cnt[d]; earth[d] /= cnt[d]; }
  const dark = longest(runsOf(tl, (i) => !sunOn(i)));
  const outage = longest(runsOf(tl, (i) => !earthOn(i)));
  const dayOf = (ms) => (ms - tl.startMs) / DAY;
  return { key, tl, sun, earth, dark: { ...dark, d0: dayOf(dark.startMs), d1: dayOf(dark.endMs), days: (dark.endMs - dark.startMs) / DAY }, outage: { ...outage, d0: dayOf(outage.startMs), d1: dayOf(outage.endMs), days: (outage.endMs - outage.startMs) / DAY }, startMs: tl.startMs };
}
export const SITE_KEY = { "6f10133c-c805-5f9a-bca5-2bbd2058efff": "shackleton", "077362d8-ff32-5440-b9e4-8358e4f411f0": "malapert", "91d5b1cd-a013-5587-a197-97254c02e844": "connecting-ridge" };
export const dmy = (ms) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

// ───────────────────────── shared copy + helpers (used by BOTH 2d.html and 3d.html so the pictures carry identical numbers) ─────────────────────────
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const CONF = { clear: "Clear lead", moderate: "Moderate lead", narrow: "Narrow lead", tie: "Tie", only_option: "Only option", none: "No pick" };
export const days = (s) => `${(s / 86400).toFixed(1)} d`;
export const pctS = (f) => `${(f * 100).toFixed(1)} %`;
export const colOf = (D, key) => D.trio.columns.find((c) => c.key === key);
export const cellText = (D, p, key) => formatCell(key, p.cells[key], colOf(D, key).unit);
export const leaderOf = (D, key) => D.byId.get(D.leaders.get(key).site_ids[0]);
export const fmtD = (v) => `${v >= 0 ? "+" : MINUS}${Math.abs(v).toFixed(1)}`;

/** The story told by the headline (who wins, who is smoothest, who goes darkest) - all picked from the data, never hard-coded. */
export function story(D) {
  const rec = D.rec, win = D.byId.get(rec.site_id), runner = D.byId.get(rec.runner_up_site_id);
  const smooth = leaderOf(D, "roughness_rms_m");
  const darkest = D.trioRank.reduce((a, b) => (b.values.sun_longest_hidden_s > a.values.sun_longest_hidden_s ? b : a));
  const winLeadsDark = D.leaders.get("sun_longest_hidden_s").site_ids.includes(win.id);
  return { rec, win, runner, smooth, darkest, winLeadsDark, margin: rec.margin * 100 };
}

/** "What it gives up": [{html, other (site id of the better site, if any)}] - the live app's trade-offs, computed from the compare data. */
export function givesUp(D) {
  const { win } = story(D), out = [];
  D.needs.forEach((n) => {
    const top = D.trioRank.filter((p) => p.id !== win.id).reduce((a, b) => (b.needScores[n.need] > a.needScores[n.need] ? b : a));
    if (top.needScores[n.need] > win.needScores[n.need]) out.push({ need: n.need, other: top.id, html: `<b>${esc(n.label)}</b> <span class="mono">${f1(win.needScores[n.need] * 100)}</span> vs <span class="mono">${f1(top.needScores[n.need] * 100)}</span> at ${esc(top.name)}` });
  });
  D.trails.get(win.id).forEach((k) => { const lead = leaderOf(D, k); out.push({ key: k, other: lead.id, html: `<b>${esc(MEASURE_COPY[k].plain)}</b> is the worst of the ${D.trioRank.length}: <span class="mono">${cellText(D, win, k).text}</span> (best: ${esc(lead.name)}, <span class="mono">${cellText(D, lead, k).text}</span>)` }); });
  D.leaders.forEach((l, k) => {
    if (l.site_ids.includes(win.id) || D.trails.get(win.id).has(k) || k === "roughness_rms_m") return;
    const lead = D.byId.get(l.site_ids[0]), a = cellText(D, win, k), b = cellText(D, lead, k);
    out.push({ key: k, other: lead.id, html: `<b>${esc(MEASURE_COPY[k].plain)}</b>: <span class="mono">${a.text}</span> vs <span class="mono">${b.text}</span> at ${esc(lead.name)}${a.censored && b.censored ? ", both lower bounds" : ""}` });
  });
  return out;
}

/** "Does the pick hold?": the live API's robustness numbers + the six derived test labels (which priority moved to which step) + a contrast batch if one flips. */
export function holds(D) {
  const R = D.rec.robustness, flipSet = new Set(R.flips.map((f) => f.change));
  const tests = D.robustLabels.map((t) => ({ ...t, flips: flipSet.has(t.change), word: t.to === "high" ? "critical" : t.to === "low" ? "nice to have" : t.to }));
  const shaky = [D.a0, D.a1, D.a2].map((a) => a.summary.recommendation).find((r) => r.robustness.flips.length > 0) ?? null;
  return { held: R.held, tested: R.tested, statement: R.statement, tests, shaky: shaky ? { site: D.byId.get(shaky.site_id), held: shaky.robustness.held, tested: shaky.robustness.tested, flips: shaky.robustness.flips } : null };
}
