// units/sky/sky3d-dome.js — "The whole sky at once": the same scene as sky3d.js seen from OUTSIDE the sky dome (three.js), so the 360 deg ring of the Sun's lap,
// the Earth's small loop and the real skyline wall can be seen together. Same numbers, same colours, same day dots as the first-person picture.
import { THREE, makeRenderer, renderStill } from "/shared/three-kit.js";
import { DAY } from "/shared/data.js";
import * as L from "./sky-lib.js";
const { D2R, C, fx, esc, mix, uid, CALC, DERIVED, sgn, absdeg, pctF, fmtD, fmtDT, fmtDTU, compass16, compass8, SITE_LABEL, SITE_NOUN, dotSVG, hatchDefs, layoutLabels, mkLabel, labelSVG, chordForVisible, skylineAt, pieces } = L;
const box = (cx, cy, r) => ({ x0: cx - r, x1: cx + r, y0: cy - r, y1: cy + r });
const nearestOnBox = (b, px, py) => [Math.max(b.x0, Math.min(b.x1, px)), Math.max(b.y0, Math.min(b.y1, py))];
const circMean = (a, b) => { const x = Math.sin(a * D2R) + Math.sin(b * D2R), y = Math.cos(a * D2R) + Math.cos(b * D2R); return ((Math.atan2(x, y) / D2R) + 360) % 360; };

export async function renderDome(opts = {}) {
  const o = { site: "connecting-ridge", win: "year", cursor: "2027-04-15T18:00:00Z", K: 3, hfov: 104, W: 1400, H: 860, camEl: 26, camDist: 3.35, ...opts };
  await Promise.all(['400 14px "IBM Plex Sans"', '500 14px "IBM Plex Sans"', '600 14px "IBM Plex Sans"', '400 12px "IBM Plex Mono"', '500 12px "IBM Plex Mono"', '600 12px "IBM Plex Mono"'].map((f) => document.fonts.load(f)));
  L.initTokens();
  const X = await L.loadSky(o.site, o.win, o.cursor);
  const { tl, S, E, H, ta, tb, ci } = X;
  const { W, H: HT, K } = o;
  const name = SITE_LABEL[o.site], noun = SITE_NOUN[o.site];
  const sN = X.sunNow, eN = X.earthNow, ds = X.longestSunDark, de = X.longestEarthDark;
  const yaw = Math.round(circMean(sN.az, eN.az));
  const R = 100, RT = 0.96 * R;
  const V = (az, elp, r = R) => { const a = az * D2R, e = elp * D2R; return new THREE.Vector3(r * Math.cos(e) * Math.sin(a), r * Math.sin(e), -r * Math.cos(e) * Math.cos(a)); };
  const camera = new THREE.PerspectiveCamera(34, W / HT, 1, 2000);
  camera.position.copy(V(yaw + 180, o.camEl, o.camDist * R));
  camera.lookAt(0, -3, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const scrV = (v) => { const c = v.clone().applyMatrix4(camera.matrixWorldInverse); if (c.z > -1) return null; v = v.clone().project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * HT]; };
  const scr = (az, elTrue, r = RT) => scrV(V(az, K * elTrue, r));
  const col = (c) => new THREE.Color(c), lerpC = (a, b, t) => col(a).lerp(col(b), t);

  const renderer = makeRenderer({ width: W, height: HT, dsf: 2 });
  const stage = document.getElementById("stage"); stage.innerHTML = ""; stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  // the skyline wall = a bowl of ground whose rim is the REAL horizon mask (elevation x K), the lower hemisphere seen from outside
  {
    const n = H.el.length, Rw = 0.985 * R, pos = [], cs = [], idx = [];
    const rimLo = lerpC(C["terrain-fill"], C.horizon, 0.12), rimHi = lerpC(C["terrain-fill"], C.horizon, 0.38), deep = lerpC(C["terrain-fill"], C.plate, 0.80);
    for (let k = 0; k <= n; k++) {
      const az = (k % n) * 360 / n, e = H.el[k % n], t = (e - H.minEl) / (H.maxEl - H.minEl);
      const top = V(az, K * e, Rw), mid = V(az, K * e - 10, Rw), bot = V(az, -26, Rw);
      pos.push(top.x, top.y, top.z, mid.x, mid.y, mid.z, bot.x, bot.y, bot.z);
      const ct = rimLo.clone().lerp(rimHi, t), cm = ct.clone().lerp(deep, 0.6);
      cs.push(ct.r, ct.g, ct.b, cm.r, cm.g, cm.b, deep.r, deep.g, deep.b);
      if (k < n) { const a = k * 3; idx.push(a, a + 1, a + 3, a + 3, a + 1, a + 4, a + 1, a + 2, a + 4, a + 4, a + 2, a + 5); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); scene.add(m);
  }
  // the dome graticule as thin tubes: meridians every 30 deg, parallels every 2 deg of TRUE elevation (x K) + the level horizon
  const tube = (curve, r, colorHex, op = 1, segs = 64, order = 1, depth = true) => { const m = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, r, 5, false), new THREE.MeshBasicMaterial({ color: col(colorHex), transparent: true, opacity: op, depthWrite: false, depthTest: depth })); m.renderOrder = order; scene.add(m); return m; };
  for (let a = 0; a < 360; a += 30) { const pts = []; for (let e = -4; e <= 84; e += 2) pts.push(V(a, e, 0.99 * R)); tube(new THREE.CatmullRomCurve3(pts), 0.11, C["line-strong"], 0.9, 60); }
  for (const elp of [K * 2, K * 4, K * 6, 40, 60, 80]) { const pts = []; for (let a = 0; a <= 360; a += 4) pts.push(V(a, elp, 0.99 * R)); tube(new THREE.CatmullRomCurve3(pts, true), 0.09, C["line-strong"], 0.6, 120); }
  { const pts = []; for (let a = 0; a <= 360; a += 3) pts.push(V(a, 0, 0.99 * R)); tube(new THREE.CatmullRomCurve3(pts, true), 0.2, C["fg-press"], 0.9, 160, 2); }
  // your field of view (the first-person picture) as a translucent fan on the ground plane
  {
    const a1 = yaw - o.hfov / 2, a2 = yaw + o.hfov / 2, vs = [new THREE.Vector3(0, 0, 0)];
    for (let a = a1; a <= a2; a += 2) vs.push(V(a, 0, 0.985 * R));
    const pos = [], ix = []; vs.forEach((v) => pos.push(v.x, v.y, v.z)); for (let i = 1; i < vs.length - 1; i++) ix.push(0, i, i + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col(C["fg-hot"]), transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 1; scene.add(m);
    for (const a of [a1, a2]) tube(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), V(a, 0, 0.985 * R)]), 0.16, C["fg-press"], 0.9, 2, 2);
  }
  // tracks (same classes as the first-person picture), drawn x-ray (no depth test) so the far side stays readable
  const tubeW = 0.42;
  const cls = (B, i) => (B.vis[i] >= 0.999 ? 2 : B.vis[i] > 0 ? 1 : 0);
  const pts3 = (B, idx) => idx.map((i) => V(B.az[i], K * B.el[i], RT));
  const addT = (pts, r, hex, op, order) => { if (pts.length < 2) return; tube(new THREE.CatmullRomCurve3(pts, false, "centripetal"), r, hex, op, Math.max(2, Math.min(1500, pts.length * 2)), order, false); };
  const buildTrack = (B, hex, pad = 1) => {
    for (const p of pieces(B, ta, tb, (i) => cls(B, i))) {
      if (p.idx.length < 2) continue;
      if (p.k > 0) { addT(pts3(B, p.idx), tubeW * 2.1, C.plate, 0.85, 4); addT(pts3(B, p.idx), tubeW, hex, p.k === 1 ? 0.6 : 1, 5); }
      else for (let s = 0; s < p.idx.length - 1; s += 8) { const part = p.idx.slice(s, Math.min(p.idx.length, s + 5)); addT(pts3(B, part), tubeW * 1.8, C.plate, 0.8, 4); addT(pts3(B, part), tubeW * 0.85, hex, 0.95, 5); }
    }
  };
  buildTrack(E, C.earth); buildTrack(S, C.sun);
  // the longest dark spell as a bright arc above the ring (gold), with end ticks
  let spellDeg = 0; for (let i = ds.a + 1; i <= ds.b; i++) { let d = S.az[i] - S.az[i - 1]; if (d > 180) d -= 360; if (d < -180) d += 360; spellDeg += Math.abs(d); }
  { const arcEl = 15; const pieceIdx = pieces(S, ds.a, ds.b);
    for (const p of pieceIdx) { if (p.idx.length < 2) continue; for (let q = 0; q < p.idx.length - 1; q += 9) addT(p.idx.slice(q, Math.min(p.idx.length, q + 6)).map((i) => V(S.az[i], arcEl, RT)), 0.17, C.sun, 0.95, 6); }
    for (const i of [ds.a, ds.b]) addT([V(S.az[i], K * S.el[i] + 2, RT), V(S.az[i], arcEl + 2, RT)], 0.14, C.sun, 0.95, 6); }
  // sprites
  const texCache = new Map();
  const discTex = ({ vis, color, px, ring = false }) => {
    const key = [Math.round(vis * 20), color, px, ring].join("|"); if (texCache.has(key)) return texCache.get(key);
    const dsf = 2, Sz = px * dsf, cv = document.createElement("canvas"); cv.width = cv.height = Sz; const g = cv.getContext("2d"); g.scale(dsf, dsf);
    const c = px / 2, r = px / 2 - (ring ? 6 : 2.5);
    g.beginPath(); g.arc(c, c, r + 1.2, 0, 7); g.fillStyle = C.plate; g.globalAlpha = 0.86; g.fill(); g.globalAlpha = 1;
    const s = chordForVisible(vis), chordY = c - s * r;
    g.save(); g.beginPath(); g.arc(c, c, r - 0.4, 0, 7); g.clip();
    if (vis < 0.999) { g.save(); g.beginPath(); g.rect(0, Math.max(0, chordY), px, px); g.clip(); g.strokeStyle = color; g.globalAlpha = 0.9; g.lineWidth = Math.max(1.6, px / 26); const st = Math.max(5, px / 8); for (let k = -px; k < 2 * px; k += st) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + px, px); g.stroke(); } g.restore(); }
    if (vis > 0.004) { g.beginPath(); g.rect(0, 0, px, Math.min(px, chordY)); g.fillStyle = color; g.fill(); }
    g.restore();
    g.beginPath(); g.arc(c, c, r, 0, 7); g.strokeStyle = color; g.lineWidth = Math.max(2, px / 20); if (vis < 0.004) g.setLineDash([px / 10, px / 12]); g.stroke(); g.setLineDash([]);
    if (ring) { g.beginPath(); g.arc(c, c, r + 4, 0, 7); g.strokeStyle = C.plate; g.lineWidth = 5; g.stroke(); g.strokeStyle = C["fg-hot"]; g.lineWidth = 2; g.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
  };
  const sprite = (pos, world, tex, order = 8) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })); sp.position.copy(pos); sp.scale.set(world, world, 1); sp.renderOrder = order; scene.add(sp); return sp; };
  const dayIdx = []; for (let i = ta; i <= tb; i++) if (tl.t[i] % DAY === 0) dayIdx.push(i);
  const dotW = 3.3;
  for (const i of dayIdx) sprite(V(E.az[i], K * E.el[i], RT), dotW, discTex({ vis: E.vis[i], color: C.earth, px: 44 }));
  for (const i of dayIdx) sprite(V(S.az[i], K * S.el[i], RT), dotW, discTex({ vis: S.vis[i], color: C.sun, px: 44 }));
  sprite(V(eN.az, K * eN.el, RT), 7.5, discTex({ vis: eN.vis, color: C.earth, px: 80, ring: true }), 9);
  sprite(V(sN.az, K * sN.el, RT), 5.6, discTex({ vis: sN.vis, color: C.sun, px: 64, ring: true }), 10);
  { const g = new THREE.CircleGeometry(9, 48); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: lerpC(C["terrain-fill"], C.horizon, 0.25), side: THREE.DoubleSide })); m.position.y = -0.2; scene.add(m);
    const ringPts = []; for (let a = 0; a <= 360; a += 6) ringPts.push(new THREE.Vector3(9 * Math.sin(a * D2R), -0.1, -9 * Math.cos(a * D2R))); tube(new THREE.CatmullRomCurve3(ringPts, true), 0.18, C.horizon, 1, 60, 2); }
  // you (the observer): a small white pin at the centre of the ground
  { const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 7, 8), new THREE.MeshBasicMaterial({ color: col(C["fg-hot"]) })); stem.position.set(0, 3.5, 0); scene.add(stem);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), new THREE.MeshBasicMaterial({ color: col(C["fg-hot"]) })); ball.position.set(0, 8, 0); scene.add(ball);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(2.3, 20, 14), new THREE.MeshBasicMaterial({ color: col(C.plate), side: THREE.BackSide })); hl.position.copy(ball.position); scene.add(hl); }
  renderer.render(scene, camera);

  // ---------------------------------------------------------------- overlay: compass letters, labels, leaders
  const out = [];
  const poly = (pts) => { let d = "", pen = false; for (const p of pts) { if (!p) { pen = false; continue; } d += `${pen ? "L" : "M"}${fx(p[0])},${fx(p[1])}`; pen = true; } return d; };
  const HUD = { left: { x0: 16, y0: 680, x1: 440, y1: 846 }, right: { x0: 936, y0: 664, x1: 1384, y1: 846 } };
  let comp = "";
  for (const [t, a, major] of [["N", 0, 1], ["NE", 45, 0], ["E", 90, 1], ["SE", 135, 0], ["S", 180, 1], ["SW", 225, 0], ["W", 270, 1], ["NW", 315, 0]]) {
    const p = scrV(V(a, 0, 1.12 * R)); if (!p || [HUD.left, HUD.right].some((h) => p[0] > h.x0 - 10 && p[0] < h.x1 + 10 && p[1] > h.y0 - 10)) continue;
    comp += `<text x="${fx(p[0])}" y="${fx(p[1] + 5)}" text-anchor="middle" class="halo" font-family="var(--font-sans)" font-size="${major ? 17 : 14}" font-weight="${major ? 700 : 600}" fill="${major ? C.fg : C["fg-press"]}">${t}</text>`;
  }
  out.push(`<g id="compass">${comp}</g>`);
  const obst = [{ x0: 0, y0: 0, x1: W, y1: 112 }];
  const sPos = scr(sN.az, sN.el), ePos = scr(eN.az, eN.el), youPos = scrV(V(0, 90, 8));
  obst.push(box(sPos[0], sPos[1], 18), box(ePos[0], ePos[1], 24));
  // reserve room for the HUD cards (bottom corners)
  obst.push(HUD.left, HUD.right);
  for (let i = ta; i <= tb; i += 6) for (const B of [S, E]) { const p = scr(B.az[i], B.el[i]); if (p) obst.push(box(p[0], p[1], 6)); }
  for (let i = ds.a; i <= ds.b; i += 6) { const p = scr(S.az[i], 15 / K); if (p) obst.push(box(p[0], p[1], 4)); }
  for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) { const p = scrV(V(a, 0, 1.12 * R)); if (p) obst.push(box(p[0], p[1], 13)); }
  const bounds = { x0: 6, x1: W - 6, y0: 114, y1: HT - 6 };
  const items = [], add = (it) => { items.push(it); return it; };
  const sunC = C.sun, earC = C.earth;
  const rate = Math.abs(X.sunAzRateDegPerDay).toFixed(1);
  // labels (each tries several places; the placer keeps them apart)
  const L1 = (id, prio, fill, lines, p, offs, extra = {}) => { const l = add(mkLabel({ id, prio, fill, lines, ...extra })); l.cands = offs.map(([dx, dy, an]) => ({ x: p[0] + dx, y: p[1] + dy, anchor: an })); return l; };
  const callout = mkLabel({ id: "callout", prio: 0, lines: [{ t: sN.vis > 0 ? `Sun now: ${(sN.vis * 100).toFixed(0)} % visible` : "Sun behind the ridge: 0 % visible", cls: "t13", fill: sunC }, { t: `${fmtDT(tl.t[ci])} UTC · hidden since ${fmtDT(tl.t[X.sunSpellNow ? X.sunSpellNow.a : ci])}`, cls: "m11", fill: C["fg-press"] }] });
  callout.w += 22; callout.h += 12; callout.asc += 6; callout.cands = [];
  for (const dy of [0, 36, 72, -36]) for (const dx of [-250, -140, 20, 120]) callout.cands.push({ x: sPos[0] + dx - callout.w / 2 + (dx > 0 ? 40 : 0), y: sPos[1] - 62 - dy - callout.h + callout.asc, anchor: "start" });
  const [cPl] = layoutLabels([callout], obst, bounds);
  const cb = cPl.box, [clx, cly] = nearestOnBox(cb, sPos[0], sPos[1]);
  const obst2 = [...obst, { ...cb }];
  for (let t = 0; t <= 1; t += 0.06) obst2.push(box(clx + (sPos[0] - clx) * t, cly + (sPos[1] - 12 - cly) * t, 5));
  // spell arc label: at the middle of the arc
  const midI = Math.round((ds.a + ds.b) / 2), pArc = scr(S.az[midI], 15 / K);
  const lSpell = L1("spell", 1, sunC, [{ t: `Behind the ridge: ${L.fmtDur(ds.n)} = ${spellDeg.toFixed(0)}° of the Sun's ${360}° lap`, cls: "t13" }, { t: `${fmtDT(tl.t[ds.a])} → ${fmtDT(tl.t[ds.b] + tl.stepMs)} UTC (gold arc above the ring)`, cls: "m11" }], pArc, [[0, -22, "middle"], [0, -48, "middle"], [-120, -22, "middle"], [120, -22, "middle"], [0, 30, "middle"]]);
  lSpell.cands.push({ x: 20, y: 196, anchor: "start" }, { x: 20, y: 236, anchor: "start" }, { x: 20, y: 280, anchor: "start" });
  { const endLab = (id, i, txt, offs) => { const p = scrV(V(S.az[i], 15 + 2, RT)); if (!p) return; const l = L1(id, 2, sunC, [{ t: txt, cls: "m12" }], p, offs); l.leaderTo = p; };
    endLab("spellA", ds.a, `hidden from ${fmtDT(tl.t[ds.a])}`, [[0, -10, "middle"], [-12, -4, "end"], [12, -4, "start"]]);
    endLab("spellB", ds.b, `back ${fmtDT(tl.t[ds.b] + tl.stepMs)}`, [[0, -10, "middle"], [12, -4, "start"], [-12, -4, "end"]]); }
  const midS = ta + 24 * 1, pS = scr(S.az[midS], S.el[midS]);
  L1("sunname", 2, sunC, [{ t: `Sun · 30-day lap ${fmtD(tl.t[ta])} → ${fmtD(tl.t[tb])}`, cls: "t13" }, { t: `one dot per day · ${rate}° of azimuth a day · ${X.lapDays.toFixed(1)} days per lap`, cls: "m11" }], pS, [[-20, 54, "end"], [20, 54, "start"], [-20, 80, "end"], [20, 80, "start"], [-40, -40, "end"]]);
  items[items.length - 1].cands.push({ x: W - 20, y: 196, anchor: "end" }, { x: W - 20, y: 240, anchor: "end" }, { x: W - 20, y: 284, anchor: "end" });
  const eTop = X.earthTrailTop, eBot = X.earthTrailBot, pTop = scr(E.az[eTop], E.el[eTop]);
  L1("earthname", 2, earC, [{ t: "Earth · its own 30-day loop", cls: "t13" }, { t: `swings ${sgn(E.el[eTop])} (${fmtD(tl.t[eTop])}) … ${sgn(E.el[eBot])} (${fmtD(tl.t[eBot])})`, cls: "m11" }], pTop, [[16, 16, "start"], [-16, 16, "end"], [16, -18, "start"], [-16, -18, "end"], [-24, -76, "end"], [-24, -62, "end"], [-24, -50, "end"], [-60, -76, "end"], [-16, 44, "end"], [-16, 70, "end"], [-30, 100, "end"], [24, 50, "start"], [-90, -4, "end"]]);
  const eNow = L1("earthnow", 3, earC, [{ t: `Earth now: ${(eN.vis * 100).toFixed(0)} % visible`, cls: "t13" }, { t: `${((1 - eN.vis) * 100).toFixed(0)} % cut off by the ridge`, cls: "m11" }], ePos, [[34, 6, "start"], [-34, 6, "end"], [34, 30, "start"], [-34, -30, "end"], [70, 20, "start"], [100, 50, "start"], [-70, 20, "end"], [60, -50, "start"]]);
  eNow.leader = { to: ePos, r: 17, color: earC };
  const hiP = scr(X.skyHigh.az, X.skyHigh.el, 0.985 * R), loP = scr(X.skyLow.az, X.skyLow.el, 0.985 * R);
  const lh = L1("skyhigh", 4, C.horizon, [{ t: `Highest skyline point ${sgn(X.skyHigh.el, 2)}`, cls: "t12" }, { t: `az ${X.skyHigh.az.toFixed(0)}° · ${compass16(X.skyHigh.az)}`, cls: "m11" }], hiP, [[14, -16, "start"], [-14, -16, "end"], [14, 30, "start"], [-14, 30, "end"]]); lh.anchor = hiP;
  const loHidden = loP && [HUD.left, HUD.right].some((h) => loP[0] > h.x0 && loP[0] < h.x1 && loP[1] > h.y0 && loP[1] < h.y1);
  const ll = loHidden ? { dropped: true, id: 'skylow' } : L1("skylow", 4, C.horizon, [{ t: `Lowest skyline point ${sgn(X.skyLow.el, 2)}`, cls: "t12" }, { t: `az ${X.skyLow.az.toFixed(0)}° · ${compass16(X.skyLow.az)}`, cls: "m11" }], loP, [[14, 30, "start"], [-14, 30, "end"], [14, -16, "start"], [-14, -16, "end"], [-30, -44, "end"], [-60, -20, "end"], [-100, 10, "end"], [100, -40, "start"], [100, -70, "start"], [140, -20, "start"], [100, -100, "start"], [160, -50, "start"]]); if (!loHidden) ll.anchor = loP;
  L1("you", 2, C["fg-hot"], [{ t: `You: ${name}`, cls: "t13" }, { t: `eyes ${H.observerHeightM} m above the ground`, cls: "m11" }], youPos, [[16, 34, "start"], [-16, 34, "end"], [16, 4, "start"], [-16, 4, "end"], [18, 60, "start"]]);
  L1("fov", 5, C["fg-press"], [{ t: `your ${o.hfov}° field of view`, cls: "t11" }, { t: "(the first-person picture)", cls: "t11" }], scrV(V(yaw, 0, 0.62 * R)), [[0, 4, "middle"], [0, -14, "middle"], [-90, 30, "middle"], [90, 30, "middle"], [0, 60, "middle"]]);
  for (const i of dayIdx) { const d = new Date(tl.t[i]).getUTCDate(); if (!(d % 5 === 0 || d === 1)) continue; const p = scr(S.az[i], S.el[i]); if (!p) continue; L1("d" + i, 7, sunC, [{ t: fmtD(tl.t[i]), cls: "m11" }], p, [[0, 20, "middle"], [0, -14, "middle"], [0, 34, "middle"]], { halo: "halo" }); }
  const placed = layoutLabels(items, obst2, bounds); placed.unshift(cPl);
  let lab = "", leaders = "";
  for (const pl of placed) {
    const { it, c, box: b } = pl;
    if (it.id === "callout") { lab += `<rect x="${fx(b.x0)}" y="${fx(b.y0)}" width="${fx(b.x1 - b.x0)}" height="${fx(b.y1 - b.y0)}" rx="5" fill="${mix(C.plate, 94)}" stroke="${C["fg-hot"]}" stroke-width="1.2"/>`; let yy = b.y0 + 6 + it.lines[0].lh - 3; for (const l of it.lines) { lab += `<text x="${fx(b.x0 + 11)}" y="${fx(yy)}" class="${l.cls}" fill="${l.fill}">${esc(l.t)}</text>`; yy += l.lh; } leaders += `<line x1="${fx(clx)}" y1="${fx(cly)}" x2="${fx(sPos[0])}" y2="${fx(sPos[1] - 12)}" stroke="${C["fg-hot"]}" stroke-width="1.3"/>`; continue; }
    lab += labelSVG(pl, { halo: it.halo ?? "halo" });
    const tgt = it.anchor ?? (it.id === "spell" ? pArc : it.id === "sunname" ? pS : it.id === "earthname" ? pTop : it.id === "you" ? youPos : null);
    if (tgt) { const [lx, ly] = nearestOnBox({ x0: b.x0 - 2, x1: b.x1 + 2, y0: b.y0 - 1, y1: b.y1 + 2 }, tgt[0], tgt[1]); const vx = tgt[0] - lx, vy = tgt[1] - ly, d = Math.hypot(vx, vy) || 1; const stroke = it.anchor ? C.horizon : (it.fill ?? C.fg); leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(tgt[0] - vx / d * 5)}" y2="${fx(tgt[1] - vy / d * 5)}" stroke="${stroke}" stroke-width="1.2" opacity="0.85"/>` + (it.anchor ? `<circle cx="${fx(tgt[0])}" cy="${fx(tgt[1])}" r="3.4" fill="${C.horizon}" stroke="${C.plate}"/>` : ""); }
    if (it.leader) { const [lx, ly] = nearestOnBox(b, it.leader.to[0], it.leader.to[1]); const vx = it.leader.to[0] - lx, vy = it.leader.to[1] - ly, d = Math.hypot(vx, vy) || 1; leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(it.leader.to[0] - vx / d * it.leader.r)}" y2="${fx(it.leader.to[1] - vy / d * it.leader.r)}" stroke="${it.leader.color}" stroke-width="1.2"/>`; }
  }
  out.push(`<g id="leaders">${leaders}</g><g id="labels">${lab}</g>`);
  X.placed = Object.fromEntries(placed.map((p) => [p.it.id, p.box]));
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("id", "ov"); svg.setAttribute("width", W); svg.setAttribute("height", HT); svg.setAttribute("viewBox", `0 0 ${W} ${HT}`); svg.innerHTML = out.join("");
  stage.appendChild(svg);

  // ---------------------------------------------------------------- HUD
  const N = (v, cls = "") => `<span class="n ${cls}">${v}</span>`;
  const sunPct = pctF(X.sunSum.visible_time_fraction), flatPct = pctF(X.sunFlat.visible_time_fraction), earthPct = pctF(X.earthSum.visible_time_fraction);
  const hours = ds.n, dsStart = tl.t[ds.a], dsEnd = tl.t[ds.b] + tl.stepMs;
  const gl = (vis, color = C.sun) => { const h = uid("gh"); return `<svg width="18" height="18" viewBox="-9 -9 18 18"><defs>${hatchDefs(h, color, 3.6, 1.1)}</defs>${dotSVG(0, 0, vis, color, h, 6)}</svg>`; };
  const hud = document.createElement("div");
  hud.innerHTML = `
  <span class="planned-chip">Planned design</span>
  <div class="s3h headband" id="headband">
    <div class="sk-head"><h1>Illumination &amp; Earth · ${esc(name)}</h1><span class="mono dim">${Math.abs(tl.site.latitude_deg).toFixed(3)}°${tl.site.latitude_deg < 0 ? "S" : "N"} · ${tl.site.longitude_deg.toFixed(3)}°E</span>${DERIVED}<span class="dim small">DEM tile centre, not a landing point</span><span class="dim small">· 3D “whole sky” view</span></div>
    <p class="sk-headline" id="headline3">The Sun circles the whole horizon every ${N(X.lapDays.toFixed(1), "sun")} days but never climbs above ${N(absdeg(X.sunMaxEl, 2), "sun")}; the ground hides it for ${N((hours / 24).toFixed(1), "ground")} days in a row ${CALC}</p>
    <p class="sk-sub">The first-person scene seen from outside: you stand at the pin; the <b style="color:var(--horizon)">brown bowl</b> is the real skyline, <b class="sun">gold</b> the Sun's 30-day lap (${X.laps.toFixed(1)} laps in 2027), <b class="earth">blue</b> the Earth's loop.</p>
  </div>
  <div class="s3h s3c" id="cardL" style="left:${HUD.left.x0}px;top:${HUD.left.y0}px;width:${HUD.left.x1 - HUD.left.x0}px;height:${HUD.left.y1 - HUD.left.y0}px">
    <h3>How to read this</h3>
    <div class="dim" style="font-size:13px;line-height:1.4">The sky is a dome around you; <b style="color:var(--fg)">north is at the back</b> (N label). Height is <b style="color:var(--fg)">stretched ×${K}</b>: the Sun's real ±${absdeg(X.sunMaxEl, 2)} swing becomes a visible wave. One dot = one day. The white fan is what the first-person picture shows.</div>
    <ul style="list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:3px 10px;font-size:13px;color:var(--fg)"><li style="display:flex;align-items:center;gap:6px">${gl(1)} whole disc</li><li style="display:flex;align-items:center;gap:6px">${gl(0.5)} partly hidden</li><li style="display:flex;align-items:center;gap:6px">${gl(0)} hidden · dashed track</li><li style="display:flex;align-items:center;gap:6px"><svg width="18" height="18" viewBox="-9 -9 18 18"><circle r="6.5" fill="none" stroke="${C["fg-hot"]}" stroke-width="2"/></svg> time cursor</li></ul>
  </div>
  <div class="s3h s3c" id="cardR" style="left:${HUD.right.x0}px;top:${HUD.right.y0}px;width:${HUD.right.x1 - HUD.right.x0}px;height:${HUD.right.y1 - HUD.right.y0}px">
    <h3>Share of ${o.win === "year" ? "2027" : "the window"} in view ${CALC}<span class="kick">${fmtDTU(X.cursorMs)}</span></h3>
    <div class="shares4" style="margin-top:2px;padding-top:0;border:0"><div><div class="n sun-text">${sunPct.replace(" %", "")}<small>%</small></div><div class="l"><b>Sun</b> up</div></div><div><div class="n earth-text">${earthPct.replace(" %", "")}<small>%</small></div><div class="l"><b>Earth</b> up</div></div><div><div class="n" style="color:var(--fg)">${pctF(X.bothFrac).replace(" %", "")}<small>%</small></div><div class="l">both up</div></div><div><div class="n" style="color:var(--fg)">${pctF(X.neitherFrac).replace(" %", "")}<small>%</small></div><div class="l">neither</div></div></div>
    <div class="dim" style="margin-top:8px;font-size:13px;line-height:1.4">A flat, hill-free Moon would show the Sun ${flatPct}; this ridge's skyline adds ${((X.sunSum.visible_time_fraction - X.sunFlat.visible_time_fraction) * 100).toFixed(1)} points. Longest Earth outage ${L.fmtDur(de.n)} (${fmtD(tl.t[de.a])} → ${fmtD(tl.t[de.b] + tl.stepMs)}).</div>
    <div class="dim" style="margin-top:6px;font-size:13px;line-height:1.4"><span class="illus-inline">Illustration</span>Dome, ×${K} stretch and marker sizes are schematic. Earth visibility is geometric line of sight, not a radio link.</div>
  </div>`;
  stage.appendChild(hud);
  const st = stage.getBoundingClientRect(), fr = (x, y) => ({ x: +(x / W).toFixed(3), y: +(y / HT).toFixed(3) });
  const frs = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return fr(r.left - st.left + r.width / 2, r.top - st.top + r.height / 2); };
  const lb = (id) => { const b = X.placed[id]; return b ? fr((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2) : null; };
  window.__PINS3D = { headline: frs("#headline3"), ring: fr(sPos[0], sPos[1]), spell: lb("spell"), earth: lb("earthnow"), you: lb("you"), cardL: frs("#cardL"), cardR: frs("#cardR"), skyhigh: lb("skyhigh"), skylow: lb("skylow") };
  console.log("[sky3d-dome] sun", sPos.map(Math.round), "earth", ePos.map(Math.round), "spell deg", spellDeg.toFixed(1), "lap d", X.lapDays.toFixed(2), "laps", X.laps.toFixed(2), "dropped", items.filter((i) => i.dropped).map((i) => i.id).join(","));
  console.log("[sky3d-dome] pins " + JSON.stringify(window.__PINS3D));
  renderStill(renderer, scene, camera);
}
