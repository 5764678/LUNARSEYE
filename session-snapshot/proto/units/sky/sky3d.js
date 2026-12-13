// units/sky/sky3d.js — "Stand on the site": a first-person three.js view from the observer's eye. Real skyline mask as a 3D wall, the Sun's and Earth's 30-day tracks on a sky dome.
// Every position / percentage comes from the REAL timeline JSON through loadSky() (sky-lib.js) — the same numbers as the 2D picture.
// Illustrative (and labelled): the dome shading, the vertical stretch K (elevation x K so that a +-2 deg Sun track is legible), and the enlarged discs (x K) at the cursor.
import { THREE, makeRenderer, renderStill } from "/shared/three-kit.js";
import { DAY } from "/shared/data.js";
import * as L from "./sky-lib.js";
import { skyDial } from "./sky-dial.js";
import { buildPano } from "./sky2d.js";
const { D2R, C, fx, esc, mix, uid, CALC, MODEL, DERIVED, sgn, absdeg, pctF, fmtD, fmtDT, fmtDTU, compass16, compass8, SITE_LABEL, SITE_NOUN, dotSVG, hatchDefs, layoutLabels, mkLabel, labelSVG, chordForVisible, skylineAt, pieces } = L;

const box = (cx, cy, r) => ({ x0: cx - r, x1: cx + r, y0: cy - r, y1: cy + r });
const nearestOnBox = (b, px, py) => [Math.max(b.x0, Math.min(b.x1, px)), Math.max(b.y0, Math.min(b.y1, py))];
const circMean = (a, b) => { const x = Math.sin(a * D2R) + Math.sin(b * D2R), y = Math.cos(a * D2R) + Math.cos(b * D2R); return ((Math.atan2(x, y) / D2R) + 360) % 360; };
const wrap180 = (d) => ((d + 540) % 360) - 180;

export async function render3d(opts = {}) {
  const o = { site: "connecting-ridge", win: "year", cursor: "2027-04-15T18:00:00Z", K: 3, hfov: 104, W: 1400, H: 860, pitch: -6, ...opts };
  await Promise.all(['400 14px "IBM Plex Sans"', '500 14px "IBM Plex Sans"', '600 14px "IBM Plex Sans"', '400 12px "IBM Plex Mono"', '500 12px "IBM Plex Mono"', '600 12px "IBM Plex Mono"', '600 28px "IBM Plex Sans"'].map((f) => document.fonts.load(f)));
  L.initTokens();
  const X = await L.loadSky(o.site, o.win, o.cursor);
  const { tl, S, E, H, ta, tb, ci } = X;
  const { W, H: HT, K } = o;
  const name = SITE_LABEL[o.site], noun = SITE_NOUN[o.site];
  const sN = X.sunNow, eN = X.earthNow, ds = X.longestSunDark, de = X.longestEarthDark;
  const log = (...a) => console.log("[sky3d]", ...a);

  // ------------------------------------------------------------------ camera: the observer's eye at the origin, looking between the Earth and the Sun
  const yaw = Math.round(circMean(sN.az, eN.az));
  const R = 100;
  const aspect = W / HT, vfov = (2 * Math.atan(Math.tan((o.hfov / 2) * D2R) / aspect)) / D2R;
  const pxPerDeg = (HT / 2) / Math.tan((vfov / 2) * D2R) * D2R;       // vertical px per degree at the screen centre
  const V = (az, elp, r = R) => { const a = az * D2R, e = elp * D2R; return new THREE.Vector3(r * Math.cos(e) * Math.sin(a), r * Math.sin(e), -r * Math.cos(e) * Math.cos(a)); };
  const camera = new THREE.PerspectiveCamera(vfov, aspect, 1, 1000);
  camera.position.set(0, 0, 0);
  camera.lookAt(V(yaw, o.pitch, 10));
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const RT = 0.96 * R;                                                // radius of the tracks / discs (in front of the skyline wall at 0.985 R)
  /** screen position (css px) of a sky point; elTrue in degrees above the level horizon (stretched by K on the way in) */
  const scr = (az, elTrue, r = RT) => { const v = V(az, K * elTrue, r); const c = v.clone().applyMatrix4(camera.matrixWorldInverse); if (c.z > -0.5) return null; v.project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * HT]; };
  const azIn = (a, m = 0) => Math.abs(wrap180(a - yaw)) <= o.hfov / 2 + m;
  const pxDeg = (az, elTrue) => { const a = scr(az, elTrue), b = scr(az + 1, elTrue); return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : null; };

  // ------------------------------------------------------------------ three.js scene
  const renderer = makeRenderer({ width: W, height: HT, dsf: 2, shadows: false });
  const stage = document.getElementById("stage");
  stage.innerHTML = "";
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const col = (c) => new THREE.Color(c);
  const lerpC = (a, b, t) => col(a).lerp(col(b), t);
  // sky dome: neutral dark gradient (never blue), a soft glow along the horizon
  {
    const g = new THREE.SphereGeometry(R * 1.3, 72, 36), p = g.attributes.position, cs = new Float32Array(p.count * 3);
    const top = col(C.plate), glow = lerpC(C.plate, C.fg, 0.075);
    for (let i = 0; i < p.count; i++) { const s = p.getY(i) / (R * 1.3), t = Math.min(1, Math.max(0, s / 0.55)), k = t * t * (3 - 2 * t); const c = glow.clone().lerp(top, k); cs.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute("color", new THREE.BufferAttribute(cs, 3));
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false })));
  }
  // skyline wall: the REAL 360 deg horizon mask extruded down to the ground. Rim colour lifts (umber) with the height of the skyline.
  {
    const n = H.el.length, Rw = 0.985 * R, pos = [], cs = [], idx = [];
    const rimLo = lerpC(C["terrain-fill"], C.horizon, 0.04), rimHi = lerpC(C["terrain-fill"], C.horizon, 0.30), deep = lerpC(C["terrain-fill"], C.plate, 0.70);
    for (let k = 0; k <= n; k++) {
      const az = (k % n) * 360 / n, e = H.el[k % n];
      const t = (e - H.minEl) / (H.maxEl - H.minEl);
      const top = V(az, K * e, Rw), mid = V(az, K * e - 9, Rw), bot = V(az, -75, Rw);
      pos.push(top.x, top.y, top.z, mid.x, mid.y, mid.z, bot.x, bot.y, bot.z);
      const ct = rimLo.clone().lerp(rimHi, t), cm = ct.clone().lerp(deep, 0.55);
      cs.push(ct.r, ct.g, ct.b, cm.r, cm.g, cm.b, deep.r, deep.g, deep.b);
      if (k < n) { const a = k * 3; idx.push(a, a + 1, a + 3, a + 3, a + 1, a + 4, a + 1, a + 2, a + 4, a + 4, a + 2, a + 5); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx);
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  const HUD = { dial: { x0: 1078, y0: 478, x1: 1386, y1: 826 }, how: { x0: 754, y0: 478, x1: 1068, y1: 826 }, read: { x0: 424, y0: 478, x1: 744, y1: 826 } };
  const N = (v, cls = "") => `<span class="n ${cls}">${v}</span>`;
  const stretch2d = buildPano(X).exag, stretchPh = skyDial(X, { size: 366, margin: 26 }).stretch;
  const sunPct = pctF(X.sunSum.visible_time_fraction), flatPct = pctF(X.sunFlat.visible_time_fraction), earthPct = pctF(X.earthSum.visible_time_fraction);
  const hours = ds.n, dsStart = tl.t[ds.a], dsEnd = tl.t[ds.b] + tl.stepMs;
  const gl = (vis, color = C.sun) => { const h = uid("gh"); return `<svg width="18" height="18" viewBox="-9 -9 18 18"><defs>${hatchDefs(h, color, 3.6, 1.1)}</defs>${dotSVG(0, 0, vis, color, h, 6)}</svg>`; };
  const dial = skyDial(X, { size: 296, margin: 24, view: { yaw, hfov: o.hfov }, labels: true, viewLabel: false });
  const bar = (title, segs) => `<div class="sk-share" style="margin-top:7px"><div class="sharehead"><span>${title}</span>${CALC}</div><div class="bar" style="margin-top:4px">${segs.filter((q) => q.f > 0).map((q) => `<i style="flex:${q.f};background:${q.bg}"></i>`).join("")}</div><div class="leg">${segs.map((q) => `<span><b style="background:${q.bg}"></b>${q.label} <em>${(q.f * 100).toFixed(1)} %</em></span>`).join("")}</div></div>`;
  const hatchBg = (c) => `repeating-linear-gradient(135deg, ${c} 0 3px, ${C.plate} 3px 6px)`;
  const winTxt = o.win === "year" ? "2027" : "the window";
  const bars = bar(`Sun over ${winTxt} · a flat Moon: ${flatPct}`, [{ f: X.sunSum.fully_visible_time_fraction, label: "whole", bg: C.sun }, { f: X.sunSum.visible_time_fraction - X.sunSum.fully_visible_time_fraction, label: "partly hidden", bg: hatchBg(C.sun) }, { f: 1 - X.sunSum.visible_time_fraction, label: "hidden", bg: C["line-strong"] }])
    + bar(`Earth over ${winTxt} · longest outage ${(de.n / 24).toFixed(1)} d`, [{ f: X.earthSum.fully_visible_time_fraction, label: "whole", bg: C.earth }, { f: X.losSplit.clear - X.earthSum.fully_visible_time_fraction, label: "cut by ridge", bg: hatchBg(C.earth) }, { f: X.losSplit.blocked, label: "blocked by terrain", bg: C.horizon }, { f: X.losSplit.below, label: "below horizon", bg: C["line-strong"] }]);
  const hud = document.createElement("div");
  hud.innerHTML = `
  <span class="planned-chip">Planned design</span>
  <div class="s3h headband" id="headband">
    <div class="sk-head"><h1>Illumination &amp; Earth · ${esc(name)}</h1><span class="mono dim">${Math.abs(tl.site.latitude_deg).toFixed(3)}°${tl.site.latitude_deg < 0 ? "S" : "N"} · ${tl.site.longitude_deg.toFixed(3)}°E</span>${DERIVED}<span class="dim small">DEM tile centre, not a landing point</span><span class="dim small">· 3D “stand on the site” view</span></div>
    <p class="sk-headline" id="headline3">From ${esc(name)} the Sun hugs the horizon: it never climbs above ${N(absdeg(X.sunMaxEl, 2), "sun")} and the skyline hides it for up to ${N((hours / 24).toFixed(1), "ground")} days in a row <span class="dim" style="font-weight:500">(${fmtD(dsStart)} → ${fmtD(dsEnd)})</span>${CALC}</p>
    <p class="sk-sub">You stand on the ${noun}, eyes at ${H.observerHeightM} m, looking <b>${compass8(yaw)}</b> (az ${yaw}°) with a ${o.hfov}° wide view. The <b class="ground" style="color:var(--horizon)">brown ground</b> is the real skyline; <b class="sun">gold</b> is the Sun's 30-day track, <b class="earth">blue</b> the Earth's.</p>
  </div>
  <div class="s3h s3c" id="readout3" style="left:${HUD.read.x0}px;top:${HUD.read.y0}px;width:${HUD.read.x1 - HUD.read.x0}px;height:${HUD.read.y1 - HUD.read.y0}px">
    <h3>At the cursor ${CALC}<span class="kick">${fmtDTU(X.cursorMs)}</span></h3>
    <table class="rd"><thead><tr><th></th><th>az</th><th>el</th><th>skyline</th><th>visible</th></tr></thead><tbody>
      <tr><td><b class="sun-text">SUN</b></td><td>${sN.az.toFixed(1)}°</td><td>${sgn(sN.el, 2)}</td><td>${sgn(sN.hEl, 2)}</td><td><b>${(sN.vis * 100).toFixed(0)} %</b></td></tr>
      <tr><td><b class="earth-text">EARTH</b></td><td>${eN.az.toFixed(1)}°</td><td>${sgn(eN.el, 2)}</td><td>${sgn(eN.hEl, 2)}</td><td><b>${(eN.vis * 100).toFixed(0)} %</b></td></tr></tbody></table>
    <div class="shares4"><div class="sh">Share of ${winTxt} in view</div>
      <div><div class="n sun-text">${sunPct.replace(" %", "")}<small>%</small></div><div class="l"><b>Sun</b> up</div></div>
      <div><div class="n earth-text">${earthPct.replace(" %", "")}<small>%</small></div><div class="l"><b>Earth</b> up</div></div>
      <div><div class="n" style="color:var(--fg)">${pctF(X.bothFrac).replace(" %", "")}<small>%</small></div><div class="l">both up</div></div>
      <div><div class="n" style="color:var(--fg)">${pctF(X.neitherFrac).replace(" %", "")}<small>%</small></div><div class="l">neither</div></div>
    </div>
    ${bars}
  </div>
  <div class="s3h howto" id="howto3" style="left:${HUD.how.x0}px;top:${HUD.how.y0}px;width:${HUD.how.x1 - HUD.how.x0}px;height:${HUD.how.y1 - HUD.how.y0}px;display:block">
    <b>How to read this</b> You stand on the site and the sky is a dome. Compass direction runs left → right; height is <b>stretched ×${K}</b> (the real Sun never rises above ${absdeg(X.sunMaxEl, 2)}). One dot = one day; <b>time runs right → left</b>.
    <ul class="two"><li>${gl(1)} whole disc</li><li>${gl(0.5)} partly hidden</li><li>${gl(0)} hidden: dashed</li><li><svg width="18" height="18" viewBox="-9 -9 18 18"><circle r="6.5" fill="none" stroke="${C["fg-hot"]}" stroke-width="2"/></svg> time cursor</li></ul>
    <div class="dim" style="margin-top:7px;font-size:13px;line-height:1.4">Discs are drawn <b>×${K} larger than life</b> (true width: Sun ${(2 * sN.r).toFixed(2)}°, Earth ${(2 * eN.r).toFixed(2)}°; the dashed ring inside the Earth is its true size); the ridge cuts them in the true proportion. Faint gold lines: the other ${Math.max(0, X.passes.filter((p) => p.full).length - 1)} Sun passes of 2027.</div>
    <div class="dim" style="margin-top:5px;font-size:13px;line-height:1.4">Other pictures use other stretches (2D ×${stretch2d.toFixed(0)}, phone ×${stretchPh.toFixed(0)}): angles differ, the numbers do not.</div>
  </div>
  <div class="s3h s3c" id="dial3" style="left:${HUD.dial.x0}px;top:${HUD.dial.y0}px;width:${HUD.dial.x1 - HUD.dial.x0}px;height:${HUD.dial.y1 - HUD.dial.y0}px;padding:7px 2px 2px">
    <div class="dialcap" style="padding:0 10px"><span>Sky dial · where you look</span>${CALC}<span class="kick">N up</span></div>
    <div style="display:flex;justify-content:center">${dial.svg}</div>
  </div>
  <div class="s3h s3foot" id="foot3"><span class="illus-inline">Illustration</span>The dome shading and the ×${K} stretch are schematic. <b>Scale:</b> true degrees drawn ×${K} taller, discs ×${K} larger. Every position and percentage is computed. <b>Earth visibility is geometric line of sight only</b>, not a radio link.</div>`;
  stage.appendChild(hud);
  const headBottom = Math.ceil(document.querySelector('#headband .sk-sub').getBoundingClientRect().bottom - stage.getBoundingClientRect().top) + 8, rulerTop = HT - 30;
  // tracks: whole disc = solid, partly hidden = half-tone, hidden = dashed (shape, not only opacity). Dark halo underneath for contrast.
  const trackGroup = new THREE.Group(); scene.add(trackGroup);
  const tubeW = 0.21 * (pxPerDeg / 11.9);
  const addTube = (pts, radius, colorHex, opacity = 1, order = 3) => {
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(2, Math.min(1400, pts.length * 2)), radius, 6, false), new THREE.MeshBasicMaterial({ color: col(colorHex), transparent: true, opacity, depthWrite: false }));
    m.renderOrder = order; trackGroup.add(m);
  };
  const trackPts = (B, idx) => idx.map((i) => V(B.az[i], K * B.el[i], RT));
  const cls = (B, i) => (B.vis[i] >= 0.999 ? 2 : B.vis[i] > 0 ? 1 : 0);
  const buildTrack = (B, colorHex) => {
    for (const p of pieces(B, ta, tb, (i) => cls(B, i))) {
      if (p.idx.length < 2) continue;
      if (p.k > 0) { addTube(trackPts(B, p.idx), tubeW * 2.1, C.plate, 0.85, 2); addTube(trackPts(B, p.idx), tubeW, colorHex, p.k === 1 ? 0.6 : 1, 3); }
      else for (let s = 0; s < p.idx.length - 1; s += 8) { const part = p.idx.slice(s, Math.min(p.idx.length, s + 5)); addTube(trackPts(B, part), tubeW * 1.9, C.plate, 0.8, 2); addTube(trackPts(B, part), tubeW * 0.85, colorHex, 0.95, 3); }
    }
  };
  buildTrack(E, C.earth); buildTrack(S, C.sun);
  // sprites: day dots + the two cursor discs (painted with the same rules as the 2D: visible part solid, hidden part hatched, outline dashed when fully hidden)
  // A body disc is drawn EXACTLY K times its true angular size (the same factor as the vertical stretch), so the ridge cuts it in the true proportion.
  const texCache = new Map();
  const discTex = ({ vis, color, rDisc, rRing = 0, rTrue = 0 }) => {
    const key = [Math.round(vis * 20), color, Math.round(rDisc * 10), Math.round(rRing), Math.round(rTrue * 10)].join("|");
    if (texCache.has(key)) return texCache.get(key);
    const dsf = 2, px = Math.ceil(2 * (Math.max(rRing + 3.5, rDisc + 3))), Sz = px * dsf, cv = document.createElement("canvas"); cv.width = cv.height = Sz;
    const g = cv.getContext("2d"); g.scale(dsf, dsf);
    const c = px / 2, r = rDisc;
    g.beginPath(); g.arc(c, c, r + 1.2, 0, 7); g.fillStyle = C.plate; g.globalAlpha = 0.86; g.fill(); g.globalAlpha = 1;
    const s_ = chordForVisible(vis), chordY = c - s_ * r;
    g.save(); g.beginPath(); g.arc(c, c, r - 0.4, 0, 7); g.clip();
    if (vis < 0.999) {                                                  // hidden part: hatching
      g.save(); g.beginPath(); g.rect(0, Math.max(0, chordY), px, px); g.clip();
      g.strokeStyle = color; g.globalAlpha = 0.9; g.lineWidth = Math.max(1.3, r / 13);
      const st = Math.max(3.6, r / 3.6);
      for (let k = -px; k < 2 * px; k += st) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + px, px); g.stroke(); }
      g.restore();
    }
    if (vis > 0.004) { g.beginPath(); g.rect(0, 0, px, Math.min(px, chordY)); g.fillStyle = color; g.fill(); }  // visible part: solid
    g.restore();
    g.beginPath(); g.arc(c, c, r, 0, 7); g.strokeStyle = color; g.lineWidth = Math.max(1.6, r / 12); if (vis < 0.004) g.setLineDash([Math.max(2, r / 4), Math.max(1.6, r / 5)]); g.stroke(); g.setLineDash([]);
    if (rTrue >= 6) { g.beginPath(); g.arc(c, c, rTrue, 0, 7); g.strokeStyle = C.plate; g.lineWidth = 3.4; g.stroke(); g.beginPath(); g.arc(c, c, rTrue, 0, 7); g.strokeStyle = C["fg-hot"]; g.lineWidth = 1.3; g.setLineDash([3, 2.5]); g.stroke(); g.setLineDash([]); }
    if (rRing) { g.beginPath(); g.arc(c, c, rRing, 0, 7); g.strokeStyle = C.plate; g.lineWidth = 5; g.stroke(); g.strokeStyle = C["fg-hot"]; g.lineWidth = 2; g.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const res = { tex: t, px }; texCache.set(key, res); return res;
  };
  const addSprite = (az, elTrue, canvasPx, tex, order = 6) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    sp.position.copy(V(az, K * elTrue, RT * 0.99)); const s_ = (canvasPx / pxPerDeg) * D2R * RT * 0.99; sp.scale.set(s_, s_, 1); sp.renderOrder = order; scene.add(sp); return sp;
  };
  const dayIdx = []; for (let i = ta; i <= tb; i++) if (tl.t[i] % DAY === 0) dayIdx.push(i);
  const dotR = 6;                                                          // day markers are markers, not discs: a fixed 6 px radius
  const clipTop = headBottom + 14;                                           // nothing may be drawn up under the headline band
  const droppedAbove = { earth: 0, sun: 0 };
  const dotOK = (B, i, who) => { const p = scr(B.az[i], B.el[i]); if (p && p[1] - dotR < clipTop) { droppedAbove[who]++; return false; } return true; };
  for (const i of dayIdx) { if (azIn(E.az[i], 6) && dotOK(E, i, "earth")) { const d = discTex({ vis: E.vis[i], color: C.earth, rDisc: dotR }); addSprite(E.az[i], E.el[i], d.px, d.tex); } }
  for (const i of dayIdx) { if (azIn(S.az[i], 6) && dotOK(S, i, "sun")) { const d = discTex({ vis: S.vis[i], color: C.sun, rDisc: dotR }); addSprite(S.az[i], S.el[i], d.px, d.tex); } }
  // the two discs at the cursor instant, exactly K x their true angular radius (px = K * r * px-per-degree)
  const rSunPx = sN.r * K * pxPerDeg, rEarPx = eN.r * K * pxPerDeg;
  const sD = discTex({ vis: sN.vis, color: C.sun, rDisc: rSunPx, rRing: Math.max(rSunPx + 5, 13) });
  const eD = discTex({ vis: eN.vis, color: C.earth, rDisc: rEarPx, rRing: rEarPx + 5, rTrue: eN.r * pxPerDeg });
  addSprite(eN.az, eN.el, eD.px, eD.tex, 8); addSprite(sN.az, sN.el, sD.px, sD.tex, 9);
  camera.updateMatrixWorld();
  renderer.render(scene, camera);

  // ------------------------------------------------------------------ SVG overlay (graticule, rim, labels, ruler) — projected from the same camera
  const out = [];
  const defs = `<defs>${hatchDefs("hs3", C.sun, 5.5, 1.3, 0.8)}${hatchDefs("he3", C.earth, 5.5, 1.3, 0.8)}</defs>`;
  const poly = (pts) => { let d = "", pen = false; for (const p of pts) { if (!p) { pen = false; continue; } d += `${pen ? "L" : "M"}${fx(p[0])},${fx(p[1])}`; pen = true; } return d; };
  const azLo = Math.floor((yaw - o.hfov / 2 - 8) / 15) * 15, azHi = Math.ceil((yaw + o.hfov / 2 + 8) / 15) * 15;
  // meridians every 15 deg (ruler ticks below); parallels every 2 deg of TRUE elevation (stretched by K)
  let gr = "";
  for (let a = azLo; a <= azHi; a += 15) {
    const pts = []; for (let e = -11; e <= 13; e += 1) pts.push(scr(a, e, R));
    gr += `<path d="${poly(pts)}" fill="none" stroke="${C["line-strong"]}" stroke-width="${a % 45 === 0 ? 1.1 : 0.7}" opacity="${a % 45 === 0 ? 0.85 : 0.5}"/>`;
  }
  for (let e = -8; e <= 6; e += 2) {
    const pts = []; for (let a = yaw - o.hfov / 2 - 12; a <= yaw + o.hfov / 2 + 12; a += 2) pts.push(scr(a, e, R));
    gr += e === 0 ? `<path d="${poly(pts)}" fill="none" stroke="${C["fg-press"]}" stroke-width="1.5" stroke-dasharray="7 5" opacity="0.9"/>` : `<path d="${poly(pts)}" fill="none" stroke="${C["line-strong"]}" stroke-width="0.8" opacity="0.55"/>`;
  }
  out.push(`<g id="grat">${gr}</g>`);
  // faint context: the other full Sun passes of the year (solid where visible, dashed where hidden)
  let ctxS = "", ctxD = "";
  for (const ps of X.passes) {
    if (ps.b < X.ta && ps.a > X.tb || ps.a >= X.ta && ps.b <= X.tb) { /* the bright 30-day trail is drawn in 3D */ }
    for (const p of pieces(S, ps.a, ps.b, (i) => (S.vis[i] > 0 ? 1 : 0))) {
      if (p.idx.length < 2) continue;
      const pts = p.idx.map((i) => (azIn(S.az[i], 12) ? scr(S.az[i], S.el[i]) : null));
      if (p.k) ctxS += poly(pts); else ctxD += poly(pts);
    }
  }
  out.push(`<g id="ctx" opacity="0.9"><path d="${ctxS}" fill="none" stroke="${C.sun}" stroke-width="1" opacity="0.4"/><path d="${ctxD}" fill="none" stroke="${C.sun}" stroke-width="1" stroke-dasharray="2 3" opacity="0.3"/></g>`);
  // the Sun's highest reach of the whole window, as a dashed gold line across the view
  { const pts = []; for (let a = yaw - o.hfov / 2 - 12; a <= yaw + o.hfov / 2 + 12; a += 2) pts.push(scr(a, X.sunMaxEl, R)); out.push(`<path d="${poly(pts)}" fill="none" stroke="${C.sun}" stroke-width="1.2" stroke-dasharray="9 5" opacity="0.6"/>`); }
  // the skyline rim (real mask), crisp
  const rim = []; for (let a = yaw - o.hfov / 2 - 14; a <= yaw + o.hfov / 2 + 14; a += 0.5) rim.push(scr(a, skylineAt(H, a), 0.985 * R));
  out.push(`<path id="rim" d="${poly(rim)}" fill="none" stroke="${C.plate}" stroke-width="4.2" stroke-linejoin="round" opacity="0.8"/><path d="${poly(rim)}" fill="none" stroke="${C.horizon}" stroke-width="2" stroke-linejoin="round"/>`);

  // direction chevrons on the Sun's bright trail (azimuth falls with time => the Sun moves right to left)
  let chev = "";
  const chevObs = [];
  for (const k of [3.5, 6.5]) {
    const i = ta + Math.round(k * 24), a = scr(S.az[i + 5], S.el[i + 5]), b = scr(S.az[i - 5], S.el[i - 5]), m = scr(S.az[i], S.el[i]);
    if (!a || !b || !m || !azIn(S.az[i], -4)) continue;
    const ang = Math.atan2(a[1] - b[1], a[0] - b[0]) / D2R, hid = !(S.vis[i] > 0);
    chev += `<path d="M-5.5,-5L4.5,0L-5.5,5Z" transform="translate(${fx(m[0])},${fx(m[1])}) rotate(${fx(ang)})" fill="${hid ? C.plate : C.sun}" stroke="${hid ? C.sun : C.plate}" stroke-width="1.3"/>`;
    chevObs.push(box(m[0], m[1], 9));
  }
  out.push(`<g id="chev">${chev}</g>`);

  // ------------------------------------------------------------------ label layout
  const sPos = scr(sN.az, sN.el), ePos = scr(eN.az, eN.el);
  const rS = sD.px / 2 + 2, rE = eD.px / 2 + 2;
  const obst = [{ x0: 0, y0: 0, x1: W, y1: headBottom }, { x0: 0, y0: rulerTop, x1: W, y1: HT }, ...chevObs, box(sPos[0], sPos[1], rS + 3), box(ePos[0], ePos[1], rE + 3)];
  obst.push(HUD.dial, HUD.how, HUD.read);
  for (let i = ta; i <= tb; i += 2) { for (const B of [S, E]) if (azIn(B.az[i], 3)) { const p = scr(B.az[i], B.el[i]); if (p) obst.push(box(p[0], p[1], 8)); } }
  for (const i of dayIdx) for (const B of [S, E]) if (azIn(B.az[i], 3)) { const p = scr(B.az[i], B.el[i]); if (p) obst.push(box(p[0], p[1], 11)); }
  const bounds = { x0: 6, x1: W - 6, y0: headBottom + 2, y1: rulerTop - 2 };
  const items = [], add = (it) => { items.push(it); return it; };
  const sunC = C.sun, earC = C.earth;
  // key event callout (same wording as the 2D)
  const partial = sN.vis > 0 && sN.vis < 1, spell = X.sunSpellNow;
  const cTitle = partial ? `Sun clips the ridge: ${((1 - sN.vis) * 100).toFixed(0)} % hidden` : sN.vis >= 1 ? "Sun fully in view" : "Sun behind the ridge: 0 % visible";
  const cSub = spell ? `${fmtDT(tl.t[ci])} UTC · hidden since ${fmtDT(tl.t[spell.a])}` : `${fmtDTU(tl.t[ci])}`;
  const callout = mkLabel({ id: "callout", prio: 0, lines: [{ t: cTitle, cls: "t13", fill: sunC }, { t: cSub, cls: "m12", fill: C["fg-press"] }, { t: `disc ${(2 * sN.r).toFixed(2)}° wide, drawn ×${K} · ridge line ${(sN.hEl - (sN.el + sN.r)).toFixed(2)}° above its top`, cls: "m12", fill: C["fg-press"] }] });
  callout.w += 22; callout.h += 12; callout.asc += 6; callout.cands = [];
  for (const dy of [0, 40, 80, 120]) for (const dx of [-130, -60, 0, -200, 90, -300]) callout.cands.push({ x: sPos[0] - callout.w / 2 + dx, y: sPos[1] - rS - 46 - dy - callout.h + callout.asc, anchor: "start" });
  const [cPl] = layoutLabels([callout], obst, bounds);
  const cb = cPl.box, [clx, cly] = nearestOnBox(cb, sPos[0], sPos[1]);
  const obst2 = [...obst, { ...cb }];
  for (let t = 0; t <= 1; t += 0.05) obst2.push(box(clx + (sPos[0] - clx) * t, cly + (sPos[1] - rS - 4 - cly) * t, 5));

  { const z0 = scr(yaw, 0)[1]; obst2.push({ x0: 0, x1: W, y0: z0 - 4, y1: z0 + 4 }); }
  // Sun name label (placed along the right half of the bright trail), Earth name label
  const rate = Math.abs(X.sunAzRateDegPerDay).toFixed(1);
  const sunDots = dayIdx.filter((i) => azIn(S.az[i], -4)).map((i) => scr(S.az[i], S.el[i]));
  const sunName = add(mkLabel({ id: "sunname", prio: 3, fill: sunC, lines: [{ t: `Sun · 30-day trail ${fmtD(tl.t[ta])} → ${fmtD(tl.t[tb])}`, cls: "t13" }, { t: `one dot per day · moves right → left, ${rate}° of azimuth a day`, cls: "m12" }] }));
  { const cands = []; for (const d of [1.2, 0.2, 2.2, 3.2, 4.2]) { const i = ta + Math.round(d * 24), p = scr(S.az[i], S.el[i]); if (p) for (const dy of [-52, -78, -104, 52]) cands.push({ x: Math.min(W - 10, p[0] + 60), y: p[1] + dy, anchor: "end" }); } for (const dy of [0, 26, 52, 78]) cands.push({ x: W - 14, y: headBottom + 30 + dy, anchor: "end" }, { x: 700, y: headBottom + 30 + dy, anchor: "end" }); sunName.cands = cands; }
  const eTop = X.earthTrailTop, eBot = X.earthTrailBot, pTop = scr(E.az[eTop], E.el[eTop]), pBot = scr(E.az[eBot], E.el[eBot]);
  const eName = add(mkLabel({ id: "earthname", prio: 3, fill: earC, lines: [{ t: "Earth · its own 30-day loop", cls: "t13" }, { t: `swings ${sgn(E.el[eTop])} (${fmtD(tl.t[eTop])}) … ${sgn(E.el[eBot])} (${fmtD(tl.t[eBot])})`, cls: "m12" }] }));
  eName.cands = [{ x: pTop[0] + 110, y: pTop[1] + 30, anchor: "start" }, { x: pTop[0] + 110, y: pTop[1] + 56, anchor: "start" }, { x: pTop[0] + 110, y: pTop[1] + 82, anchor: "start" }, { x: pTop[0] + 30, y: pTop[1] + 4, anchor: "start" }, { x: pTop[0] + 30, y: pTop[1] + 30, anchor: "start" }, { x: pTop[0] + 30, y: pTop[1] + 56, anchor: "start" }, { x: pTop[0] + 26, y: pTop[1] + 4, anchor: "start" }, { x: pTop[0] - 26, y: pTop[1] + 4, anchor: "end" }, { x: pTop[0] + 26, y: pTop[1] + 30, anchor: "start" }];
  eName.leader = { to: pTop, r: 9, color: earC };
  const eExt = (i, id, p) => { const l = add(mkLabel({ id, prio: 5, fill: earC, halo: "halo-g", lines: [{ t: `${fmtD(tl.t[i])} · ${sgn(E.el[i])}`, cls: "m12" }] })); l.cands = [{ x: p[0] + 14, y: p[1] + 4, anchor: "start" }, { x: p[0] - 14, y: p[1] + 4, anchor: "end" }, { x: p[0] + 14, y: p[1] - 14, anchor: "start" }]; return l; };
  const eNow = add(mkLabel({ id: "earthnow", prio: 1, fill: earC, lines: [{ t: eN.vis > 0 ? `Earth now: ${(eN.vis * 100).toFixed(0)} % visible` : "Earth now: hidden", cls: "t13" }, { t: eN.vis > 0 ? `${((1 - eN.vis) * 100).toFixed(0)} % cut off by the ridge` : `${absdeg(eN.el)} below the horizon`, cls: "m12" }, { t: `true width ${(2 * eN.r).toFixed(2)}° · drawn ×${K}`, cls: "m12", fill: C["fg-press"] }] }));
  eNow.cands = [-30, -44, -58, -72, -90].map((dy) => ({ x: ePos[0] + rE + 18, y: ePos[1] + dy, anchor: "start" })).concat([{ x: ePos[0] + rE + 16, y: ePos[1] - 6, anchor: "start" }, { x: ePos[0] - rE - 16, y: ePos[1] - 6, anchor: "end" }, { x: ePos[0], y: ePos[1] + rE + 30, anchor: "middle" }]);
  eNow.leader = { to: ePos, r: rE + 6, color: earC };
  
  
  // start of the longest dark spell: where the Sun slips behind the ridge
  const iSet = ds.a, pSet = scr(S.az[iSet], S.el[iSet]);
  if (pSet && azIn(S.az[iSet], -6)) {
    const l = add(mkLabel({ id: "spell", prio: 2, fill: sunC, lines: [{ t: `${fmtDT(tl.t[iSet])} UTC · the Sun slips behind the ridge`, cls: "t13" }, { t: `start of the ${L.fmtDur(ds.n)} dark spell → back ${fmtDT(tl.t[ds.b] + tl.stepMs)} UTC`, cls: "m12" }] }));
    l.cands = [-1, 1].flatMap((sg) => [64, 100, 140, 180].map((dy) => ({ x: pSet[0] + sg * 18, y: pSet[1] - dy, anchor: sg < 0 ? "end" : "start" })));
    l.leader = { to: pSet, r: 6, color: sunC, vertical: true };
  }
  // date labels on the Sun's day dots
  for (const i of dayIdx) {
    if (!azIn(S.az[i], -3)) continue;
    const p = scr(S.az[i], S.el[i]); if (!p) continue;
    const l = add(mkLabel({ id: "d" + i, prio: 6 + Math.abs(i - ci) / 2400, fill: sunC, halo: "halo-g", lines: [{ t: fmtD(tl.t[i]), cls: "m12" }] }));
    l.cands = [{ x: p[0], y: p[1] + 25, anchor: "middle" }, { x: p[0], y: p[1] - 17, anchor: "middle" }, { x: p[0], y: p[1] + 41, anchor: "middle" }];
  }
  { const reach = add(mkLabel({ id: "reach", prio: 4, fill: sunC, halo: "halo", lines: [{ t: `Highest the Sun ever gets in ${o.win === "year" ? "2027" : "this window"}: ${sgn(X.sunMaxEl, 2)} (${fmtD(X.sunMaxAt)})`, cls: "t13" }] }));
    const yR = (a) => scr(a, X.sunMaxEl)[1]; reach.cands = [{ x: 14, y: yR(yaw - o.hfov / 2 + 4) - 8, anchor: "start" }, { x: 420, y: yR(yaw - 20) - 8, anchor: "start" }, { x: 700, y: yR(yaw) - 8, anchor: "start" }, { x: W - 14, y: yR(yaw + o.hfov / 2 - 4) - 8, anchor: "end" }]; }
  // level horizon: one short line next to the dashed line (the scale statement lives in the foot note, the how-to and the stretch note)
  { const zc = scr(yaw, 0)[1]; const zl = add(mkLabel({ id: "zero", prio: 4, fill: C["fg-press"], lines: [{ t: "0° · level horizon (a flat Moon)", cls: "t12" }] })); zl.cands = [{ x: 14, y: zc - 10, anchor: "start" }, { x: 580, y: zc - 10, anchor: "start" }, { x: 330, y: zc - 10, anchor: "start" }, { x: W - 14, y: zc - 10, anchor: "end" }]; }
  // other notable skyline peaks in view
  {
    const n = H.el.length, w = 60, peaks = [];
    for (let k = 0; k < n; k++) { const a = k * 360 / n; if (!azIn(a, -10)) continue; let mx = true; for (let d = -w; d <= w; d++) if (H.el[(k + d + n) % n] > H.el[k]) { mx = false; break; } if (mx) peaks.push({ az: a, el: H.el[k] }); }
    peaks.sort((a, b) => b.el - a.el);
    let kept = 0;
    for (const p of peaks) { const sp = scr(p.az, p.el, 0.985 * R); if (!sp) continue; const l = add(mkLabel({ id: "peak" + p.az, prio: 7, fill: C.horizon, halo: "halo", lines: [{ t: `skyline ${sgn(p.el, 2)}`, cls: "m12" }, { t: `az ${p.az.toFixed(0)}° ${compass16(p.az)}`, cls: "m12" }], anchor: sp })); l.cands = [{ x: sp[0], y: sp[1] - 24, anchor: "middle" }, { x: sp[0], y: sp[1] - 46, anchor: "middle" }]; if (++kept >= 3) break; }
    // always label the skyline itself once
  }
  // the skyline's own name: try several places along the rim, first that fits wins (placed before the rest)
  let rimPl = null;
  for (const da of [-46, -52, -40, -34, -28]) {
    const a = yaw + da, sp = scr(a, skylineAt(H, a), 0.985 * R); if (!sp) continue;
    const rl = mkLabel({ id: "rimname", prio: 0, fill: C.fg, halo: "halo-g", lines: [{ t: "Skyline = edge of the ground", cls: "t13" }, { t: "real mask · 240 m LOLA DEM", cls: "m12", fill: C["fg-press"] }, { t: `rays to ${H.maxRangeM / 1000} km`, cls: "m12", fill: C["fg-press"] }] });
    rl.anchor = sp; rl.cands = [{ x: 12, y: sp[1] - 52, anchor: "start" }, { x: 12, y: sp[1] - 34, anchor: "start" }, { x: 12, y: sp[1] - 70, anchor: "start" }, { x: 12, y: sp[1] + 64, anchor: "start" }, { x: 12, y: sp[1] + 84, anchor: "start" }];
    const r = layoutLabels([rl], obst2, bounds); if (r.length) { rimPl = r[0]; obst2.push({ ...rimPl.box }); break; }
  }
  const placed = layoutLabels(items, obst2, bounds);
  if (rimPl) placed.push(rimPl);
  placed.unshift(cPl);
  let lab = "", leaders = "";
  for (const pl of placed) {
    const { it, c, box: b } = pl;
    if (it.id === "callout") {
      lab += `<rect x="${fx(b.x0)}" y="${fx(b.y0)}" width="${fx(b.x1 - b.x0)}" height="${fx(b.y1 - b.y0)}" rx="5" fill="${mix(C.plate, 94)}" stroke="${C["fg-hot"]}" stroke-width="1.2"/>`;
      let yy = b.y0 + 6 + it.lines[0].lh - 3;
      for (const l of it.lines) { lab += `<text x="${fx(b.x0 + 11)}" y="${fx(yy)}" class="${l.cls}" fill="${l.fill}">${esc(l.t)}</text>`; yy += l.lh; }
      leaders += `<line x1="${fx(clx)}" y1="${fx(cly)}" x2="${fx(sPos[0])}" y2="${fx(sPos[1] - rS - 6)}" stroke="${C["fg-hot"]}" stroke-width="1.3"/>`;
      continue;
    }
    lab += labelSVG(pl, { halo: it.halo ?? "halo" });
    if (it.id === "sunname" && sunDots.length) { const q = sunDots.map((d) => ({ d, k: Math.hypot(d[0] - (b.x0 + b.x1) / 2, d[1] - (b.y0 + b.y1) / 2) })).sort((u, v) => u.k - v.k)[0].d; const [lx, ly] = nearestOnBox(b, q[0], q[1]); const vx = q[0] - lx, vy = q[1] - ly, dd = Math.hypot(vx, vy) || 1; leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(q[0] - vx / dd * 9)}" y2="${fx(q[1] - vy / dd * 9)}" stroke="${sunC}" stroke-width="1.2"/>`; }
    if (it.anchor) { const [lx, ly] = nearestOnBox({ x0: b.x0 - 2, x1: b.x1 + 2, y0: b.y0 - 1, y1: b.y1 + 2 }, it.anchor[0], it.anchor[1]); leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(it.anchor[0])}" y2="${fx(it.anchor[1])}" stroke="${C.horizon}" stroke-width="1.2"/><circle cx="${fx(it.anchor[0])}" cy="${fx(it.anchor[1])}" r="3.4" fill="${C.horizon}" stroke="${C.plate}"/>`; }
    if (it.leader) {
      const [lx, ly] = it.leader.vertical ? [Math.max(b.x0, Math.min(b.x1, it.leader.to[0])), b.y1 + 2] : nearestOnBox(b, it.leader.to[0], it.leader.to[1]);
      const vx = it.leader.to[0] - lx, vy = it.leader.to[1] - ly, d = Math.hypot(vx, vy) || 1;
      leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(it.leader.to[0] - vx / d * it.leader.r)}" y2="${fx(it.leader.to[1] - vy / d * it.leader.r)}" stroke="${it.leader.color}" stroke-width="1.2"/>`;
    }
    if (it.id.startsWith("d") && Math.abs(c.y - scr(S.az[+it.id.slice(1)], S.el[+it.id.slice(1)])[1]) > 30) { const q = scr(S.az[+it.id.slice(1)], S.el[+it.id.slice(1)]); const [lx, ly] = nearestOnBox(b, q[0], q[1]); leaders += `<line x1="${fx(lx)}" y1="${fx(ly)}" x2="${fx(q[0])}" y2="${fx(q[1])}" stroke="${sunC}" stroke-width="1" opacity="0.6"/>`; }
  }
  out.push(`<g id="leaders">${leaders}</g><g id="labels">${lab}</g>`);
  X.placed = Object.fromEntries(placed.map((p) => [p.it.id, p.box]));

  // elevation scale (left edge) and the azimuth ruler (bottom)
  let ax = "";
  for (let e = -8; e <= 6; e += 2) { const p = scr(yaw - o.hfov / 2 + 1.2, e, R); if (!p || e === 0 || p[1] < headBottom + 14 || p[1] > rulerTop - 6 || (p[0] < 390 && p[1] > 690)) continue; ax += `<text x="${fx(p[0] + 4)}" y="${fx(p[1] + 4)}" class="m11 ${e < 0 ? "halo-g" : "halo"}" fill="${e === 0 ? C.fg : C.muted}">${e > 0 ? "+" : e < 0 ? "−" : ""}${Math.abs(e)}°</text>`; }
  
  out.push(`<g id="elscale">${ax}</g>`);
  let ruler = `<rect x="0" y="${rulerTop}" width="${W}" height="30" fill="${C.plate}" opacity="0.94"/><line x1="0" x2="${W}" y1="${rulerTop}" y2="${rulerTop}" stroke="${C["line-strong"]}"/>`;
  const xAtBottom = (a) => { let best = null; for (let e = -45; e <= 0; e += 0.25) { const p = scr(a, e / K * 1, R); /* e is dome degrees /K */ if (p && p[1] >= rulerTop - 1) { best = p; break; } } return best; };
  let first = true;
  for (let a = Math.ceil((yaw - o.hfov / 2 - 6) / 5) * 5; a <= yaw + o.hfov / 2 + 6; a += 5) {
    const p = xAtBottom(a); if (!p || p[0] < 4 || p[0] > W - 4) continue;
    const major = a % 15 === 0, an = ((a % 360) + 360) % 360;
    ruler += `<line x1="${fx(p[0])}" x2="${fx(p[0])}" y1="${rulerTop}" y2="${rulerTop + (major ? 8 : 4)}" stroke="${C["control-line"]}"/>`;
    if (major) { const nm = an % 45 === 0 ? ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][an / 45] : ""; ruler += `<text x="${fx(p[0])}" y="${rulerTop + 22}" text-anchor="middle" class="m11" fill="${nm ? C.fg : C.muted}" font-weight="${nm ? 700 : 500}">${first ? "azimuth " : ""}${nm ? nm + " " : ""}${an}°</text>`; first = false; }
  }
  ruler += ``;
  out.push(`<g id="ruler">${ruler}</g>`);

  // ------------------------------------------------------------------ DOM: svg overlay + HUD
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("id", "ov"); svg.setAttribute("width", W); svg.setAttribute("height", HT); svg.setAttribute("viewBox", `0 0 ${W} ${HT}`);
  svg.innerHTML = defs + out.join("");
  stage.appendChild(svg);
  renderer.render(scene, camera);

  const st = stage.getBoundingClientRect();
  const fr = (x, y) => ({ x: +(x / W).toFixed(3), y: +(y / HT).toFixed(3) });
  const frs = (sel, fx_ = 0.5, fy_ = 0.5) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); return fr(r.left - st.left + r.width * fx_, r.top - st.top + r.height * fy_); };
  const lb = (id, fx_ = 0.5, fy_ = 0.5) => { const b = X.placed[id]; return b ? fr(b.x0 + (b.x1 - b.x0) * fx_, b.y0 + (b.y1 - b.y0) * fy_) : null; };
  window.__PINS3 = { headline: frs("#headline3"), callout: lb("callout"), sunDisc: fr(sPos[0], sPos[1]), earthDisc: fr(ePos[0], ePos[1]), spell: lb("spell"), rim: lb("rimname"), readout: frs("#readout3"), howto: frs("#howto3"), dial: frs("#dial3"), ruler: fr(W * 0.5, rulerTop + 14), sunname: lb("sunname"), earthname: lb("earthname"), scene: fr(W * 0.45, HT * 0.45) };
  log("yaw", yaw, "vfov", vfov.toFixed(1), "px/deg", pxPerDeg.toFixed(2), "K", K, "sun disc px", sD.px, "earth disc px", eD.px, "drop above header", JSON.stringify(droppedAbove), "sun screen", sPos.map(Math.round), "earth screen", ePos.map(Math.round));
  log("dropped:", items.filter((i) => i.dropped).map((i) => i.id).join(","));
  log("pins " + JSON.stringify(window.__PINS3));
  window.__X = X;
  renderStill(renderer, scene, camera);
}
