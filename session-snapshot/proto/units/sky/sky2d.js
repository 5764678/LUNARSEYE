// units/sky/sky2d.js — builds the redesigned "Sky from the site" card (2D) from REAL timeline data.
import { DAY } from "/shared/data.js";
import { RAMPS } from "/shared/terrain.js";
import * as L from "./sky-lib.js";
const { D2R, skylineAt, chordForVisible, pieces, fmtD, fmtDT, fmtDTU, sgn, absdeg, compass16, compass8, pctF, SITE_LABEL, SITE_NOUN, C, mix, esc, fx, uid, chip, CALC, MODEL, DERIVED, dotSVG, hatchDefs, layoutLabels, mkLabel, labelSVG, MONTHS } = L;

const rgb = (c) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;
const box = (cx, cy, r) => ({ x0: cx - r, x1: cx + r, y0: cy - r, y1: cy + r });
/** point on the rectangle b nearest to (px,py) — end of a leader line that starts at the anchor */
const nearestOnBox = (b, px, py) => [Math.max(b.x0, Math.min(b.x1, px)), Math.max(b.y0, Math.min(b.y1, py))];

// ======================================================================================================== PANORAMA
export function buildPano(X, o = {}) {
  const { S, E, H, tl, i0, i1, ci, ta, tb } = X;
  const W = 1086, HT = o.panoH ?? 340, pad = { l: 50, r: 66, t: 12, b: 50 };
  const pw = W - pad.l - pad.r, ph = HT - pad.t - pad.b;
  const lo = Math.min(H.minEl, X.sunMinEl, X.earthMinEl), hi = Math.max(H.maxEl, X.sunMaxEl, X.earthMaxEl);
  const elLo = Math.floor(lo - 0.3), elHi = Math.ceil(hi + 0.7);
  const x = (az) => pad.l + (az / 360) * pw;
  const y = (el) => pad.t + ((elHi - el) / (elHi - elLo)) * ph;
  const pxY = ph / (elHi - elLo), pxX = pw / 360, exag = pxY / pxX;
  const P = (B, idx) => idx.map((i, k) => `${k ? "L" : "M"}${fx(x(B.az[i]))},${fx(y(B.el[i]))}`).join("");
  const hid = uid("hs"), hide = uid("he"), hidd = uid("hd");
  const sunC = C.sun, earC = C.earth;
  const out = [];
  const xR = pad.l + pw;                                             // right edge of the plot
  out.push(`<svg id="pano" width="${W}" height="${HT}" viewBox="0 0 ${W} ${HT}" role="img" aria-label="Sky panorama: skyline, Sun passes and Earth trail">`);
  out.push(`<defs>
    <linearGradient id="skyG" gradientUnits="userSpaceOnUse" x1="0" y1="${pad.t}" x2="0" y2="${fx(y(0))}"><stop offset="0" stop-color="${C.plate}"/><stop offset="1" stop-color="${mix(C["fg"], 7, C.plate)}"/></linearGradient>
    <linearGradient id="gndG" gradientUnits="userSpaceOnUse" x1="0" y1="${fx(y(H.maxEl))}" x2="0" y2="${fx(y(elLo))}"><stop offset="0" stop-color="${C["terrain-fill"]}"/><stop offset="1" stop-color="${mix(C["terrain-fill"], 55, C.plate)}"/></linearGradient>
    ${hatchDefs(hid, sunC, 5.5, 1.5)}${hatchDefs(hide, earC, 5.5, 1.5)}${hatchDefs(hidd, C["fg-press"], 5.5, 1.2, 0.8)}
    <clipPath id="plotClip"><rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}"/></clipPath></defs>`);
  out.push(`<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="url(#skyG)"/>`);
  // ---- grid
  let g = "";
  for (let e = Math.ceil(elLo); e <= elHi; e++) g += `<line x1="${pad.l}" x2="${xR}" y1="${fx(y(e))}" y2="${fx(y(e))}" stroke="${C["line-strong"]}" stroke-width="${e % 2 === 0 ? 1 : 0.5}" opacity="${e % 2 === 0 ? 0.9 : 0.5}"/>`;
  for (let a = 0; a <= 360; a += 15) g += `<line y1="${pad.t}" y2="${pad.t + ph}" x1="${fx(x(a))}" x2="${fx(x(a))}" stroke="${C["line-strong"]}" stroke-width="${a % 45 === 0 ? 1 : 0.5}" opacity="${a % 45 === 0 ? 0.95 : 0.4}"/>`;
  out.push(g);
  // ---- ground (skyline silhouette, filled from the real mask)
  const sky = Array.from(H.az, (a, i) => `${fx(x(a))},${fx(y(H.el[i]))}`);
  const skyPath = `M${sky.join("L")}L${fx(x(360))},${fx(y(H.el[0]))}`;
  out.push(`<path d="M${fx(x(0))},${fx(y(elLo))}L${sky.join("L")}L${fx(x(360))},${fx(y(H.el[0]))}L${fx(x(360))},${fx(y(elLo))}Z" fill="url(#gndG)"/>`);
  out.push(`<line x1="${pad.l}" x2="${xR}" y1="${fx(y(0))}" y2="${fx(y(0))}" stroke="${C["control-line"]}" stroke-width="1.2" stroke-dasharray="5 4"/>`);

  // ---- every Sun pass of the window, faint (visible stretches solid, hidden stretches dashed); the Earth's whole-window range as a dashed box
  let sPass = "", dPass = "";
  for (const p of pieces(S, i0, i1, (i) => (S.vis[i] > 0 ? 1 : 0))) { if (p.idx.length < 2) continue; if (p.k) sPass += P(S, p.idx); else dPass += P(S, p.idx); }
  out.push(`<g id="ctx" clip-path="url(#plotClip)"><path d="${sPass}" fill="none" stroke="${sunC}" stroke-width="1.2" opacity="0.5"/><path d="${dPass}" fill="none" stroke="${sunC}" stroke-width="1.2" stroke-dasharray="2 3" opacity="0.38"/></g>`);
  const eBox = { x0: x(X.earthAzMin) - 6, x1: x(X.earthAzMax) + 6, y0: y(X.earthMaxEl) - 5, y1: y(X.earthMinEl) + 5 };
  out.push(`<rect id="earthrange" x="${fx(eBox.x0)}" y="${fx(eBox.y0)}" width="${fx(eBox.x1 - eBox.x0)}" height="${fx(eBox.y1 - eBox.y0)}" rx="6" fill="${mix(earC, 6)}" stroke="${earC}" stroke-width="1.1" stroke-dasharray="4 4" opacity="0.7"/>`);
  out.push(`<path d="${skyPath}" fill="none" stroke="${C.horizon}" stroke-width="1.7" stroke-linejoin="round" id="skyline"/>`);

  // ---- bold trails (visible stretches solid; hidden stretches hatched ribbons)
  const trail = (B, color, hatch, ribbonW) => {
    let rib = "", solid = "", dash = "";
    for (const p of pieces(B, ta, tb, (i) => (B.vis[i] > 0 ? 1 : 0))) {
      if (p.idx.length < 2) continue;
      const d = P(B, p.idx);
      if (p.k) solid += d; else { rib += d; dash += d; }
    }
    return `<path d="${rib}" fill="none" stroke="url(#${hatch})" stroke-width="${ribbonW}" stroke-linecap="butt" opacity="0.95"/>
      <path d="${dash}" fill="none" stroke="${color}" stroke-width="1.4" stroke-dasharray="3 3" opacity="0.9"/>
      <path d="${solid}" fill="none" stroke="${C.plate}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/>
      <path d="${solid}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  const ribbonW = Math.max(10, X.sunNow.r * pxY * 2 + 4);
  out.push(`<g id="trails">${trail(E, earC, hide, 11)}${trail(S, sunC, hid, ribbonW)}</g>`);

  // ---- obstacles for the label placer: every hour of both bold trails, plus the dots/rings added below
  const obst = [];
  for (let i = ta; i <= tb; i += 2) { obst.push(box(x(S.az[i]), y(S.el[i]), 7 + (S.vis[i] > 0 ? 0 : ribbonW / 2 - 4)), box(x(E.az[i]), y(E.el[i]), 8)); }

  // the dashed Earth-range box: its four borders are obstacles too (a label must not touch the dashed line)
  for (const bb of [{ x0: eBox.x0 - 4, x1: eBox.x1 + 4, y0: eBox.y0 - 4, y1: eBox.y0 + 4 }, { x0: eBox.x0 - 4, x1: eBox.x1 + 4, y0: eBox.y1 - 4, y1: eBox.y1 + 4 }, { x0: eBox.x0 - 4, x1: eBox.x0 + 4, y0: eBox.y0, y1: eBox.y1 }, { x0: eBox.x1 - 4, x1: eBox.x1 + 4, y0: eBox.y0, y1: eBox.y1 }]) obst.push(bb);
  // ---- text must not sit on the skyline line or on the dashed level-horizon line: both are obstacles for the label placer
  for (let k = 0; k < H.az.length; k += 8) obst.push({ x0: x(H.az[k]) - 4, x1: x(H.az[k]) + 4, y0: y(H.el[k]) - 2, y1: y(H.el[k]) + 2 });
  obst.push({ x0: pad.l, x1: xR, y0: y(0) - 2, y1: y(0) + 2 });
  // ---- daily dots (00:00 UTC) with the visible fraction as the filled part
  const dayIdx = []; for (let i = ta; i <= tb; i++) if (tl.t[i] % DAY === 0) dayIdx.push(i);
  let dots = "";
  for (const i of dayIdx) dots += dotSVG(x(E.az[i]), y(E.el[i]), E.vis[i], earC, hide, 5);
  for (const i of dayIdx) dots += dotSVG(x(S.az[i]), y(S.el[i]), S.vis[i], sunC, hid, 5.6);
  out.push(`<g id="dots">${dots}</g>`);

  // ---- direction chevrons on the Sun trail (time runs right to left)
  let chev = "";
  for (const k of [3, 12, 21]) {
    const i = ta + Math.round((k + 0.5) * 24); if (i + 6 > tb || i - 6 < ta) continue;
    const dx = x(S.az[i + 6]) - x(S.az[i - 6]), dy = y(S.el[i + 6]) - y(S.el[i - 6]);
    if (Math.abs(S.az[i + 6] - S.az[i - 6]) > 180) continue;
    const ang = Math.atan2(dy, dx) / D2R, hidd_ = !(S.vis[i] > 0);
    chev += `<path d="M-5,-4.4L4,0L-5,4.4Z" transform="translate(${fx(x(S.az[i]))},${fx(y(S.el[i]))}) rotate(${fx(ang)})" fill="${hidd_ ? C.plate : sunC}" stroke="${hidd_ ? sunC : C.plate}" stroke-width="1.2"/>`;
    obst.push(box(x(S.az[i]), y(S.el[i]), 8));
  }
  out.push(`<g id="chevrons">${chev}</g>`);

  // ---- cursor markers
  const sN = X.sunNow, eN = X.earthNow;
  const sx = x(sN.az), sy = y(sN.el), ex = x(eN.az), ey = y(eN.el);
  out.push(`<g id="cursor"><circle cx="${fx(sx)}" cy="${fx(sy)}" r="11.5" fill="none" stroke="${C["fg-hot"]}" stroke-width="2"/><circle cx="${fx(ex)}" cy="${fx(ey)}" r="10.5" fill="none" stroke="${C["fg-hot"]}" stroke-width="2"/></g>`);
  obst.push(box(sx, sy, 15), box(ex, ey, 14));
  for (const i of dayIdx) { obst.push(box(x(S.az[i]), y(S.el[i]), 9), box(x(E.az[i]), y(E.el[i]), 8)); }

  // ---- hidden-stretch bracket (the longest dark spell). It can cross north (the seam): then it is drawn in two parts with end arrows.
  const ds = X.longestSunDark;
  let wrapAt = -1; for (let i = ds.a + 1; i <= ds.b; i++) if (Math.abs(S.az[i] - S.az[i - 1]) > 180) { wrapAt = i; break; }
  const spanOf = (a, b) => { let yMax = -1e9, aMin = 999, aMax = -1; for (let i = a; i <= b; i++) { yMax = Math.max(yMax, y(S.el[i])); aMin = Math.min(aMin, S.az[i]); aMax = Math.max(aMax, S.az[i]); } return { yMax, aMin, aMax }; };
  const p1 = wrapAt < 0 ? spanOf(ds.a, ds.b) : spanOf(ds.a, wrapAt - 1), p2 = wrapAt < 0 ? null : spanOf(wrapAt, ds.b);
  const yb = Math.max(p1.yMax, p2 ? p2.yMax : -1e9) + ribbonW / 2 + 31;
  let bk = "";
  const tick = 6, arr = (px, dir) => `<path d="M${fx(px)},${fx(yb)}l${dir * -7},-4.5v9z" fill="${sunC}"/>`;
  if (!p2) {
    bk += `<path d="M${fx(x(p1.aMax))},${fx(yb - tick)}V${fx(yb)}H${fx(x(p1.aMin))}V${fx(yb - tick)}" fill="none" stroke="${sunC}" stroke-width="1.6"/>`;
  } else {
    bk += `<path d="M${fx(x(p1.aMax))},${fx(yb - tick)}V${fx(yb)}H${fx(x(0) + 7)}" fill="none" stroke="${sunC}" stroke-width="1.6"/>${arr(x(0) + 7, 1)}`;
    bk += `<path d="M${fx(x(p2.aMin))},${fx(yb - tick)}V${fx(yb)}H${fx(x(360) - 7)}" fill="none" stroke="${sunC}" stroke-width="1.6"/>${arr(x(360) - 7, -1)}`;
  }
  out.push(`<g id="bracket">${bk}</g>`);
  obst.push({ x0: x(0), x1: x(p1.aMax), y0: yb - 8, y1: yb + 3 }); if (p2) obst.push({ x0: x(p2.aMin), x1: x(360), y0: yb - 8, y1: yb + 3 });

  // ---- labels, placed without collisions (two phases: the key-event callout first, then everything else around it and its leader)
  const bounds = { x0: pad.l + 3, x1: xR - 3, y0: pad.t + 2, y1: pad.t + ph - 2 };
  const nSpell = ds.n;
  const partial = sN.vis > 0 && sN.vis < 1;
  const spellNow = X.sunSpellNow;
  const cTitle = partial ? `Sun clips the ridge: ${((1 - sN.vis) * 100).toFixed(0)} % hidden` : sN.vis >= 1 ? "Sun fully in view" : "Sun behind the ridge: 0 % visible";
  let cSub = `${fmtDTU(tl.t[ci])}`;
  if (spellNow) cSub = `${fmtDT(tl.t[ci])} UTC · hidden since ${fmtDT(tl.t[spellNow.a])}`;
  else if (partial && X.sunNextHidden > 0) cSub = `${fmtDT(tl.t[ci])} UTC · fully hidden in ${L.fmtDur((tl.t[X.sunNextHidden] - tl.t[ci]) / 3600000)}`;
  const callout = mkLabel({ id: "callout", prio: 0, lines: [{ t: cTitle, cls: "t13", fill: sunC }, { t: cSub, cls: "m12", fill: C["fg-press"] }] });
  callout.w += 22; callout.h += 12; callout.asc += 6;
  const cTop = y(X.sunMaxEl) - 6;
  callout.cands = [];
  for (const dy of [0, 26]) for (const x0 of [sx + 24, sx - callout.w / 2 + 60, sx - callout.w / 2, sx - callout.w + 70, sx - 70, sx - callout.w / 2 + 90, sx - callout.w / 2 - 90]) callout.cands.push({ x: x0, y: cTop - 4 - dy - callout.h + callout.asc, anchor: "start" });
  const [cPl] = layoutLabels([callout], obst, bounds);
  const cb = cPl.box, [clx, cly] = nearestOnBox(cb, sx, sy);
  const leaderLine = { x1: clx, y1: cly, x2: sx, y2: sy - 11.5 };
  const obst2 = [...obst, { ...cb }];
  for (let t = 0; t <= 1; t += 0.06) obst2.push(box(clx + (sx - clx) * t, cly + (sy - 11.5 - cly) * t, 5));

  const items = [];
  const add = (it) => { items.push(it); return it; };
  // (1) bracket label: under the left part of the bracket (left of the Earth column), else right of it
  {
    const lbl = add(mkLabel({ id: "bracket", prio: 1, fill: sunC, halo: "halo-g", lines: [{ t: `Hidden behind the ridge for ${L.fmtDur(nSpell)}`, cls: "t13" }, { t: `${fmtDT(tl.t[ds.a])} → ${fmtDT(tl.t[ds.b] + tl.stepMs)} UTC${p2 ? " · passes north" : ""}`, cls: "m12", fill: C["fg-press"] }] }));
    lbl.cands = [{ x: pad.l + 8, y: yb + 19, anchor: "start" }, { x: x(p1.aMax) - 8, y: yb + 19, anchor: "end" }, { x: eBox.x1 + 14, y: yb + 19, anchor: "start" }];
  }
  // (3) skyline extremes with leaders
  const hi_ = X.skyHigh, lo_ = X.skyLow;
  const hiL = add(mkLabel({ id: "skyhigh", prio: 3, fill: C.horizon, lines: [{ t: `Highest skyline point ${sgn(hi_.el, 2)}`, cls: "t13" }, { t: `az ${hi_.az.toFixed(0)}° · ${compass16(hi_.az)}`, cls: "m12" }], anchor: [x(hi_.az), y(hi_.el)] }));
  hiL.cands = [{ x: x(hi_.az) + 8, y: y(X.sunMaxEl) - 26, anchor: "start" }, { x: x(hi_.az) + 40, y: y(X.sunMaxEl) - 26, anchor: "start" }, { x: x(hi_.az) + 8, y: y(hi_.el) - 24, anchor: "start" }, { x: x(hi_.az) + 8, y: y(hi_.el) - 30, anchor: "start" }];
  const loL = add(mkLabel({ id: "skylow", prio: 3, fill: C.horizon, halo: "halo-g", lines: [{ t: `Lowest skyline point ${sgn(lo_.el, 2)}`, cls: "t13" }, { t: `az ${lo_.az.toFixed(0)}° · ${compass16(lo_.az)}`, cls: "m12" }], anchor: [x(lo_.az), y(lo_.el)] }));
  loL.cands = [{ x: x(lo_.az) - 8, y: y(lo_.el) + 36, anchor: "end" }, { x: x(lo_.az) - 8, y: y(lo_.el) + 58, anchor: "end" }, { x: x(lo_.az) + 8, y: y(lo_.el) + 36, anchor: "start" }];
  // (4) the two bodies, named on their trails
  const rate = Math.abs(X.sunAzRateDegPerDay).toFixed(1);
  const sunLab = add(mkLabel({ id: "sunlabel", prio: 4, fill: sunC, lines: [{ t: `Sun · bright trail ${fmtD(tl.t[ta])} → ${fmtD(tl.t[tb])}`, cls: "t13" }, { t: `one dot per day · right → left, ${rate}° a day`, cls: "m12" }] }));
  sunLab.cands = [{ x: xR - 8, y: pad.t + 17, anchor: "end" }, { x: xR - 8, y: pad.t + 40, anchor: "end" }, { x: xR - 8, y: pad.t + 63, anchor: "end" }];
  const eTopI = X.earthTrailTop, eBotI = X.earthTrailBot;
  const eLab = add(mkLabel({ id: "earthlabel", prio: 4, fill: earC, lines: [{ t: "Earth · its own 30-day loop", cls: "t13" }, { t: `this loop: ${sgn(E.el[eTopI])} (${fmtD(tl.t[eTopI])}) … ${sgn(E.el[eBotI])} (${fmtD(tl.t[eBotI])})`, cls: "m12" }, { t: `dashed box: all 2027, ${sgn(X.earthMaxEl)} … ${sgn(X.earthMinEl)}`, cls: "m12", fill: C.muted }] }));
  eLab.cands = [{ x: eBox.x0 - 8, y: pad.t + 17, anchor: "end" }, { x: eBox.x1 + 10, y: pad.t + 17, anchor: "start" }, { x: eBox.x0 - 8, y: pad.t + 40, anchor: "end" }];
  const eExt = (i, id, dy) => { const l = add(mkLabel({ id, prio: 6, fill: earC, halo: "halo-g", lines: [{ t: `${fmtD(tl.t[i])} · ${sgn(E.el[i])}`, cls: "m12" }] })); l.cands = [{ x: x(E.az[i]) + 12, y: y(E.el[i]) + dy, anchor: "start" }, { x: x(E.az[i]) + 36, y: y(E.el[i]) + dy, anchor: "start" }, { x: x(E.az[i]) - 12, y: y(E.el[i]) + dy, anchor: "end" }]; return l; };
  eExt(eTopI, "etop", 4); eExt(eBotI, "ebot", 4);
  const eNow = add(mkLabel({ id: "earthnow", prio: 2, fill: earC, halo: "halo", lines: [{ t: eN.vis > 0 ? `Earth now: ${(eN.vis * 100).toFixed(0)} % visible` : "Earth now: hidden", cls: "t13" }, { t: eN.vis > 0 ? `${((1 - eN.vis) * 100).toFixed(0)} % cut off by the ridge` : `${absdeg(eN.el)} below the horizon`, cls: "m12" }] }));
  eNow.cands = [{ x: eBox.x0 - 10, y: ey - 22, anchor: "end" }, { x: eBox.x0 - 10, y: ey - 44, anchor: "end" }, { x: eBox.x1 + 12, y: ey - 22, anchor: "start" }, { x: eBox.x1 + 12, y: ey - 52, anchor: "start" }, { x: eBox.x0 - 10, y: ey - 66, anchor: "end" }, { x: eBox.x1 + 12, y: ey - 76, anchor: "start" }, { x: eBox.x0 - 10, y: ey + 4, anchor: "end" }]; eNow.leader = { to: [ex, ey], r: 11, color: earC };
  // (5) flat-horizon label
  const zl = add(mkLabel({ id: "zero", prio: 5, fill: C["fg-press"], lines: [{ t: "0° · level horizon (a flat Moon)", cls: "t12" }] }));
  zl.cands = [xR - 8, ...Array.from({ length: 22 }, (_, k) => 980 - k * 42)].map((cx, k) => ({ x: cx, y: y(0) - 9, anchor: k === 0 ? "end" : "middle" }));
  // (6) date labels on the Sun trail (the 1st and every 5th day of a month): below the trail (clean ground / skyline), else above
  for (const i of dayIdx) {
    const dom = new Date(tl.t[i]).getUTCDate(); if (!(dom === 1 || dom % 5 === 0)) continue;
    const px = x(S.az[i]), py = y(S.el[i]), hidd_ = !(S.vis[i] > 0), off = hidd_ ? ribbonW / 2 + 17 : 23;
    const l = add(mkLabel({ id: "d" + dom, prio: 7 + Math.abs(i - ci) / 2400, fill: sunC, halo: "halo-g", lines: [{ t: fmtD(tl.t[i]), cls: "m13" }], tickTo: [px, py] }));
    l.cands = [{ x: px, y: py + off, anchor: "middle" }, { x: px, y: py - off + 4, anchor: "middle" }, { x: px, y: py + off + 15, anchor: "middle" }, { x: px, y: py - off - 11, anchor: "middle" }, { x: px, y: py + off + 30, anchor: "middle" }, { x: px, y: py - off - 26, anchor: "middle" }, { x: px, y: py + off + 46, anchor: "middle" }];
  }
  // (7) the other notable peaks of the skyline (local maxima), low priority
  {
    const n = H.el.length, w = 60, peaks = [];
    for (let k = 0; k < n; k++) { let isMax = true; for (let d = -w; d <= w; d++) if (H.el[(k + d + n) % n] > H.el[k]) { isMax = false; break; } if (isMax) peaks.push({ az: k * 360 / n, el: H.el[k] }); }
    peaks.sort((a, b) => b.el - a.el);
    let kept = 0;
    for (const p of peaks) {
      if (Math.min(Math.abs(p.az - hi_.az), 360 - Math.abs(p.az - hi_.az)) < 25) continue;
      const l = add(mkLabel({ id: "peak" + p.az, prio: 8, fill: C.horizon, lines: [{ t: `${sgn(p.el, 2)} · ${p.az.toFixed(0)}° ${compass16(p.az)}`, cls: "m12" }], anchor: [x(p.az), y(p.el)] }));
      l.cands = [{ x: x(p.az), y: y(p.el) - 11, anchor: "middle" }, { x: x(p.az), y: y(p.el) + 22, anchor: "middle" }];
      if (++kept >= 2) break;
    }
  }
  const placed = layoutLabels(items, obst2, bounds);
  placed.unshift(cPl);
  let lab = "", leaders = "";
  for (const pl of placed) {
    const { it, c, box: b } = pl;
    if (it.id === "callout") {
      lab += `<rect x="${fx(b.x0)}" y="${fx(b.y0)}" width="${fx(b.x1 - b.x0)}" height="${fx(b.y1 - b.y0)}" rx="5" fill="${mix(C.plate, 92)}" stroke="${C["fg-hot"]}" stroke-width="1.2"/>`;
      let yy = b.y0 + 6 + it.lines[0].lh - 3;
      for (const l of it.lines) { lab += `<text x="${fx(b.x0 + 11)}" y="${fx(yy)}" class="${l.cls}" fill="${l.fill}">${esc(l.t)}</text>`; yy += l.lh; }
      leaders += `<line x1="${fx(leaderLine.x1)}" y1="${fx(leaderLine.y1)}" x2="${fx(leaderLine.x2)}" y2="${fx(leaderLine.y2)}" stroke="${C["fg-hot"]}" stroke-width="1.3"/>`;
    } else {
      lab += labelSVG(pl, { halo: it.halo ?? "halo" });
      if (it.anchor) { const [lx, ly] = nearestOnBox({ x0: b.x0 - 2, x1: b.x1 + 2, y0: b.y0 - 1, y1: b.y1 + 2 }, it.anchor[0], it.anchor[1]); leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(it.anchor[0])}" y2="${fx(it.anchor[1])}" stroke="${C.horizon}" stroke-width="1.2"/><circle cx="${fx(it.anchor[0])}" cy="${fx(it.anchor[1])}" r="3.2" fill="${C.horizon}" stroke="${C.plate}"/>`; }
      if (it.leader) { const [lx, ly] = nearestOnBox(b, it.leader.to[0], it.leader.to[1]); const vx = it.leader.to[0] - lx, vy = it.leader.to[1] - ly, d = Math.hypot(vx, vy) || 1; leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(it.leader.to[0] - vx / d * it.leader.r)}" y2="${fx(it.leader.to[1] - vy / d * it.leader.r)}" stroke="${it.leader.color}" stroke-width="1.2"/>`; }
      if (it.tickTo && Math.hypot(...nearestOnBox(b, it.tickTo[0], it.tickTo[1]).map((v, k) => v - it.tickTo[k])) > 14) { const [lx, ly] = nearestOnBox(b, it.tickTo[0], it.tickTo[1]); leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(it.tickTo[0])}" y2="${fx(it.tickTo[1])}" stroke="${C.sun}" stroke-width="1" opacity="0.7"/>`; }
    }
  }
  out.push(`<g id="leaders">${leaders}</g><g id="labels">${lab}</g>`);
  X.placed = Object.fromEntries(placed.map((p) => [p.it.id, p.box]));

  // ---- pass-start labels in the right margin (one per Sun pass that starts at the north seam), spread so they never touch
  {
    const starts = X.passes.filter((p) => p.startsAtWrap).map((p) => ({ p, y0: y(S.el[p.a]), t: fmtD(tl.t[p.a]), cur: p.a <= ci && ci <= p.b }));
    starts.sort((a, b) => a.y0 - b.y0);
    const gap = 14, ly = starts.map((s) => s.y0), top = pad.t + 40, bot = pad.t + ph - 6;
    for (let k = 0; k < ly.length; k++) ly[k] = Math.max(ly[k], k ? ly[k - 1] + gap : top);
    for (let k = ly.length - 1; k >= 0; k--) ly[k] = Math.min(ly[k], k < ly.length - 1 ? ly[k + 1] - gap : bot);
    let pm = `<text x="${xR + 9}" y="${fx(ly[0] - 27)}" class="t11" fill="${C.muted}">Sun pass</text><text x="${xR + 9}" y="${fx(ly[0] - 15)}" class="t11" fill="${C.muted}">starts</text>`;
    const nowK = starts.findIndex((s) => s.cur);
    starts.forEach((s, k) => {
      pm += `<path d="M${fx(xR)},${fx(s.y0)}L${fx(xR + 6)},${fx(s.y0)}L${fx(xR + 9)},${fx(ly[k] - 3.5)}" fill="none" stroke="${C.sun}" stroke-width="1" opacity="${s.cur ? 1 : 0.6}"/>`;
      pm += `<text x="${xR + 12}" y="${fx(ly[k])}" class="m11" fill="${s.cur ? C["fg-hot"] : C.sun}" font-weight="${s.cur ? 700 : 500}" opacity="${s.cur ? 1 : 0.8}">${s.t}</text>`;
    });
    out.push(`<g id="passlabels">${pm}</g>`);
  }

  // ---- axes (elevation labels left, compass labels bottom, seam notes)
  let ax = "";
  for (let e = Math.ceil(elLo); e <= elHi; e++) if (e % 2 === 0) ax += `<text x="${pad.l - 7}" y="${fx(y(e) + 4)}" text-anchor="end" class="t11">${e < 0 ? "−" : e > 0 ? "+" : ""}${Math.abs(e)}°</text>`;
  const card = ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "N"];
  for (let k = 0; k <= 8; k++) {
    const a = k * 45, tx = x(a), anchor = k === 0 ? "start" : k === 8 ? "end" : "middle", dx = k === 0 ? 2 : k === 8 ? -2 : 0;
    ax += `<text x="${fx(tx + dx)}" y="${pad.t + ph + 17}" text-anchor="${anchor}" class="t13" fill="${C.fg}">${card[k]}</text><text x="${fx(tx + dx)}" y="${pad.t + ph + 31}" text-anchor="${anchor}" class="t11">${a}°</text>`;
  }
  ax += `<text transform="translate(12,${fx(pad.t + ph / 2)}) rotate(-90)" text-anchor="middle" class="t11">elevation · stretched ×${exag.toFixed(0)}</text>`;
  ax += `<text x="${fx(pad.l + pw / 2)}" y="${HT - 5}" text-anchor="middle" class="t11">azimuth — compass direction, clockwise from north</text>`;
  out.push(`<g id="axes">${ax}</g>`);
  out.push(`</svg>`);
  return { svg: out.join(""), x, y, pad, pw, ph, W, HT, elLo, elHi, exag, pxY, dayIdx, sx, sy, ex, ey, ribbonW, bracket: { yb, p1, p2 } };
}

// ======================================================================================================== TIME STRIP
export function buildStrip(X, o = {}) {
  const { S, E, tl, i0, i1, ci, ta, tb } = X;
  const SW = o.width ?? 842, HT = 146;
  const t0 = tl.t[i0], t1 = tl.t[i1];
  const x = (ms) => ((ms - t0) / (t1 - t0)) * SW;
  const rowY = { sun: 24, earth: 70 }, rowH = 30;
  const out = [`<svg id="strip" width="${SW}" height="${HT}" viewBox="0 0 ${SW} ${HT}">`];
  const cols = SW, n = i1 - i0 + 1;
  const row = (B, ramp, y0) => {
    let s = `<rect x="0" y="${y0}" width="${SW}" height="${rowH}" fill="${C.plate}"/>`;
    for (let c = 0; c < cols; c++) {
      const a = i0 + Math.floor((c / cols) * n), b = Math.max(a + 1, i0 + Math.floor(((c + 1) / cols) * n));
      let m = 0, k = 0; for (let i = a; i < b && i <= i1; i++) { m += B.vis[i]; k++; }
      m /= k || 1;
      if (m <= 0) continue;
      s += `<rect x="${c}" y="${y0}" width="1.2" height="${rowH}" fill="${rgb(ramp(0.1 + 0.8 * m))}"/>`;
    }
    return s + `<rect x="0.5" y="${y0 + 0.5}" width="${SW - 1}" height="${rowH - 1}" fill="none" stroke="${C["control-line"]}" stroke-width="1" opacity="0.7"/>`;
  };
  out.push(row(S, RAMPS.gold, rowY.sun), row(E, RAMPS.blue, rowY.earth));
  const hidS = uid("shs"), hidE = uid("she");
  out.push(`<defs>${hatchDefs(hidS, C.sun, 4.5, 1.1, 0.6)}${hatchDefs(hidE, C.earth, 4.5, 1.1, 0.6)}</defs>`);
  for (const r of X.sunDark) if (r.n >= 48) out.push(`<rect x="${fx(x(tl.t[r.a]))}" y="${rowY.sun + 1}" width="${fx(Math.max(1.5, x(tl.t[r.b] + tl.stepMs) - x(tl.t[r.a])))}" height="${rowH - 2}" fill="url(#${hidS})"/>`);
  for (const r of X.earthDark) if (r.n >= 48) out.push(`<rect x="${fx(x(tl.t[r.a]))}" y="${rowY.earth + 1}" width="${fx(Math.max(1.5, x(tl.t[r.b] + tl.stepMs) - x(tl.t[r.a])))}" height="${rowH - 2}" fill="url(#${hidE})"/>`);
  out.push(`<rect id="trailbox" x="${fx(x(tl.t[ta]))}" y="${rowY.sun - 5}" width="${fx(x(tl.t[tb]) - x(tl.t[ta]))}" height="${rowY.earth + rowH - rowY.sun + 10}" fill="none" stroke="${C["fg-hot"]}" stroke-width="1.2" stroke-dasharray="4 3"/>`);
  { const bx = x(tl.t[ta]), bw = x(tl.t[tb]) - bx; const txt = `plot window ${fmtD(tl.t[ta])} → ${fmtD(tl.t[tb])}`; const wTxt = L.measure(txt, L.FONT.t12);
    out.push(`<text x="${fx(bx - 6)}" y="${rowY.sun + rowH + 12}" text-anchor="end" class="t12 halo" fill="${C["fg-hot"]}">${txt}</text>`); }
  out.push(`<line x1="${fx(x(tl.t[ci]))}" x2="${fx(x(tl.t[ci]))}" y1="${rowY.sun - 9}" y2="${rowY.earth + rowH + 7}" stroke="${C["fg-hot"]}" stroke-width="2"/>`);
  out.push(`<path d="M${fx(x(tl.t[ci]) - 5)},${rowY.sun - 15}h10l-5,6z" fill="${C["fg-hot"]}"/>`);
  const ds = X.longestSunDark, de = X.longestEarthDark;
  const bx0 = x(tl.t[ds.a]), bx1 = x(tl.t[ds.b] + tl.stepMs);
  out.push(`<path d="M${fx(bx0)},${rowY.sun - 2}v-5h${fx(bx1 - bx0)}v5" fill="none" stroke="${C.sun}" stroke-width="1.6"/>`);
  const ex0 = x(tl.t[de.a]), ex1 = x(tl.t[de.b] + tl.stepMs);
  out.push(`<path d="M${fx(ex0)},${rowY.earth + rowH + 2}v6h${fx(ex1 - ex0)}v-6" fill="none" stroke="${C.earth}" stroke-width="1.6"/>`);
  let ticks = "";
  const d0 = new Date(t0), isShort = (t1 - t0) < 40 * DAY;
  const axY = rowY.earth + rowH;
  if (!isShort) {
    for (let m = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), 1)); m.getTime() <= t1; m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1))) {
      if (m.getTime() < t0) continue;
      const mx = x(m.getTime());
      ticks += `<line x1="${fx(mx)}" x2="${fx(mx)}" y1="${axY}" y2="${axY + 5}" stroke="${C["control-line"]}"/><text x="${fx(mx + 3)}" y="${HT - 3}" class="t11">${MONTHS[m.getUTCMonth()]}</text>`;
    }
  } else {
    for (let d = Math.ceil(t0 / DAY) * DAY; d <= t1; d += 5 * DAY) ticks += `<line x1="${fx(x(d))}" x2="${fx(x(d))}" y1="${axY}" y2="${axY + 5}" stroke="${C["control-line"]}"/><text x="${fx(x(d) + 3)}" y="${HT - 3}" class="t11">${fmtD(d)}</text>`;
  }
  out.push(ticks);
  out.push(`<text x="${fx(Math.max(0, x(tl.t[tb]) + 10))}" y="${rowY.sun - 9}" class="t13 halo" fill="${C.sun}"><tspan font-weight="600">Longest dark spell ${L.fmtDur(ds.n)}</tspan><tspan class="m12" dx="6">${fmtD(tl.t[ds.a])} → ${fmtD(tl.t[ds.b] + tl.stepMs)}</tspan></text>`);
  out.push(`<text x="${fx(Math.min(SW - 300, ex1 + 10))}" y="${rowY.earth + rowH + 19}" class="t13 halo" fill="${C.earth}"><tspan font-weight="600">Longest Earth outage ${L.fmtDur(de.n)}</tspan><tspan class="m12" dx="6">${fmtD(tl.t[de.a])} → ${fmtD(tl.t[de.b] + tl.stepMs)}</tspan></text>`);
  out.push(`<text x="${fx(x(tl.t[ci]) - 9)}" y="${rowY.sun - 9}" text-anchor="end" class="m12 halo" fill="${C["fg-hot"]}">cursor</text>`);
  out.push(`<text x="${SW - 2}" y="${rowY.earth - 6}" text-anchor="end" class="t12 halo" fill="${C.muted}">brightness = share of the disc visible · hatched = hidden ≥ 2 days</text>`);
  out.push(`</svg>`);
  return { svg: out.join(""), x, SW, HT, rowY, rowH };
}

// ======================================================================================================== DISC VIEWS
/** Disc cut by the skyline, drawn at TRUE angular size: same degrees-per-pixel on both axes. */
export function discView(X, kind, o = {}) {
  const { S, E, H, tl, ci } = X;
  const B = kind === "sun" ? S : E, now = kind === "sun" ? X.sunNow : X.earthNow;
  const color = kind === "sun" ? C.sun : C.earth;
  const size = o.size ?? 196;
  let az0, el0, half;
  const fut = [];
  if (kind === "sun") { half = o.half ?? 1.3; az0 = now.az - 0.1; el0 = now.el + 0.05; }
  else {
    const tEnd = o.untilIdx ?? Math.min(X.i1, ci + 24 * 3);
    for (let i = ci; i <= tEnd; i++) fut.push(i);
    let aMin = now.az, aMax = now.az, eMin = now.el - now.r, eMax = Math.max(0.4, now.el + now.r);
    for (const i of fut) { aMin = Math.min(aMin, B.az[i]); aMax = Math.max(aMax, B.az[i]); eMin = Math.min(eMin, B.el[i] - B.r[i]); eMax = Math.max(eMax, B.el[i] + B.r[i]); }
    const aLo = aMin - 1.0, aHi = Math.max(aMax, now.az) + now.r + 1.5;
    half = Math.max((aHi - aLo) / 2, (eMax - eMin) / 2 + 0.8, 3.0);
    az0 = (aLo + aHi) / 2; el0 = (eMin + eMax) / 2;
  }
  const k = size / (2 * half);                                           // px per degree (both axes)
  const X_ = (az) => size / 2 + (az - az0) * k, Y_ = (el) => size / 2 - (el - el0) * k;
  const cosE = Math.cos(el0 * D2R);
  const id = uid("dv");
  const pts = [];
  const a0 = az0 - half / cosE - 0.3, a1 = az0 + half / cosE + 0.3;
  for (let a = Math.floor(a0 / 0.25) * 0.25; a <= a1 + 0.25; a += 0.25) pts.push([X_(a), Y_(skylineAt(H, a))]);
  const skyline = "M" + pts.map((p) => `${fx(p[0])},${fx(p[1])}`).join("L");
  const gnd = `${skyline}L${fx(pts[pts.length - 1][0])},${size + 5}L${fx(pts[0][0])},${size + 5}Z`;
  const skyP = `${skyline}L${fx(pts[pts.length - 1][0])},-5L${fx(pts[0][0])},-5Z`;
  const r = now.r * k, cx = X_(now.az), cy = Y_(now.el);
  const o_ = [`<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${kind} disc against the skyline">`];
  o_.push(`<defs><clipPath id="${id}s"><path d="${skyP}"/></clipPath><clipPath id="${id}g"><path d="${gnd}"/></clipPath><clipPath id="${id}v"><rect width="${size}" height="${size}"/></clipPath>${hatchDefs(id + "h", color, 5, 1.3, 0.95)}${hatchDefs(id + "hf", color, 5, 1.0, 0.45)}</defs>`);
  o_.push(`<rect width="${size}" height="${size}" fill="${C.plate}"/>`);
  o_.push(`<g clip-path="url(#${id}v)">`);
  const gstep = half > 2.5 ? 2 : 1;
  for (let d = Math.ceil((el0 - half) / gstep) * gstep; d <= el0 + half; d += gstep) o_.push(`<line x1="0" x2="${size}" y1="${fx(Y_(d))}" y2="${fx(Y_(d))}" stroke="${C["line-strong"]}" stroke-width="0.6" opacity="0.7"/>`);
  for (let d = Math.ceil((az0 - half) / gstep) * gstep; d <= az0 + half; d += gstep) o_.push(`<line y1="0" y2="${size}" x1="${fx(X_(d))}" x2="${fx(X_(d))}" stroke="${C["line-strong"]}" stroke-width="0.6" opacity="0.7"/>`);
  if (Math.abs(el0) < half) o_.push(`<line x1="0" x2="${size}" y1="${fx(Y_(0))}" y2="${fx(Y_(0))}" stroke="${C["control-line"]}" stroke-width="1" stroke-dasharray="4 3"/><text x="${size - 5}" y="${fx(Y_(0) - 4)}" text-anchor="end" class="m11" fill="${C.muted}">0° level</text>`);
  o_.push(`<path d="${gnd}" fill="${C["terrain-fill"]}"/>`);
  o_.push(`<path d="${skyline}" fill="none" stroke="${C.horizon}" stroke-width="1.7"/>`);
  let ghosts = "";
  if (kind === "sun") {
    for (const dh of [-2, -1, 1, 2]) {
      const i = ci + dh; if (i < X.i0 || i > X.i1) continue;
      const gx = X_(S.az[i]), gy = Y_(S.el[i]), gr = S.r[i] * k;
      ghosts += `<circle cx="${fx(gx)}" cy="${fx(gy)}" r="${fx(gr)}" fill="${mix(color, 38)}" clip-path="url(#${id}s)"/><circle cx="${fx(gx)}" cy="${fx(gy)}" r="${fx(gr)}" fill="url(#${id}hf)" clip-path="url(#${id}g)"/><circle cx="${fx(gx)}" cy="${fx(gy)}" r="${fx(gr)}" fill="none" stroke="${color}" stroke-width="1" stroke-dasharray="2 2" opacity="0.75"/>`;
      ghosts += `<text x="${fx(Math.max(16, Math.min(size - 16, gx)))}" y="${fx(gy + gr + 15)}" text-anchor="middle" class="m11 halo-g" fill="${C["fg-press"]}">${dh > 0 ? "+" : "−"}${Math.abs(dh)}h</text>`;
    }
    ghosts += `<g stroke="${C["fg-press"]}" stroke-width="1.4" fill="none"><path d="M${size - 52},16h-44m8,-5l-8,5l8,5"/></g><text x="${size - 8}" y="20" text-anchor="end" class="m11" fill="${C["fg-press"]}">later</text>`;
  } else {
    let d = "";
    for (const i of fut) d += `${i === fut[0] ? "M" : "L"}${fx(X_(B.az[i]))},${fx(Y_(B.el[i]))}`;
    ghosts += `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
    for (let dd = 1; dd <= 8; dd++) { const i = ci + dd * 24; if (i > fut[fut.length - 1]) break; ghosts += `<circle cx="${fx(X_(B.az[i]))}" cy="${fx(Y_(B.el[i]))}" r="2.8" fill="${color}" stroke="${C.plate}"/>`; }
    const mark = (i, line2) => {
      const px = X_(B.az[i]), py = Y_(B.el[i]), pr = B.r[i] * k;
      ghosts += `<circle cx="${fx(px)}" cy="${fx(py)}" r="${fx(pr)}" fill="none" stroke="${color}" stroke-width="1.3" stroke-dasharray="3 3"/>`;
      const lab = L.mkLabel({ id: "mark" + i, lines: [{ t: `${fmtD(tl.t[i])} ${L.hh(tl.t[i])}:00`, cls: "m11", halo: "halo-g" }, { t: line2, cls: "m11", halo: "halo-g" }], fill: color,
        cands: [{ x: px + pr + 5, y: py - 2, anchor: "start" }, { x: px - pr - 5, y: py - 2, anchor: "end" }, { x: px, y: py + pr + 14, anchor: "middle" }, { x: px, y: py - pr - 16, anchor: "middle" }, { x: Math.min(size - 4, px + pr + 60), y: py + pr + 14, anchor: "end" }] });
      const obs = [{ x0: cx - r, x1: cx + r, y0: cy - r - 16, y1: cy + r }, { x0: px - pr, x1: px + pr, y0: py - pr, y1: py + pr }, { x0: 4, x1: 12 + k + 22, y0: size - 20, y1: size - 2 }, { x0: size - 52, x1: size - 2, y0: size - 20, y1: size - 2 }];
      const pl = L.layoutLabels([lab], obs, { x0: 3, x1: size - 3, y0: 12, y1: size - 3 });
      for (const p of pl) ghosts += L.labelSVG(p);
    };
    if (o.fullIdx > 0) mark(o.fullIdx, "whole disc up");
    if (o.hideIdx > 0) mark(o.hideIdx, "all hidden");
  }
  // how far the skyline is above a hidden body (the one number that explains "hidden")
  const sk = skylineAt(H, now.az), top = now.el + now.r;
  if (top < sk) {
    const ax = cx + r + 9;
    ghosts += `<g stroke="${C["fg-hot"]}" stroke-width="1.3" fill="none"><path d="M${fx(ax)},${fx(Y_(top))}V${fx(Y_(sk))}"/><path d="M${fx(ax - 3.5)},${fx(Y_(sk) + 6)}l3.5,-6l3.5,6"/><path d="M${fx(ax - 3.5)},${fx(Y_(top) - 6)}l3.5,6l3.5,-6"/></g>`;
    ghosts += `<text x="${fx(ax + 7)}" y="${fx((Y_(top) + Y_(sk)) / 2 + 4)}" class="m11 halo-g" fill="${C["fg-hot"]}">${(sk - top).toFixed(2)}°</text>`;
  }
  ghosts += `<text x="${size - 7}" y="${size - 7}" text-anchor="end" class="m11" fill="${C.horizon}">ground</text>`;
  if (kind === "earth") ghosts += `<text x="${fx(Math.max(18, cx))}" y="${fx(cy - r - 7)}" text-anchor="middle" class="m11 halo" fill="${color}">now</text>`;
  o_.push(ghosts);
  o_.push(`<circle cx="${fx(cx)}" cy="${fx(cy)}" r="${fx(r)}" fill="${color}" clip-path="url(#${id}s)"/>`);
  o_.push(`<circle cx="${fx(cx)}" cy="${fx(cy)}" r="${fx(r)}" fill="url(#${id}h)" clip-path="url(#${id}g)"/>`);
  o_.push(`<circle cx="${fx(cx)}" cy="${fx(cy)}" r="${fx(r)}" fill="none" stroke="${C["fg-hot"]}" stroke-width="1.3" stroke-dasharray="3 2.5"/>`);
  o_.push(`</g>`);
  o_.push(`<g><line x1="8" x2="${fx(8 + k)}" y1="${size - 9}" y2="${size - 9}" stroke="${C["fg-press"]}" stroke-width="2"/><line x1="8" x2="8" y1="${size - 13}" y2="${size - 5}" stroke="${C["fg-press"]}"/><line x1="${fx(8 + k)}" x2="${fx(8 + k)}" y1="${size - 13}" y2="${size - 5}" stroke="${C["fg-press"]}"/><text x="${fx(8 + k + 6)}" y="${size - 5}" class="m11 halo-g" fill="${C["fg-press"]}">1°</text></g>`);
  o_.push(`<rect x="0.5" y="0.5" width="${size - 1}" height="${size - 1}" fill="none" stroke="${C["control-line"]}" opacity="0.8"/>`);
  o_.push(`</svg>`);
  return { svg: o_.join(""), k, half, size, spanTxt: `${(2 * half).toFixed(1)}° × ${(2 * half).toFixed(1)}°` };
}

/** three-state share bar (whole / partly / hidden ...) as HTML. segs = [{f, label, bg}] */
const shareBar = (segs, title) => `<div class="sk-share"><div class="sharehead"><span>${title}</span>${CALC}<div class="bar">${segs.filter((s) => s.f > 0).map((s) => `<i style="flex:${s.f};background:${s.bg}"></i>`).join("")}</div></div><div class="leg">${segs.map((s) => `<span><b style="background:${s.bg}"></b>${s.label} <em>${(s.f * 100).toFixed(1)} %</em></span>`).join("")}</div></div>`;

// ======================================================================================================== PAGE
export async function render2d(opts = {}) {
  const o = { site: "connecting-ridge", win: "year", cursor: "2027-04-15T18:00:00Z", ...opts };
  await Promise.all(['400 14px "IBM Plex Sans"', '500 14px "IBM Plex Sans"', '600 14px "IBM Plex Sans"', '400 12px "IBM Plex Mono"', '500 12px "IBM Plex Mono"', '600 12px "IBM Plex Mono"'].map((f) => document.fonts.load(f)));
  L.initTokens();
  const X = await L.loadSky(o.site, o.win, o.cursor);
  const { tl, S, E, H, ci } = X;
  const name = SITE_LABEL[o.site], noun = SITE_NOUN[o.site];
  const winTxt = { "30d": "these 30 days", "90d": "these 90 days", year: "2027" }[o.win];
  const lds = X.longestSunDark;
  const dsStart = tl.t[lds.a], dsEnd = tl.t[lds.b] + tl.stepMs;
  const sunPct = pctF(X.sunSum.visible_time_fraction), flatPct = pctF(X.sunFlat.visible_time_fraction), earthPct = pctF(X.earthSum.visible_time_fraction);
  const hours = lds.n;
  const log = (...a) => console.log("[sky]", ...a);
  log(`site=${name} win=${o.win} cursor=${fmtDTU(X.cursorMs)} step=${tl.stepMs / 3600000}h window-file max diff=${X.windowFileMaxDiffDeg.toFixed(5)}°`);
  log(`sun max el ${X.sunMaxEl.toFixed(3)}° (at ${fmtDTU(X.sunMaxAt)}), min ${X.sunMinEl.toFixed(3)}°; lap ${X.lapDays.toFixed(2)} d (${X.laps.toFixed(2)} laps, ${X.sunAzRateDegPerDay.toFixed(2)}°/d); passes ${X.passes.length} (${X.passes.filter((p) => p.full).length} full)`);
  log(`sun in view (API terrain) ${sunPct}; flat ${flatPct} (+${((X.sunSum.visible_time_fraction - X.sunFlat.visible_time_fraction) * 100).toFixed(1)} pts); whole disc ${pctF(X.sunSum.fully_visible_time_fraction)}; mean visible disc ${pctF(X.sunSum.mean_visible_disk_fraction)}; longest hidden API ${(X.sunSum.longest_hidden_s / 3600).toFixed(1)} h vs mine ${hours} h`);
  log(`longest dark spell ${fmtDTU(dsStart)} -> ${fmtDTU(dsEnd)} = ${hours} h = ${(hours / 24).toFixed(2)} d; dark runs ${X.sunDark.length}; sunlit windows ${X.sunSum.visible_windows.length}`);
  log(`earth in view ${earthPct}; flat ${pctF(X.earthFlat.visible_time_fraction)}; el ${X.earthMinEl.toFixed(2)}..${X.earthMaxEl.toFixed(2)}; az ${X.earthAzMin.toFixed(1)}..${X.earthAzMax.toFixed(1)}; longest outage ${X.longestEarthDark.n} h (API ${(X.earthSum.longest_hidden_s / 3600).toFixed(1)} h) ${fmtDTU(tl.t[X.longestEarthDark.a])} -> ${fmtDTU(tl.t[X.longestEarthDark.b] + tl.stepMs)}; LOS split clear ${pctF(X.losSplit.clear)} blocked ${pctF(X.losSplit.blocked)} below ${pctF(X.losSplit.below)}; whole-disc ${pctF(X.earthSum.fully_visible_time_fraction)}`);
  log(`both ${pctF(X.bothFrac)} neither ${pctF(X.neitherFrac)}; skyline above 0° over ${pctF(X.skyAbove0Frac)} of the compass (below ${pctF(1 - X.skyAbove0Frac)})`);
  log(`skyline high ${X.skyHigh.el.toFixed(3)}° @ ${X.skyHigh.az}°, low ${X.skyLow.el.toFixed(3)}° @ ${X.skyLow.az}°, range ${(H.maxRangeM / 1000)} km, truncated ${X.truncatedCount}, surface ${H.surfaceHeightM} m, eye ${H.observerHeightM} m`);
  log(`cursor sun az ${X.sunNow.az.toFixed(2)} el ${X.sunNow.el.toFixed(3)} r ${X.sunNow.r.toFixed(4)} vis ${X.sunNow.vis.toFixed(4)} (geom ${X.sunNow.geomVis.toFixed(3)}) skyline ${X.sunNow.hEl.toFixed(3)}; earth az ${X.earthNow.az.toFixed(2)} el ${X.earthNow.el.toFixed(3)} r ${X.earthNow.r.toFixed(4)} vis ${X.earthNow.vis.toFixed(4)} (geom ${X.earthNow.geomVis.toFixed(3)}) skyline ${X.earthNow.hEl.toFixed(3)} los ${X.earthNow.los}`);

  const stage = document.getElementById("stage");
  const pano = buildPano(X, o);
  const strip = buildStrip(X, o);
  const earthWhere = X.earthAzSpan > 90 ? "all around the sky" : `in the ${compass8((X.earthAzMin + X.earthAzMax) / 2)} (az ${X.earthAzMin.toFixed(0)}°–${X.earthAzMax.toFixed(0)}°)`;
  const N = (v, cls = "") => `<span class="n ${cls}">${v}</span>`;
  const ptsGain = (X.sunSum.visible_time_fraction - X.sunFlat.visible_time_fraction) * 100;
  const headline = `From ${name} the Sun hugs the horizon: it never climbs above ${N(absdeg(X.sunMaxEl, 2), "sun")} and the terrain skyline hides it for up to ${N((hours / 24).toFixed(1), "ground")} days in a row <span class="dim" style="font-weight:500">(${fmtD(dsStart)} → ${fmtD(dsEnd)})</span>${CALC}`;
  const sub = `The Sun is above the skyline ${N(sunPct, "sun")} of ${winTxt} — ${ptsGain >= 0 ? `more than the ${flatPct} a flat, hill-free Moon would give, because ${N((100 * (1 - X.skyAbove0Frac)).toFixed(0) + " %", "ground")} of this ${noun}'s skyline lies below the level horizon` : `less than the ${flatPct} a flat, hill-free Moon would give`}. The Earth is in view ${N(earthPct, "earth")}, ${X.earthAzSpan > 90 ? "wandering" : "hanging low"} ${earthWhere}, from ${N(absdeg(X.earthMinEl))} ${X.earthMinEl < 0 ? "below" : "above"} to ${N(absdeg(X.earthMaxEl))} above the level horizon; its longest outage is ${N((X.longestEarthDark.n / 24).toFixed(1), "earth")} days.`;

  const sN = X.sunNow, eN = X.earthNow;
  const sunSpell = X.sunSpellNow;
  // ---- Sun card text
  let sunP1, sunP2 = "";
  if (sN.vis >= 1) sunP1 = "The whole disc is above the skyline.";
  else if (sN.vis > 0) sunP1 = `${((1 - sN.vis) * 100).toFixed(0)} % of the disc is hidden behind the ridge.`;
  else { const gap = sN.hEl - (sN.el + sN.r); sunP1 = gap > 0 ? `The ridge line is ${gap.toFixed(2)}° above the Sun's upper edge, so none of the disc shows.` : "The whole disc is behind the ground."; }
  if (sunSpell) sunP2 = `Hidden since <b>${fmtDT(tl.t[sunSpell.a])}</b> UTC (${L.fmtDur((X.cursorMs - tl.t[sunSpell.a]) / 3600000)} ago); back in view <b>${fmtDT(tl.t[sunSpell.b] + tl.stepMs)}</b> UTC, in ${L.fmtDur((tl.t[sunSpell.b] + tl.stepMs - X.cursorMs) / 3600000)}.`;
  else if (sN.vis > 0 && X.sunNextHidden > 0) { const i = X.sunNextHidden; const run = X.sunDark.find((r) => r.a === i); sunP2 = `Fully hidden from <b>${fmtDT(tl.t[i])}</b>${run ? ` — for <b>${L.fmtDur(run.n)}</b>, until ${fmtDT(tl.t[run.b] + tl.stepMs)}` : ""}.`; }
  // ---- Earth card text + the future path the disc view needs
  let earthP1, earthP2 = "", earthFull = -1, earthHide = -1, untilIdx;
  if (eN.vis >= 1) earthP1 = "The whole disc is above the skyline.";
  else if (eN.vis > 0) {
    const trend = E.el[Math.min(X.i1, ci + 1)] - E.el[ci];
    earthP1 = `${((1 - eN.vis) * 100).toFixed(0)} % of the disc is cut off by the ridge; the Earth is ${trend < 0 ? "sinking behind it" : "rising above it"}.`;
    if (trend < 0 && X.earthNextHidden > 0) {
      earthHide = X.earthNextHidden; let nv = -1, nf = -1;
      for (let j = earthHide; j <= X.i1; j++) { if (nv < 0 && E.vis[j] > 0) nv = j; if (nv > 0 && E.vis[j] >= 0.999) { nf = j; break; } }
      earthP2 = `Fully hidden from <b>${fmtDT(tl.t[earthHide])}</b> UTC (in ${L.fmtDur((tl.t[earthHide] - X.cursorMs) / 3600000)})${nv > 0 ? `; first sliver back <b>${fmtDT(tl.t[nv])}</b>${nf > 0 ? `, whole disc by ${fmtD(tl.t[nf])} ${L.hh(tl.t[nf])}:00` : ""}` : ""}.`;
      untilIdx = Math.min(X.i1, earthHide + 24);
    }
  } else {
    earthP1 = eN.los === "below_geometric_horizon" ? "Hidden by the Moon itself: the ground curves away below the horizon line." : "Hidden behind terrain.";
    if (X.earthNextVisible > 0) {
      const i = X.earthNextVisible;
      for (let j = i; j <= X.i1; j++) if (E.vis[j] >= 0.999) { earthFull = j; break; }
      earthP2 = `First sliver above the skyline <b>${fmtDT(tl.t[i])}</b> (in ${L.fmtDur((tl.t[i] - X.cursorMs) / 3600000)})${earthFull > 0 ? `; whole disc clear by <b>${fmtDT(tl.t[earthFull])}</b>` : ""}.`;
      untilIdx = earthFull > 0 ? Math.min(X.i1, earthFull + 12) : undefined;
    }
  }
  const sunView = discView(X, "sun", { size: 164 });
  const earthView = discView(X, "earth", { size: 164, untilIdx, fullIdx: earthFull, hideIdx: earthHide });
  const lvs = X.sunSum.longest_visible_s / 86400;
  const sunNote = `<p class="note">${X.sunSum.visible_windows.length} sunlit windows in ${winTxt}; the longest lasts ${X.sunSum.longest_visible_censored ? "at least " : ""}<b>${lvs.toFixed(1)} days</b>${X.sunSum.longest_visible_censored ? " (it is still going when the data ends)" : ""}.</p>`;
  const sunShare = shareBar([{ f: X.sunSum.fully_visible_time_fraction, label: "whole disc", bg: C.sun }, { f: X.sunSum.visible_time_fraction - X.sunSum.fully_visible_time_fraction, label: "partly hidden", bg: `repeating-linear-gradient(135deg, ${C.sun} 0 3px, ${C.plate} 3px 6px)` }, { f: 1 - X.sunSum.visible_time_fraction, label: "hidden", bg: C["line-strong"] }], `Sun over ${winTxt}`);
  const earthShare = shareBar([{ f: X.earthSum.fully_visible_time_fraction, label: "whole disc", bg: C.earth }, { f: X.losSplit.clear - X.earthSum.fully_visible_time_fraction, label: "cut by ridge", bg: `repeating-linear-gradient(135deg, ${C.earth} 0 3px, ${C.plate} 3px 6px)` }, { f: X.losSplit.blocked, label: "blocked by terrain", bg: C.horizon }, { f: X.losSplit.below, label: "below horizon", bg: C["line-strong"] }], `Earth over ${winTxt}`);

  // legend glyphs for the how-to box
  const gl = (vis) => { const h = uid("gh"); return `<svg width="16" height="16" viewBox="-8 -8 16 16" style="vertical-align:-3px;background:none">${`<defs>${hatchDefs(h, C.sun, 3.6, 1.1)}</defs>`}${dotSVG(0, 0, vis, C.sun, h, 5.6)}</svg>`; };

  stage.innerHTML = `
  <span class="planned-chip">Planned design</span>
  <div class="sk-head" id="pagehead"><h1>Illumination &amp; Earth · ${esc(name)}</h1><span class="mono dim">${Math.abs(tl.site.latitude_deg).toFixed(3)}°${tl.site.latitude_deg < 0 ? "S" : "N"} · ${tl.site.longitude_deg.toFixed(3)}°E</span>${DERIVED}<span class="dim small">DEM tile centre, not a landing point</span></div>
  <section class="sk-card" id="skycard">
    <div class="sk-cardhead">
      <h2>Sky from the site ${CALC}</h2>
      <div class="sk-ctrl" id="winctrl"><span class="dim small">window</span>
        <div class="segmented" role="group" aria-label="Window"><button aria-pressed="${o.win === "30d"}">30 days</button><button aria-pressed="${o.win === "90d"}">90 days</button><button aria-pressed="${o.win === "year"}">Year 2027</button></div>
        <span class="epoch">cursor ${fmtDTU(X.cursorMs)}</span></div>
    </div>
    <p class="sk-headline" id="headline">${headline}</p>
    <p class="sk-sub" id="sub">${sub}</p>
    <div class="sk-pano" id="panowrap">${pano.svg}</div>
    <div class="sk-keyrow">
      <div class="howto" id="howto"><div><b>How to read this</b> Across: compass direction (north at both ends). Up: height above the level horizon, <b>stretched ×${pano.exag.toFixed(0)}</b>. One dot = one day; time runs <b>right → left</b>, so each Sun pass <i>starts</i> at the right edge: the dates there (listed by height, not date; <b>bold</b> = this pass). ${gl(1)} whole disc ${gl(0.5)} part hidden ${gl(0)} hidden (hatched). <b>Bright</b> = the 30 days around the cursor (dashed box on the year strip); <b>faint</b> = the ${Math.max(0, X.passes.filter((p) => p.full).length - 1)} other passes of ${winTxt}.</div></div>
      <div class="sk-readout" id="readout"><div class="rt"><span>At the cursor</span><b>${fmtDTU(X.cursorMs)}</b></div>
        <table><thead><tr><th></th><th>az</th><th>el</th><th>skyline</th><th>visible</th></tr></thead><tbody>
        <tr><td><b class="sun-text">SUN</b></td><td>${sN.az.toFixed(1)}°</td><td>${sgn(sN.el, 2)}</td><td>${sgn(sN.hEl, 2)}</td><td><b>${(sN.vis * 100).toFixed(0)} %</b></td></tr>
        <tr><td><b class="earth-text">EARTH</b></td><td>${eN.az.toFixed(1)}°</td><td>${sgn(eN.el, 2)}</td><td>${sgn(eN.hEl, 2)}</td><td><b>${(eN.vis * 100).toFixed(0)} %</b></td></tr></tbody></table>
        <div class="rcap"><b>skyline</b> = the ground's edge in that compass direction; a body below it is hidden, a body across it is partly hidden.</div></div>
    </div>
    <div class="sk-strip" id="stripwrap">
      <div class="gut">
        <div class="cap"><span class="dim">Share of ${winTxt} in view</span>${CALC}</div>
        <div class="row r1"><span class="num sun-text">${sunPct.replace(" %", "")}<small> %</small></span><span class="lab"><b class="sun-text">Sun</b>above the skyline</span></div>
        <div class="row r2"><span class="num earth-text">${earthPct.replace(" %", "")}<small> %</small></span><span class="lab"><b class="earth-text">Earth</b>in line of sight</span></div>
        <div class="joint">Sun and Earth together <b>${pctF(X.bothFrac)}</b> of the time · neither <b>${pctF(X.neitherFrac)}</b></div>
      </div>
      ${strip.svg}
    </div>
    <div class="sk-discs" id="discs">
      <div class="sk-dcard" id="sundisc">
        <div class="dh"><span class="sun-text">Sun</span><span class="dim" style="font-weight:400">at the cursor</span>${MODEL}${CALC}<span class="kick">true size · disc ${(2 * sN.r).toFixed(2)}° wide · ${sunView.spanTxt} view</span></div>
        <div class="body">${sunView.svg}
          <div class="txt">
            <div class="big"><span class="num sun-text">${(sN.vis * 100).toFixed(0)}<small>%</small></span><span class="cap">of the Sun is visible</span></div>
            <p>${sunP1}</p>
            <p class="dim">${sunP2}</p>
          </div>
        </div>
        ${sunShare}${sunNote}
      </div>
      <div class="sk-dcard" id="earthdisc">
        <div class="dh"><span class="earth-text">Earth</span><span class="dim" style="font-weight:400">at the cursor</span>${MODEL}${CALC}<span class="kick">true size · disc ${(2 * eN.r).toFixed(2)}° wide · ${earthView.spanTxt} view</span></div>
        <div class="body">${earthView.svg}
          <div class="txt">
            <div class="big"><span class="num earth-text">${(eN.vis * 100).toFixed(0)}<small>%</small></span><span class="cap">of the Earth is visible</span></div>
            <p>${earthP1}</p>
            <p class="dim">${earthP2}</p>
          </div>
        </div>
        ${earthShare}
      </div>
    </div>
    <div class="sk-foot"><div><b>Earth visibility is geometric line of sight only</b> — it does not imply a radio link. Disc drawings illustrate the computed geometry to scale; the percentages are the computed values.</div><div>Skyline: LOLA 240 m DEM, ${H.az.length} azimuths (0.25°), rays to ${H.maxRangeM / 1000} km, ${X.truncatedCount ? X.truncatedCount + " truncated" : "none truncated"}. Eye ${H.observerHeightM} m above the surface. Sun and Earth positions: JPL DE440.</div></div>
  </section>`;
  const st = stage.getBoundingClientRect();
  const frac = (sel, fx_ = 0.5, fy_ = 0.5) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { x: +((r.left - st.left + r.width * fx_) / st.width).toFixed(3), y: +((r.top - st.top + r.height * fy_) / st.height).toFixed(3) }; };
  const panoR = document.getElementById("pano").getBoundingClientRect();
  const atPano = (b, fxx = 0.5, fyy = 0.5) => b ? { x: +((panoR.left - st.left + b.x0 + (b.x1 - b.x0) * fxx) / st.width).toFixed(3), y: +((panoR.top - st.top + b.y0 + (b.y1 - b.y0) * fyy) / st.height).toFixed(3) } : null;
  window.__PINS = {
    headline: frac("#headline", 0.5, 0.5), sub: frac("#sub", 0.5, 0.5), howto: frac("#howto", 0.04, 0.5), readout: frac("#readout", 0.5, 0.5), pano: frac("#pano", 0.5, 0.5), winctrl: frac("#winctrl", 0.5, 0.5),
    callout: atPano(X.placed.callout), bracket: atPano(X.placed.bracket), skyhigh: atPano(X.placed.skyhigh, 0.1), skylow: atPano(X.placed.skylow, 0.1), earthlabel: atPano(X.placed.earthlabel, 0.2), sunlabel: atPano(X.placed.sunlabel, 0.8),
    passlabels: frac("#passlabels", 0.5, 0.5), strip: frac("#strip", 0.5, 0.5), stripgut: frac(".sk-strip .gut", 0.5, 0.5), sundisc: frac("#sundisc svg", 0.5, 0.5), earthdisc: frac("#earthdisc svg", 0.5, 0.5), earthshare: frac("#earthdisc .sk-share", 0.5, 0.5), foot: frac(".sk-foot", 0.2, 0.5),
    total: { w: st.width, h: st.height },
  };
  log("pins " + JSON.stringify(window.__PINS));
  window.__X = X;
  window.__READY__ = true;
}
