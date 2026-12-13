// units/brand/brand-mark.js — the refined LUNAREYES mark, built from real geometry (no hard-coded results).
//   * iris  = the south-polar-stereographic map down to 80°S  (radius = 2R·tan(5°), true scale at the pole)
//   * rings = 85°S and 88°S (the 88°S ring is the pupil: everything poleward of it)
//   * dots  = the 27 cited candidate sites at their true map positions (0°E up, 90°E right — the app's orientation)
//   * lower lid = the real terrain horizon of a site (timeline horizon mask, 1440 azimuths) unrolled along the eye
//   * crescent = the Sun (the only brand colour: --sun)
// Colours come from the product tokens (read at runtime), never raw hex.
import { latLonToMap } from "/shared/geo.js";

export const BRAND = "LUNAREYES";                         // apps/web/src/shared/brand.ts (repo HEAD)
export const TAGLINE = "lunar south-pole site analysis";  // apps/web/src/shared/brand.ts
export const DESCRIPTION = "Sun and Earth geometry, terrain-aware sunlight and Earth line of sight for cited lunar south-pole sites, with the evidence behind every number."; // layout.tsx metadata.description
export const PAGE_TITLE = `${BRAND} — ${TAGLINE}`;       // layout.tsx metadata.title

export const SHARE = { w: 1200, h: 630, wm: 48, tg: 40, num: 62 };   // share image size and the CSS px of its wordmark / tagline / key numbers
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const tokens = () => ({
  plate: css("--plate"), panel: css("--panel"), raised: css("--panel-raised"), hover: css("--hover"), fg: css("--fg"), fgHot: css("--fg-hot"),
  fgPress: css("--fg-press"), muted: css("--muted"), line: css("--line"), lineStrong: css("--line-strong"), control: css("--control-line"),
  sun: css("--sun"), earth: css("--earth"), horizon: css("--horizon"), ground: css("--terrain-fill"), caution: css("--caution"),
});

/** Radii of the parallels on the app's map plane (metres, true scale at the pole). */
export const RHO = { r80: latLonToMap(-80, 0)[1], r85: latLonToMap(-85, 0)[1], r88: latLonToMap(-88, 0)[1] };

// ---- mark geometry (viewBox 0 0 240 240, eye centred on 120,120) ----
export const G = {
  almond: "M20,120 C62,35 178,35 220,120 C178,205 62,205 20,120 Z",
  cx: 120, cy: 120, irisR: 52,
  tight: "17 50 206 140",           // tight crop of the eye (aspect 1.47) for lockups
};
export const K = G.irisR / RHO.r80;  // map metres -> mark units

const f = (v) => (+v).toFixed(2).replace(/\.?0+$/, "");
const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
function arcFlags(c, s, e, m) {
  const ang = (p) => Math.atan2(p[1] - c[1], p[0] - c[0]);
  const as = ang(s), dE = norm(ang(e) - as), dM = norm(ang(m) - as);
  const pos = dM < dE;
  return { large: (pos ? dE : 2 * Math.PI - dE) > Math.PI ? 1 : 0, sweep: pos ? 1 : 0 };
}
/** Thin crescent = disc(c0,r) minus disc(c0+d,r); the crescent sits on the side opposite to d. */
export function crescentPath(cx, cy, r, dx, dy) {
  const dl = Math.hypot(dx, dy), ux = dx / dl, uy = dy / dl, h = Math.sqrt(r * r - (dl * dl) / 4);
  const mx = cx + dx / 2, my = cy + dy / 2;
  const p1 = [mx - uy * h, my + ux * h], p2 = [mx + uy * h, my - ux * h];
  const a1 = arcFlags([cx, cy], p1, p2, [cx - ux * r, cy - uy * r]);
  const a2 = arcFlags([cx + dx, cy + dy], p2, p1, [cx + dx - ux * r, cy + dy - uy * r]);
  return `M${f(p1[0])},${f(p1[1])}A${r},${r} 0 ${a1.large} ${a1.sweep} ${f(p2[0])},${f(p2[1])}A${r},${r} 0 ${a2.large} ${a2.sweep} ${f(p1[0])},${f(p1[1])}Z`;
}

/** Horizon mask (az[], el[] degrees) -> `bins` values in 0..1 (max elevation in each azimuth bin, min-max normalised). rotDeg shifts the start azimuth. */
export function profileFromHorizon(az, el, bins, rotDeg = 0) {
  const out = new Array(bins).fill(-Infinity);
  for (let i = 0; i < az.length; i++) {
    const a = (((az[i] - rotDeg) % 360) + 360) % 360;
    const b = Math.min(bins - 1, Math.floor((a / 360) * bins));
    if (el[i] > out[b]) out[b] = el[i];
  }
  const lo = Math.min(...out), hi = Math.max(...out);
  return { values: out.map((v) => (v - lo) / (hi - lo || 1)), lo, hi };
}
/** The 27 sites -> mark units (0°E up, 90°E right). */
export const sitesToMark = (sites) => sites.map((s) => ({ x: G.cx + K * s.x, y: G.cy - K * s.y, demo: s.demo, rho: Math.hypot(s.x, s.y) }));

const DETAIL = {
  full: { lid: 6.5, irisR: G.irisR, rim: 2.2, ring85: true, pupil: K * RHO.r88, dots: true, sky: 36, skyY: 150, skyAmp: 9, skyW: 2.4, cres: 6.5, poleDot: 1.9 },
  mid: { lid: 9, irisR: G.irisR, rim: 3.2, ring85: false, pupil: 13, dots: false, sky: 9, skyY: 150, skyAmp: 8, skyW: 3.6, cres: 11, poleDot: 0 },
  tiny: { lid: 16, irisR: 38, rim: 0, ring85: false, pupil: 14, dots: false, sky: 0, skyY: 0, skyAmp: 0, skyW: 0, cres: 17, poleDot: 0 },
};
export const detailFor = (px) => (px <= 34 ? "tiny" : px <= 100 ? "mid" : "full");

/** Inner elements of the mark (no outer <svg>), so it can be nested in tiles. profile = {full:[..36], mid:[..9]} values 0..1. */
export function markInner({ uid = "m", theme = "dark", detail = "full", profile = null, sites = null, crescent = null, ink = null } = {}) {
  const T = tokens(), D = DETAIL[detail];
  const mono = theme === "mono";
  const dark = theme === "dark";
  const C = mono
    ? { lid: ink, inner: "none", irisA: "none", irisB: "none", rim: ink, ring: ink, pupil: ink, pupilRing: "none", dots: ink, cres: ink, ground: ink, sky: ink }
    : dark
      ? { lid: T.fg, inner: T.panel, irisA: T.hover, irisB: T.raised, rim: T.control, ring: T.control, pupil: T.plate, pupilRing: T.fgPress, dots: T.fgHot, cres: crescent || T.sun, ground: T.ground, sky: T.horizon }
      : { lid: T.plate, inner: T.fgHot, irisA: T.lineStrong, irisB: T.plate, rim: T.plate, ring: T.control, pupil: T.plate, pupilRing: T.fgPress, dots: T.fgHot, cres: crescent || T.sun, ground: T.ground, sky: T.horizon };
  const { cx, cy } = G, r = D.irisR;
  const cd = D.cres / Math.SQRT2;
  const pts = profile && D.sky ? (D.sky === 36 ? profile.full : profile.mid) : null;
  let sky = "", mass = "";
  if (pts) {
    const x0 = 6, x1 = 234, n = pts.length;
    const P = pts.map((v, i) => [x0 + ((x1 - x0) * i) / (n - 1), D.skyY - D.skyAmp * (v - 0.5) * 2]);
    sky = "M" + P.map((p) => `${f(p[0])},${f(p[1])}`).join("L");
    mass = sky + `L${x1},240L${x0},240Z`;
  } else if (detail === "tiny") {
    // favicon cut: a flat horizon line is the only terrain hint
  }
  const clipId = `cl-${uid}`, igId = `ig-${uid}`;
  let s = `<defs><clipPath id="${clipId}"><path d="${G.almond}"/></clipPath>`;
  if (!mono) s += `<radialGradient id="${igId}" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="${C.irisA}"/><stop offset="1" stop-color="${C.irisB}"/></radialGradient>`;
  s += `</defs>`;
  if (!mono) s += `<path d="${G.almond}" fill="${C.inner}"/>`;
  s += `<g clip-path="url(#${clipId})">`;
  s += mono ? "" : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${igId})"/>`;
  if (D.rim) s += `<circle cx="${cx}" cy="${cy}" r="${r - D.rim / 2}" fill="none" stroke="${C.rim}" stroke-width="${D.rim}"/>`;
  if (!mono && D.ring85) s += `<circle cx="${cx}" cy="${cy}" r="${f(K * RHO.r85)}" fill="none" stroke="${C.ring}" stroke-width="1.1" stroke-opacity="0.7"/>`;
  if (!mono && D.dots && sites) for (const p of sites) {
    if (p.rho < 9000) continue; // keep the pole dot clean
    s += `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${p.demo ? 1.9 : 1.25}" fill="${C.dots}" fill-opacity="${p.demo ? 1 : 0.8}"/>`;
  }
  s += `<path d="${crescentPath(cx, cy, r, -cd, cd)}" fill="${C.cres}"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${f(D.pupil)}" fill="${C.pupil}"${C.pupilRing !== "none" && detail !== "tiny" ? ` stroke="${C.pupilRing}" stroke-width="1.6"` : ""}/>`;
  if (D.poleDot) s += `<circle cx="${cx}" cy="${cy}" r="${D.poleDot}" fill="${mono ? "none" : C.dots}"/>`;
  if (pts) {
    s += `<path d="${mass}" fill="${C.ground}"/>`;
    if (!mono) s += `<path d="${sky}" fill="none" stroke="${C.sky}" stroke-width="${D.skyW}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  s += `</g>`;
  s += `<path d="${G.almond}" fill="none" stroke="${C.lid}" stroke-width="${D.lid}" stroke-linejoin="round"/>`;
  return s;
}

/** The mark alone. box: "square" (viewBox 240) or "tight" (crop around the eye). */
export function markSVG({ size = 96, box = "square", ...opts } = {}) {
  const vb = box === "tight" ? G.tight : "0 0 240 240";
  const [, , w, h] = vb.split(" ").map(Number);
  const W = size, H = box === "tight" ? (size * h) / w : size;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${f(W)}" height="${f(H)}" role="img" aria-label="${BRAND} mark">${markInner(opts)}</svg>`;
}

/** The mark on a square tile (favicon / app icon). full = full-bleed (iOS masks the corners itself). scale = mark size relative to the tile. */
export function tileSVG({ size = 64, theme = "dark", scale = 0.8, radius = 0.22, full = false, ...opts } = {}) {
  const T = tokens();
  const bg = theme === "dark" ? T.plate : T.fgHot;
  const edge = theme === "dark" ? T.lineStrong : T.fgPress;
  const rx = full ? 0 : radius * 240;
  const detail = opts.detail || detailFor(size * scale);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="${size}" height="${size}" role="img" aria-label="${BRAND} icon"><rect width="240" height="240" rx="${rx}" fill="${bg}"/>`;
  if (!full) s += `<rect x="0.75" y="0.75" width="238.5" height="238.5" rx="${Math.max(0, rx - 0.75)}" fill="none" stroke="${edge}" stroke-width="1.5"/>`;
  s += `<g transform="translate(120 120) scale(${scale}) translate(-120 -120)">${markInner({ ...opts, theme, detail })}</g></svg>`;
  return s;
}

export function svgToImage(svg) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("svg image failed")); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
}
/** Rasterise an SVG string (or an <img>) to a px×px canvas — what a real favicon at that pixel size looks like. */
export async function rasterCanvas(svgOrImg, px) {
  const im = typeof svgOrImg === "string" ? await svgToImage(svgOrImg) : svgOrImg;
  const c = document.createElement("canvas"); c.width = px; c.height = px;
  const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, px, px);
  return c;
}

// ---- colour maths for the numbers printed on the sheet ----
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export function lum(hex) { const h = hex.replace("#", ""); const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
export function contrast(a, b) { const A = lum(a), B = lum(b); return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05); }
