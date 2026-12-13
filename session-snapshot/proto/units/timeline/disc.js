// units/timeline/disc.js — the REDESIGNED disc view ("view from the site") and the compact at-cursor read-out.
// Same geometry as the product's disk-view.tsx (equal degrees-per-pixel on both axes, skyline from the 1440-point horizon mask), but:
//  (1) the window adapts so a body far from the skyline is still IN the picture, (2) the hidden part of the disc is HATCHED (not a mystery brown box),
//  (3) a dimension arrow says how many degrees the centre is below/above the skyline, (4) direct labels "terrain skyline" / "flat 0° horizon" + a 1° scale bar,
//  (5) plain-words state badge, compass word beside the azimuth, clearance and the next change in the read-out.
import { fmtDT, degU, pctS, HOUR, compass16, measure } from "./calc.js";

export function bodyAt(tl, key, i) {
  const b = tl[key];
  const hasH = b.hEl.length > 0;
  return {
    key, i, az: b.az[i], el: b.el[i], r: b.r[i], hEl: hasH ? b.hEl[i] : null,
    vis: b.vis.length ? b.vis[i] : b.flat[i], flat: b.flat[i], los: b.los ? b.los[i] : null,
    gap: b.el[i] - (hasH ? b.hEl[i] : 0),
  };
}
export const stateOf = (v) => (v >= 0.999 ? 2 : v > 0 ? 1 : 0);

export function nextChange(tl, key, i) {
  const b = tl[key], v = b.vis.length ? b.vis : b.flat, s0 = stateOf(v[i]);
  for (let j = i + 1; j < tl.n; j++) if (stateOf(v[j]) !== s0) return { j, toState: stateOf(v[j]), ms: tl.t[j], hours: (tl.t[j] - tl.t[i]) / HOUR };
  return null;
}
const inTxt = (h) => (h < 48 ? `${Math.round(h)} h` : `${(h / 24).toFixed(1)} d`);

/** Skyline elevation (deg) at any azimuth, linearly interpolated in the 0.25° mask. */
function maskEl(tl, azv) {
  const m = tl.horizon.el, n = m.length, f = ((((azv % 360) + 360) % 360) / 360) * n, k0 = Math.floor(f) % n, k1 = (k0 + 1) % n, t = f - Math.floor(f);
  return m[k0] * (1 - t) + m[k1] * t;
}
const hit = (A, B, g = 1) => A.x0 < B.x1 + g && A.x1 > B.x0 - g && A.y0 < B.y1 + g && A.y1 > B.y0 - g;
// offsets around an anchor, nearest first (3 px grid, up to 70 px)
const OFFS = (() => { const a = []; for (let dx = -70; dx <= 70; dx += 3) for (let dy = -70; dy <= 70; dy += 3) a.push([dx, dy, Math.hypot(dx, dy)]); return a.sort((p, q) => p[2] - q[2]); })();

/** The disc view as an inline SVG string. size = CSS px of the square. */
/** One window height (degrees) for BOTH discs, so the Sun and the Earth are drawn at the same degrees-per-pixel (the Earth is really about 3.6 x wider than the Sun). */
export function discScale(tl, i, Sc = 4) {
  let S = Sc;
  for (const key of ["sun", "earth"]) {
    const a = bodyAt(tl, key, i), hz = a.hEl ?? Math.min(0, a.el);
    S = Math.max(S, (Math.max(a.el + a.r, hz + 0.25 * Sc) - Math.min(a.el - a.r, hz - 0.25 * Sc)) * 1.18);
  }
  return S;
}

export function discFigure(tl, key, i, { size = 148, uid = key, S: Sfix = null } = {}) {
  const a = bodyAt(tl, key, i);
  const hue = key === "sun" ? "var(--sun)" : "var(--earth)";
  const S0 = Sfix ?? (key === "sun" ? 3 : 6);
  const hz = a.hEl ?? Math.min(0, a.el);
  const top = Math.max(a.el + a.r, hz + 0.25 * S0), bot = Math.min(a.el - a.r, hz - 0.25 * S0);
  const S = Sfix ?? Math.max(S0, (top - bot) * 1.18), yc = (top + bot) / 2, k = size / S;
  const X = (azv) => size / 2 + (azv - a.az) * k, Y = (elv) => size / 2 - (elv - yc) * k;
  const pts = [];
  for (let s = 0; s <= 60; s++) { const dz = -S / 2 + (S * s) / 60; pts.push([X(a.az + dz), Y(maskEl(tl, a.az + dz))]); }
  const f1 = (v) => v.toFixed(1);
  const line = "M" + pts.map((p) => `${f1(p[0])},${f1(p[1])}`).join("L");
  const ground = `${line}L${size},${size + 2}L0,${size + 2}Z`;
  const cx = size / 2, cy = Y(a.el), rp = a.r * k;
  const step = S <= 3.5 ? 0.5 : S <= 8.5 ? 1 : 2, lo = yc - S / 2, hi = yc + S / 2;
  const FONT = '500 11px "IBM Plex Mono"';
  const taken = []; // rectangles labels must avoid (the disc itself is tested as a circle below)
  const onDisc = (R) => { const nx = Math.max(R.x0, Math.min(cx, R.x1)), ny = Math.max(R.y0, Math.min(cy, R.y1)); return Math.hypot(nx - cx, ny - cy) < rp + 3; };
  let ticks = "", zeroY = null;
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) {
    const y = Y(v);
    if (y < 11 || y > size - 14) continue;
    const zero = Math.abs(v) < 1e-9;
    if (zero) zeroY = y;
    if (!zero) ticks += `<line x1="0" x2="${size}" y1="${f1(y)}" y2="${f1(y)}" stroke="var(--fg)" stroke-opacity="0.1"/>`;
  }
  // 1° scale bar (bottom-right) is reserved first
  const sbR = { x0: size - 10 - k, y0: size - 26, x1: size - 5, y1: size - 3 };
  taken.push(sbR);
  // dimension arrow: skyline level <-> disc centre
  let dim = "";
  const yS = Y(a.hEl ?? 0), len = Math.abs(cy - yS);
  if (a.hEl !== null && Math.abs(a.gap) >= 0.08 && len > 10) {
    const right = cx + rp + 44 < size;
    const ax = right ? cx + rp + 14 : cx - rp - 14, dir = Math.sign(cy - yS);
    const tip = (y, d) => `<path d="M${f1(ax - 3.5)},${f1(y - d * 6)}L${f1(ax)},${f1(y)}L${f1(ax + 3.5)},${f1(y - d * 6)}" fill="none"/>`;
    const lab = `${Math.abs(a.gap).toFixed(1)}°`, lw = measure(lab, '600 14px "IBM Plex Mono"') + 2, lx = right ? ax + 7 : ax - 7, ly = (cy + yS) / 2 + 5;
    dim = `<g class="dim">
      <line x1="${f1(cx)}" x2="${f1(ax + 4)}" y1="${f1(cy)}" y2="${f1(cy)}" class="lead"/>
      <line x1="${f1(ax)}" x2="${f1(ax)}" y1="${f1(yS)}" y2="${f1(cy)}"/>
      ${tip(cy, dir)}${tip(yS, -dir)}
      <text x="${f1(lx)}" y="${f1(ly)}" text-anchor="${right ? "start" : "end"}" class="mono lab">${lab}</text></g>`;
    taken.push({ x0: right ? lx : lx - lw, y0: ly - 14, x1: right ? lx + lw : lx, y1: ly + 3 }, { x0: ax - 6, y0: Math.min(cy, yS) - 1, x1: ax + 6, y1: Math.max(cy, yS) + 1 });
  }
  // direct labels: first free spot nearest to the wanted anchor (scan), never on the disc, the arrow, the scale bar or another label
  const place = (w, h, wantX, wantY, maxR = 70) => {
    for (const [dx, dy, d] of OFFS) {
      if (d > maxR) break;
      const x0 = wantX + dx, y0 = wantY + dy, R = { x0, y0, x1: x0 + w, y1: y0 + h };
      if (R.x0 < 4 || R.x1 > size - 4 || R.y0 < 4 || R.y1 > size - 4) continue;
      if (taken.some((T) => hit(R, T)) || onDisc(R)) continue;
      taken.push(R);
      return [x0, y0 + h - 2];
    }
    return null;
  };
  let labels = "";
  if (zeroY !== null) {
    for (const [txt, reach] of [["0° flat horizon", 14], ["flat 0°", 34]]) {
      const w = measure(txt, FONT), p = place(w, 13, 4, zeroY - 15, reach);
      if (p) { labels += `<text x="${f1(p[0])}" y="${f1(p[1])}" class="mono tk">${txt}</text>`; break; }
    }
  }
  const st = stateOf(a.vis);
  if (st === 1) {
    const txt = `${Math.round(a.vis * 100)} % in view`, w = measure(txt, '600 12px "IBM Plex Mono"'), p = place(w, 14, cx + rp + 6, cy - 7, 80);
    if (p) labels += `<text x="${f1(p[0])}" y="${f1(p[1])}" class="mono tk" style="fill:var(--fg-hot);font-weight:600;font-size:12px">${txt}</text>`;
  } else if (st === 0) {
    const txt = "hidden", w = measure(txt, '600 12px "IBM Plex Mono"'), p = place(w, 14, cx + rp + 6, cy - 7, 60);
    if (p) labels += `<text x="${f1(p[0])}" y="${f1(p[1])}" class="mono tk" style="fill:var(--fg-press);font-weight:600;font-size:12px">${txt}</text>`;
  }
  {
    const yR = pts[pts.length - 1][1];
    for (const txt of ["terrain skyline", "skyline"]) {
      const w = measure(txt, FONT), p = place(w, 13, size - 5 - w, yR - 16, 46);
      if (p) { labels += `<text x="${f1(p[0])}" y="${f1(p[1])}" class="mono tk" style="fill:var(--horizon)">${txt}</text>`; break; }
    }
  }
  const sb = `<g class="dim sb"><path d="M${f1(size - 8 - k)},${size - 9}V${size - 5}H${f1(size - 8)}V${size - 9}" fill="none" style="stroke-width:1.2"/><text x="${f1(size - 8 - k / 2)}" y="${size - 12}" text-anchor="middle" class="mono tk">1°</text></g>`;
  const cid = `c-${uid}`, gid = `g-${uid}`, pid = `h-${uid}`;
  const svg = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="disk-view2" role="img" aria-label="${key} disc against the terrain skyline">
    <defs><clipPath id="${cid}"><rect width="${size}" height="${size}" rx="4"/></clipPath><clipPath id="${gid}"><path d="${ground}"/></clipPath>
      <pattern id="${pid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" style="stroke:var(--fg-hot);stroke-width:1.3;stroke-opacity:.8"/></pattern></defs>
    <g clip-path="url(#${cid})">
      <rect width="${size}" height="${size}" fill="var(--plate)"/>
      ${ticks}
      <circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rp)}" fill="${hue}"/>
      <path d="${ground}" fill="var(--terrain-fill)" fill-opacity="0.94"/>
      ${zeroY !== null ? `<line x1="0" x2="${size}" y1="${f1(zeroY)}" y2="${f1(zeroY)}" stroke="var(--fg)" stroke-opacity="0.75" stroke-dasharray="4 3"/>` : ""}
      <circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rp)}" fill="${hue}" fill-opacity="0.4"/>
      <g clip-path="url(#${gid})"><circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rp)}" fill="url(#${pid})"/></g>
      <path d="${line}" fill="none" stroke="var(--horizon)" stroke-width="1.6"/>
      <circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rp)}" fill="none" stroke="var(--fg)" stroke-opacity="0.8" stroke-dasharray="3 2.5"/>
      ${dim}${labels}${sb}
    </g><rect x="0.5" y="0.5" width="${size - 1}" height="${size - 1}" rx="4" fill="none" stroke="var(--line-strong)"/></svg>`;
  const span = S < 10 && Math.abs(S - Math.round(S)) > 0.05 ? S.toFixed(1) : String(Math.round(S));
  return { a, html: `<figure class="disk-figure2">${svg}</figure>`, span: S };
}

/** Compact, plain-words read-out for one body (replaces the wall of values). */
export function readoutHTML(tl, key, i) {
  const a = bodyAt(tl, key, i), st = stateOf(a.vis), nc = nextChange(tl, key, i), name = key === "sun" ? "Sun" : "Earth";
  let badge, cls;
  if (key === "sun") {
    [badge, cls] = st === 2 ? ["● Clear: fully in view", "ok"] : st === 1 ? ["◐ Partly in view", "part"] : ["○ Hidden below the skyline", "blocked"];
  } else {
    [badge, cls] = st === 2 ? ["● In line of sight", "ok"] : st === 1 ? ["◐ Partly in line of sight", "part"]
      : a.los === "terrain_obstructed" ? ["○ Blocked by terrain", "blocked"] : ["○ Below the horizon", "below"];
  }
  const big = st === 0 ? `${Math.abs(a.gap).toFixed(1)}° below the skyline` : st === 1 ? `${pctS(a.vis, 0)} of the disc in view` : `${a.gap.toFixed(1)}° above the skyline`;
  const what = nc ? (nc.toState === 0 ? `Out of view from` : nc.toState === 1 ? (st === 0 ? (key === "sun" ? "First light" : "Earth rises") : "Starts to disappear") : "Fully in view from") : "";
  const nextTxt = nc ? `${what} <b class="when">${fmtDT(nc.ms)} UTC</b> · in ${inTxt(nc.hours)}` : "no change before the end of 2027";
  const clr = a.hEl === null ? "not computed" : `${a.gap >= 0 ? "+" : "−"}${Math.abs(a.gap).toFixed(2)}°`;
  return `<div class="readout-block2">
    <h3 class="readout-title2"><span class="${key === "sun" ? "sun-text" : "earth-text"}">${name}</span><span class="ev ev-calculation">CALC</span><span class="state ${cls}">${badge}</span></h3>
    <div class="big2 ${cls}">${big}</div>
    <dl class="readout rd">
      <dt>Direction</dt><dd><span class="evv">${a.az.toFixed(1)}° ${compass16(a.az)}, elevation ${degU(a.el, 2)}</span><span class="ev ev-model">MODEL</span></dd>
      <dt>Clearance</dt><dd><span class="evv">${clr}</span><span class="dim">centre minus skyline (${a.hEl === null ? "n/a" : degU(a.hEl, 2)} there)</span></dd>
      <dt>Disc in view</dt><dd><span class="evv">${pctS(a.vis)}</span><span class="dim">flat horizon: ${pctS(a.flat)}</span></dd>
    </dl><p class="next"><b>Next</b>${nextTxt}</p></div>`;
}
