// units/sky/sky-lib.js — data analysis, geometry, SVG helpers and a collision-free label placer for the "sky" unit (2D, 3D, phone).
// Everything here is computed from the REAL timeline JSON (via /shared/data.js). Nothing is typed in by hand.
import { loadTimeline, fmtDate, DAY } from "/shared/data.js";

export const WINSAMPLES = { "30d": 720, "90d": 2160, year: 8760 };        // hourly steps in each preset window (samples = steps + 1)
export const D2R = Math.PI / 180;
export const SITE_LABEL = { shackleton: "Peak near Shackleton", malapert: "Malapert massif", "connecting-ridge": "Connecting ridge" };
export const SITE_NOUN = { shackleton: "peak", malapert: "massif", "connecting-ridge": "ridge" };
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const hh = (ms) => String(new Date(ms).getUTCHours()).padStart(2, "0");
export const fmtD = (ms) => fmtDate(ms).replace("Sept", "Sep");                                   // "23 Apr"
export const fmtDT = (ms) => `${fmtD(ms)} ${hh(ms)}:00`;                // "23 Apr 08:00"
export const fmtDTU = (ms) => `${fmtDT(ms)} UTC`;
export const fmtDur = (h) => (h >= 48 ? `${(h / 24).toFixed(1)} days` : `${Math.round(h)} h`);
export const sgn = (v, d = 1) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(d)}°`;
export const absdeg = (v, d = 1) => `${Math.abs(v).toFixed(d)}°`;
export const pctF = (f, d = 1) => `${(f * 100).toFixed(d)} %`;
export const compass16 = (az) => ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
export const compass8 = (az) => ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round((((az % 360) + 360) % 360) / 45) % 8];
export const fx = (v) => (Math.round(v * 10) / 10).toString();
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
let UID = 0; export const uid = (p) => `${p}${++UID}`;

// ---------------------------------------------------------------- design tokens (read at runtime: no raw hex in this unit)
export const C = {};
export function initTokens() {
  const cs = getComputedStyle(document.documentElement);
  for (const k of ["sun", "earth", "horizon", "terrain-fill", "plate", "panel", "panel-raised", "fg", "fg-hot", "fg-press", "muted", "line", "line-strong", "control-line", "ok", "critical", "caution"]) C[k] = cs.getPropertyValue("--" + k).trim();
  return C;
}
export const mix = (a, pct, b = "transparent") => `color-mix(in srgb, ${a} ${pct}%, ${b})`;
export const chip = (kind, txt) => `<span class="ev ev-${kind}">${txt}</span>`;
export const CALC = chip("calculation", "CALC"), MODEL = chip("model", "MODEL"), DERIVED = chip("derived_product", "DERIVED");

// ---------------------------------------------------------------- text measuring + collision-free label placement
export const FONT = {
  t11: '400 11px "IBM Plex Mono"', m11: '500 11px "IBM Plex Mono"', m12: '500 12px "IBM Plex Mono"',
  t12: '500 12px "IBM Plex Sans"', t13: '600 13px "IBM Plex Sans"', t14: '600 14px "IBM Plex Sans"', m13: '500 13px "IBM Plex Mono"',
};
const LH = { t11: 14, m11: 14, m12: 15, m13: 16, t12: 15, t13: 16, t14: 17 };
let _ctx;
export function measure(text, font) { _ctx ??= document.createElement("canvas").getContext("2d"); _ctx.font = font; return _ctx.measureText(text).width; }
/** A multi-line label spec: lines = [{t, cls}] (cls in FONT). Computes width/height for the placer. */
export function mkLabel(spec) {
  const lines = spec.lines.map((l) => ({ ...l, w: measure(l.t, FONT[l.cls]), lh: LH[l.cls] }));
  const w = Math.max(...lines.map((l) => l.w)), h = lines.reduce((a, l) => a + l.lh, 0);
  return { prio: 5, ...spec, lines, w, h, asc: lines[0].lh - 3 };
}
/** Greedy placement: items = [mkLabel(...)+{cands:[{x,y,anchor}]}]; obstacles/bounds are {x0,y0,x1,y1}. y is the first baseline. Returns [{it, c, box}] (items that fit nowhere get .dropped). */
export function layoutLabels(items, obstacles = [], bounds = null, gap = 2) {
  const placed = [], boxes = obstacles.map((b) => ({ ...b }));
  const hit = (a, b) => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.y0 < b.y1 + gap && a.y1 > b.y0 - gap;
  for (const it of [...items].sort((a, b) => a.prio - b.prio)) {
    let ok = null;
    for (const c of it.cands) {
      const x0 = c.anchor === "end" ? c.x - it.w : c.anchor === "middle" ? c.x - it.w / 2 : c.x;
      const box = { x0, x1: x0 + it.w, y0: c.y - it.asc, y1: c.y - it.asc + it.h };
      if (bounds && (box.x0 < bounds.x0 || box.x1 > bounds.x1 || box.y0 < bounds.y0 || box.y1 > bounds.y1)) continue;
      if (boxes.some((b) => hit(box, b))) continue;
      ok = { it, c, box }; break;
    }
    if (ok) { boxes.push(ok.box); placed.push(ok); } else { it.dropped = true; console.log("[sky] label dropped:", it.id); }
  }
  return placed;
}
/** SVG <text> for a placed label (halo class optional). */
export function labelSVG(p, { halo = "halo", fill = null } = {}) {
  const { it, c } = p;
  let y = c.y, s = "";
  for (const l of it.lines) {
    s += `<text x="${fx(c.x)}" y="${fx(y)}" text-anchor="${c.anchor}" class="${l.cls} ${l.halo ?? halo}" fill="${l.fill ?? fill ?? it.fill ?? "currentColor"}">${l.html ?? esc(l.t)}</text>`;
    y += l.lh;
  }
  return s;
}

// ---------------------------------------------------------------- SVG building blocks
/** a disc as an SVG group at (cx,cy) radius r: outline + the visible part (top segment) filled; vis in 0..1 */
export function dotSVG(cx, cy, vis, color, hatchId, r = 5.4) {
  const s = chordForVisible(vis), w = r * Math.sqrt(Math.max(0, 1 - s * s));
  let fill = "";
  if (vis >= 0.995) fill = `<circle r="${r}" fill="${color}"/>`;
  else if (vis > 0.004) fill = `<path d="M${fx(-w)},${fx(-s * r)}A${r},${r} 0 ${s < 0 ? 1 : 0} 1 ${fx(w)},${fx(-s * r)}Z" fill="${color}"/>`;
  const hid = vis < 0.995 ? `<circle r="${r - 0.6}" fill="url(#${hatchId})" opacity="${vis < 0.004 ? 1 : 0.0}"/>` : "";
  return `<g transform="translate(${fx(cx)},${fx(cy)})"><circle r="${r + 1.4}" fill="${C.plate}" opacity="0.85"/><circle r="${r}" fill="${C.plate}"/>${hid}${fill}<circle r="${r}" fill="none" stroke="${color}" stroke-width="1.3" ${vis < 0.004 ? 'stroke-dasharray="2.4 2"' : ""}/></g>`;
}
export const hatchDefs = (id, color, w = 5.5, sw = 1.35, op = 0.9) => `<pattern id="${id}" width="${w}" height="${w}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${w}" stroke="${color}" stroke-width="${sw}" opacity="${op}"/></pattern>`;

// ---------------------------------------------------------------- geometry
/** Skyline elevation (deg) at an azimuth (deg), linear between the 0.25° mask samples, wrapping at 360°. */
export function skylineAt(H, az) {
  const n = H.el.length, step = 360 / n;
  const f = ((((az % 360) + 360) % 360) / step);
  const i0 = Math.floor(f) % n, fr = f - Math.floor(f);
  return H.el[i0] * (1 - fr) + H.el[(i0 + 1) % n] * fr;
}
/** Fraction of a disc (centre az/el, radius r, all degrees) above the skyline, by sampling the disc area. Used only to CROSS-CHECK the API value. */
export function geomVisibleFraction(H, az, el, r, N = 60) {
  let tot = 0, vis = 0;
  const c = Math.cos(el * D2R);
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    const u = ((a + 0.5) / N * 2 - 1) * r, v = ((b + 0.5) / N * 2 - 1) * r;
    if (u * u + v * v > r * r) continue;
    tot++;
    if (el + v > skylineAt(H, az + u / c)) vis++;
  }
  return vis / tot;
}
/** s in [-1,1]: height (in disc radii, above the centre) of the horizontal chord that leaves `f` of the disc area ABOVE it. */
export function chordForVisible(f) {
  if (f <= 0) return 1;
  if (f >= 1) return -1;
  let lo = -1, hi = 1;
  const frac = (s) => (Math.acos(s) - s * Math.sqrt(1 - s * s)) / Math.PI;
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (frac(m) > f) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** Maximal runs of consecutive samples in [i0,i1] (inclusive) where test(i) is true -> [{a, b (inclusive), n}]. */
export function runs(i0, i1, test) {
  const out = [];
  let a = -1;
  for (let i = i0; i <= i1; i++) {
    const on = test(i);
    if (on && a < 0) a = i;
    if ((!on || i === i1) && a >= 0) { const b = on ? i : i - 1; out.push({ a, b, n: b - a + 1 }); a = -1; }
  }
  return out;
}
/** Split sample indices [a,b] into polyline pieces at azimuth wrap-around (|Δaz| > 180°) and (optionally) at changes of class(i). Consecutive pieces share their boundary sample. */
export function pieces(B, a, b, classOf = null) {
  const out = [];
  let cur = null;
  for (let i = a; i <= b; i++) {
    const k = classOf ? classOf(i) : 0;
    if (cur && (Math.abs(B.az[i] - B.az[i - 1]) > 180)) { out.push(cur); cur = null; }
    if (cur && k !== cur.k) { out.push(cur); cur = { k, idx: [i - 1] }; }
    if (!cur) cur = { k, idx: [] };
    cur.idx.push(i);
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * Load a site and derive every number the sky pictures print.
 * siteKey: shackleton | malapert | connecting-ridge;  win: 30d | 90d | year;  cursorIso: UTC ISO string of the time cursor.
 * opt.trailBeforeH / opt.trailDays: the bright "trail" window (default: starts 48 h before the cursor, lasts 30 days).
 */
export async function loadSky(siteKey, win = "year", cursorIso = null, opt = {}) {
  const tl = await loadTimeline(siteKey, "year");                 // all windows are sub-ranges of the hourly year file
  const tlw = win === "year" ? tl : await loadTimeline(siteKey, win);   // the API's own summary numbers for the chosen window
  const i0 = 0, i1 = Math.min(tl.n - 1, WINSAMPLES[win]);
  const S = tl.sun, E = tl.earth, H = tl.horizon, step = tl.stepMs;
  const out = { siteKey, win, tl, tlw, S, E, H, i0, i1, step };

  // ---- self-check: the window file really is the same hourly series as the year file's prefix
  let maxDiff = 0;
  for (let i = 0; i <= i1 && i < tlw.n; i += 7) maxDiff = Math.max(maxDiff, Math.abs(tlw.sun.el[i] - S.el[i]), Math.abs(tlw.earth.el[i] - E.el[i]));
  out.windowFileMaxDiffDeg = maxDiff;

  // ---- Sun: reach, lap period, passes, dark spells
  let sunMax = -99, sunMin = 99, iMax = i0;
  for (let i = i0; i <= i1; i++) { if (S.el[i] > sunMax) { sunMax = S.el[i]; iMax = i; } if (S.el[i] < sunMin) sunMin = S.el[i]; }
  out.sunMaxEl = sunMax; out.sunMinEl = sunMin; out.sunMaxAt = tl.t[iMax];
  let unwrapped = 0;
  for (let i = i0 + 1; i <= i1; i++) { let d = S.az[i] - S.az[i - 1]; if (d > 180) d -= 360; if (d < -180) d += 360; unwrapped += d; }
  const days = (tl.t[i1] - tl.t[i0]) / DAY;
  out.sunAzRateDegPerDay = unwrapped / days;                      // negative: azimuth falls (right to left on the chart)
  out.lapDays = 360 / Math.abs(out.sunAzRateDegPerDay);
  out.laps = Math.abs(unwrapped) / 360;
  const passes = []; let pa = i0;
  for (let i = i0 + 1; i <= i1; i++) if (Math.abs(S.az[i] - S.az[i - 1]) > 180) { passes.push({ a: pa, b: i - 1 }); pa = i; }
  passes.push({ a: pa, b: i1 });
  passes.forEach((p, k) => { p.k = k; p.n = p.b - p.a + 1; p.startMs = tl.t[p.a]; p.endMs = tl.t[p.b]; p.startsAtWrap = k > 0; p.full = k > 0 && k < passes.length - 1; });
  out.passes = passes;
  out.sunDark = runs(i0, i1, (i) => !(S.vis[i] > 0));
  out.longestSunDark = out.sunDark.reduce((a, b) => (!a || b.n > a.n ? b : a), null);
  out.sunPartial = runs(i0, i1, (i) => S.vis[i] > 0 && S.vis[i] < 1);
  out.earthDark = runs(i0, i1, (i) => !(E.vis[i] > 0));
  out.longestEarthDark = out.earthDark.reduce((a, b) => (!a || b.n > a.n ? b : a), null);
  out.earthLit = runs(i0, i1, (i) => E.vis[i] > 0);
  out.longestEarthLit = out.earthLit.reduce((a, b) => (!a || b.n > a.n ? b : a), null);
  let eMax = -99, eMin = 99, eAzMin = 999, eAzMax = -1;
  for (let i = i0; i <= i1; i++) { eMax = Math.max(eMax, E.el[i]); eMin = Math.min(eMin, E.el[i]); eAzMin = Math.min(eAzMin, E.az[i]); eAzMax = Math.max(eAzMax, E.az[i]); }
  out.earthMaxEl = eMax; out.earthMinEl = eMin; out.earthAzMin = eAzMin; out.earthAzMax = eAzMax; out.earthAzSpan = eAzMax - eAzMin;

  // ---- Earth three-way line of sight + joint states over the window
  const cnt = { clear: 0, terrain_obstructed: 0, below_geometric_horizon: 0 };
  let both = 0, neither = 0, nW = 0;
  for (let i = i0; i <= i1; i++) {
    nW++;
    if (E.los) cnt[E.los[i]] = (cnt[E.los[i]] || 0) + 1;
    const s = S.vis[i] > 0, e = E.vis[i] > 0;
    if (s && e) both++; if (!s && !e) neither++;
  }
  out.losSplit = { clear: cnt.clear / nW, blocked: cnt.terrain_obstructed / nW, below: cnt.below_geometric_horizon / nW };
  out.bothFrac = both / nW; out.neitherFrac = neither / nW;
  out.earthFullFrac = out.earthLit.length ? (() => { let k = 0; for (let i = i0; i <= i1; i++) if (E.vis[i] >= 0.999) k++; return k / nW; })() : 0;

  // ---- API summaries of the chosen window (terrain horizon vs "no hills" 0°)
  out.sunSum = tlw.sun.summary.terrain; out.sunFlat = tlw.sun.summary.flat;
  out.earthSum = tlw.earth.summary.terrain; out.earthFlat = tlw.earth.summary.flat;

  // ---- skyline facts
  let hiI = 0, loI = 0, above0 = 0;
  for (let k = 0; k < H.el.length; k++) { if (H.el[k] > H.el[hiI]) hiI = k; if (H.el[k] < H.el[loI]) loI = k; if (H.el[k] > 0) above0++; }
  const hs = 360 / H.el.length;
  out.skyHigh = { az: hiI * hs, el: H.el[hiI] }; out.skyLow = { az: loI * hs, el: H.el[loI] };
  out.skyAbove0Frac = above0 / H.el.length;
  out.truncatedCount = H.truncated.filter(Boolean).length;

  // ---- cursor + trail window
  const cMs = cursorIso ? Date.parse(cursorIso) : tl.t[i0];
  const ci = Math.max(i0, Math.min(i1, Math.round((cMs - tl.t[0]) / step)));
  out.ci = ci; out.cursorMs = tl.t[ci];
  out.ta = Math.max(i0, ci - (opt.trailBeforeH ?? 48)); out.tb = Math.min(i1, out.ta + (opt.trailDays ?? 30) * 24);
  const at = (B, i) => ({ az: B.az[i], el: B.el[i], r: B.r[i], vis: B.vis[i], flat: B.flat[i], hEl: B.hEl[i] });
  out.sunNow = at(S, ci); out.earthNow = at(E, ci); out.earthNow.los = E.los ? E.los[ci] : null;
  out.sunNow.geomVis = geomVisibleFraction(H, out.sunNow.az, out.sunNow.el, out.sunNow.r);
  out.earthNow.geomVis = geomVisibleFraction(H, out.earthNow.az, out.earthNow.el, out.earthNow.r);
  const nextWhere = (test) => { for (let i = ci + 1; i <= i1; i++) if (test(i)) return i; return -1; };
  out.sunNextHidden = nextWhere((i) => !(S.vis[i] > 0));
  out.sunNextVisible = nextWhere((i) => S.vis[i] > 0);
  out.earthNextVisible = nextWhere((i) => E.vis[i] > 0);
  out.earthNextHidden = nextWhere((i) => !(E.vis[i] > 0));
  // the spell (dark run) that contains the cursor, if any
  out.sunSpellNow = out.sunDark.find((r) => r.a <= ci && ci <= r.b) ?? null;
  out.earthSpellNow = out.earthDark.find((r) => r.a <= ci && ci <= r.b) ?? null;
  // Earth extremes inside the trail window
  let top = out.ta, bot = out.ta;
  for (let i = out.ta; i <= out.tb; i++) { if (E.el[i] > E.el[top]) top = i; if (E.el[i] < E.el[bot]) bot = i; }
  out.earthTrailTop = top; out.earthTrailBot = bot;
  return out;
}
