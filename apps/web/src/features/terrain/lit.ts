/**
 * Which ground the Sun reaches, worked out in the browser from the terrain mesh the page already
 * has. A ray leaves each mesh point toward the centre of the Sun's disc and is followed in 3D over
 * the reference sphere (so the Moon's curvature, about 4.5 km over 125 km, is in it); the point is
 * in shadow if the ray dips under the ground. Pure functions: no React, no fetch.
 *
 * What this is, said plainly (the page repeats it next to the numbers): a CALC on the 653 m
 * display mesh with the Sun treated as a point at the centre of its disc. It is not the
 * service's horizon calculation, which uses the 240 m terrain map and the whole disc. Ground
 * beyond the ±125 km edge is unknown, so a ray that leaves the square is counted as reaching the
 * ground.
 */
import type { Vec3 } from "@/shared/lib/geo/selenographic";
import { mapToMoonMe, REFERENCE_RADIUS_M } from "@/shared/lib/terrain/polar";

export interface MeshGrid {
  gridSize: number;
  halfExtentM: number;
  /** Row-major, row 0 at the top (map y = +half); null where the DEM has no value. */
  heights: ReadonlyArray<number | null>;
}

export const SHADOW = 0;
export const LIT = 1;
export const NO_DATA = 2;

export interface LitResult {
  /** One byte per mesh point: LIT, SHADOW or NO_DATA. */
  mask: Uint8Array;
  litCount: number;
  validCount: number;
  /** Lit points / points with data; null when there is no data at all. */
  share: number | null;
}

/** A ray step is this fraction of the mesh spacing: small enough not to hop over a thin ridge. */
const STEP_FRACTION = 0.7;

/**
 * @param sun unit vector toward the Sun in MOON_ME.
 */
export function computeLit(grid: MeshGrid, sun: Vec3, stepFraction = STEP_FRACTION): LitResult {
  const n = grid.gridSize;
  const half = grid.halfExtentM;
  const spacing = (2 * half) / (n - 1);
  const R = REFERENCE_RADIUS_M;
  const h = new Float32Array(n * n);
  let hMax = -Infinity;
  for (let i = 0; i < h.length; i += 1) {
    const v = grid.heights[i];
    h[i] = v === null || v === undefined ? Number.NaN : v;
    if (v !== null && v !== undefined && v > hMax) hMax = v;
  }
  const mask = new Uint8Array(n * n);
  const step = spacing * stepFraction;
  // A ray can cross the whole square diagonal at most.
  const maxSteps = Math.ceil((2 * Math.SQRT2 * half) / step);
  const lim = n - 1;

  /** Bilinear ground height (m) at a map point, NaN outside the square or on a hole. */
  const ground = (mx: number, my: number): number => {
    const col = (mx + half) / spacing;
    const row = (half - my) / spacing;
    if (col < 0 || row < 0 || col > lim || row > lim) return Number.NaN;
    const c0 = Math.min(n - 2, Math.floor(col));
    const r0 = Math.min(n - 2, Math.floor(row));
    const fc = col - c0;
    const fr = row - r0;
    const i = r0 * n + c0;
    return h[i]! * (1 - fc) * (1 - fr) + h[i + 1]! * fc * (1 - fr) + h[i + n]! * (1 - fc) * fr + h[i + n + 1]! * fc * fr;
  };

  let litCount = 0;
  let validCount = 0;
  for (let row = 0; row < n; row += 1) {
    const my = half - row * spacing;
    for (let col = 0; col < n; col += 1) {
      const i = row * n + col;
      const height = h[i]!;
      if (Number.isNaN(height)) {
        mask[i] = NO_DATA;
        continue;
      }
      validCount += 1;
      const [px, py, pz] = mapToMoonMe(-half + col * spacing, my, height);
      let lit = true;
      for (let k = 1; k <= maxSteps; k += 1) {
        const t = k * step;
        const qx = px + t * sun[0];
        const qy = py + t * sun[1];
        const qz = pz + t * sun[2];
        const r = Math.sqrt(qx * qx + qy * qy + qz * qz);
        const above = r - R;
        if (above > hMax) break; // above every peak in the square: nothing left to block it
        // The polar stereographic projection of the ray point, without trigonometry.
        const scale = (2 * R) / (r - qz);
        const mx = scale * qy;
        const mapY = scale * qx;
        const g = ground(mx, mapY);
        if (Number.isNaN(g)) {
          if (Math.abs(mx) > half || Math.abs(mapY) > half) break; // left the square: unknown beyond
          continue; // a hole in the data: no blocker known here
        }
        if (above < g) {
          lit = false;
          break;
        }
      }
      if (lit) {
        mask[i] = LIT;
        litCount += 1;
      } else mask[i] = SHADOW;
    }
  }
  return { mask, litCount, validCount, share: validCount > 0 ? litCount / validCount : null };
}

/** Whether the mesh point nearest to a map position is lit: LIT, SHADOW, NO_DATA, or null off the square. */
export function litAt(result: LitResult, grid: MeshGrid, mapX: number, mapY: number): number | null {
  const n = grid.gridSize;
  const spacing = (2 * grid.halfExtentM) / (n - 1);
  const col = Math.round((mapX + grid.halfExtentM) / spacing);
  const row = Math.round((grid.halfExtentM - mapY) / spacing);
  if (col < 0 || row < 0 || col >= n || row >= n) return null;
  return result.mask[row * n + col] ?? null;
}
