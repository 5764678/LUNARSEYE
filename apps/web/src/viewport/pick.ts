/**
 * Screen-space picking for the site markers.
 *
 * 24 of the 27 sites sit within a marker radius of a neighbour near the pole, and two share
 * the same coordinates, so a ray hit against a generous sphere would let the neighbour in
 * front steal the pointer. The nearest marker centre on screen wins instead.
 */
export interface ScreenPoint {
  id: string;
  x: number;
  y: number;
}

export interface Pick {
  /** Ids at the nearest centre: more than one when sites share a position. */
  ids: string[];
  distance: number;
}

/** Centres this close (px) to the winning centre count as the same spot. */
const SAME_SPOT_PX = 0.75;

export function nearestPick(points: readonly ScreenPoint[], x: number, y: number, maxDistance: number): Pick | null {
  let winner: ScreenPoint | null = null;
  let best = Infinity;
  for (const p of points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < best) {
      best = d;
      winner = p;
    }
  }
  if (!winner || best > maxDistance) return null;
  // Sites on the winner's own spot (identical coordinates) come along; neighbours do not,
  // however close to the pointer they are.
  const at = winner;
  const ids = points.filter((p) => Math.hypot(p.x - at.x, p.y - at.y) <= SAME_SPOT_PX).map((p) => p.id);
  return { ids, distance: best };
}

/** Pick radius in CSS px: a fingertip needs more room than a mouse pointer. */
export function pickRadius(pointerType: string): number {
  return pointerType === "touch" ? 26 : 16;
}

/** True when the pointer moved too far between press and release to be a click (it was a drag). */
export function isDrag(downX: number, downY: number, upX: number, upY: number, slop = 6): boolean {
  return Math.hypot(upX - downX, upY - downY) > slop;
}
