import { boxesOverlap, pinBoxDistance, placeLabels, type Box, type LabelItem, type PlacedLabel, type Pin } from "@/shared/lib/globe/labels";
import { MERIDIAN_LONGITUDES_DEG, niceScale, RING_LATITUDES_DEG } from "@/shared/lib/globe/polar";

import { anchorId } from "./globe-anchors";
import type { Projection } from "./globe-projection";

/** Sizes of the small tags, px. The CSS gives them the same box. */
export const RING_TAG = { w: 44, h: 20 } as const;
export const MERIDIAN_TAG = { w: 44, h: 18 } as const;
export const DAY_TAG = { w: 42, h: 20 } as const;
export const NIGHT_TAG = { w: 56, h: 20 } as const;

/** How far inside the canvas an edge tag must be. */
const EDGE = 8;

export interface Spot {
  /** Centre of the tag, px. */
  x: number;
  y: number;
}

export interface FlagSpec {
  id: string;
  w: number;
  h: number;
  /** The selected site: always shown, if need be under looser placement rules. */
  must?: boolean;
}

export interface OverlayLayout {
  rings: Array<Spot & { latDeg: number }>;
  meridians: Array<Spot & { lonDeg: number }>;
  /** The DAY and NIGHT tags either side of the day/night line, and the point on the line. */
  dayNight: { line: Spot; day: Spot; night: Spot } | null;
  /** Name flags that found a free place; the ones that did not are left out, never overlapped. */
  flags: PlacedLabel[];
  /** Screen angle (radians, 0 = right, y down) of 0 and 90 degrees E at the pole, or null. */
  compass: { east0: number; east90: number } | null;
  scale: { km: number; px: number } | null;
}

const around = (s: Spot, w: number, h: number): Box => ({ x0: s.x - w / 2, y0: s.y - h / 2, x1: s.x + w / 2, y1: s.y + h / 2 });
const inside = (s: Spot, w: number, h: number, width: number, height: number) =>
  s.x - w / 2 >= EDGE && s.y - h / 2 >= EDGE && s.x + w / 2 <= width - EDGE && s.y + h / 2 <= height - EDGE;
const inflateBox = (b: Box, m: number): Box => ({ x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m });
const clashes = (box: Box, others: readonly Box[], margin = 4) =>
  others.some((o) => boxesOverlap({ x0: box.x0 - margin, y0: box.y0 - margin, x1: box.x1 + margin, y1: box.y1 + margin }, o));

/**
 * Everything the overlay draws, worked out from where the anchors are on the screen. Pure: the
 * same projection gives the same layout, so it is tested without a browser.
 *
 * Tags are dropped, not moved, when they would leave the canvas or sit under a panel (`reserved`);
 * name flags are placed so that none overlaps another flag, a tag, a panel or a pin.
 */
export function layoutOverlay(input: {
  projection: Pick<Projection, "width" | "height" | "pxPerKm" | "points">;
  /** Every site: the pins that are on screen are obstacles for the flags. */
  siteIds: readonly string[];
  /** The sites that get a name flag, most important first. */
  flags: readonly FlagSpec[];
  /** Panels and controls the overlay must not cover (px, canvas coordinates). */
  reserved: readonly Box[];
  /** Radius a pin occupies on screen, px (the head and its dark halo): flags keep clear of it. */
  pinRadius: number;
  /** Radius of the pin head alone, px: leader lines keep clear of this much. Default `pinRadius`. */
  headRadius?: number;
}): OverlayLayout {
  const { projection, siteIds, flags, reserved, pinRadius, headRadius } = input;
  const { width, height, points } = projection;
  const point = (id: string) => points[id];
  const fixed: Box[] = [...reserved];
  /** Boxes of the ring and meridian tags: these give way to the selected site's flag if need be. */
  const tagBoxes: Array<{ kind: "ring" | "meridian"; key: number; box: Box }> = [];

  const rings: OverlayLayout["rings"] = [];
  for (const latDeg of RING_LATITUDES_DEG) {
    const p = point(anchorId.ring(latDeg));
    if (!p?.visible || !inside(p, RING_TAG.w, RING_TAG.h, width, height)) continue;
    const box = around(p, RING_TAG.w, RING_TAG.h);
    if (clashes(box, fixed)) continue;
    rings.push({ x: p.x, y: p.y, latDeg });
    fixed.push(box);
    tagBoxes.push({ kind: "ring", key: latDeg, box });
  }

  const meridians: OverlayLayout["meridians"] = [];
  for (const lonDeg of MERIDIAN_LONGITUDES_DEG) {
    const p = point(anchorId.meridian(lonDeg));
    if (!p?.visible || !inside(p, MERIDIAN_TAG.w, MERIDIAN_TAG.h, width, height)) continue;
    const box = around(p, MERIDIAN_TAG.w, MERIDIAN_TAG.h);
    if (clashes(box, fixed)) continue;
    meridians.push({ x: p.x, y: p.y, lonDeg });
    fixed.push(box);
    tagBoxes.push({ kind: "meridian", key: lonDeg, box });
  }

  const pins: Pin[] = [];
  for (const id of siteIds) {
    const p = point(anchorId.site(id));
    if (p?.visible) pins.push({ id, x: p.x, y: p.y, r: pinRadius, leaderR: headRadius });
  }

  // The DAY and NIGHT tags go where they cover no pin if there is such a place; else at the first fit.
  let dayNight: OverlayLayout["dayNight"] = null;
  let dayNightBoxes: Box[] = [];
  let firstFit: { value: NonNullable<OverlayLayout["dayNight"]>; boxes: Box[] } | null = null;
  search: for (const latDeg of RING_LATITUDES_DEG) {
    for (let k = 0; k < 2; k++) {
      const p = point(anchorId.line(latDeg, k));
      const s = point(anchorId.lineSun(latDeg, k));
      if (!p?.visible || !s?.visible) continue;
      const dx = s.x - p.x;
      const dy = s.y - p.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-3) continue;
      const ux = dx / len;
      const uy = dy / len;
      // Each tag sits just clear of the line, along the screen direction toward (or away from) the Sun.
      const reach = (t: { w: number; h: number }) => Math.abs(ux) * (t.w / 2) + Math.abs(uy) * (t.h / 2) + 8;
      const day: Spot = { x: p.x + ux * reach(DAY_TAG), y: p.y + uy * reach(DAY_TAG) };
      const night: Spot = { x: p.x - ux * reach(NIGHT_TAG), y: p.y - uy * reach(NIGHT_TAG) };
      if (!inside(day, DAY_TAG.w, DAY_TAG.h, width, height) || !inside(night, NIGHT_TAG.w, NIGHT_TAG.h, width, height)) continue;
      const boxes = [around(day, DAY_TAG.w, DAY_TAG.h), around(night, NIGHT_TAG.w, NIGHT_TAG.h)];
      if (boxes.some((b) => clashes(b, fixed))) continue;
      const value = { line: { x: p.x, y: p.y }, day, night };
      if (boxes.some((b) => pins.some((pin) => pinBoxDistance(pin, b) < pin.r))) {
        firstFit ??= { value, boxes };
        continue;
      }
      dayNight = value;
      dayNightBoxes = boxes;
      break search;
    }
  }
  if (!dayNight && firstFit) {
    dayNight = firstFit.value;
    dayNightBoxes = firstFit.boxes;
  }
  fixed.push(...dayNightBoxes);

  const bounds: Box = { x0: EDGE, y0: EDGE, x1: width - EDGE, y1: height - EDGE };
  const items: LabelItem[] = [];
  for (const f of flags) {
    const p = point(anchorId.site(f.id));
    if (!p?.visible || p.x < 0 || p.y < 0 || p.x > width || p.y > height) continue;
    items.push({ id: f.id, ax: p.x, ay: p.y, w: f.w, h: f.h, must: f.must });
  }
  let placed = placeLabels(items, { pins, fixed, bounds });
  if (placed.some((l, i) => l.failed && items[i].must)) {
    // The selected site is always named. On a small picture there may be no room for its flag among
    // the ring and meridian tags, so those give way (panels and the DAY and NIGHT tags do not).
    const tagSet = new Set(tagBoxes.map((t) => t.box));
    const kept = fixed.filter((b) => !tagSet.has(b));
    const again = placeLabels(items, { pins, fixed: kept, bounds });
    if (again.every((l, i) => !(items[i].must && l.failed))) {
      placed = again;
      const covered = (t: { box: Box }) => again.some((l) => !l.failed && boxesOverlap(inflateBox(l.box, 4), t.box));
      const gone = tagBoxes.filter(covered);
      for (let i = rings.length - 1; i >= 0; i--) if (gone.some((t) => t.kind === "ring" && t.key === rings[i].latDeg)) rings.splice(i, 1);
      for (let i = meridians.length - 1; i >= 0; i--) if (gone.some((t) => t.kind === "meridian" && t.key === meridians[i].lonDeg)) meridians.splice(i, 1);
    }
  }
  placed = placed.filter((l) => !l.failed);

  const pole = point(anchorId.pole);
  const e0 = point(anchorId.poleEast0);
  const e90 = point(anchorId.poleEast90);
  const compass =
    pole?.visible && e0?.visible && e90?.visible
      ? { east0: Math.atan2(e0.y - pole.y, e0.x - pole.x), east90: Math.atan2(e90.y - pole.y, e90.x - pole.x) }
      : null;

  return { rings, meridians, dayNight, flags: placed, compass, scale: niceScale(projection.pxPerKm) };
}
