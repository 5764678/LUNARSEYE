/**
 * The picture of the ground for the flat relief map: height tint, a hillshade, the Sun's reach
 * and contour lines, all worked out from the terrain mesh the page already has. Pure functions
 * (no React, no canvas): they return numbers, and `relief-map.tsx` paints them.
 *
 * Honesty (the page says so beside the map): the height tint and the contours are the mesh heights
 * (DERIVED); the hillshade is an illustration lit from the Sun's side; only the gold lift on the
 * ground the Sun reaches comes from the Sun calculation (`lit.ts`, CALC).
 */
import { LIT, NO_DATA, type MeshGrid } from "./lit";

export type Rgb = readonly [number, number, number];

/** `#rrggbb` (or `#rgb`) to [r, g, b]. Anything else gives mid grey, which is visibly wrong, not silent. */
export function parseHex(color: string): Rgb {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return [128, 128, 128];
  const hex = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!;
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

/** A colour on an evenly spaced ramp; `t` is clamped to 0..1. */
export function rampColor(stops: readonly Rgb[], t: number): Rgb {
  const last = stops.length - 1;
  const x = Math.min(1, Math.max(0, t)) * last;
  const i = Math.min(last - 1, Math.floor(x));
  const f = x - i;
  const a = stops[i]!;
  const b = stops[i + 1]!;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/**
 * Hillshade of the mesh, 0 (facing away) to 1 (facing the light), for a light that shines from
 * map direction (lightDx, lightDy) at `altDeg` above the horizon. `exaggeration` steepens slopes
 * so a low relief still shows form. Row 0 is the top of the map (map y up), so a smaller row is +y.
 */
export function hillshade(
  grid: MeshGrid,
  lightDx: number,
  lightDy: number,
  altDeg: number,
  exaggeration: number,
): Float32Array {
  const n = grid.gridSize;
  const spacing = (2 * grid.halfExtentM) / (n - 1);
  const alt = (altDeg * Math.PI) / 180;
  const len = Math.hypot(lightDx, lightDy) || 1;
  const lx = (lightDx / len) * Math.cos(alt);
  const ly = (lightDy / len) * Math.cos(alt);
  const lz = Math.sin(alt);
  const out = new Float32Array(n * n);
  const at = (r: number, c: number, fallback: number) => {
    const v = grid.heights[Math.min(n - 1, Math.max(0, r)) * n + Math.min(n - 1, Math.max(0, c))];
    return v === null || v === undefined ? fallback : v;
  };
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      const here = grid.heights[r * n + c];
      if (here === null || here === undefined) continue;
      const dzdx = (at(r, c + 1, here) - at(r, c - 1, here)) / (2 * spacing);
      const dzdy = (at(r - 1, c, here) - at(r + 1, c, here)) / (2 * spacing); // row 0 is +y
      const nx = -dzdx * exaggeration;
      const ny = -dzdy * exaggeration;
      const norm = Math.sqrt(nx * nx + ny * ny + 1);
      out[r * n + c] = Math.min(1, Math.max(0, (nx * lx + ny * ly + lz) / norm));
    }
  }
  return out;
}

/** The lit mask as 0..1, averaged over each point's 3 x 3 neighbourhood, so its edge is a gradient and not a staircase. */
export function smoothLit(mask: Uint8Array, n: number): Float32Array {
  const out = new Float32Array(n * n);
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      let sum = 0;
      let count = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
          const v = mask[rr * n + cc]!;
          if (v === NO_DATA) continue;
          sum += v === LIT ? 1 : 0;
          count += 1;
        }
      }
      out[r * n + c] = count > 0 ? sum / count : 0;
    }
  }
  return out;
}

export interface ReliefColors {
  /** Low to high ground; evenly spaced. */
  ramp: readonly Rgb[];
  /** The Sun's gold, used only for ground the Sun reaches. */
  sun: Rgb;
  /** What shadow darkens toward. */
  shadow: Rgb;
  /** Points with no height value. */
  noData: Rgb;
}

export interface ReliefInput {
  grid: MeshGrid;
  hMin: number;
  hMax: number;
  shade: Float32Array;
  /** Smoothed lit mask, or null while the Sun's reach is not yet known (no gold, no veil). */
  lit: Float32Array | null;
  colors: ReliefColors;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** RGBA bytes for the n x n mesh, same layout as the mesh (row 0 on top). */
export function composeRelief({ grid, hMin, hMax, shade, lit, colors }: ReliefInput): Uint8ClampedArray<ArrayBuffer> {
  const n = grid.gridSize;
  const out = new Uint8ClampedArray(n * n * 4);
  const span = hMax - hMin || 1;
  for (let i = 0; i < n * n; i += 1) {
    const h = grid.heights[i];
    let r: number = colors.noData[0];
    let g: number = colors.noData[1];
    let b: number = colors.noData[2];
    if (h !== null && h !== undefined) {
      const base = rampColor(colors.ramp, (h - hMin) / span);
      const k = 0.4 + 0.85 * shade[i]!;
      r = base[0] * k;
      g = base[1] * k;
      b = base[2] * k;
      if (lit) {
        const f = lit[i]!;
        const veil = 0.4 * (1 - f);
        r = mix(r, colors.shadow[0], veil);
        g = mix(g, colors.shadow[1], veil);
        b = mix(b, colors.shadow[2], veil);
        // Gold on ground the Sun reaches, strongest along its edge so "lit" is not read as "high".
        const edge = 1 - Math.abs(2 * f - 1);
        const gold = 0.3 * f + 0.5 * edge * edge;
        r = mix(r, colors.sun[0], gold);
        g = mix(g, colors.sun[1], gold);
        b = mix(b, colors.sun[2], gold);
      }
    }
    out[i * 4] = r;
    out[i * 4 + 1] = g;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/**
 * Contour segments for one height level, by marching squares with linear interpolation.
 * Each segment is [x0, y0, x1, y1] in mesh units (column, row); a cell with a missing corner is skipped.
 */
export function contourSegments(grid: MeshGrid, level: number): Float32Array {
  const n = grid.gridSize;
  const out: number[] = [];
  const v = (r: number, c: number) => grid.heights[r * n + c];
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const tl = v(r, c);
      const tr = v(r, c + 1);
      const bl = v(r + 1, c);
      const br = v(r + 1, c + 1);
      if (tl == null || tr == null || bl == null || br == null) continue;
      // Edge crossings: top, right, bottom, left.
      const pts: Array<[number, number]> = [];
      const cross = (a: number, b: number) => (level - a) / (b - a);
      if (tl < level !== tr < level) pts.push([c + cross(tl, tr), r]);
      if (tr < level !== br < level) pts.push([c + 1, r + cross(tr, br)]);
      if (bl < level !== br < level) pts.push([c + cross(bl, br), r + 1]);
      if (tl < level !== bl < level) pts.push([c, r + cross(tl, bl)]);
      if (pts.length === 2) out.push(pts[0]![0], pts[0]![1], pts[1]![0], pts[1]![1]);
      else if (pts.length === 4) {
        // A saddle: join the crossings in pairs (top-left and bottom-right), a fine choice for a thin display line.
        out.push(pts[0]![0], pts[0]![1], pts[3]![0], pts[3]![1], pts[1]![0], pts[1]![1], pts[2]![0], pts[2]![1]);
      }
    }
  }
  return Float32Array.from(out);
}

/** Round contour levels covering a height range: every `stepM` that falls inside it. */
export function contourLevels(hMin: number, hMax: number, stepM: number): number[] {
  const out: number[] = [];
  // `|| 0` turns the -0 of ceil(-0.24) * step into 0, so a level never prints as "-0".
  for (let level = Math.ceil(hMin / stepM) * stepM || 0; level <= hMax; level += stepM) out.push(level);
  return out;
}
