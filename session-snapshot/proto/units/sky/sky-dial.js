// units/sky/sky-dial.js — the polar "sky dial": north up, azimuth clockwise around, elevation OUTWARD, the skyline as the dial's irregular ground edge.
// One function, used by the 3D picture (mini compass with the view wedge) and by the phone picture. Everything is computed from the real timeline (X = loadSky()).
import * as L from "./sky-lib.js";
const { C, D2R, fx, esc } = L;

/**
 * o.size px square; o.margin = room for the compass letters; o.view = {yaw, hfov} draws the "you look here" wedge;
 * o.labels = true adds direct labels (Sun / Earth / skyline highest and lowest / level horizon); o.dotR = day-dot radius; o.trailW = trail stroke width.
 * Returns { svg, stretch, polar(az, el), rho0, s, Rout, cx, cy, elLo, elHi }.
 */
export function skyDial(X, o = {}) {
  const { S, E, H, ta, tb, ci } = X;
  const size = o.size ?? 300, cx = size / 2, cy = size / 2, m = o.margin ?? 22;
  const Rout = size / 2 - m;
  const elLo = o.elLo ?? Math.floor(Math.min(X.earthMinEl, X.skyLow.el, X.sunMinEl) - 0.4);
  const elHi = o.elHi ?? Math.ceil(Math.max(X.earthMaxEl, X.skyHigh.el, X.sunMaxEl) + 0.4);
  const rin = o.rin ?? Rout * 0.15;
  const s = (Rout - rin) / (elHi - elLo), rho0 = rin - s * elLo;     // px per true degree of elevation; radius of the level (0°) horizon
  const rho = (el) => rho0 + s * el;
  const polar = (az, el) => [cx + rho(el) * Math.sin(az * D2R), cy - rho(el) * Math.cos(az * D2R)];
  const stretch = s / (rho0 * D2R);                                    // vertical px per degree / horizontal px per degree on the level-horizon ring
  const dotR = o.dotR ?? 3.4, tw = o.trailW ?? 2.6, fs = o.fs ?? 1;
  const id = L.uid("dl");
  const out = [];
  out.push(`<svg class="skydial" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Sky dial: north up, azimuth around, elevation outward, skyline as the dial edge">`);
  out.push(`<defs>${L.hatchDefs(id + "s", C.sun, 3.4, 1.1)}${L.hatchDefs(id + "e", C.earth, 3.4, 1.1)}</defs>`);
  out.push(`<circle cx="${cx}" cy="${cy}" r="${fx(Rout + 3)}" fill="${C.plate}" stroke="${C["line-strong"]}"/>`);
  // elevation rings (every 2° of true elevation) + the level horizon
  for (let e = Math.ceil(elLo / 2) * 2; e <= elHi; e += 2) {
    if (rho(e) < 5) continue;
    out.push(e === 0
      ? `<circle cx="${cx}" cy="${cy}" r="${fx(rho(0))}" fill="none" stroke="${C["control-line"]}" stroke-width="1.1" stroke-dasharray="4 3"/>`
      : `<circle cx="${cx}" cy="${cy}" r="${fx(rho(e))}" fill="none" stroke="${C["line-strong"]}" stroke-width="0.9"/>`);
  }
  for (let a = 0; a < 360; a += 30) { const p = polar(a, elHi), q = polar(a, elLo + (rin > 0 ? 0 : 0)); out.push(`<line x1="${fx(cx)}" y1="${fx(cy)}" x2="${fx(p[0])}" y2="${fx(p[1])}" stroke="${C["line-strong"]}" stroke-width="0.7" opacity="0.8"/>`); }
  // ground = everything below the skyline (smaller radius), skyline = its edge
  const gp = [];
  for (let k = 0; k < 720; k++) { const a = k / 2; const e = L.skylineAt(H, a); const p = polar(a, e); gp.push(`${fx(p[0])},${fx(p[1])}`); }
  out.push(`<path d="M${gp.join("L")}Z" fill="${C["terrain-fill"]}" stroke="${C.horizon}" stroke-width="${fx(1.6 * fs)}" stroke-linejoin="round"/>`);
  // the view wedge (3D picture only)
  if (o.view) {
    const a1 = o.view.yaw - o.view.hfov / 2, a2 = o.view.yaw + o.view.hfov / 2, rr = Rout + 3;
    const p1 = [cx + rr * Math.sin(a1 * D2R), cy - rr * Math.cos(a1 * D2R)], p2 = [cx + rr * Math.sin(a2 * D2R), cy - rr * Math.cos(a2 * D2R)];
    out.push(`<path d="M${cx},${cy}L${fx(p1[0])},${fx(p1[1])}A${fx(rr)},${fx(rr)} 0 0 1 ${fx(p2[0])},${fx(p2[1])}Z" fill="${C["fg-hot"]}" opacity="0.08"/>`);
    out.push(`<path d="M${fx(p1[0])},${fx(p1[1])}L${cx},${cy}L${fx(p2[0])},${fx(p2[1])}" fill="none" stroke="${C["fg-press"]}" stroke-width="1.2" stroke-dasharray="4 3"/>`);
  }
  // trails: one polyline per run of equal visibility class (solid = whole disc, half-tone = partly hidden, dashed = hidden), then day dots
  const cls = (B, i) => (B.vis[i] >= 0.999 ? 2 : B.vis[i] > 0 ? 1 : 0);
  const trail = (B, color, hid) => {
    const groups = []; let cur = null;
    for (let i = ta; i <= tb; i++) {
      const k = cls(B, i);
      if (!cur || cur.k !== k) { if (cur) cur.pts.push(i); cur = { k, pts: [] }; groups.push(cur); }
      cur.pts.push(i);
    }
    let g = "";
    for (const gr of groups) {
      const d = "M" + gr.pts.map((i) => { const p = polar(B.az[i], B.el[i]); return `${fx(p[0])},${fx(p[1])}`; }).join("L");
      g += `<path d="${d}" fill="none" stroke="${C.plate}" stroke-width="${fx(tw + 3)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>`;
      g += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${fx(tw)}" stroke-linecap="${gr.k === 0 ? "butt" : "round"}" stroke-linejoin="round" ${gr.k === 0 ? 'stroke-dasharray="2.4 2.6"' : ""} opacity="${gr.k === 1 ? 0.55 : 1}"/>`;
    }
    for (let d = 0; ta + 24 * d <= tb; d++) {
      const i = ta + 24 * d, p = polar(B.az[i], B.el[i]);
      g += L.dotSVG(p[0], p[1], B.vis[i], color, hid, dotR);
    }
    // direction chevrons (azimuth FALLS with time: the Sun and the Earth run anticlockwise on the dial)
    for (const d of [4.5, 10.5, 17.5, 24.5]) {
      const i = Math.round(ta + 24 * d); if (i + 2 > tb) continue;
      const p = polar(B.az[i], B.el[i]), q = polar(B.az[i + 2], B.el[i + 2]);
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) / D2R;
      g += `<path d="M-3.6,-3.6L2.2,0L-3.6,3.6" transform="translate(${fx((p[0] + q[0]) / 2)},${fx((p[1] + q[1]) / 2)}) rotate(${fx(ang)})" fill="none" stroke="${C["fg-hot"]}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return g;
  };
  out.push(trail(E, C.earth, id + "e"), trail(S, C.sun, id + "s"));
  // cursor rings
  const sp = polar(X.sunNow.az, X.sunNow.el), ep = polar(X.earthNow.az, X.earthNow.el);
  for (const p of [sp, ep]) out.push(`<circle cx="${fx(p[0])}" cy="${fx(p[1])}" r="${fx(dotR + 3.6)}" fill="none" stroke="${C.plate}" stroke-width="4.4"/><circle cx="${fx(p[0])}" cy="${fx(p[1])}" r="${fx(dotR + 3.6)}" fill="none" stroke="${C["fg-hot"]}" stroke-width="1.8"/>`);
  // skyline highest / lowest ticks
  const hi = polar(X.skyHigh.az, X.skyHigh.el), lo = polar(X.skyLow.az, X.skyLow.el);
  for (const p of [hi, lo]) out.push(`<circle cx="${fx(p[0])}" cy="${fx(p[1])}" r="3.2" fill="${C.horizon}" stroke="${C.plate}" stroke-width="1.2"/>`);
  // compass letters
  const cl = [["N", 0, 1], ["NE", 45, 0], ["E", 90, 1], ["SE", 135, 0], ["S", 180, 1], ["SW", 225, 0], ["W", 270, 1], ["NW", 315, 0]];
  const rl = Rout + (m > 20 ? 12 : 9);
  for (const [t, a, major] of cl) out.push(`<text x="${fx(cx + rl * Math.sin(a * D2R))}" y="${fx(cy - rl * Math.cos(a * D2R) + 4)}" text-anchor="middle" font-family="var(--font-sans)" font-size="${major ? 13 : 11}" font-weight="${major ? 700 : 500}" fill="${major ? C.fg : C.muted}">${t}</text>`);
  // elevation ring labels: the spoke (azimuth) is CHOSEN so that no label touches a trail, a day dot, a cursor ring or a skyline mark (the north spoke is only the default)
  const marks = [];                                                      // {x, y, r}: r = clearance radius around the mark
  for (const B of [S, E]) for (let i = ta; i <= tb; i++) { const p = polar(B.az[i], B.el[i]); marks.push({ x: p[0], y: p[1], r: tw / 2 + 2 }); }
  for (const B of [S, E]) for (let d = 0; ta + 24 * d <= tb; d++) { const i = ta + 24 * d, p = polar(B.az[i], B.el[i]); marks.push({ x: p[0], y: p[1], r: dotR + 2.2 }); }
  for (const p of [sp, ep]) marks.push({ x: p[0], y: p[1], r: dotR + 5 });
  for (const p of [hi, lo]) marks.push({ x: p[0], y: p[1], r: 5 });
  const ringEls = []; for (let e = Math.ceil(elLo / 2) * 2; e <= elHi; e += 2) { if (rho(e) >= 12) ringEls.push(e); }
  const lblW = 22, lblH = 10;
  const lblBox = (az, e) => { const p = polar(az, e); return { x0: p[0] + 3, x1: p[0] + 3 + lblW, y0: p[1] - 2.5 - lblH, y1: p[1] - 2.5 }; };
  const clearance = (bx) => { let best = 1e9; for (const m of marks) { const dx = Math.max(bx.x0 - m.x, 0, m.x - bx.x1), dy = Math.max(bx.y0 - m.y, 0, m.y - bx.y1); best = Math.min(best, Math.hypot(dx, dy) - m.r); } return best; };
  const clr = (bx) => clearance(bx);
  const gapBox = (A, B) => Math.max(Math.max(A.x0 - B.x1, B.x0 - A.x1), Math.max(A.y0 - B.y1, B.y0 - A.y1));
  // the best single spoke (all labels in a row) as the preferred azimuth; each ring may slide to a nearby azimuth if its own box is blocked
  let bestAz = 0, bestScore = -1e9;
  for (let a = 0; a < 360; a += 5) {
    const bxs = ringEls.map((e) => lblBox(a, e));
    let sepMin = 1e9; for (let i = 0; i < bxs.length; i++) for (let j = i + 1; j < bxs.length; j++) sepMin = Math.min(sepMin, gapBox(bxs[i], bxs[j]));
    if (sepMin < 2) continue;
    const sc = Math.min(...bxs.map(clr)) - Math.min(a % 30, 30 - (a % 30)) * 0 - Math.min(a, 360 - a) * 0.004;
    if (sc > bestScore) { bestScore = sc; bestAz = a; }
  }
  let rlab = "";
  const ringBoxes = [];
  for (const e of ringEls) {
    let pick = null;
    for (const minClr of [3, 1.5]) {
      const cand = [];
      for (let da = 0; da <= 180; da += 5) for (const sg of (da ? [1, -1] : [1])) { const a = (bestAz + sg * da + 360) % 360, bx = lblBox(a, e); if (clr(bx) >= minClr && ringBoxes.every((q) => gapBox(bx, q) >= 2)) cand.push({ bx, a, da }); }
      if (cand.length) { pick = cand[0]; break; }
    }
    if (!pick) continue;
    ringBoxes.push(pick.bx);
    rlab += `<text x="${fx(pick.bx.x0)}" y="${fx(pick.bx.y1)}" class="m11 halo" fill="${e === 0 ? C.fg : C.muted}">${e > 0 ? "+" : e < 0 ? "−" : ""}${Math.abs(e)}°</text>`;
  }
  out.push(rlab);
  if (o.view && o.viewLabel !== false) out.push(`<text x="${fx(cx + (Rout - 17) * Math.sin(o.view.yaw * D2R))}" y="${fx(cy - (Rout - 17) * Math.cos(o.view.yaw * D2R) + 4)}" text-anchor="middle" class="m11 halo" fill="${C["fg-hot"]}">view</text>`);
  // direct labels (placer keeps them off each other and off the dots)
  const placed = [];
  if (o.labels) {
    const items = [], obs = [];
    const radial = (az, el, offs, extra = {}) => offs.map((d) => { const p = polar(az, el), u = [Math.sin(az * D2R), -Math.cos(az * D2R)]; const anchor = u[0] > 0.35 ? "start" : u[0] < -0.35 ? "end" : "middle"; return { x: p[0] + u[0] * d, y: p[1] + u[1] * d + (u[1] > 0.35 ? 11 : u[1] < -0.35 ? -4 : 4), anchor, ...extra }; });
    const mk = (idn, prio, lines, cands, fill) => items.push({ ...L.mkLabel({ id: idn, prio, lines, cands, fill }), target: null });
    const sunAz = (i) => S.az[i], dayI = (d) => Math.min(tb, ta + 24 * d);
    mk("sun", 1, [{ t: "Sun", cls: "t13", fill: C.sun }, { t: "30 days", cls: "t11" }], [8, 9.5, 12, 6, 3.5, 14].flatMap((d) => radial(sunAz(dayI(d)), S.el[dayI(d)], [14, 22, -16, -24])), C.sun);
    mk("earth", 2, [{ t: "Earth", cls: "t13", fill: C.earth }, { t: "30 days", cls: "t11" }], [2, 4, 6, 9, 12, 16, 20].flatMap((d) => radial(E.az[dayI(d)], E.el[dayI(d)], [16, 24, 34, -16, -26, -38, 46]).concat([{ x: polar(E.az[dayI(d)], E.el[dayI(d)])[0], y: polar(E.az[dayI(d)], E.el[dayI(d)])[1] + 34, anchor: 'middle' }, { x: polar(E.az[dayI(d)], E.el[dayI(d)])[0] - 14, y: polar(E.az[dayI(d)], E.el[dayI(d)])[1] + 30, anchor: 'end' }, { x: polar(E.az[dayI(d)], E.el[dayI(d)])[0] + 6, y: polar(E.az[dayI(d)], E.el[dayI(d)])[1] + 48, anchor: 'middle' }])), C.earth);
    mk("skyhi", 3, [{ t: `${L.sgn(X.skyHigh.el, 2)}`, cls: "m11", fill: C.horizon }, { t: `${L.compass16(X.skyHigh.az)} · highest`, cls: "t11" }], radial(X.skyHigh.az, X.skyHigh.el, [18, 28, 38]), C.horizon);
    mk("skylo", 3, [{ t: `${L.sgn(X.skyLow.el, 2)}`, cls: "m11", fill: C.horizon }, { t: `${L.compass16(X.skyLow.az)} · lowest`, cls: "t11" }], radial(X.skyLow.az, X.skyLow.el, [18, 28, 38]), C.horizon);
    // obstacles: dots, centre text, cursor rings, compass letters
    for (const B of [S, E]) for (let d = 0; ta + 24 * d <= tb; d++) { const i = ta + 24 * d, p = polar(B.az[i], B.el[i]); obs.push({ x0: p[0] - dotR - 2, x1: p[0] + dotR + 2, y0: p[1] - dotR - 2, y1: p[1] + dotR + 2 }); }
    for (const [, a] of cl) { const x = cx + rl * Math.sin(a * D2R), y = cy - rl * Math.cos(a * D2R); obs.push({ x0: x - 12, x1: x + 12, y0: y - 9, y1: y + 9 }); }
    for (const bx of ringBoxes) obs.push({ x0: bx.x0 - 2, x1: bx.x1 + 2, y0: bx.y0 - 2, y1: bx.y1 + 2 });   // the ring labels
    const pl = L.layoutLabels(items, obs, { x0: 2, y0: 2, x1: size - 2, y1: size - 2 });
    for (const p of pl) { placed.push(p); out.push(L.labelSVG(p)); }
  }
  out.push(`</svg>`);
  return { svg: out.join(""), stretch, polar, rho0, s, Rout, cx, cy, elLo, elHi, placed, ringAz: bestAz, ringScore: bestScore };
}
