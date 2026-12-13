// units/data/facts.js - every number on the "data" pictures is computed here from the REAL saved API responses (/data/*.json) and the saved raw LDEM file.
// Nothing is hard-coded except labels/wording. Used by 2d.js and 3d.js.
import { getJSON, loadSites, loadTimeline, runsOf, longest, fmtDate, DAY } from "/shared/data.js";
import { latLonToMap, R, RAD } from "/shared/geo.js";

export const mb = (b) => (b === null || b === undefined ? "size unknown" : b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`);
export const stub = (sha) => (sha ? sha.slice(0, 8) + "…" : null);
export const nf = (n) => n.toLocaleString("en-GB");
export const pc = (f, d = 1) => `${(f * 100).toFixed(d)} %`;

/** short, plain names for the four registry datasets (title text of the live page is kept in .title) */
const SHORT = {
  "lola-ldem-75s-240m": { name: "LOLA polar DEM", nick: "LDEM 240 m" },
  "naif-generic-kernels-lunar": { name: "NAIF SPICE kernels", nick: "SPICE kernels" },
  "nasa-svs-cgi-moon-kit": { name: "NASA SVS Moon colour map", nick: "SVS colour map" },
  "pgda-lola-20mpp-80s": { name: "PGDA LOLA polar DEM", nick: "PGDA 20 m" },
};

/** SHA-256 of a saved file, computed in the page (Web Crypto). Returns {hex, bytes} or null when Web Crypto is unavailable. */
export async function sha256Of(url) {
  if (!globalThis.crypto?.subtle) return null;
  const buf = await (await fetch(url)).arrayBuffer();
  const dig = await crypto.subtle.digest("SHA-256", buf);
  return { hex: [...new Uint8Array(dig)].map((b) => b.toString(16).padStart(2, "0")).join(""), bytes: buf.byteLength, buf };
}

export async function loadFacts({ withHash = true } = {}) {
  const [reg, health, texMan, wideMeta, sitesRaw] = await Promise.all([getJSON("datasets.json"), getJSON("health.json"), getJSON("tex/manifest.json"), getJSON("ldem-wide-480m.json"), getJSON("sites.json")]);
  const sites = await loadSites();
  const F = { reg, health, texMan, wideMeta, sites };

  // ---------- registry ----------
  F.datasets = reg.datasets.map((d) => {
    const files = d.files.map((f) => ({ ...f, stub: stub(f.sha256) }));
    const main = files.find((f) => f.role === "data" || f.role === "visual" || f.name.endsWith(".bsp")) ?? files[0];
    const m = (re, s) => (s.match(re) ?? [])[1];
    const label = d.notes.join(" ");
    return {
      ...d, ...SHORT[d.id], files, main, nFiles: files.length, bytesLocal: d.local.bytes_on_disk,
      bytesRemote: files.filter((f) => !f.present).reduce((a, f) => a + f.size_bytes, 0),
      nHashed: files.filter((f) => f.sha256).length,
      res_m: Number(m(/(\d+) m\/pixel/, d.title)) || null,
      cover: (d.title.match(/(\d+)°S–(\d+)°S/) ?? []).slice(1, 3).map(Number),
      samples: Number(m(/(\d+) × \d+ samples/, label)) || null,
      dnScale: Number(m(/scaling ([\d.]+) m per DN/, label)) || null,
    };
  });
  F.byId = Object.fromEntries(F.datasets.map((d) => [d.id, d]));
  F.nDatasets = F.datasets.length;
  F.files = F.datasets.flatMap((d) => d.files.map((f) => ({ ...f, dataset: d.id })));
  F.nFiles = F.files.length;
  F.nHashed = F.files.filter((f) => f.sha256).length;
  F.bytesStored = F.datasets.reduce((a, d) => a + d.bytesLocal, 0);
  F.bytesRemote = F.datasets.reduce((a, d) => a + d.bytesRemote, 0);
  F.kinds = {};
  for (const d of F.datasets) F.kinds[d.evidence_kind] = (F.kinds[d.evidence_kind] ?? 0) + 1;

  // ---------- the 27-site comparison (compare-all-0..2): tag census ----------
  F.cmp = { cells: 0, kinds: {}, empty: 0, ranked: 0, assumptionLines: 0, columns: 0, rows: [], rec: [] };
  for (const i of [0, 1, 2]) {
    const c = await getJSON(`compare-all-${i}.json`);
    F.cmp.columns = c.columns.length;
    for (const row of c.rows) {
      F.cmp.rows.push(row);
      for (const cell of Object.values(row.cells)) {
        F.cmp.cells++;
        const k = cell.evidence?.kind ?? "none";
        F.cmp.kinds[k] = (F.cmp.kinds[k] ?? 0) + 1;
        if (cell.value === null || cell.value === undefined) F.cmp.empty++;
      }
    }
    const rec = c.summary.recommendation;
    F.cmp.ranked += rec.ranking.length;
    F.cmp.assumptionLines = Math.max(F.cmp.assumptionLines, rec.evidence.assumptions.length);
    F.cmp.rec.push(rec);
    if (i === 0) F.cmp.common = c.assumptions;
  }
  F.cmp.nSites = F.cmp.rows.length;
  F.recDemo = F.cmp.rec[0]; // the demo-trio batch: 9 sites incl. the demo trio
  F.topScore = F.recDemo.ranking[0];

  // ---------- evidence blocks found in the saved responses (distinct statements) ----------
  const seen = new Map();
  const walk = (o, f) => {
    if (Array.isArray(o)) { if (o.length && typeof o[0] === "object") o.slice(0, 40).forEach((x) => walk(x, f)); return; }
    if (o && typeof o === "object") {
      if (o.kind && o.statement && ("sources" in o || "method" in o)) { const key = o.kind + "|" + o.statement; if (!seen.has(key)) seen.set(key, { kind: o.kind, file: f }); }
      for (const v of Object.values(o)) if (v && typeof v === "object") walk(v, f);
    }
  };
  const scene = await getJSON("scene-384.json");
  const sun = await getJSON("sun-year.json");
  const terr = {};
  for (const k of ["shackleton", "malapert", "connecting-ridge"]) terr[k] = await getJSON(`terrain-${k}.json`);
  const tlJson = await getJSON("timeline-shackleton-year.json");
  walk(scene.evidence, "scene-384.json"); walk(sitesRaw.coordinate_evidence, "sites.json");
  walk(sun.evidence, "sun-year.json"); Object.values(terr).forEach((t) => walk(t.evidence, "terrain-*.json"));
  walk(tlJson.horizon.evidence, "timeline"); walk(tlJson.sun.evidence, "timeline"); walk(tlJson.sun.geometry_evidence, "timeline"); walk(tlJson.earth.evidence, "timeline"); walk(tlJson.earth.geometry_evidence, "timeline");
  F.cmp.rows.length && walk(F.cmp.rows[0].cells, "compare-all");
  walk(F.recDemo.evidence, "compare-all");
  F.evidenceKinds = {};
  for (const v of seen.values()) F.evidenceKinds[v.kind] = (F.evidenceKinds[v.kind] ?? 0) + 1;
  F.siteEv = sitesRaw.coordinate_evidence; // string statement (kind derived_product by the API: see sites.json)
  F.scene = { n: scene.grid_size, spacing_m: scene.vertex_spacing_m, half_m: scene.half_extent_m, evidence: scene.evidence, hMin: scene.height_min_m, hMax: scene.height_max_m };
  F.sunEph = { n: sun.sample_count, step_s: sun.step_s, start: sun.start_utc, end: sun.end_utc, evidence: sun.evidence };
  F.terr = terr;
  F.dem = Object.fromEntries(Object.entries(terr).map(([k, t]) => [k, { ...t.dem, name: t.site.name }]));
  F.remoteBytes = F.datasets.find((d) => d.id === "pgda-lola-20mpp-80s").files[0].size_bytes;
  F.demBytesPct = Object.fromEntries(Object.entries(F.dem).map(([k, d]) => [k, (d.bytes_requested / F.remoteBytes) * 100]));

  // ---------- site geometry for the coverage map ----------
  const rho = (latDeg) => 2 * R * Math.tan(((90 + latDeg) * RAD) / 2);
  F.rho75 = rho(-75); F.rho80 = rho(-80);
  F.sceneHalf = scene.half_extent_m;
  F.siteR = sites.map((s) => ({ ...s, rho: Math.hypot(s.x, s.y) }));
  F.sitesInScene = F.siteR.filter((s) => Math.abs(s.x) <= F.sceneHalf && Math.abs(s.y) <= F.sceneHalf).length;
  F.sitesIn80 = F.siteR.filter((s) => s.rho <= F.rho80).length;
  F.sitesIn75 = F.siteR.filter((s) => s.rho <= F.rho75).length;
  F.farSite = F.siteR.reduce((a, b) => (b.rho > a.rho ? b : a));
  F.nearSite = F.siteR.reduce((a, b) => (b.rho < a.rho ? b : a));

  // ---------- the traced example: the app's DEFAULT site, Connecting ridge, 2027 ----------
  const KEY = "connecting-ridge";
  const tl = await loadTimeline(KEY, "year");
  F.tl = tl; F.key = KEY;
  const T = tl.sun.summary.terrain, E = tl.earth.summary.terrain;
  const steps = tl.n - 1; // 8,760 hourly intervals: sample i stands for the hour that starts at t[i]; the last sample is the end instant
  let sunHours = 0; // hours with ANY part of the Sun's disc above the terrain horizon, counted from the hourly series (not taken from the summary)
  for (let i = 0; i < steps; i++) if (tl.sun.vis[i] > 0) sunHours++;
  let earthClear = 0; for (let i = 0; i < tl.n; i++) if (tl.earth.los && tl.earth.los[i] === "clear") earthClear++;
  F.ex = {
    key: KEY, site: tl.site.name, n: tl.n, steps, sunHours, sunFrac: sunHours / steps,
    apiFrac: T.visible_time_fraction, matchesApi: Math.abs(sunHours / steps - T.visible_time_fraction) < 1e-9,
    meanDisc: T.mean_visible_disk_fraction, darkDays: T.longest_hidden_s / 86400,
    earthFrac: E.visible_time_fraction, earthOutDays: E.longest_hidden_s / 86400, earthClear,
    slope: terr[KEY].slope_at_site.slope_deg, slopeBaseline: terr[KEY].slope_at_site.baseline_m,
    horizonN: tl.horizon.az.length, horizonStepDeg: 360 / tl.horizon.az.length, rayKm: tl.horizon.maxRangeM / 1000,
    horizonMin: tl.horizon.minEl, horizonMax: tl.horizon.maxEl, surfaceH: tl.horizon.surfaceHeightM,
  };
  const dark = longest(runsOf(tl, (i) => !(tl.sun.vis[i] > 0)));
  F.ex.darkRun = dark ? { days: dark.n / 24, from: fmtDate(dark.startMs), to: fmtDate(dark.endMs), i0: dark.i0, i1: dark.i1, startMs: dark.startMs, endMs: dark.endMs } : null;
  const rk = F.recDemo.ranking.find((r) => r.name === tl.site.name);
  F.ex.score = rk ?? F.topScore; F.ex.rank = rk?.rank ?? null; F.ex.rankOf = F.recDemo.ranking.length;

  // ---------- saved raw LDEM file: size check + SHA-256 computed in this page ----------
  const ldem = F.byId["lola-ldem-75s-240m"].files.find((f) => f.name.endsWith(".IMG"));
  F.ldemFile = ldem;
  F.check = null;
  if (withHash) {
    const r = await sha256Of("/data/raw/ldem_75s_240m.img");
    if (r) F.check = { hex: r.hex, bytes: r.bytes, ok: r.hex === ldem.sha256, sizeOk: r.bytes === ldem.size_bytes, buf: r.buf };
  }
  return F;
}
