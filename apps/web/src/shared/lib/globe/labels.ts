/**
 * Collision-free name flags with straight leader lines, for the globe overlay.
 *
 * Rules for every flag (all in px of one screen, y down):
 *  - it stays inside `bounds` and keeps `gap` px clear of every other flag, every fixed box and
 *    every pin (a circle);
 *  - its leader runs from the pin to the nearest point of the flag and crosses no other leader,
 *    no other flag, no fixed box, and passes clear of every other pin.
 * If a flag cannot be placed under the full rule the gap shrinks (6, 3, 0 px). If it still does
 * not fit it is marked `failed` and the caller leaves it out: a flag is never drawn over another.
 */

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Pin {
  x: number;
  y: number;
  /** A flag keeps this far from the pin (its head and halo). */
  r: number;
  /** A leader keeps this far from the pin's centre; the head only, so a leader can thread a crowd. Default `r`. */
  leaderR?: number;
  id?: string;
}

export interface LabelItem {
  id: string;
  /** The pin the flag belongs to (its leader starts here). */
  ax: number;
  ay: number;
  /** Size of the flag. */
  w: number;
  h: number;
  /** Must be shown (the selected site): placed under looser rules if the full ones leave no room. */
  must?: boolean;
}

export interface PlacedLabel {
  id: string;
  box: Box;
  /** Where the leader meets the flag. */
  nx: number;
  ny: number;
  /** The clear gap that was achieved, -1 when it failed. */
  gap: number;
  failed: boolean;
}

export interface PlaceOptions {
  /** Every pin on screen; a flag keeps clear of them (its own pin is found by `id === item.id`). */
  pins?: readonly Pin[];
  /** Boxes that must stay free: panels, other chips. */
  fixed?: readonly Box[];
  bounds?: Box;
  gap?: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const inflate = (b: Box, m: number): Box => ({ x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m });
export const boxesOverlap = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const nearestOnBox = (b: Box, x: number, y: number): [number, number] => [clamp(x, b.x0, b.x1), clamp(y, b.y0, b.y1)];

/** Distance from a circle's centre to a box (0 when the centre is inside). */
export function pinBoxDistance(p: Pin, b: Box): number {
  const [nx, ny] = nearestOnBox(b, p.x, p.y);
  return Math.hypot(p.x - nx, p.y - ny);
}

/** Distance from a pin's centre to the segment (x0,y0)-(x1,y1). */
export function segmentPinDistance(x0: number, y0: number, x1: number, y1: number, p: Pin): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? clamp(((p.x - x0) * dx + (p.y - y0) * dy) / len2, 0, 1) : 0;
  return Math.hypot(x0 + t * dx - p.x, y0 + t * dy - p.y);
}

type Seg = readonly [number, number, number, number];

const orient = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) =>
  (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

/** Proper crossing of two segments (touching at an end point does not count). */
export function segmentsCross(a: Seg, b: Seg): boolean {
  const d1 = orient(a[0], a[1], a[2], a[3], b[0], b[1]);
  const d2 = orient(a[0], a[1], a[2], a[3], b[2], b[3]);
  const d3 = orient(b[0], b[1], b[2], b[3], a[0], a[1]);
  const d4 = orient(b[0], b[1], b[2], b[3], a[2], a[3]);
  return d1 * d2 < -1e-9 && d3 * d4 < -1e-9;
}

/** Does the segment pass through the inside of the box (Liang-Barsky)? Touching the edge is allowed. */
export function segmentHitsBox(x0: number, y0: number, x1: number, y1: number, box: Box): boolean {
  const b = inflate(box, -0.5);
  if (b.x1 <= b.x0 || b.y1 <= b.y0) return false;
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  for (const [p, q] of [
    [-dx, x0 - b.x0],
    [dx, b.x1 - x0],
    [-dy, y0 - b.y0],
    [dy, b.y1 - y0],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
  }
  return t1 - t0 > 1e-4;
}

/** Distances from the pin at which a flag is tried, nearest first. */
const RADII = [10, 16, 24, 34, 46, 60, 78, 98, 120, 146, 174, 206];
/** Directions tried (degrees, 0 = right, 90 = down). */
const ANGLES = Array.from({ length: 24 }, (_, i) => i * 15);

type Candidate = Box & { nx: number; ny: number; cost: number; leader: Seg };

/**
 * Places the flags in the order given (most important first). Returns one record per item, in
 * the same order. A flag marked `must` that cannot be placed under the full rules is placed under
 * looser ones (it may come close to pins and its leader may cross another), but never over
 * another flag or a fixed box.
 */
export function placeLabels(items: readonly LabelItem[], opts: PlaceOptions = {}): PlacedLabel[] {
  const { pins = [], fixed = [], bounds, gap = 6 } = opts;
  const placed: PlacedLabel[] = [];
  const leaders: Seg[] = [];

  /** The cheapest free spot for `item` with `g` px clear; `loose` relaxes the pin and leader rules. */
  const search = (item: LabelItem, g: number, loose: boolean): Candidate | null => {
    let best: Candidate | null = null;
    for (const radius of RADII) {
      for (const angle of ANGLES) {
        const a = (angle * Math.PI) / 180;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const px = item.ax + dx * radius;
        const py = item.ay + dy * radius;
        const x0 = dx > 0.35 ? px : dx < -0.35 ? px - item.w : px - item.w / 2;
        const y0 = dy > 0.35 ? py : dy < -0.35 ? py - item.h : py - item.h / 2;
        const box: Box = { x0, y0, x1: x0 + item.w, y1: y0 + item.h };
        if (bounds && (box.x0 < bounds.x0 || box.y0 < bounds.y0 || box.x1 > bounds.x1 || box.y1 > bounds.y1)) continue;
        const grown = inflate(box, g);
        if (fixed.some((f) => boxesOverlap(grown, f))) continue;
        if (placed.some((p) => !p.failed && boxesOverlap(grown, p.box))) continue;
        if (pins.some((p) => pinBoxDistance(p, box) < (loose ? p.r * 0.5 : p.r + (p.id === item.id ? 2 : g)))) continue;

        const [nx, ny] = nearestOnBox(box, item.ax, item.ay);
        const leader: Seg = [item.ax, item.ay, nx, ny];
        if (!loose) {
          if (pins.some((p) => p.id !== item.id && segmentPinDistance(...leader, p) < (p.leaderR ?? p.r) + 2)) continue;
          if (leaders.some((l) => segmentsCross(leader, l))) continue;
          if (placed.some((p) => !p.failed && segmentHitsBox(...leader, p.box))) continue;
          if (fixed.some((f) => segmentHitsBox(...leader, f))) continue;
          if (leaders.some((l) => segmentHitsBox(...l, box))) continue;
        }

        const cost = radius + Math.hypot(nx - item.ax, ny - item.ay) * 0.25;
        if (!best || cost < best.cost) best = { ...box, nx, ny, cost, leader };
      }
    }
    return best;
  };

  for (const item of items) {
    let best: Candidate | null = null;
    let usedGap = gap;
    for (const g of [gap, Math.max(3, gap / 2), 0]) {
      best = search(item, g, false);
      if (best) {
        usedGap = g;
        break;
      }
    }
    if (!best && item.must) {
      best = search(item, 0, true);
      usedGap = 0;
    }
    if (!best) {
      placed.push({
        id: item.id,
        box: { x0: item.ax, y0: item.ay, x1: item.ax + item.w, y1: item.ay + item.h },
        nx: item.ax,
        ny: item.ay,
        gap: -1,
        failed: true,
      });
      continue;
    }
    placed.push({
      id: item.id,
      box: { x0: best.x0, y0: best.y0, x1: best.x1, y1: best.y1 },
      nx: best.nx,
      ny: best.ny,
      gap: usedGap,
      failed: false,
    });
    leaders.push(best.leader);
  }
  return placed;
}
