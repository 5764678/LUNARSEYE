/**
 * Geometry for the "view from the site" disc: the Sun or Earth against the terrain skyline,
 * drawn to scale (the same degrees per pixel up and across, and the same for both bodies, so
 * their sizes compare honestly). Pure functions (tested in `disc.test.ts`); `disk-view.tsx`
 * draws the result.
 */

/** Skyline elevation (deg) at any azimuth, interpolated between the mask's samples. */
export function maskElevation(azimuthDeg: readonly number[], elevationDeg: readonly number[], at: number): number {
  const n = elevationDeg.length;
  if (n === 0) return 0;
  const step = azimuthDeg.length > 1 ? azimuthDeg[1]! - azimuthDeg[0]! : 360 / n;
  const f = (((at - (azimuthDeg[0] ?? 0)) % 360) + 360) % 360 / step;
  const k0 = Math.floor(f) % n;
  const t = f - Math.floor(f);
  return elevationDeg[k0]! * (1 - t) + elevationDeg[(k0 + 1) % n]! * t;
}

export interface DiscBody {
  elevationDeg: number;
  radiusDeg: number;
  /** The skyline at the body's azimuth, or null. */
  skylineDeg: number | null;
}

/** The height in degrees the picture must show for one body: the disc and the skyline both in it, with room. */
function needed(b: DiscBody, floor: number): { top: number; bottom: number } {
  const zero = b.skylineDeg ?? Math.min(0, b.elevationDeg);
  return {
    top: Math.max(b.elevationDeg + b.radiusDeg, zero + 0.25 * floor),
    bottom: Math.min(b.elevationDeg - b.radiusDeg, zero - 0.25 * floor),
  };
}

/** One window height (deg) for every body, so equal pixels mean equal degrees. */
export function discSpan(bodies: readonly DiscBody[], floor = 4): number {
  let span = floor;
  for (const b of bodies) {
    const { top, bottom } = needed(b, floor);
    span = Math.max(span, (top - bottom) * 1.18);
  }
  return span;
}

/** The elevation (deg) at the middle of the picture for one body. */
export function discCentre(b: DiscBody, span: number): number {
  const { top, bottom } = needed(b, span);
  return (top + bottom) / 2;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const touches = (a: Box, b: Box, gap = 1) => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.y0 < b.y1 + gap && a.y1 > b.y0 - gap;

// Offsets around an anchor, nearest first, on a 3 px grid.
const OFFSETS: Array<[number, number, number]> = (() => {
  const out: Array<[number, number, number]> = [];
  for (let dx = -69; dx <= 69; dx += 3) for (let dy = -69; dy <= 69; dy += 3) out.push([dx, dy, Math.hypot(dx, dy)]);
  return out.sort((p, q) => p[2] - q[2]);
})();

/**
 * The free spot nearest to where a label would like to be: inside the picture, off the boxes
 * already taken, and (when given) off the disc. Returns the box, or null when nothing fits within `reach`.
 */
export function findSpot(
  taken: readonly Box[],
  size: number,
  w: number,
  h: number,
  wantX: number,
  wantY: number,
  reach: number,
  disc?: { cx: number; cy: number; r: number },
): Box | null {
  for (const [dx, dy, d] of OFFSETS) {
    if (d > reach) break;
    const box = { x0: wantX + dx, y0: wantY + dy, x1: wantX + dx + w, y1: wantY + dy + h };
    if (box.x0 < 4 || box.x1 > size - 4 || box.y0 < 4 || box.y1 > size - 4) continue;
    if (taken.some((t) => touches(box, t))) continue;
    if (disc) {
      const nx = Math.max(box.x0, Math.min(disc.cx, box.x1));
      const ny = Math.max(box.y0, Math.min(disc.cy, box.y1));
      if (Math.hypot(nx - disc.cx, ny - disc.cy) < disc.r + 3) continue;
    }
    return box;
  }
  return null;
}
