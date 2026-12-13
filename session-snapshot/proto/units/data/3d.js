// units/data/3d.js - "Data & provenance" 3D mock-up: THE DATA STACK. A three.js oblique cutaway of three layers
// (NASA files -> what LUNARSEYE calculates -> what you see). Every plane is textured from the REAL saved data; every number comes from facts.js.
import { THREE, makeRenderer, renderStill } from "/shared/three-kit.js";
import { loadFacts, mb, nf, pc } from "/units/data/facts.js";
import { loadScene, RAMPS, paintGrid, polarFromEquirect, loadImage } from "/shared/terrain.js";
import { paintLdem, paintScene } from "/units/data/tex.js";
import { loadSiteStats, SITE_IDS } from "/shared/data.js";

const NO_PINS = !!window.NO_PINS;
const W = 1400, H = 1000, DSF = 2;
const F = await loadFacts();
await Promise.all([
  document.fonts.load('600 14px "IBM Plex Sans"'), document.fonts.load('400 13px "IBM Plex Sans"'), document.fonts.load('500 13px "IBM Plex Sans"'),
  document.fonts.load('400 12px "IBM Plex Mono"'), document.fonts.load('600 12px "IBM Plex Mono"'),
]);
const grid = await loadScene();
const stats = await loadSiteStats();
const E = F.ex, tl = F.tl;
const D = F.byId;
const ldem = D["lola-ldem-75s-240m"], naif = D["naif-generic-kernels-lunar"], svs = D["nasa-svs-cgi-moon-kit"], pgda = D["pgda-lola-20mpp-80s"];
const TAG = { observation: "OBS", derived_product: "DERIVED", model: "MODEL", calculation: "CALC", assumption: "ASSUMED", placeholder: "PLACEHOLDER" };
const chip = (k, cls = "") => `<span class="ev ev-${k} sm ${cls}">${TAG[k]}</span>`;
const copyIcon = `<span class="copy"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5"/></svg></span>`;
const checkIcon = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>`;
const author = (d) => { const m = d.citation.match(/^([A-Za-z-]+),[^()]*\((\d{4})\)/); return m ? `${m[1]} ${m[2]}` : null; };
const etag = F.dem[F.key].etag.match(/"([0-9a-f]+)-/)?.[1] ?? "";
const pcts = Object.values(F.demBytesPct);
const nObs = (F.kinds.observation ?? 0) + (F.evidenceKinds.observation ?? 0) + (F.cmp.kinds.observation ?? 0);
const sceneKm = F.scene.half_m / 1000;
const ldemHalfKm = (ldem.samples / 2) * ldem.res_m / 1000; // half extent of the raw tile (3812 px x 240 m / 2)
const nSiteRefs = (F.siteEv.sources?.length ?? 1) - 1;
const cr = F.siteR.find((s) => s.name === E.site);

/* ============================== texture painters (all from real data) ============================== */
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const frame = (cv, color, w) => { const x = cv.getContext("2d"); x.strokeStyle = color; x.lineWidth = w; x.strokeRect(w / 2, w / 2, cv.width - w, cv.height - w); return cv; };
const GOLD = "#ffd166", BLUE = "#6cc3ff", BROWN = "#b08968", NEUTRAL = "#667180";
const markCR = (ctx, x, y, r, lw) => { ctx.strokeStyle = GOLD; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke(); };

// 1 raw LDEM tile
const i16 = new Int16Array(F.check.buf);
const ldemPaint = paintLdem(i16, ldem.samples, 768);
const texLdem = (() => {
  const cv = ldemPaint.canvas, ctx = cv.getContext("2d"), S = cv.width, k = (S / 2) / (ldemHalfKm * 1000);
  ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 6; ctx.strokeRect(S / 2 - F.sceneHalf * k, S / 2 - F.sceneHalf * k, 2 * F.sceneHalf * k, 2 * F.sceneHalf * k);
  ctx.setLineDash([14, 10]); ctx.strokeStyle = "rgba(230,234,239,0.7)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(S / 2, S / 2, F.rho80 * k, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
  markCR(ctx, S / 2 + cr.x * k, S / 2 - cr.y * k, 13, 5);
  return frame(cv, GOLD, 12);
})();
// 2 PGDA 20 m: never stored whole -> ghost (dashed 80 S circle, hatch, the three demo windows at their true positions; markers exaggerated)
const texPgda = (() => {
  const S = 768, cv = mk(S, S), ctx = cv.getContext("2d"), k = (S * 0.46) / F.rho80;
  ctx.fillStyle = "#0b0f14"; ctx.fillRect(0, 0, S, S);
  ctx.save(); ctx.beginPath(); ctx.arc(S / 2, S / 2, F.rho80 * k, 0, 6.2832); ctx.clip();
  ctx.strokeStyle = "rgba(141,151,166,0.30)"; ctx.lineWidth = 4; for (let q = -S; q < 2 * S; q += 26) { ctx.beginPath(); ctx.moveTo(q, 0); ctx.lineTo(q + S, S); ctx.stroke(); } ctx.restore();
  ctx.setLineDash([22, 14]); ctx.strokeStyle = "#8d97a6"; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(S / 2, S / 2, F.rho80 * k, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
  for (const s of F.siteR.filter((x) => x.demo)) {
    const x = S / 2 + s.x * k, y = S / 2 - s.y * k;
    ctx.fillStyle = "#020305"; ctx.fillRect(x - 22, y - 22, 44, 44); ctx.fillStyle = "#f4f7fa"; ctx.fillRect(x - 15, y - 15, 30, 30);
    if (s.name === E.site) markCR(ctx, x, y, 30, 7);
  }
  return frame(cv, NEUTRAL, 10);
})();
// 3 SVS whole-Moon colour map (real jpg), letterboxed, with the 75 S..90 S strip marked
const texSvs = await (async () => {
  const img = await loadImage("/data/tex/moon-color.jpg"), S = 1024, cv = mk(S, S), ctx = cv.getContext("2d");
  ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, S, S);
  const h = S * (img.naturalHeight / img.naturalWidth), y0 = (S - h) / 2;
  ctx.drawImage(img, 0, y0, S, h);
  const ys = y0 + h * ((90 - 75) / 180 * 0 + (90 + 75) / 180);
  ctx.setLineDash([16, 10]); ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 6; ctx.strokeRect(3, ys, S - 6, y0 + h - ys - 3); ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(244,247,250,0.5)"; ctx.lineWidth = 3; ctx.strokeRect(0, y0, S, h);
  return frame(cv, NEUTRAL, 12);
})();
// 4 NAIF kernels: five files, bar length = file size from the registry
const SPICE_H = Math.round((768 * 3.8) / 4.6);
const texSpice = (() => {
  const S = 768, HC = SPICE_H, cv = mk(S, HC), ctx = cv.getContext("2d"), fs = naif.files, mx = Math.max(...fs.map((f) => f.size_bytes));
  ctx.fillStyle = "#0b0f14"; ctx.fillRect(0, 0, S, HC);
  fs.forEach((f, i) => { const y = 40 + i * ((HC - 80) / fs.length), hh = (HC - 80) / fs.length - 22; ctx.fillStyle = "#1c232d"; ctx.fillRect(34, y, S - 68, hh); ctx.fillStyle = "#46505d"; ctx.fillRect(34, y, Math.max(10, (S - 68) * (f.size_bytes / mx)), hh); });
  return frame(cv, GOLD, 12);
})();
// 5 site catalogue: 27 rows; bar = name length, dot = latitude (all from sites.json)
const texCat = (() => {
  const S = 768, cv = mk(S, S), ctx = cv.getContext("2d"), L = F.sites;
  ctx.fillStyle = "#0b0f14"; ctx.fillRect(0, 0, S, S);
  const lat = L.map((s) => s.lat), la0 = Math.min(...lat), la1 = Math.max(...lat), nm = Math.max(...L.map((s) => s.name.length));
  L.forEach((s, i) => { const y = 34 + i * ((S - 68) / L.length), hh = (S - 68) / L.length - 7; ctx.fillStyle = "#2a3441"; ctx.fillRect(34, y, 330 * (s.name.length / nm), hh); ctx.fillStyle = "#c3cbd6"; const x = 420 + 300 * ((s.lat - la0) / (la1 - la0)); ctx.fillRect(x - 8, y + 1, 16, hh - 2); });
  ctx.setLineDash([18, 12]); ctx.strokeStyle = "#8d97a6"; ctx.lineWidth = 8; ctx.strokeRect(5, 5, S - 10, S - 10);
  return cv;
})();
// 6 terrain grid (384 x 384 hillshade; shading = illustration)
const texGrid = (() => {
  const cv = paintScene(grid, 768), ctx = cv.getContext("2d"), S = cv.width, k = S / (2 * grid.half);
  markCR(ctx, S / 2 + cr.x * k, S / 2 - cr.y * k, 13, 5);
  return frame(cv, NEUTRAL, 10);
})();
// 7/8 polar sky frame for the Connecting ridge: azimuth round the circle (N at the top), elevation = distance from the centre
const sky = (() => {
  const S = 768; let lo = Infinity, hi = -Infinity;
  const upd = (a, n) => { for (let i = 0; i < n; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; } };
  upd(tl.horizon.el, tl.horizon.el.length); upd(tl.sun.el, tl.n - 1); upd(tl.earth.el, tl.n - 1);
  lo = Math.min(lo, 0) - 0.3; hi = Math.max(hi, 0) + 0.3;
  const cx = S / 2, cy = S / 2, rOut = 0.46 * S, rIn = 0.12 * S, k = (rOut - rIn) / (hi - lo);
  const rOf = (el) => rOut - (el - lo) * k, xy = (az, r) => [cx + r * Math.sin(az * Math.PI / 180), cy - r * Math.cos(az * Math.PI / 180)];
  const base = (ctx) => {
    ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = "rgba(230,234,239,0.16)"; ctx.lineWidth = 3;
    for (let a = 0; a < 360; a += 45) { const [x, y] = xy(a, rOut + 14); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke(); }
    for (let e = Math.ceil(lo / 2) * 2; e <= hi; e += 2) { ctx.beginPath(); ctx.arc(cx, cy, rOf(e), 0, 6.2832); ctx.stroke(); }
    ctx.setLineDash([16, 10]); ctx.strokeStyle = "rgba(195,203,214,0.85)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, rOf(0), 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
  };
  return { S, lo, hi, cx, cy, rOf, xy, base, rOut };
})();
const texHor = (() => {
  const { S, cx, cy, rOf, xy, base } = sky, cv = mk(S, S), ctx = cv.getContext("2d");
  base(ctx);
  const pts = []; for (let i = 0; i < tl.horizon.az.length; i++) pts.push(xy(tl.horizon.az[i], rOf(tl.horizon.el[i])));
  ctx.beginPath(); ctx.arc(cx, cy, 0.495 * S, 0, 6.2832); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.closePath();
  ctx.fillStyle = "#2b2622"; ctx.fill("evenodd");
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.strokeStyle = BROWN; ctx.lineWidth = 8; ctx.stroke();
  ctx.fillStyle = "#f4f7fa"; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 6.2832); ctx.fill();
  return frame(cv, GOLD, 12);
})();
const texSE = (() => {
  const { S, xy, rOf, base } = sky, cv = mk(S, S), ctx = cv.getContext("2d"), steps = tl.n - 1;
  base(ctx);
  ctx.fillStyle = "rgba(108,195,255,0.85)"; for (let i = 0; i < steps; i++) { const [x, y] = xy(tl.earth.az[i], rOf(tl.earth.el[i])); ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.2832); ctx.fill(); }
  ctx.fillStyle = "rgba(255,209,102,0.9)"; for (let i = 0; i < steps; i++) { const [x, y] = xy(tl.sun.az[i], rOf(tl.sun.el[i])); ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.2832); ctx.fill(); }
  return frame(cv, GOLD, 12);
})();
// 9 the 27 site pins plate (graticule rings 85/87/89 S, the +-125 km scene square); pins are 3D meshes
const PLATE_KM = 200;
const texPins = (() => {
  const S = 768, cv = mk(S, S), ctx = cv.getContext("2d"), k = (S / 2) / (PLATE_KM * 1000), rho = (lat) => 2 * 1737400 * Math.tan(((90 + lat) * Math.PI) / 360);
  ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = "rgba(230,234,239,0.22)"; ctx.lineWidth = 3;
  for (const lat of [-85, -87, -89]) { ctx.beginPath(); ctx.arc(S / 2, S / 2, rho(lat) * k, 0, 6.2832); ctx.stroke(); }
  for (let a = 0; a < 360; a += 45) { ctx.beginPath(); ctx.moveTo(S / 2, S / 2); ctx.lineTo(S / 2 + 0.5 * S * Math.sin(a * Math.PI / 180) * 1.5, S / 2 - 0.5 * S * Math.cos(a * Math.PI / 180) * 1.5); ctx.stroke(); }
  ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 6; const q = F.sceneHalf * k; ctx.strokeRect(S / 2 - q, S / 2 - q, 2 * q, 2 * q);
  return frame(cv, NEUTRAL, 10);
})();
// 10 year calendar by month: colour = hours of Sun that UTC day (dark -> gold); white outline = the longest dark spell
const steps = tl.n - 1, nDays = Math.floor(steps / 24), dayHours = new Array(nDays).fill(0);
for (let i = 0; i < steps; i++) if (tl.sun.vis[i] > 0) dayHours[Math.floor(i / 24)]++;
const totalHours = dayHours.reduce((a, b) => a + b, 0);
const texCal = (() => {
  const S = 1024, HC = Math.round((S * 3.8) / 5.0), cv = mk(S, HC), ctx = cv.getContext("2d");
  ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, S, HC);
  const m = 26, gx = 22, gy = 26, bw = (S - 2 * m - 3 * gx) / 4, pitch = bw / 7, bh = pitch * 6;
  const rowTop = (HC - 2 * m - 3 * bh - 2 * gy) / 2 + m;
  const cell = (d) => { const date = new Date(tl.startMs + d * 86400000), mo = date.getUTCMonth(), dom = date.getUTCDate(), first = (new Date(Date.UTC(date.getUTCFullYear(), mo, 1)).getUTCDay() + 6) % 7, idx = first + dom - 1;
    return { x: m + (mo % 4) * (bw + gx) + (idx % 7) * pitch, y: rowTop + Math.floor(mo / 4) * (bh + gy) + Math.floor(idx / 7) * pitch }; };
  for (let d = 0; d < nDays; d++) {
    const { x, y } = cell(d), t = dayHours[d] / 24;
    if (dayHours[d] === 0) ctx.fillStyle = "#2b2514"; else { const g = RAMPS.gold(0.2 + 0.8 * t); ctx.fillStyle = `rgb(${g[0] | 0},${g[1] | 0},${g[2] | 0})`; }
    ctx.fillRect(x + 1.2, y + 1.2, pitch - 2.4, pitch - 2.4);
  }
  if (E.darkRun) { ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 5; const d0 = Math.floor(E.darkRun.i0 / 24), d1 = Math.floor((E.darkRun.i1 - 1) / 24); for (let d = d0; d <= d1; d++) { const { x, y } = cell(d); ctx.strokeRect(x + 0.5, y + 0.5, pitch - 1, pitch - 1); } }
  return frame(cv, GOLD, 12);
})();
// views (top layer)
const texTerr = (() => { const sl = grid.slope().deg, cv = paintGrid(grid, (i) => RAMPS.grey(Math.min(1, sl[i] / 20)), 768 / grid.n), ctx = cv.getContext("2d"), S = cv.width, k = S / (2 * grid.half); markCR(ctx, S / 2 + cr.x * k, S / 2 - cr.y * k, 14, 5); return frame(cv, NEUTRAL, 10); })();
const earthDay = new Array(nDays).fill(0); for (let i = 0; i < steps; i++) if (tl.earth.los && tl.earth.los[i] === "clear") earthDay[Math.floor(i / 24)]++;
const texIll = (() => {
  const S = 768, cv = mk(S, S), ctx = cv.getContext("2d"), x0 = 30, wd = S - 60, cw = wd / nDays;
  ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, S, S);
  const lane = (arr, top, col) => { ctx.strokeStyle = "rgba(230,234,239,0.18)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, top + 280); ctx.lineTo(x0 + wd, top + 280); ctx.stroke(); ctx.fillStyle = col; for (let d = 0; d < nDays; d++) { const h = (arr[d] / 24) * 280; ctx.fillRect(x0 + d * cw, top + 280 - h, Math.max(1, cw - 0.3), h); } };
  lane(dayHours, 70, GOLD); lane(earthDay, 410, BLUE);
  if (E.darkRun) { const d0 = Math.floor(E.darkRun.i0 / 24), d1 = Math.floor((E.darkRun.i1 - 1) / 24); ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 5; ctx.strokeRect(x0 + d0 * cw - 2, 66, (d1 - d0 + 1) * cw + 4, 288); }
  for (let mo = 0; mo < 12; mo++) { const d = Math.round((Date.UTC(2027, mo, 1) - tl.startMs) / 86400000); ctx.strokeStyle = "rgba(230,234,239,0.35)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + d * cw, 700); ctx.lineTo(x0 + d * cw, 718); ctx.stroke(); }
  return frame(cv, GOLD, 10);
})();
const cmpRows = [...stats.values()].map((s) => ({ id: [...stats.entries()].find(([, v]) => v === s)[0], name: s.name, v: s.sun_illuminated_fraction })).filter((r) => r.v !== null).sort((a, b) => b.v - a.v);
const crRow = cmpRows.find((r) => r.id === SITE_IDS["connecting-ridge"]);
const texCmp = (() => {
  const S = 768, cv = mk(S, S), ctx = cv.getContext("2d"), n = cmpRows.length, pitch = (S - 70) / n, x0 = 34, wd = S - 68;
  ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = "rgba(230,234,239,0.18)"; ctx.lineWidth = 2; for (const f of [0, 0.5, 1]) { ctx.beginPath(); ctx.moveTo(x0 + wd * f, 20); ctx.lineTo(x0 + wd * f, S - 20); ctx.stroke(); }
  cmpRows.forEach((r, i) => { const y = 38 + i * pitch, hh = pitch - 7; ctx.fillStyle = "#8a6d1f"; ctx.fillRect(x0, y, wd * r.v, hh); ctx.fillStyle = GOLD; ctx.fillRect(x0, y, wd * r.v, hh * 0.55); if (r.id === SITE_IDS["connecting-ridge"]) { ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 5; ctx.strokeRect(x0 - 5, y - 4, wd * r.v + 10, hh + 8); } });
  return frame(cv, GOLD, 10);
})();
const polar = await polarFromEquirect({ latMinDeg: -60, sizePx: 512 });
const texOvw = (() => {
  const S = 768, cv = mk(S, S), ctx = cv.getContext("2d");
  ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, S, S);
  const r = 262, cx = S / 2, cy = 300; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.clip(); ctx.drawImage(polar.canvas, cx - r, cy - r, 2 * r, 2 * r); ctx.restore();
  ctx.strokeStyle = "rgba(230,234,239,0.5)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.stroke();
  const k = r / Math.abs(polar.halfM); markCR(ctx, cx + cr.x * k, cy - cr.y * k, 12, 4);
  // 8,760 hours as one bar: gold = hours with direct sunlight (the Sun share of the year)
  const bx = 50, bw = S - 100, by = 610, bh = 58;
  ctx.fillStyle = "#171309"; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = GOLD; ctx.fillRect(bx, by, bw * E.sunFrac, bh);
  ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 3; ctx.strokeRect(bx, by, bw, bh);
  return frame(cv, GOLD, 10);
})();

/* ============================== three.js scene ============================== */
const stage = document.getElementById("stage");
stage.innerHTML = `<div id="gl"></div><div id="ui"></div>`;
const ui = document.getElementById("ui");
const S = 43, EL = (38 * Math.PI) / 180, DIST = 110, CX = 800, TOP_Y = 134, TY = [0, 7.7, 15.4];
const renderer = makeRenderer({ width: W, height: H, dsf: DSF, background: "#020305" });
document.getElementById("gl").appendChild(renderer.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera((2 * Math.atan(H / 2 / (S * DIST)) * 180) / Math.PI, W / H, 1, 600);
{ // put the top tier's back edge at screen y = 128 and world x = 0 at screen x = CX
  const tg = new THREE.Vector3(0, TY[1], 0), dir = new THREE.Vector3(0, Math.sin(EL), Math.cos(EL));
  cam.position.copy(tg).addScaledVector(dir, DIST); cam.lookAt(tg); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  // shift so that the top tier's back edge sits at screen y = TOP_Y and world x=0 at screen x = CX
  const v = new THREE.Vector3(0, TY[2] + 0.17, -2.2).project(cam);
  cam.setViewOffset(W, H, (v.x * W) / 2 + W / 2 - CX, (1 - v.y) * H / 2 - TOP_Y, W, H); cam.updateProjectionMatrix();
}
const P = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; };
const tex = (cv, aniso = 8) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
const TH = 0.34; // slab thickness
const TILES = {
  PGDA: { tier: 0, x: -10.8, w: 3.8, tex: texPgda }, LDEM: { tier: 0, x: -5.4, w: 3.8, tex: texLdem }, SVS: { tier: 0, x: 0, w: 3.8, tex: texSvs }, SPICE: { tier: 0, x: 5.4, w: 4.6, d: 3.8, tex: texSpice }, CAT: { tier: 0, x: 10.8, w: 3.8, tex: texCat },
  TG: { tier: 1, x: -10.8, w: 3.8, tex: texGrid }, HOR: { tier: 1, x: -5.4, w: 3.8, tex: texHor }, VIS: { tier: 1, x: 0, w: 5.0, d: 3.8, tex: texCal }, SE: { tier: 1, x: 5.4, w: 3.8, tex: texSE }, PINS: { tier: 1, x: 10.8, w: 3.8, tex: texPins },
  TERR: { tier: 2, x: -9.3, w: 4.4, tex: texTerr }, ILL: { tier: 2, x: -3.1, w: 4.4, tex: texIll }, CMP: { tier: 2, x: 3.1, w: 4.4, tex: texCmp }, OVW: { tier: 2, x: 9.3, w: 4.4, tex: texOvw },
};
for (const [id, t] of Object.entries(TILES)) {
  const y = TY[t.tier], g = new THREE.Group(); t.d = t.d ?? t.w; g.position.set(t.x, y, 0);
  const fc = (c) => new THREE.MeshBasicMaterial({ color: c });
  const body = new THREE.Mesh(new THREE.BoxGeometry(t.w, TH, t.d), [fc(0x39434f), fc(0x1b222c), fc(0x1a212b), fc(0x10151c), fc(0x28313c), fc(0x161c24)]);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(t.w * 1.04, t.d * 1.04), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.set(0.14, -TH / 2 - 0.05, 0.16); sh.renderOrder = -0.5; g.add(sh);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.d), new THREE.MeshBasicMaterial({ map: tex(t.tex) }));
  top.rotation.x = -Math.PI / 2; top.position.y = TH / 2 + 0.002;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(t.w, TH, t.d)), new THREE.LineBasicMaterial({ color: 0x8d97a6 }));
  g.add(body, top, edge); scene.add(g);
  const top3 = y + TH / 2, hw = t.w / 2, hd = t.d / 2;
  const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => P(t.x + a * hw, top3, b * hd)), low = [[-1, 1], [1, 1]].map(([a, b]) => P(t.x + a * hw, y - TH / 2, b * hd));
  Object.assign(t, { id, y, top3, x0: Math.min(...cs.map((c) => c[0])), x1: Math.max(...cs.map((c) => c[0])), yb: Math.min(...cs.map((c) => c[1])), yf: Math.max(...cs.map((c) => c[1])), yfb: Math.max(...low.map((c) => c[1])), cx: P(t.x, top3, 0)[0] });
}
// glass shelves
for (let k = 0; k < 3; k++) {
  const depth = k === 1 ? 5.7 : 5.0, shelf = new THREE.Mesh(new THREE.BoxGeometry(25.8, 0.14, depth), new THREE.MeshBasicMaterial({ color: 0x3a4655, transparent: true, opacity: 0.30, depthWrite: false }));
  shelf.position.set(0, TY[k] - 0.26, 0); shelf.renderOrder = -1; scene.add(shelf);
  const el = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(25.8, 0.14, depth)), new THREE.LineBasicMaterial({ color: 0x8d97a6 })); el.position.copy(shelf.position); scene.add(el);
}
// corner posts of the rack (neutral glass)
for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, TY[2] - TY[0] + 0.3, 8), new THREE.MeshBasicMaterial({ color: 0x667180, transparent: true, opacity: 0.55 })); post.position.set(sx * 12.9, (TY[0] + TY[2]) / 2 - 0.26 + 0.15, sz * 2.5); scene.add(post); }
// 27 pins on the PINS plate
{
  const T = TILES.PINS, k = (T.w / 2) / (PLATE_KM * 1000), gm = new THREE.MeshBasicMaterial({ color: 0xc3cbd6 }), wm = new THREE.MeshBasicMaterial({ color: 0xf4f7fa }), hm = new THREE.MeshBasicMaterial({ color: 0x020305, side: THREE.BackSide });
  for (const s of F.siteR) {
    const x = T.x + s.x * k, z = -s.y * k, big = s.demo, m = big ? wm : gm, g = new THREE.Group(); g.position.set(x, T.top3, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), m); stem.position.y = 0.25;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.12 : 0.085, 14, 10), m); ball.position.y = 0.56;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.18 : 0.13, 14, 10), hm); halo.position.y = 0.56;
    g.add(stem, ball, halo); scene.add(g);
    if (s.name === E.site) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 28), new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, T.top3 + 0.01, z); scene.add(ring); }
  }
}
// beams
function tube(pts, { r = 0.05, color = 0x667180, arrow = true, glow = false }) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const mat = new THREE.MeshBasicMaterial({ color }), m = new THREE.Mesh(new THREE.TubeGeometry(c, 64, r, 8, false), mat); scene.add(m);
  if (glow) { const gm = new THREE.Mesh(new THREE.TubeGeometry(c, 64, r * 2.8, 8, false), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false })); scene.add(gm); }
  if (arrow) { const end = c.getPoint(1), tan = c.getTangent(1).normalize(), cone = new THREE.Mesh(new THREE.ConeGeometry(r * 3.2, r * 8, 14), new THREE.MeshBasicMaterial({ color })); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan); cone.position.copy(end).addScaledVector(tan, -r * 3.2); scene.add(cone); }
}
const GOLDC = 0xffd166, GREYC = 0x8d97a6, tp = (id) => TILES[id].top3, bt = (id) => TILES[id].y - TH / 2;
// gold path: LDEM -> horizon mask, SPICE -> Sun & Earth directions, both -> visibility, visibility -> three pages
tube([[-5.4, tp("LDEM"), 0], [-5.4, (tp("LDEM") + bt("HOR")) / 2, 0], [-5.4, bt("HOR") - 0.05, 0]], { r: 0.075, color: GOLDC, glow: true });
tube([[5.4, tp("SPICE"), 0], [5.4, (tp("SPICE") + bt("SE")) / 2, 0], [5.4, bt("SE") - 0.05, 0]], { r: 0.075, color: GOLDC, glow: true });
tube([[-3.5, tp("HOR") + 0.1, 1.0], [-3.05, tp("HOR") + 0.1, 1.0], [-2.6, tp("VIS") + 0.1, 1.0]], { r: 0.075, color: GOLDC, glow: true });
tube([[3.5, tp("SE") + 0.1, 1.0], [3.05, tp("SE") + 0.1, 1.0], [2.6, tp("VIS") + 0.1, 1.0]], { r: 0.075, color: GOLDC, glow: true });
for (const [id, z] of [["ILL", -2.45], ["CMP", -2.45], ["OVW", -2.45]]) {
  const x1 = TILES[id].x;
  tube([[0, tp("VIS"), -2.45], [x1 * 0.18, tp("VIS") + 1.2, z], [x1 * 0.7, bt(id) - 1.2, z], [x1, bt(id) - 0.05, -1.2]], { r: 0.075, color: GOLDC, glow: true });
}
// neutral beams (route behind the tiles)
tube([[-10.8, tp("PGDA"), -1.2], [-10.8, TY[0] + 1.2, -2.6], [-10.8, TY[2] - 1.4, -2.6], [-9.3, bt("TERR") - 0.05, -1.4]], { r: 0.04, color: GREYC });
tube([[-10.8, tp("TG") + 0.05, 0.4], [-10.4, (tp("TG") + bt("TERR")) / 2, 0.4], [-9.6, bt("TERR") - 0.05, 0.4]], { r: 0.04, color: GREYC });
tube([[10.8, tp("CAT"), 0], [10.8, (tp("CAT") + bt("PINS")) / 2, 0], [10.8, bt("PINS") - 0.05, 0]], { r: 0.04, color: GREYC });
tube([[10.8, tp("PINS") + 0.05, 0.4], [10.4, (tp("PINS") + bt("OVW")) / 2, 0.4], [9.6, bt("OVW") - 0.05, 0.4]], { r: 0.04, color: GREYC });
tube([[0, tp("SVS"), -1.4], [0, TY[0] + 1.5, -2.7], [7.6, TY[1] + 0.5, -2.7], [9.3, TY[2] - 1.5, -2.7], [9.0, bt("OVW") - 0.05, -1.4]], { r: 0.04, color: GREYC });
// the scene-window beams: the 250 km square on the raw 915 km tile -> the whole terrain grid (true ratio of the window is on the caption)
{
  const L = TILES.LDEM, G = TILES.TG, q = (F.sceneHalf / 1000 / ldemHalfKm) * (L.w / 2), h = G.w / 2, mat = new THREE.LineBasicMaterial({ color: 0xf4f7fa, transparent: true, opacity: 0.75 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const a = new THREE.Vector3(L.x + sx * q, L.top3, sz * q), b = new THREE.Vector3(G.x + sx * h, G.y - TH / 2, sz * h);
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), mat));
  }
  const fm = new THREE.MeshBasicMaterial({ color: 0xf4f7fa, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false });
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) {
    const [a0, a1] = [corners[i], corners[(i + 1) % 4]], v = [];
    const A0 = [L.x + a0[0] * q, L.top3, a0[1] * q], A1 = [L.x + a1[0] * q, L.top3, a1[1] * q], B0 = [G.x + a0[0] * h, G.y - TH / 2, a0[1] * h], B1 = [G.x + a1[0] * h, G.y - TH / 2, a1[1] * h];
    const geo = new THREE.BufferGeometry().setFromPoints([A0, A1, B1, A0, B1, B0].map((p) => new THREE.Vector3(...p))); scene.add(new THREE.Mesh(geo, fm));
  }
}
scene.add(new THREE.AmbientLight(0xffffff, 1));
renderer.render(scene, cam);

/* ============================== HTML overlay ============================== */
const add = (cls, style, html, id = "") => { const d = document.createElement("div"); d.className = cls; if (id) d.id = id; d.style.cssText = style; d.innerHTML = html; ui.appendChild(d); return d; };
const srcHash = (d) => {
  const f = d.main;
  if (d.nHashed === 0) return `<div class="hashrow"><span class="lab">ETag</span><span class="sha"><b>${etag}…</b></span>${copyIcon}<span class="flag-no">no SHA-256</span></div>`;
  const naifRow = d.nFiles > 1 && d.id.startsWith("naif");
  return `<div class="hashrow"><span class="lab">${naifRow ? f.name : "sha256"}</span><span class="sha"><b>${f.stub}</b></span>${copyIcon}<span class="flag-ok">${naifRow ? "ok" : "verified"}</span></div>`;
};
const bigrow = (num, cls, tag) => `<div class="bigrow"><span class="big ${cls}">${num}</span>${tag}</div>`;
const VISW = 240, WIDE = 250;
const CAPS = {
  PGDA: [`<div class="t"><span>PGDA LOLA DEM</span>${chip(pgda.evidence_kind)}</div><div class="l2">${pgda.cover[0]}°S–${pgda.cover[1]}°S · ${pgda.res_m} m/px · ${mb(pgda.files[0].size_bytes)}</div><div class="l3">never whole · reads ${Math.min(...pcts).toFixed(2)}–${Math.max(...pcts).toFixed(2)} %</div>${srcHash(pgda)}`, "terrain"],
  LDEM: [`<div class="t"><span>LOLA polar DEM</span>${chip(ldem.evidence_kind)}</div><div class="l2">${ldem.cover[0]}–${ldem.cover[1]}°S · ${ldem.res_m} m/px · ${nf(ldem.samples)}² px</div><div class="l3">${ldem.nFiles} files · ${mb(ldem.bytesLocal)} · ${Math.round(2 * ldemHalfKm)} km wide</div>${srcHash(ldem)}`, "terrain on-trace"],
  SVS: [`<div class="t"><span>SVS colour map</span>${chip(svs.evidence_kind)}</div><div class="l2">Whole Moon · ${F.texMan.width}×${F.texMan.height} · visual</div><div class="l3">1 file · ${mb(svs.bytesLocal)} · box = 75°S–90°S</div>${srcHash(svs)}`, ""],
  SPICE: [`<div class="t"><span>NAIF SPICE kernels</span>${chip(naif.evidence_kind)}</div><div class="l2">DE440 ephemeris + orientation</div><div class="l3">${naif.nFiles} files · ${mb(naif.bytesLocal)} · bar = file size</div>${srcHash(naif)}`, "on-trace"],
  CAT: [`<div class="t"><span>Site catalogue</span>${chip("derived_product")}</div><div class="l2">${F.sites.length} sites · PGDA product 78</div><div class="l3">5 m/px tile centres + ${nSiteRefs} refs</div><div class="l3"><b>not in the registry</b></div>`, "ghost"],
  TG: [`<div class="t"><span>Terrain grid</span>${chip("derived_product")}</div><div class="l2">${F.scene.n} × ${F.scene.n} · ${Math.round(F.scene.spacing_m)} m apart</div><div class="l3">${Math.round(2 * sceneKm)} km wide · display only</div><div class="api">/v1/terrain/scene</div>`, ""],
  HOR: [`<div class="t"><span>Horizon mask</span>${chip("calculation")}</div><div class="l2">${nf(E.horizonN)} azimuths · ${E.horizonStepDeg}° step</div><div class="l3">rays out to ${E.rayKm} km</div><div class="api">/v1/sites/{id}/timeline</div>`, "on-trace"],
  VIS: [`<div class="t"><span>Sun &amp; Earth visibility</span>${chip("calculation")}</div><div class="bigrow"><span class="big num-gold">${nf(E.sunHours)}</span><span class="l2">of ${nf(E.steps)} hours</span></div><div class="l2">with any Sun = <b class="num-gold mono-n">${pc(E.sunFrac)}</b> of 2027</div><div class="l3"><span class="sw sun"></span>square = 1 day · white = dark spell</div>`, "on-trace"],
  SE: [`<div class="t"><span>Sun &amp; Earth</span>${chip("model")}</div><div class="l2">${nf(F.sunEph.n)} hourly directions</div><div class="l3"><span class="sw sun"></span>Sun <span class="sw earth" style="margin-left:6px"></span>Earth · from SPICE</div><div class="api">/v1/sun</div>`, "on-trace"],
  PINS: [`<div class="t"><span>Site pins</span>${chip("derived_product")}</div><div class="l2">${F.sites.length} DEM tile centres</div><div class="l3">${F.sitesInScene} inside the ±${sceneKm} km square</div><div class="l3">tile centres, not landing points</div><div class="api">/v1/sites</div>`, ""],
  TERR: [`<div class="t"><span>Terrain</span></div><div class="l3">slope map (grey) + slope table</div>${bigrow(`${E.slope.toFixed(1)}°`, "", chip("calculation"))}<div class="l3">slope at site (${E.slopeBaseline} m baseline)</div>`, ""],
  ILL: [`<div class="t"><span>Illumination &amp; Earth</span></div><div class="l3">hours per day: Sun gold, Earth blue</div>${bigrow(`${E.darkDays.toFixed(1)} d`, "num-gold", chip("calculation"))}<div class="l3">longest dark spell ${E.darkRun.from} → ${E.darkRun.to}</div><div class="l3"><span class="num-blue mono-n" style="font-weight:600">${pc(E.earthFrac)}</span> of the year Earth is in view</div>`, "on-trace"],
  CMP: [`<div class="t"><span>Compare</span></div><div class="l3">${F.cmp.nSites} sites ranked by sunlit share</div>${bigrow(pc(E.sunFrac), "num-gold", chip("calculation"))}<div class="l3 fit" style="display:flex;gap:6px;align-items:center"><b class="mono-n">${(E.score.score * 100).toFixed(1)}</b> fit score ${chip("assumption")}</div>`, "on-trace"],
  OVW: [`<div class="t"><span>Overview</span></div><div class="l3">globe + the year as one bar</div>${bigrow(pc(E.sunFrac), "num-gold", chip("calculation"))}<div class="l3">time with direct sunlight (gold)</div>`, "on-trace"],
};
const capTop = [0, 1, 2].map((k) => Math.max(...Object.values(TILES).filter((t) => t.tier === k).map((t) => t.yfb)) + 8);
for (const [id, [html, cls]] of Object.entries(CAPS)) {
  const t = TILES[id], cx = t.cx, row = Object.values(TILES).filter((q) => q.tier === t.tier).sort((a, b) => a.cx - b.cx), i = row.indexOf(t);
  const gaps = [row[i - 1] && cx - row[i - 1].cx, row[i + 1] && row[i + 1].cx - cx].filter(Boolean), w = id === "VIS" ? VISW : t.tier === 1 ? 214 : Math.round(Math.min(...gaps) - 5);
  add(`cap3 ${cls}`, `left:${Math.round(cx - w / 2)}px;top:${Math.round(capTop[t.tier])}px;width:${w}px`, html, "c-" + id);
}
// on-tile file list (SPICE) and 75 S strip label (SVS)
{
  const t = TILES.SPICE, n = naif.files.length, hw = t.w / 2, hd = t.d / 2;
  naif.files.forEach((f, i) => { const z = -hd + ((40 + (i + 0.5) * ((SPICE_H - 80) / n) - 11) / SPICE_H) * t.d, [x, y] = P(t.x - hw + 0.2, t.top3, z); add("ontile", `left:${Math.round(x)}px;top:${Math.round(y - 7)}px;height:14px`, `<span>${f.name}</span>`); });
}
for (const id of ["HOR", "SE"]) { const t = TILES[id], [x, y] = P(t.x, t.top3, -t.d / 2); add("tilelab", `left:${Math.round(x)}px;top:${Math.round(y - 15)}px`, "N"); }
{ const q2 = (F.sceneHalf / 1000 / ldemHalfKm) * (TILES.LDEM.w / 2), [x, y] = P(TILES.LDEM.x + q2 * 0.0, TILES.LDEM.top3, q2 + 0.45); add("tilelab", `left:${Math.round(x)}px;top:${Math.round(y)}px`, `${Math.round(2 * sceneKm)} km window`); }
// tier rail
const railY = (k) => (Math.min(...Object.values(TILES).filter((t) => t.tier === k).map((t) => t.yb)));
const kindsTxt = `<span class="grp">${chip("derived_product")} <span class="n">×${F.kinds.derived_product}</span></span><span class="grp">${chip("model")} <span class="n">×${F.kinds.model}</span></span><span class="grp">${chip("observation")} <span class="n">×${nObs}</span></span>`;
add("rail", `top:${Math.round(railY(2) + 24)}px`, `<div class="rk">3 · What you see</div><div class="rt">Numbers on the pages. <b>Every number keeps its tag</b>, so you can trace it down.</div><div class="rchips"><span class="grp">${chip("calculation")} <span class="n">×${nf(F.cmp.kinds.calculation ?? 0)}</span></span><span class="grp">${chip("assumption")} <span class="n">×${F.cmp.ranked}</span></span></div><div class="rt" style="font-size:12px">tags counted in the 27-site comparison</div>`, "r3");
add("rail gold", `top:${Math.round(railY(1) + 24)}px`, `<div class="rk">2 · What LUNARSEYE calculates</div><div class="rt">Our own work on NASA files. <b>The tag says how far to trust each step.</b></div><div class="rchips" style="margin-top:7px"><span class="illus3">hillshade = illustration</span></div>`, "r2");
add("rail", `top:${Math.round(railY(0) + 24)}px`, `<div class="rk">1 · NASA files</div><div class="rt">Published data, <b>${F.nHashed} of ${F.nFiles} files</b> SHA-256-pinned. Tags on the ${F.nDatasets} datasets:</div><div class="rchips">${kindsTxt}</div><div class="rt" style="font-size:12px">none is a raw measurement</div>`, "r1");
// header
add("hd3", "", `<div class="kicker">Data &amp; provenance · the data stack · where do these numbers come from?</div>
<h1 id="headline">Every number traces to <b>${F.nDatasets}</b> NASA datasets. <b>${F.nHashed}</b> of <b>${F.nFiles}</b> files are <span style="white-space:nowrap">SHA-256-pinned</span> and ${nObs === 0 ? "<b>none</b> is a raw measurement" : `<b>${nObs}</b> are raw measurements`}. <span class="ev ev-calculation sm" style="vertical-align:3px">CALC</span></h1>`);
add("howto howto3", "", `<span><b>How to read this</b> Read from the bottom up. Each plane is one real file or product, drawn from the real data (not to scale). The <b style="color:var(--sun)">gold line</b> follows the ${pc(E.sunFrac)} sunlit figure up through the layers.</span>`);
add("planned-chip", "", "Planned design");
// pills on the beams (placed in the screen gap between a tier's tile and the caption row of the tier above)
const capBottom = (k) => Math.max(...Object.values(TILES).filter((t) => t.tier === k).map((t) => document.getElementById("c-" + t.id).getBoundingClientRect().bottom));
const gapY = (k) => (capBottom(k + 1) + railY(k)) / 2;
const pill = (txt, xw, k, gold) => { const [x] = P(xw, (TY[k] + TY[k + 1]) / 2, -1); add(`pill3 ${gold ? "gold" : ""}`, `left:${Math.round(x)}px;top:${Math.round(gapY(k))}px`, txt); };
pill("ray-march", -5.4, 0, true); pill("SPICE", 5.4, 0, true); pill("resample", -8.1, 0); pill("Horn slope", -10.8, 0); pill("to JPEG", 0, 0); pill("lat/lon", 10.8, 0);
{ const [x] = P(0, TILES.VIS.top3, -2.5); add("pill3 gold", `left:${Math.round(x)}px;top:${Math.round(TILES.VIS.yb - 20)}px`, "combine", "pill-combine"); }
// verify strip
{
  const f = F.ldemFile, c = F.check, ok = c && c.ok && c.sizeOk, grp = (h) => h.match(/.{8}/g);
  const hex = (h) => { const g = grp(h); return `<span class="hexs"><b>${g[0]}</b> ${g[1]} … ${g[7]}</span>`; };
  const vTop = Math.round(capBottom(0) + 14);
  add("verify3", `top:${vTop}px;height:${H - vTop - 10}px`, `<div class="vlead"><h2>Verify it yourself</h2><div class="sub">The same check the product runs. This picture ran steps 2 and 3 live on the saved LOLA file (the LOLA tile in the bottom row).</div></div>
    <div class="step3"><div class="st"><span class="sn">1</span>Fetch the file</div><code class="cmd3"><span class="p">$ </span>${ldem.acquire_command}</code></div>
    <div class="step3"><div class="st"><span class="sn">2</span>Hash it</div><code class="cmd3"><span class="p">$ </span>shasum -a 256 data/raw/${ldem.id}/${f.name}</code></div>
    <div class="step3"><div class="st"><span class="sn">3</span>Compare with the pin</div><div class="cmp3"><span class="k">pinned</span>${hex(f.sha256)}</div>${c ? `<div class="cmp3"><span class="k">computed</span>${hex(c.hex)}</div>` : ""}<div class="okline3 ${ok ? "" : "bad"}">${checkIcon}<span>${ok ? "Identical" : "MISMATCH"} · ${nf(f.size_bytes)} bytes</span></div></div>
    <div class="step3"><div class="st"><span class="sn">4</span>Or check every file</div><code class="cmd3"><span class="p">$ </span>uv run lunaris-data verify ${ldem.id}</code></div>`, "verify3");
}
/* ============================== pins ============================== */
const rel = (id, fx = 0, fy = 0, dx = 0, dy = 0) => { const a = document.getElementById(id).getBoundingClientRect(), b = stage.getBoundingClientRect(); return [a.left - b.left + a.width * fx + dx, a.top - b.top + a.height * fy + dy]; };
const L = TILES.LDEM, q = (F.sceneHalf / 1000 / ldemHalfKm) * (L.w / 2);
const PIN_DEFS = [
  { n: 1, title: "A headline that states the takeaway", text: `The same computed sentence as the 2D picture: ${F.nDatasets} datasets, ${F.nHashed} of ${F.nFiles} files hash-pinned, none a raw measurement.`, at: () => rel("headline", 1, 0, 14, 12) },
  { n: 2, title: "The data stack: one plane per file or product", text: "Three glass layers: NASA files at the bottom, what LUNARSEYE calculates in the middle, the numbers on the pages on top. Every plane is textured from the real data.", at: () => [TILES.TG.x0 - 8, TILES.TG.yb - 6] },
  { n: 3, title: "Source planes with size, hash and licence on the card", text: "Name, resolution, size, short SHA-256 with a copy button and a verified flag sit under each file, so nothing hides in a collapsed section.", at: () => rel("c-LDEM", 1, 0, 2, -2) },
  { n: 4, title: "Follow one number up the stack", text: `The gold path carries ${pc(E.sunFrac)} sunlit at ${E.site} (${nf(E.sunHours)} of ${nf(E.steps)} hours) from the LOLA terrain and SPICE directions, through the visibility calendar, to the three pages that show it.`, at: () => { const r = document.getElementById("pill-combine").getBoundingClientRect(), b = stage.getBoundingClientRect(); return [r.right - b.left + 16, r.top - b.top + 10]; } },
  { n: 5, title: "The one unhashed file is called out", text: `The ${mb(F.remoteBytes)} PGDA file is a hatched ghost plane: never stored whole, so the card shows its ETag instead of a SHA-256.`, at: () => rel("c-PGDA", 1, 0, 2, -2) },
  { n: 6, title: "A source the registry does not list", text: `The site catalogue is a dashed plane: PGDA product 78 tile centres plus ${nSiteRefs} references cited in sites.json but missing from the four-dataset registry.`, at: () => rel("c-CAT", 1, 0, 2, -2) },
  { n: 7, title: "Trust tags on every layer", text: "Each layer states what it is made of and which tags it carries, with real counts; the evidence ladder itself is the 2D picture.", at: () => rel("r2", 1, 0, -4, 0) },
  { n: 8, title: "Window beams show how much was kept", text: `The white beams link the ${Math.round(2 * sceneKm)} km square on the raw ${Math.round(2 * ldemHalfKm)} km LOLA tile to the terrain grid built from it (the grid is only ${(((2 * sceneKm) / (2 * ldemHalfKm)) ** 2 * 100).toFixed(1)} % of the tile's area).`, at: () => { const [x, y] = P(L.x + q, L.top3, -q); return [x + 4, y - 4]; } },
  { n: 9, title: "Verify it yourself", text: "The real commands, the pinned hash next to the hash computed live from the saved LOLA file.", at: () => rel("verify3", 0, 0, -4, 6) },
];
const sb = stage.getBoundingClientRect();
const pinOut = PIN_DEFS.map((p) => { const [x, y] = p.at(); return { n: p.n, title: p.title, text: p.text, x, y }; });
if (!NO_PINS) { const layer = document.createElement("div"); layer.className = "pinlayer"; ui.appendChild(layer); for (const p of pinOut) layer.insertAdjacentHTML("beforeend", `<span class="pin" style="left:${p.x}px;top:${p.y}px">${p.n}</span>`); }
for (const p of pinOut) console.log("PIN " + JSON.stringify({ n: p.n, title: p.title, text: p.text, pin: { x: +(p.x / W).toFixed(4), y: +(p.y / H).toFixed(4) } }));

/* ============================== self-check: nothing overlapping or clipped ============================== */
const bad = [];
{
  const boxes = [...ui.querySelectorAll(".cap3, .rail, .hd3, .howto3, .verify3, .pill3, .ontile, .planned-chip")];
  const rects = boxes.map((b) => [b, b.getBoundingClientRect()]);
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i][1], b = rects[j][1];
    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`overlap: ${rects[i][0].id || rects[i][0].className} x ${rects[j][0].id || rects[j][0].className}`);
  }
  for (const c of ui.querySelectorAll(".cap3")) { const r = c.getBoundingClientRect(); for (const ch of c.querySelectorAll("*")) { const k = ch.getBoundingClientRect(); if (k.width && (k.right > r.right + 0.5 || k.bottom > r.bottom + 0.5)) bad.push(`${c.id} > ${ch.className || ch.tagName}: "${(ch.textContent || "").slice(0, 30)}" sticks out ${(k.right - r.right).toFixed(1)}px right ${(k.bottom - r.bottom).toFixed(1)}px down`); } }
  for (const c of ui.querySelectorAll(".cap3")) for (const ch of c.querySelectorAll(".t,.l2,.l3,.api,.hashrow")) if (ch.scrollWidth > ch.clientWidth + 1) bad.push(`${c.id} > ${ch.className}: text wider than the card by ${ch.scrollWidth - ch.clientWidth}px ("${ch.textContent.slice(0, 30)}")`);
  const small = [...ui.querySelectorAll("*")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 10.5);
  for (const e of small) bad.push(`font < 10.5px: ${e.className} "${e.textContent.slice(0, 24)}" ${getComputedStyle(e).fontSize}`);
}
console.log("OVERFLOW " + (bad.length ? bad.join(" || ") : "none"));
console.log("STATS " + JSON.stringify({ totalHours, sunHours: E.sunHours, darkRun: E.darkRun && { days: E.darkRun.days, from: E.darkRun.from, to: E.darkRun.to }, darkDaysApi: E.darkDays, crCompare: crRow?.v, nCmp: cmpRows.length, ldemHalfKm, sceneKm, rho80km: F.rho80 / 1000, check: F.check && { ok: F.check.ok, sizeOk: F.check.sizeOk }, capTop, tiles: Object.fromEntries(Object.entries(TILES).map(([k, t]) => [k, [t.x0, t.x1, t.yb, t.yf].map(Math.round)])) }));
renderStill(renderer, scene, cam);
