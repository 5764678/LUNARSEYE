// units/summary/charts.js — SVG / canvas chart builders of the summary panel (shared by 2d.html and 3d.html).
// All text is >= 12 px css. Labels are placed with measured widths so captions never collide with dots or run off the edge.
import { RAMPS } from "/shared/terrain.js";
import { MINUS, f1, days1, utcDay, compass16 } from "./panel-lib.js";

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
export const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
export const HUE = { sun: "var(--sun)", earth: "var(--earth)", horizon: "var(--horizon)", grey: "var(--fg-press)" };
export const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const DAY = 86_400_000;

let _cv;
/** Width in css px of a string in Plex Mono / Plex Sans (measured, so labels can be placed without collisions). */
export function textW(s, size = 12, { mono = true, weight = 400 } = {}) {
  _cv ??= document.createElement("canvas").getContext("2d");
  _cv.font = `${weight} ${size}px ${mono ? '"IBM Plex Mono"' : '"IBM Plex Sans"'}`;
  return _cv.measureText(s).width;
}
/** SVG text with an inline font (so the app's .mono 12 px rule cannot override the size). Min size 12. */
export const tx = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${o.anchor ?? "start"}" style="font:${o.weight ?? 400} ${Math.max(12, o.size ?? 12)}px ${o.mono === false ? "var(--font-sans)" : "var(--font-mono)"};fill:${o.fill ?? "var(--muted)"}${o.halo ? ";paint-order:stroke;stroke:#05070a;stroke-width:3.6px;stroke-linejoin:round" : ""}">${esc(s)}</text>`;
/** Clamp the left edge of a label of width tw centred on cx into [0, W]. */
export const clampLeft = (cx, tw, W) => Math.max(0, Math.min(W - tw, cx - tw / 2));
/** Greedy label rows: labels sharing a row never overlap (gap px). items [{x (centre), tw}] -> [{left,row}] in input order. */
export function laneRows(items, W, gap = 8, maxRows = 3) {
  const order = items.map((d, i) => ({ ...d, i })).sort((a, b) => a.x - b.x), rows = Array.from({ length: maxRows }, () => []), out = [];
  for (const d of order) {
    const left = clampLeft(d.x, d.tw, W);
    let done = false;
    for (let r = 0; r < maxRows && !done; r++) if (rows[r].every((s) => left >= s.right + gap || left + d.tw <= s.left - gap)) { rows[r].push({ left, right: left + d.tw }); out[d.i] = { left, row: r }; done = true; }
    if (!done) { const r = maxRows - 1, last = rows[r].reduce((a, s) => Math.max(a, s.right), 0), l2 = Math.min(W - d.tw, last + gap); rows[r].push({ left: l2, right: l2 + d.tw }); out[d.i] = { left: l2, row: r, forced: true }; }
  }
  return out;
}

/* ---------------------------------------------------------------- ring gauge (value arc + white tick for the flat-Moon value) */
export function ringSVG(f, flat, hue) {
  const S = 68, c = S / 2, r = 27, sw = 9, C = 2 * Math.PI * r;
  const a = (fr) => fr * 2 * Math.PI - Math.PI / 2, pt = (fr, rad) => [c + rad * Math.cos(a(fr)), c + rad * Math.sin(a(fr))];
  const [x1, y1] = pt(flat, r - sw / 2 - 2.5), [x2, y2] = pt(flat, r + sw / 2 + 2.5);
  return `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" role="img" aria-label="ring gauge ${(f * 100).toFixed(1)} percent, flat-Moon tick at ${(flat * 100).toFixed(1)} percent">
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" style="stroke:var(--line-strong)" stroke-width="${sw}"/>
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" style="stroke:${HUE[hue]}" stroke-width="${sw}" stroke-dasharray="${(f * C).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 ${c} ${c})"/>
    <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#05070a" stroke-width="5" stroke-linecap="round"/>
    <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#f4f7fa" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`;
}

/* ---------------------------------------------------------------- 27-site dot strip. This site = white-ringed dot. Labels live in reserved bands (never over dots). */
export const stripInfo = { dotH: 0 };
export function stripSVG({ w, values, id, domain, scale = "linear", ticks, hue, clipAt = null, label = null, note = null, median = null, minDotH = 0, minBandH = 0, noteLeft = null, noteIn = null, collapseClipped = false, rDot = 3.5 }) {
  const padL = 7, padR = 8, r = rDot, rMe = 6.4, step = 2 * r * 0.92;
  const x = (scale === "log" ? d3.scaleLog() : d3.scaleLinear()).domain(domain).range([padL, w - padR]).clamp(true);
  const dots = values.map((d) => ({ ...d, me: d.id === id, clipped: clipAt != null && d.v >= clipAt, px: x(d.v) })).sort((a, b) => (b.me - a.me) || a.px - b.px);
  const placed = [];
  for (const d of dots) {
    if (collapseClipped && d.clipped && !d.me) { d.y = -(r + 1.5); continue; }   // clipped sites share one hollow marker (the note carries the count)
    const rr = d.me ? rMe : r; let y = 0;
    for (let k = 0; k < 12; k++) { y = -(rr + 1.5 + k * step); if (placed.every((p) => Math.hypot(p.px - d.px, p.y - y) >= p.r + rr + 0.7)) break; }
    d.y = y; placed.push({ px: d.px, y, r: rr });
  }
  const top = Math.min(...dots.map((d) => d.y - (d.me ? rMe + 2 : r + 1)));
  stripInfo.dotH = -top;
  const bandH = Math.max(minBandH, (label ? 18 : 0) + (note || noteLeft ? 17 : 0)), base = bandH + Math.max(-top, minDotH) + 4, H = base + 22;
  let s = `<svg width="${w}" height="${H.toFixed(0)}" viewBox="0 0 ${w} ${H.toFixed(0)}" role="img" aria-label="dot strip of ${values.length} sites">`;
  if (median != null) { const mx = x(median); s += `<line x1="${mx.toFixed(1)}" x2="${mx.toFixed(1)}" y1="${(bandH + 1).toFixed(1)}" y2="${base}" style="stroke:var(--control-line)" stroke-dasharray="2 2.5"/>`; }
  s += `<line x1="${padL}" x2="${w - padR}" y1="${base}" y2="${base}" style="stroke:var(--control-line)"/>`;
  for (const t of ticks) {
    const px = x(t.v), tw = textW(t.label, 12), anchor = px - tw / 2 < 0 ? "start" : px + tw / 2 > w ? "end" : "middle";
    s += `<line x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${base}" y2="${base + 4}" style="stroke:var(--control-line)"/>` + tx(anchor === "start" ? Math.max(0, px - 3) : anchor === "end" ? Math.min(w, px + 3) : px, base + 17, t.label, { anchor });
  }
  const hi = HUE[hue];
  for (const d of dots) {
    if (d.me) continue;
    s += d.clipped ? `<circle cx="${d.px.toFixed(1)}" cy="${(base + d.y).toFixed(1)}" r="${r - 0.5}" fill="none" style="stroke:${hi}" stroke-width="1.5"/>`
      : `<circle cx="${d.px.toFixed(1)}" cy="${(base + d.y).toFixed(1)}" r="${r}" style="fill:${hi}" fill-opacity=".62"/>`;
  }
  const me = dots.find((d) => d.me), my = base + me.y;
  s += `<circle cx="${me.px.toFixed(1)}" cy="${my.toFixed(1)}" r="8.2" style="fill:var(--plate)"/><circle cx="${me.px.toFixed(1)}" cy="${my.toFixed(1)}" r="6.6" fill="#f4f7fa"/><circle cx="${me.px.toFixed(1)}" cy="${my.toFixed(1)}" r="4.2" style="fill:${hi}"/>`;
  if (label) { const tw = textW(label, 12.5, { weight: 600 }); s += tx(clampLeft(me.px, tw, w), 13, label, { size: 12.5, weight: 600, fill: "var(--fg)" }); }
  if (note) s += tx(w - 2, bandH - 4, note, { anchor: "end", fill: "var(--fg-press)", mono: false });
  if (noteIn) s += tx(w - 2, base - 28, noteIn, { anchor: "end", fill: "var(--fg-press)", mono: false });
  if (noteLeft) s += tx(padL - 3, bandH - 4, noteLeft, { fill: "var(--muted)", mono: false });
  return s + "</svg>";
}

/* ---------------------------------------------------------------- dumbbell: hollow ring = flat Moon, filled dot = with terrain, joined by a line */
export function dumbbellSVG({ w, flat, terr, domain, hue, bound = false, ticks = [], endLabels = ["0", ""] }) {
  const cy = 12, r = 5.6, H = 24, lw = textW(endLabels[0], 12) + 7, rw = textW(endLabels[1], 12) + 8;
  const padL = lw + 6, padR = rw + 4;
  const x = (v) => padL + ((Math.min(Math.max(v, domain[0]), domain[1]) - domain[0]) / (domain[1] - domain[0])) * (w - padL - padR);
  const col = HUE[hue], xe = w - padR;
  let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="flat Moon ${flat}, with terrain ${terr}">`;
  s += tx(0, cy + 4.5, endLabels[0], { fill: "var(--muted)" }) + tx(w, cy + 4.5, endLabels[1], { anchor: "end", fill: "var(--muted)" });
  s += `<line x1="${padL}" x2="${xe}" y1="${cy}" y2="${cy}" style="stroke:var(--line-strong)" stroke-width="3" stroke-linecap="round"/>`;
  for (const t of ticks) s += `<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${cy - 6}" y2="${cy + 6}" style="stroke:var(--control-line)" stroke-opacity=".55"/>`;
  const a = x(flat), b = x(terr), far = Math.max(a, b);
  if (bound) s += `<line x1="${far.toFixed(1)}" x2="${xe - 4}" y1="${cy}" y2="${cy}" style="stroke:var(--caution)" stroke-width="2" stroke-dasharray="4 3"/><path d="M${xe - 5},${cy - 5}L${xe + 4},${cy}L${xe - 5},${cy + 5}Z" style="fill:var(--caution)"/>`;
  s += `<line x1="${a.toFixed(1)}" x2="${b.toFixed(1)}" y1="${cy}" y2="${cy}" style="stroke:var(--fg-press)" stroke-width="2.4"/>`;
  s += `<circle cx="${a.toFixed(1)}" cy="${cy}" r="${r}" style="fill:var(--plate);stroke:${col}" stroke-width="2.2"/>`;
  s += `<circle cx="${b.toFixed(1)}" cy="${cy}" r="${r + 2.2}" style="fill:var(--plate)"/><circle cx="${b.toFixed(1)}" cy="${cy}" r="${r}" style="fill:${col}"/>`;
  return s + "</svg>";
}

/* ---------------------------------------------------------------- year barcode: one stripe per hour (gold / blue ramp), longest spell outlined */
export function paintBarcode(canvas, vis, n, ramp, w, h) {
  const dpr = window.devicePixelRatio || 1, Wd = Math.round(w * dpr), Hd = Math.round(h * dpr);
  canvas.width = Wd; canvas.height = Hd; canvas.style.width = w + "px"; canvas.style.height = h + "px";
  const ctx = canvas.getContext("2d"); ctx.fillStyle = "#020305"; ctx.fillRect(0, 0, Wd, Hd);
  for (let px = 0; px < Wd; px++) {
    const i0 = Math.floor((px / Wd) * n), i1 = Math.max(i0 + 1, Math.floor(((px + 1) / Wd) * n));
    let s = 0; for (let i = i0; i < i1 && i < n; i++) s += vis[i];
    const m = s / (i1 - i0);
    ctx.fillStyle = rgb(ramp(m > 0 ? 0.34 + 0.66 * m : 0)); ctx.fillRect(px, 0, 1, Hd);
  }
}
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
export function monthAxisSVG(w, t0, t1) {
  const x = (ms) => ((ms - t0) / (t1 - t0)) * w;
  let s = `<svg width="${w}" height="20" viewBox="0 0 ${w} 20" aria-hidden="true">`;
  for (let m = 0; m < 12; m++) {
    const a = Date.UTC(2027, m, 1), b = Date.UTC(2027, m + 1, 1);
    s += `<line x1="${x(a).toFixed(1)}" x2="${x(a).toFixed(1)}" y1="0" y2="4" style="stroke:var(--control-line)"/>` + tx((x(a) + x(b)) / 2, 15, MONTHS[m], { anchor: "middle" });
  }
  return s + `<line x1="${w - 0.5}" x2="${w - 0.5}" y1="0" y2="4" style="stroke:var(--control-line)"/></svg>`;
}
/** Outline of one run on a bar (bar occupies y = top..top+bh) + its label above and an optional right-hand legend. */
export function spellOverlaySVG(w, top, bh, t0, t1, run, text, legend) {
  const x = (ms) => ((ms - t0) / (t1 - t0)) * w;
  const xa = x(run.startMs), xb = Math.max(x(run.endMs), xa + 3), mid = (xa + xb) / 2;
  const tw = textW(text, 12.5, { weight: 600 });
  const lx = clampLeft(mid, tw, w);
  const showLegend = legend && lx + tw < w - textW(legend, 12, { mono: false }) - 12;
  const H = top + bh + 3;
  return `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" style="position:absolute;left:0;top:0;pointer-events:none" aria-hidden="true">
    <rect x="${(xa - 2.5).toFixed(1)}" y="${top - 2.5}" width="${(xb - xa + 5).toFixed(1)}" height="${bh + 5}" fill="none" stroke="#05070a" stroke-width="4.4"/>
    <rect x="${(xa - 2.5).toFixed(1)}" y="${top - 2.5}" width="${(xb - xa + 5).toFixed(1)}" height="${bh + 5}" fill="none" stroke="#f4f7fa" stroke-width="1.7"/>
    <line x1="${mid.toFixed(1)}" x2="${mid.toFixed(1)}" y1="${top - 8}" y2="${top - 2.5}" stroke="#f4f7fa" stroke-width="1.3"/>
    ${tx(lx, top - 11, text, { size: 12.5, fill: "#f4f7fa", weight: 600 })}
    ${showLegend ? tx(w, top - 11, legend, { anchor: "end", size: 12, mono: false, fill: "var(--muted)" }) : ""}
  </svg>`;
}

/* ---------------------------------------------------------------- slope: this site's footprint mean / p95 / max on a 0-10 deg bar, each tick labelled on its own row */
export function slopeBarSVG(w, f, axisMax = 10) {
  const padL = 8, padR = 10, h = 62, y0 = 30, bh = 10;
  const x = d3.scaleLinear().domain([0, axisMax]).range([padL, w - padR]).clamp(true);
  let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="footprint slope mean ${f.mean}, p95 ${f.p95}, max ${f.max} degrees">`;
  s += `<rect x="${x(0)}" y="${y0}" width="${x(axisMax) - x(0)}" height="${bh}" rx="2" style="fill:var(--line-strong)"/>`;
  s += `<rect x="${x(f.mean).toFixed(1)}" y="${y0}" width="${(x(f.max) - x(f.mean)).toFixed(1)}" height="${bh}" fill="#c3cbd6" opacity=".9"/>`;
  const lab = (v, text, row) => {
    const px = x(v), tw = textW(text, 12), lx = clampLeft(px, tw, w), yy = row === "up" ? 13 : y0 + bh + 17;
    return `<line x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${row === "up" ? 19 : y0 - 3}" y2="${row === "up" ? y0 + bh + 3 : y0 + bh + 6}" stroke="#f4f7fa" stroke-width="2"/>` + tx(lx, yy, text, { fill: "var(--fg-press)" });
  };
  s += lab(f.mean, `mean ${f1(f.mean)}°`, "up") + lab(f.max, `max ${f1(f.max)}°`, "up") + lab(f.p95, `p95 ${f1(f.p95)}°`, "down");
  for (const t of [0, axisMax]) s += tx(x(t), y0 + bh + 17, `${t}°`, { anchor: t === 0 ? "start" : "end" });
  return s + "</svg>";
}

/* ---------------------------------------------------------------- footprint map: slope of each 20 m DEM cell, native (map-plane) orientation */
export function footmapSVG(P, size) {
  const { dem, site } = P, N = 21, half = 10, cs = size / N;
  const c0 = Math.floor(dem.cx) - half, r0 = Math.floor(dem.cy) - half;
  const fp = new Set(dem.footprint(P.terr.footprint.radius_m).map(({ r, c }) => r * dem.n + c));
  let cells = "", ring = "";
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r = r0 + j, c = c0 + i, sl = dem.slope[r * dem.n + c];
    cells += `<rect x="${(i * cs).toFixed(2)}" y="${(j * cs).toFixed(2)}" width="${(cs + 0.35).toFixed(2)}" height="${(cs + 0.35).toFixed(2)}" fill="${rgb(RAMPS.grey(0.1 + 0.9 * Math.min(1, sl / 10)))}"/>`;
    if (fp.has(r * dem.n + c)) ring += `<rect x="${(i * cs + 0.5).toFixed(2)}" y="${(j * cs + 0.5).toFixed(2)}" width="${(cs - 1).toFixed(2)}" height="${(cs - 1).toFixed(2)}" fill="none" stroke="#f4f7fa" stroke-opacity=".6" stroke-width=".9"/>`;
  }
  const sx = (dem.cx - c0) * cs, sy = (dem.cy - r0) * cs, rr = (P.terr.footprint.radius_m / 20) * cs;
  const lon = site.lon * Math.PI / 180, nx = Math.sin(lon), ny = -Math.cos(lon);   // local north = away from the pole, in image coordinates (image y is flipped)
  const bx = 6, by = 6, bw = 52, bh = 52, ox = bx + 26, oy = by + 24, L = 10, bar = 5 * cs;
  const hx = ox + nx * L, hy = oy + ny * L, qx = ox - nx * L * 0.8, qy = oy - ny * L * 0.8, px = -ny, py = nx;
  const tri = `${(hx + nx * 4).toFixed(1)},${(hy + ny * 4).toFixed(1)} ${(hx - nx * 3 + px * 4.2).toFixed(1)},${(hy - ny * 3 + py * 4.2).toFixed(1)} ${(hx - nx * 3 - px * 4.2).toFixed(1)},${(hy - ny * 3 - py * 4.2).toFixed(1)}`;
  const nlx = Math.min(bx + bw - 9, Math.max(bx + 9, hx + nx * 15)), nly = Math.min(by + bh - 4, Math.max(by + 13, hy + ny * 15 + 4));
  const lx = sx + rr * 0.707, ly = sy + rr * 0.707;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="slope of each 20 m cell around the site, 50 m footprint ring">
    <g shape-rendering="crispEdges">${cells}${ring}</g>
    <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${rr.toFixed(1)}" fill="none" stroke="#05070a" stroke-width="3.6"/>
    <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${rr.toFixed(1)}" fill="none" stroke="#f4f7fa" stroke-width="1.6"/>
    <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.2" fill="#05070a"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2" fill="#f4f7fa"/>
    <line x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(lx + 10).toFixed(1)}" y2="${(ly + 12).toFixed(1)}" stroke="#f4f7fa" stroke-width="1"/>
    ${tx(Math.min(lx + 11, size - 38), Math.min(ly + 24, size - 28), "50 m", { size: 12, fill: "#f4f7fa", weight: 600, halo: true })}
    <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" style="fill:var(--hud)"/>
    <line x1="${qx.toFixed(1)}" y1="${qy.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#f4f7fa" stroke-width="2"/>
    <polygon points="${tri}" fill="#f4f7fa"/>
    ${tx(nlx, nly, "N", { size: 12, fill: "#f4f7fa", weight: 600, anchor: "middle" })}
    <rect x="5" y="${size - 23}" width="${(bar + 50).toFixed(1)}" height="18" rx="3" style="fill:var(--hud)"/>
    <line x1="9" y1="${size - 14}" x2="${(9 + bar).toFixed(1)}" y2="${size - 14}" stroke="#f4f7fa" stroke-width="2"/>
    <line x1="9" y1="${size - 18}" x2="9" y2="${size - 10}" stroke="#f4f7fa" stroke-width="1.4"/><line x1="${(9 + bar).toFixed(1)}" y1="${size - 18}" x2="${(9 + bar).toFixed(1)}" y2="${size - 10}" stroke="#f4f7fa" stroke-width="1.4"/>
    ${tx(9 + bar + 5, size - 9, "100 m", { size: 12, fill: "#f4f7fa" })}
  </svg>`;
}
export function rampLegendSVG(w) {
  const stops = Array.from({ length: 12 }, (_, i) => rgb(RAMPS.grey(0.1 + 0.9 * (i / 11))));
  return `<svg width="${w}" height="28" viewBox="0 0 ${w} 28" aria-hidden="true"><defs><linearGradient id="gr" x1="0" x2="1">${stops.map((c, i) => `<stop offset="${(i / 11).toFixed(3)}" stop-color="${c}"/>`).join("")}</linearGradient></defs>
    <rect x="0" y="2" width="${w}" height="8" rx="2" fill="url(#gr)"/>${tx(0, 25, "0°")}${tx(w, 25, "10°+", { anchor: "end" })}${tx(w / 2, 25, "slope", { anchor: "middle", mono: false })}</svg>`;
}

/* ---------------------------------------------------------------- the sky from the site: skyline + one dot per day of the Sun and Earth in 2027 (canvas dots, SVG labels) */
export const skyDots = [];
export function buildSky(host, P, w, { cursor = 0 } = {}) {
  const { tl, sky } = P, az = tl.horizon.az, el = tl.horizon.el;
  const sA0 = tl.sun.az[cursor], sE0 = tl.sun.el[cursor], eA0 = tl.earth.az[cursor], eE0 = tl.earth.el[cursor];
  const x0 = 40, x1 = w - 8, y0 = 48, plotH = 200, y1 = y0 + plotH, H = y1 + 26, dom = [-7.8, 9.6];
  const X = (a) => x0 + (a / 360) * (x1 - x0), Y = (e) => y1 - ((e - dom[0]) / (dom[1] - dom[0])) * plotH;
  const dpr = window.devicePixelRatio || 1, cv = document.createElement("canvas");
  cv.width = Math.round(w * dpr); cv.height = Math.round(H * dpr); cv.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${H}px`;
  const g = cv.getContext("2d"); g.scale(dpr, dpr);
  const sun = css("--sun"), earth = css("--earth"), hor = css("--horizon"), ground = css("--terrain-fill");
  g.fillStyle = "#020305"; g.fillRect(x0, y0, x1 - x0, plotH);
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, plotH); g.clip();
  g.beginPath(); g.moveTo(X(0), y1); for (let k = 0; k < az.length; k++) g.lineTo(X(az[k]), Y(el[k])); g.lineTo(X(360), Y(el[0])); g.lineTo(X(360), y1); g.closePath(); g.fillStyle = ground; g.fill();
  // hatch: sky a flat Moon would hide but this skyline reveals (skyline below 0 deg)
  const pat = document.createElement("canvas"); pat.width = pat.height = 8; const pg = pat.getContext("2d"); pg.strokeStyle = hor; pg.globalAlpha = .8; pg.lineWidth = 1.3; pg.beginPath(); pg.moveTo(-2, 10); pg.lineTo(10, -2); pg.moveTo(-2, 6); pg.lineTo(6, -2); pg.moveTo(2, 10); pg.lineTo(10, 2); pg.stroke();
  g.beginPath(); g.moveTo(X(0), Y(0)); for (let k = 0; k < az.length; k++) g.lineTo(X(az[k]), Y(Math.min(el[k], 0))); g.lineTo(X(360), Y(0)); g.closePath(); g.fillStyle = g.createPattern(pat, "repeat"); g.fill();
  g.strokeStyle = "rgba(102,113,128,.28)"; g.lineWidth = 1; for (const t of [-6, -3, 3, 6]) { g.beginPath(); g.moveTo(x0, Y(t)); g.lineTo(x1, Y(t)); g.stroke(); }
  // one dot per day (00:00 UTC): filled = body above the skyline (in view), hollow = hidden
  const dots = (b, col, r, rHid = r, aHid = 0.8) => {
    for (let i = 0; i < tl.n; i += 24) {
      const px = X(b.az[i]), py = Y(b.el[i]);
      if (b.vis[i] > 0) { g.beginPath(); g.arc(px, py, r, 0, 6.2832); g.fillStyle = col; g.fill(); }
      else { g.beginPath(); g.arc(px, py, rHid, 0, 6.2832); g.lineWidth = rHid < r ? 1.1 : 1.6; g.strokeStyle = col; g.globalAlpha = aHid; g.stroke(); g.globalAlpha = 1; }
    }
  };
  dots(tl.earth, earth, 2.1, 1.4, 0.45); dots(tl.sun, sun, 2.3);   // hidden Earth dots are small and faint so the ribbon below the skyline reads as "hidden"
  skyDots.length = 0; for (const [b, r] of [[tl.earth, 2.1], [tl.sun, 2.3]]) for (let i = 0; i < tl.n; i += 24) skyDots.push({ x: X(b.az[i]), y: Y(b.el[i]), r: r + 1 });
  skyDots.push({ x: X(sA0), y: Y(sE0), r: 9 }, { x: X(eA0), y: Y(eE0), r: 9 });
  g.beginPath(); for (let k = 0; k < az.length; k++) { const px = X(az[k]), py = Y(el[k]); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.lineWidth = 2.4; g.strokeStyle = hor; g.lineJoin = "round"; g.stroke();
  g.setLineDash([5, 4]); g.lineWidth = 1.2; g.strokeStyle = "rgba(230,234,239,.65)"; g.beginPath(); g.moveTo(x0, Y(0)); g.lineTo(x1, Y(0)); g.stroke(); g.setLineDash([]);
  const mark = (azv, elv, col, visible) => { const px = X(azv), py = Y(elv); g.beginPath(); g.arc(px, py, 8, 0, 6.2832); g.fillStyle = "#05070a"; g.fill(); g.beginPath(); g.arc(px, py, 6.4, 0, 6.2832); g.lineWidth = 2; g.strokeStyle = "#f4f7fa"; g.stroke(); g.beginPath(); g.arc(px, py, 3.6, 0, 6.2832); if (visible) { g.fillStyle = col; g.fill(); } else { g.lineWidth = 1.8; g.strokeStyle = col; g.stroke(); } };
  const sA = sA0, sE = sE0, eA = eA0, eE = eE0;
  mark(sA, sE, sun, tl.sun.vis[cursor] > 0); mark(eA, eE, earth, tl.earth.vis[cursor] > 0);
  for (const k of [sky.iMax, sky.iMin]) { g.beginPath(); g.arc(X(az[k]), Y(el[k]), 3.6, 0, 6.2832); g.fillStyle = "#05070a"; g.fill(); g.lineWidth = 1.6; g.strokeStyle = "#f4f7fa"; g.stroke(); }
  g.restore();
  g.strokeStyle = "rgba(102,113,128,.9)"; g.lineWidth = 1; g.strokeRect(x0 + .5, y0 + .5, x1 - x0 - 1, plotH - 1);

  // ---- SVG overlay: axes, direct labels, leader lines
  const sgn = (v, d = 2) => `${v < 0 ? MINUS : "+"}${Math.abs(v).toFixed(d)}°`;
  let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" style="position:absolute;left:0;top:0" role="img" aria-label="skyline from the site and one dot per day of the Sun and Earth in 2027">`;
  for (const t of [-6, -3, 0, 3, 6]) s += tx(x0 - 5, Y(t) + 4, `${t < 0 ? MINUS : t > 0 ? "+" : ""}${Math.abs(t)}°`, { anchor: "end" });
  for (const [a, l] of [[0, "N"], [90, "E"], [180, "S"], [270, "W"], [360, "N"]]) s += `<line x1="${X(a)}" x2="${X(a)}" y1="${y1}" y2="${y1 + 4}" style="stroke:var(--control-line)"/>` + tx(X(a), y1 + 18, `${l} ${a}°`, { anchor: a === 0 ? "start" : a === 360 ? "end" : "middle" });
  // top lane (outside the plot): the leftmost target takes the upper row; later labels start right of earlier leaders so no leader crosses a label
  const top = [
    { x: X(az[sky.iMax]), ty: Y(sky.maxEl), text: `highest ground ${sgn(sky.maxEl)} · ${compass16(sky.maxAz)} (${sky.maxAz.toFixed(1)}°)`, fill: "#f4f7fa" },
    { x: X(sA), ty: Y(sE), text: `Sun at the cursor ${sgn(sE, 1)} · ${tl.sun.vis[cursor] > 0 ? "in view" : "hidden"}`, fill: "var(--sun)" },
  ].sort((a, b) => a.x - b.x);
  top.forEach((d, i) => {
    d.w = textW(d.text, 12.5, { weight: 600, mono: false }); d.row = i;
    d.left = Math.min(w - d.w, i === 0 ? clampLeft(d.x, d.w, w) : Math.max(d.x - 10, top[i - 1].x + 8));
    const by = 16 + d.row * 18, ax = Math.min(Math.max(d.x, d.left + 4), d.left + d.w - 4);
    s += `<line x1="${d.x.toFixed(1)}" x2="${ax.toFixed(1)}" y1="${d.ty.toFixed(1)}" y2="${by + 4}" stroke="#f4f7fa" stroke-opacity=".8" stroke-width="1"/>` + tx(d.left, by, d.text, { size: 12.5, weight: 600, fill: d.fill, mono: false });
  });
  // Earth sector bracket above the Earth column + label to its right (shorter on narrow widths)
  const compact = w < 440, ea0 = Math.min(...tl.earth.az), ea1 = Math.max(...tl.earth.az), ey = Y(7.6);
  s += `<path d="M${X(ea0).toFixed(1)},${(ey + 5).toFixed(1)}V${ey.toFixed(1)}H${X(ea1).toFixed(1)}V${(ey + 5).toFixed(1)}" fill="none" style="stroke:var(--earth)" stroke-width="1.8"/>`
    + tx(X(ea1) + 9, ey + 4.5, compact ? `Earth: az ${Math.round(ea0)}–${Math.round(ea1)}°` : `Earth: always inside az ${Math.round(ea0)}–${Math.round(ea1)}°`, { fill: "var(--earth)", mono: false, size: 12.5, weight: 600, halo: true });
  // bottom zone: lowest ground (right, with leader) and the Earth marker label
  const lowTxt = compact ? `lowest ${sgn(sky.minEl)} · ${compass16(sky.minAz)}` : `lowest ground ${sgn(sky.minEl)} · ${compass16(sky.minAz)} (${sky.minAz.toFixed(1)}°)`;
  const lowW = textW(lowTxt, 12.5, { weight: 600, mono: false }), lx = x1 - 6 - lowW, lxp = X(az[sky.iMin]), lowY = compact ? y1 - 36 : y1 - 12;
  s += `<line x1="${lxp.toFixed(1)}" x2="${lxp.toFixed(1)}" y1="${(Y(sky.minEl) + 5).toFixed(1)}" y2="${(lowY - 14).toFixed(1)}" stroke="#f4f7fa" stroke-opacity=".8"/>` + tx(lx, lowY, lowTxt, { size: 12.5, weight: 600, fill: "#f4f7fa", halo: true, mono: false });
  const vis = tl.earth.vis[cursor] > 0 ? "in view" : "hidden";
  if (compact) s += tx(X(eA) + 13, Y(eE) + 4.5, `Earth ${sgn(eE, 1)} · ${vis}`, { size: 12.5, weight: 600, fill: "var(--earth)", halo: true, mono: false });
  else {
    const ex = X(eA) - 13;
    s += tx(ex, Y(eE) - 14, "Earth at the cursor", { anchor: "end", size: 12.5, weight: 600, fill: "var(--earth)", halo: true, mono: false });
    s += tx(ex, Y(eE) + 3, `${sgn(eE, 1)} · ${vis}`, { anchor: "end", size: 12.5, weight: 600, fill: "var(--earth)", halo: true, mono: false });
  }
  host.style.cssText = `position:relative;width:${w}px;height:${H}px`;
  host.innerHTML = ""; host.appendChild(cv); host.insertAdjacentHTML("beforeend", s + "</svg>");
  return { X, Y, H };
}

/* ---------------------------------------------------------------- tiny skyline of another demo site (same y scale for all) */
export function miniSkySVG(tl, w, h = 54) {
  const az = tl.horizon.az, el = tl.horizon.el, x = (a) => (a / 360) * w, dom = [-6, 5.8];
  const Y = (e) => h - 3 - ((e - dom[0]) / (dom[1] - dom[0])) * (h - 6);
  let line = ""; for (let k = 0; k < az.length; k++) line += `${k ? "L" : "M"}${x(az[k]).toFixed(1)},${Y(el[k]).toFixed(1)}`;
  const area = `${line}L${w},${h}L0,${h}Z`;
  let hatch = `M0,${Y(0).toFixed(1)}`; for (let k = 0; k < az.length; k++) hatch += `L${x(az[k]).toFixed(1)},${Y(Math.min(el[k], 0)).toFixed(1)}`; hatch += `L${w},${Y(0).toFixed(1)}Z`;
  const id = "hp" + Math.round(Math.random() * 1e6);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="skyline"><defs><pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" style="stroke:var(--horizon)" stroke-width="1.3" stroke-opacity=".8"/></pattern></defs>
    <rect width="${w}" height="${h}" style="fill:var(--plate)"/><path d="${area}" style="fill:var(--terrain-fill)"/><path d="${hatch}" fill="url(#${id})"/>
    <path d="${line}" fill="none" style="stroke:var(--horizon)" stroke-width="1.8" stroke-linejoin="round"/>
    <line x1="0" x2="${w}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="#e6eaef" stroke-opacity=".6" stroke-dasharray="4 3"/></svg>`;
}

/* ---------------------------------------------------------------- next-30-days windows */
export function windowsSVG(P, w) {
  const { tl30 } = P, t0 = tl30.startMs, t1 = tl30.endMs, padL = 50, padR = 6, rowH = 18;
  const x = d3.scaleLinear().domain([t0, t1]).range([padL, w - padR]);
  const H = 2 * rowH + 4 + 8 + 22;
  let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="Sun and Earth visible windows in the next 30 days">`;
  [["Sun", tl30.sun.summary.terrain.visible_windows, "var(--sun)"], ["Earth", tl30.earth.summary.terrain.visible_windows, "var(--earth)"]].forEach(([name, wins, col], k) => {
    const y0 = 2 + k * (rowH + 4);
    s += tx(0, y0 + 13.5, name, { mono: false, size: 13, fill: col, weight: 600 }) + `<rect x="${padL}" y="${y0}" width="${w - padL - padR}" height="${rowH}" rx="2" style="fill:var(--plate)"/>`;
    for (const win of wins) {
      const a = x(Math.max(t0, Date.parse(win.start_utc))), b = x(Math.min(t1, Date.parse(win.end_utc)));
      s += `<rect x="${a.toFixed(1)}" y="${y0}" width="${Math.max(1.5, b - a).toFixed(1)}" height="${rowH}" style="fill:${col}" fill-opacity=".92"/>`;
      const lab = days1(win.duration_s); if (b - a > textW(lab, 12, { weight: 600 }) + 10) s += tx((a + b) / 2, y0 + 13.5, lab, { anchor: "middle", fill: "#05070a", weight: 600 });
    }
  });
  const yAx = 2 * rowH + 8;
  s += `<line x1="${padL}" x2="${w - padR}" y1="${yAx}" y2="${yAx}" style="stroke:var(--control-line)"/>`;
  for (let d = 0; d <= 30; d += 5) { const ms = t0 + d * DAY, px = x(ms), lab = d === 0 ? utcDay(ms) : String(new Date(ms).getUTCDate()); s += `<line x1="${px}" x2="${px}" y1="${yAx}" y2="${yAx + 4}" style="stroke:var(--control-line)"/>` + tx(px, yAx + 17, lab, { anchor: d === 0 ? "start" : d === 30 ? "end" : "middle" }); }
  s += `<line x1="${padL}" x2="${padL}" y1="0" y2="${yAx}" stroke="#f4f7fa" stroke-width="1.6"/>`;
  return s + "</svg>";
}

/** Stacked 100 % bar with direct labels: segs [{v (0..1), fill, label, textFill, pattern}]. */
export function stackBarSVG(w, segs, h = 22, defs = "") {
  const capH = segs.some((g) => g.caption) ? 20 : 0;
  let s = `<svg width="${w}" height="${h + 2 + capH}" viewBox="0 0 ${w} ${h + 2 + capH}" role="img" aria-label="stacked bar">${defs ? `<defs>${defs}</defs>` : ""}`, a = 0;
  for (const g of segs) {
    const x = a * w, ww = g.v * w; a += g.v;
    s += `<rect x="${x.toFixed(1)}" y="1" width="${Math.max(0.5, ww - 1).toFixed(1)}" height="${h}" style="fill:${g.fill}" ${g.stroke ? `stroke="${g.stroke}"` : ""}/>`;
    if (g.pattern) s += `<rect x="${x.toFixed(1)}" y="1" width="${Math.max(0.5, ww - 1).toFixed(1)}" height="${h}" fill="url(#${g.pattern})"/>`;
    if (g.caption) { const cx = x + ww / 2, tw = textW(g.caption, 12, { weight: 600, mono: false }); s += `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${h + 2}" y2="${h + 7}" style="stroke:var(--fg-press)" stroke-width="1.4"/>` + tx(clampLeft(cx, tw, w), h + 19, g.caption, { weight: 600, mono: false, fill: "var(--fg-press)" }); }
    const tw = textW(g.label, 12, { weight: 600 });
    if (g.label && ww > tw + (g.halo ? -8 : 8)) s += tx(x + ww / 2, h / 2 + 5.5, g.label, { anchor: "middle", weight: 600, fill: g.textFill ?? "#05070a", halo: !!g.halo });
  }
  return s + "</svg>";
}
