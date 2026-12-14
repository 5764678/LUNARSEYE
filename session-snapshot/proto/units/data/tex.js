// units/data/tex.js - texture painters for the 3D "data stack". Every pixel is drawn from the REAL saved data
// (raw LDEM file, scene-384 grid, Connecting ridge hourly timeline). Nothing here invents a value.
import { RAMPS, paintGrid } from "/shared/terrain.js";

export const clamp01 = (t) => Math.max(0, Math.min(1, t));
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

/** The RAW LOLA LDEM_75S_240M image (3812 x 3812 int16, 0.5 m per DN) box-averaged to out x out, tinted with the umber height ramp + a synthetic NW hillshade (illustration). */
export function paintLdem(i16, N, out) {
  const f = N / out, h = new Float32Array(out * out);
  for (let r = 0; r < out; r++) {
    const r0 = Math.floor(r * f), r1 = Math.min(N, Math.max(r0 + 1, Math.floor((r + 1) * f)));
    for (let c = 0; c < out; c++) {
      const c0 = Math.floor(c * f), c1 = Math.min(N, Math.max(c0 + 1, Math.floor((c + 1) * f)));
      let s = 0, n = 0;
      for (let rr = r0; rr < r1; rr++) { const b = rr * N; for (let cc = c0; cc < c1; cc++) { s += i16[b + cc]; n++; } }
      h[r * out + c] = (s / n) * 0.5; // metres above the reference sphere
    }
  }
  const sorted = Float32Array.from(h).sort(); const q = (p) => sorted[Math.floor(p * (sorted.length - 1))];
  const lo = q(0.01), hi = q(0.99), pxm = 240 * f;
  const cv = mk(out, out), ctx = cv.getContext("2d"), img = ctx.createImageData(out, out);
  const Lx = -0.579, Ly = 0.579, Lz = 0.574, ex = 3;
  for (let r = 0; r < out; r++) for (let c = 0; c < out; c++) {
    const i = r * out + c;
    const gx = (h[r * out + Math.min(out - 1, c + 1)] - h[r * out + Math.max(0, c - 1)]) / (2 * pxm);
    const gy = (h[Math.max(0, r - 1) * out + c] - h[Math.min(out - 1, r + 1) * out + c]) / (2 * pxm);
    const nx = -gx * ex, ny = -gy * ex, sh = Math.max(0, (nx * Lx + ny * Ly + Lz) / Math.hypot(nx, ny, 1));
    const base = RAMPS.umber(0.08 + 0.8 * clamp01((h[i] - lo) / (hi - lo)));
    const m = 0.28 + 0.95 * sh;
    const rad = Math.hypot((c + 0.5) / out - 0.5, (r + 0.5) / out - 0.5) * 2; // 1.0 at the 75 S circle (inscribed in the square tile)
    const k = rad <= 1 ? 1 : 0.3;
    img.data[i * 4] = Math.min(255, base[0] * m * k); img.data[i * 4 + 1] = Math.min(255, base[1] * m * k); img.data[i * 4 + 2] = Math.min(255, base[2] * m * k); img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = "rgba(176,137,104,0.95)"; ctx.lineWidth = Math.max(2, out / 260);
  ctx.beginPath(); ctx.arc(out / 2, out / 2, out / 2 - ctx.lineWidth / 2, 0, 2 * Math.PI); ctx.stroke();
  return { canvas: cv, lo, hi };
}

/** The resampled 384 x 384 scene grid as an umber-tinted hillshade (synthetic light = illustration). */
export function paintScene(grid, px = 768) {
  const hs = grid.hillshade({ azDeg: 315, altDeg: 35, exag: 3 });
  return paintGrid(grid, (i) => {
    const t = (grid.h[i] - grid.hMin) / (grid.hMax - grid.hMin), b = RAMPS.umber(0.1 + 0.75 * t), m = 0.3 + 0.95 * hs[i];
    return [Math.min(255, b[0] * m), Math.min(255, b[1] * m), Math.min(255, b[2] * m)];
  }, px / grid.n);
}

/**
 * Sky chart of one site for one year: x = azimuth 0..360, y = elevation. Brown = the terrain horizon mask (1,440 azimuths);
 * gold dots = hours with any Sun above that skyline (vis > 0); grey dots = hours with the Sun hidden; blue dots = hours the Earth is in clear line of sight.
 */
export function paintSky(tl, W = 1500, H = 300) {
  const cv = mk(W, H), ctx = cv.getContext("2d");
  const all = [...tl.sun.el, ...tl.earth.el, ...tl.horizon.el];
  const lo = Math.floor(Math.min(...all) - 0.4), hi = Math.ceil(Math.max(...all) + 0.4);
  const X = (az) => (az / 360) * W, Y = (el) => H - ((el - lo) / (hi - lo)) * H;
  ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(230,234,239,0.07)"; ctx.lineWidth = 1.5;
  for (let a = 30; a < 360; a += 30) { ctx.beginPath(); ctx.moveTo(X(a), 0); ctx.lineTo(X(a), H); ctx.stroke(); }
  for (let e = Math.ceil(lo); e <= hi; e += 2) { ctx.beginPath(); ctx.moveTo(0, Y(e)); ctx.lineTo(W, Y(e)); ctx.stroke(); }
  // terrain skyline: fill below the profile, outline on top
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let i = 0; i < tl.horizon.az.length; i++) ctx.lineTo(X(tl.horizon.az[i]), Y(tl.horizon.el[i]));
  ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = "#2b2622"; ctx.fill();
  ctx.beginPath(); for (let i = 0; i < tl.horizon.az.length; i++) { const x = X(tl.horizon.az[i]), y = Y(tl.horizon.el[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.strokeStyle = "#b08968"; ctx.lineWidth = 3; ctx.stroke();
  // flat 0 deg horizon (dashed)
  ctx.setLineDash([10, 8]); ctx.strokeStyle = "rgba(195,203,214,0.75)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(W, Y(0)); ctx.stroke(); ctx.setLineDash([]);
  const steps = tl.n - 1;
  // Earth (blue): hours in clear line of sight
  ctx.fillStyle = "rgba(108,195,255,0.9)";
  for (let i = 0; i < steps; i++) if (tl.earth.los && tl.earth.los[i] === "clear") { ctx.beginPath(); ctx.arc(X(tl.earth.az[i]), Y(tl.earth.el[i]), 2.4, 0, 6.2832); ctx.fill(); }
  // Sun: hidden hours first (neutral), then lit hours (gold)
  ctx.fillStyle = "rgba(141,151,166,0.55)";
  for (let i = 0; i < steps; i++) if (!(tl.sun.vis[i] > 0)) { ctx.beginPath(); ctx.arc(X(tl.sun.az[i]), Y(tl.sun.el[i]), 2.2, 0, 6.2832); ctx.fill(); }
  ctx.fillStyle = "rgba(255,209,102,0.95)";
  for (let i = 0; i < steps; i++) if (tl.sun.vis[i] > 0) { ctx.beginPath(); ctx.arc(X(tl.sun.az[i]), Y(tl.sun.el[i]), 2.2, 0, 6.2832); ctx.fill(); }
  return { canvas: cv, lo, hi, X, Y, W, H };
}

/** Year calendar (weeks x weekdays, Monday first): colour = hours with any Sun above the horizon that UTC day (dark -> gold). Returns the per-day hours too. */
export function paintCalendar(tl, startDow = 4) {
  const steps = tl.n - 1, nDays = Math.floor(steps / 24);
  const hours = new Array(nDays).fill(0);
  for (let i = 0; i < steps; i++) if (tl.sun.vis[i] > 0) hours[Math.floor(i / 24)]++;
  const cols = Math.ceil((nDays + startDow) / 7), cell = 20, pitch = 22, m = 6;
  const W = cols * pitch + m * 2, H = 7 * pitch + m * 2;
  const cv = mk(W, H), ctx = cv.getContext("2d");
  ctx.fillStyle = "#05070a"; ctx.fillRect(0, 0, W, H);
  const pos = (d) => ({ c: Math.floor((d + startDow) / 7), r: (d + startDow) % 7 });
  for (let d = 0; d < nDays; d++) {
    const { c, r } = pos(d), t = hours[d] / 24;
    if (hours[d] === 0) ctx.fillStyle = "#171309";
    else { const g = RAMPS.gold(0.18 + 0.82 * t); ctx.fillStyle = `rgb(${g[0] | 0},${g[1] | 0},${g[2] | 0})`; }
    ctx.fillRect(m + c * pitch, m + r * pitch, cell, cell);
  }
  return { canvas: cv, hours, nDays, cols, pos, m, pitch, cell, W, H, total: hours.reduce((a, b) => a + b, 0) };
}

/** Outline the cells of the longest dark spell (white) on a calendar canvas. */
export function outlineRun(cal, i0, i1) {
  const ctx = cal.canvas.getContext("2d"), d0 = Math.floor(i0 / 24), d1 = Math.floor((i1 - 1) / 24);
  ctx.strokeStyle = "#f4f7fa"; ctx.lineWidth = 3;
  for (let d = d0; d <= d1; d++) { const { c, r } = cal.pos(d); ctx.strokeRect(cal.m + c * cal.pitch - 1, cal.m + r * cal.pitch - 1, cal.cell + 2, cal.cell + 2); }
  return { d0, d1 };
}

/** The 2.7 GB PGDA file that is never stored: dashed footprint (80 S square), hatch, and the three demo-site windows (markers drawn larger than their 14 x 14 px = 280 m real size). */
export function paintGhost(sitesDemo, half80, crName) {
  const S = 512, cv = mk(S, S), ctx = cv.getContext("2d");
  ctx.fillStyle = "rgba(11,15,20,0.55)"; ctx.fillRect(0, 0, S, S);
  ctx.save(); ctx.beginPath(); ctx.rect(10, 10, S - 20, S - 20); ctx.clip();
  ctx.strokeStyle = "rgba(141,151,166,0.20)"; ctx.lineWidth = 2;
  for (let k = -S; k < S * 2; k += 22) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + S, S); ctx.stroke(); }
  ctx.restore();
  ctx.setLineDash([16, 10]); ctx.strokeStyle = "#8d97a6"; ctx.lineWidth = 4; ctx.strokeRect(10, 10, S - 20, S - 20);
  ctx.setLineDash([4, 8]); ctx.strokeStyle = "rgba(176,137,104,0.8)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 10, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
  const k = (S - 20) / 2 / half80;
  for (const st of sitesDemo) {
    const x = S / 2 + st.x * k, y = S / 2 - st.y * k, cr = st.name === crName;
    ctx.fillStyle = "#020305"; ctx.fillRect(x - 13, y - 13, 26, 26);
    ctx.fillStyle = "#f4f7fa"; ctx.fillRect(x - 9, y - 9, 18, 18);
    if (cr) { ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 5; ctx.strokeRect(x - 17, y - 17, 34, 34); }
  }
  return cv;
}
