/**
 * Layout maths for the flat relief map and its zoom inset (no React, no fetch).
 *
 * The map is the south polar stereographic plane the 3D scene uses: x toward 90°E, y toward 0°E,
 * metres, true scale at the pole (`shared/lib/terrain/polar.ts`). A map view is a square window
 * on it; pixel (0, 0) is the top-left corner, so a larger map y is higher on the screen.
 */
import type { SiteOut } from "@/shared/api/client";
import { latLonToMap, REFERENCE_RADIUS_M } from "@/shared/lib/terrain/polar";

const RAD = Math.PI / 180;

/** A square window on the map plane: its centre and its width, in metres. */
export interface MapView {
  cx: number;
  cy: number;
  widthM: number;
}

/** The whole data square, `half` metres either side of the pole. */
export const fullView = (halfExtentM: number): MapView => ({ cx: 0, cy: 0, widthM: 2 * halfExtentM });

export function toPixel(view: MapView, sizePx: number, mapX: number, mapY: number): [number, number] {
  const scale = sizePx / view.widthM;
  return [(mapX - (view.cx - view.widthM / 2)) * scale, (view.cy + view.widthM / 2 - mapY) * scale];
}

export function fromPixel(view: MapView, sizePx: number, px: number, py: number): [number, number] {
  const scale = view.widthM / sizePx;
  return [view.cx - view.widthM / 2 + px * scale, view.cy + view.widthM / 2 - py * scale];
}

/** A window of `widthM` centred on the site, slid back inside the data square if it would stick out. */
export function insetView(center: readonly [number, number], widthM: number, halfExtentM: number): MapView {
  const limit = Math.max(0, halfExtentM - widthM / 2);
  const clamp = (v: number) => Math.min(limit, Math.max(-limit, v));
  return { cx: clamp(center[0]), cy: clamp(center[1]), widthM };
}

/**
 * Where a compass bearing at a site points on the map, as a unit vector (x toward 90°E, y toward
 * 0°E). Bearings are measured clockwise from north. On a south polar map, north at a site is
 * straight away from the pole and east is a quarter turn clockwise from that, so the map is
 * conformal and the angle carries over unchanged.
 */
export function bearingToMapDirection(lonDeg: number, bearingDeg: number): [number, number] {
  const lon = lonDeg * RAD;
  const az = bearingDeg * RAD;
  const north: [number, number] = [Math.sin(lon), Math.cos(lon)];
  const east: [number, number] = [Math.cos(lon), -Math.sin(lon)];
  return [Math.cos(az) * north[0] + Math.sin(az) * east[0], Math.cos(az) * north[1] + Math.sin(az) * east[1]];
}

/** The map's own longitude (°E, 0 to 360) of a direction on it: how the line reads against the map's edge labels. */
export function mapLongitudeOf(dx: number, dy: number): number {
  return (((Math.atan2(dx, dy) / RAD) % 360) + 360) % 360;
}

/** Great-circle distance from the south pole (km), from the catalogue latitude. */
export const poleDistanceKm = (latDeg: number): number => ((90 + latDeg) * RAD * REFERENCE_RADIUS_M) / 1000;

export interface PlacedSite {
  site: SiteOut;
  mapX: number;
  mapY: number;
  inside: boolean;
  poleKm: number;
}

/** Every site on the map plane, flagged as inside the ±half data square or not. */
export function placeSites(sites: readonly SiteOut[], halfExtentM: number): PlacedSite[] {
  return sites.map((site) => {
    const [mapX, mapY] = latLonToMap(site.latitude_deg, site.longitude_deg);
    return {
      site,
      mapX,
      mapY,
      inside: Math.abs(mapX) <= halfExtentM && Math.abs(mapY) <= halfExtentM,
      poleKm: poleDistanceKm(site.latitude_deg),
    };
  });
}

/** Distances from the site along its Sun line where a tick is drawn: every `everyM`, up to `maxM`. */
export function tickDistances(maxM: number, everyM: number): number[] {
  const out: number[] = [];
  for (let d = everyM; d <= maxM + 1e-6; d += everyM) out.push(d);
  return out;
}

/**
 * How many ticks to step between labels so neighbouring labels stay `minPx` apart: the smallest of
 * 1, 2, 5 or 10 that is wide enough, given the pixel gap between two ticks.
 */
export function labelStride(tickSpacingPx: number, minPx: number): number {
  const need = tickSpacingPx > 0 ? Math.ceil(minPx / tickSpacingPx) : 10;
  return [1, 2, 5, 10].find((n) => n >= need) ?? 10;
}

/** Length of the Sun line (m) from a point to where it leaves a view, along unit direction (dx, dy). */
export function lineLengthInView(view: MapView, from: readonly [number, number], dx: number, dy: number): number {
  const half = view.widthM / 2;
  const limits: number[] = [];
  if (dx > 1e-9) limits.push((view.cx + half - from[0]) / dx);
  else if (dx < -1e-9) limits.push((view.cx - half - from[0]) / dx);
  if (dy > 1e-9) limits.push((view.cy + half - from[1]) / dy);
  else if (dy < -1e-9) limits.push((view.cy - half - from[1]) / dy);
  return limits.length === 0 ? 0 : Math.max(0, Math.min(...limits));
}

export interface LabelRequest {
  id: string;
  x: number;
  y: number;
  text: string;
  /** Lower is placed first (and so wins a crowded spot). */
  priority: number;
}

export interface LabelPlacement {
  id: string;
  /** The text to draw: the request's text, or a shortened form when the whole name found no room. */
  text: string;
  /** Left edge of the text (or right edge when `anchor` is "end"). */
  x: number;
  /** Text baseline. */
  y: number;
  anchor: "start" | "end" | "middle";
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const boxesOverlap = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** Longest shortened forms tried, in characters, when a whole name fits nowhere. */
const SHORT_LENGTHS = [20, 13];

const shorten = (text: string, n: number) => `${text.slice(0, n - 1).trimEnd()}…`;

/**
 * Greedy label placement: the highest-priority label goes first; each one tries to the right,
 * left, above and below its dot (centred, then lined up with the dot's edge) and takes the first
 * spot that stays inside the frame and clears every dot, every obstacle and every label already
 * placed. A name with no free spot is shortened and tried again; one that still has none is dropped
 * (its dot stays), never drawn on top of another. Sites on the very same spot share the label of
 * the first.
 */
export function placeLabels(
  items: readonly LabelRequest[],
  frame: { width: number; height: number },
  opts: { charWidth: number; lineHeight: number; dotRadius: number; gap?: number; obstacles?: readonly Box[] } = {
    charWidth: 7,
    lineHeight: 14,
    dotRadius: 5,
  },
): LabelPlacement[] {
  const gap = opts.gap ?? 4;
  const r = opts.dotRadius;
  const taken: Box[] = [
    ...(opts.obstacles ?? []),
    ...items.map((i) => ({ x0: i.x - r, y0: i.y - r, x1: i.x + r, y1: i.y + r })),
  ];
  const out: LabelPlacement[] = [];
  const labelled: LabelRequest[] = [];
  for (const item of [...items].sort((a, b) => a.priority - b.priority)) {
    // Two sites on the same spot (an extended boundary on its site, say) get one label between them.
    if (labelled.some((o) => Math.hypot(o.x - item.x, o.y - item.y) < 2)) continue;
    labelled.push(item);
    const h = opts.lineHeight;
    const forms = [item.text, ...SHORT_LENGTHS.filter((n) => item.text.length > n).map((n) => shorten(item.text, n))];
    let done = false;
    for (const text of forms) {
      const w = text.length * opts.charWidth;
      const right = item.x + r + gap;
      const left = item.x - r - gap;
      const top = item.y - r - gap;
      const bottom = item.y + r + gap;
      const candidates: Array<{ box: Box; x: number; y: number; anchor: LabelPlacement["anchor"] }> = [
        { box: { x0: right, y0: item.y - h / 2, x1: right + w, y1: item.y + h / 2 }, x: right, y: item.y + h / 2 - 3, anchor: "start" },
        { box: { x0: left - w, y0: item.y - h / 2, x1: left, y1: item.y + h / 2 }, x: left, y: item.y + h / 2 - 3, anchor: "end" },
        { box: { x0: item.x - w / 2, y0: top - h, x1: item.x + w / 2, y1: top }, x: item.x, y: top - 3, anchor: "middle" },
        { box: { x0: item.x - w / 2, y0: bottom, x1: item.x + w / 2, y1: bottom + h }, x: item.x, y: bottom + h - 3, anchor: "middle" },
        { box: { x0: item.x - r, y0: top - h, x1: item.x - r + w, y1: top }, x: item.x - r, y: top - 3, anchor: "start" },
        { box: { x0: item.x + r - w, y0: top - h, x1: item.x + r, y1: top }, x: item.x + r, y: top - 3, anchor: "end" },
        { box: { x0: item.x - r, y0: bottom, x1: item.x - r + w, y1: bottom + h }, x: item.x - r, y: bottom + h - 3, anchor: "start" },
        { box: { x0: item.x + r - w, y0: bottom, x1: item.x + r, y1: bottom + h }, x: item.x + r, y: bottom + h - 3, anchor: "end" },
      ];
      for (const { box, x, y, anchor } of candidates) {
        const inside = box.x0 >= 0 && box.y0 >= 0 && box.x1 <= frame.width && box.y1 <= frame.height;
        // Its own dot is in `taken` too; a label never touches it because of the gap.
        if (inside && !taken.some((t) => boxesOverlap(t, box))) {
          taken.push(box);
          out.push({ id: item.id, text, x, y, anchor });
          done = true;
          break;
        }
      }
      if (done) break;
    }
  }
  return out;
}

export interface EdgeLabelSpot {
  text: string;
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  box: Box;
}

/** Whether a dot of radius `r` at (x, y) touches a box. */
export function dotTouchesBox(box: Box, dot: { x: number; y: number }, r: number): boolean {
  const nx = Math.min(Math.max(dot.x, box.x0), box.x1);
  const ny = Math.min(Math.max(dot.y, box.y0), box.y1);
  return Math.hypot(dot.x - nx, dot.y - ny) < r;
}

/** Small boxes along a line segment, so labels can keep off it. */
export function segmentBoxes(x0: number, y0: number, x1: number, y1: number, half = 5, step = 8): Box[] {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(length / step));
  const out: Box[] = [];
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    const y = y0 + ((y1 - y0) * k) / n;
    out.push({ x0: x - half, y0: y - half, x1: x + half, y1: y + half });
  }
  return out;
}

const EDGE_SHIFTS = [0, 36, -36, 72, -72];

/**
 * The compass labels on the four edges of the overview (0, 90, 180, 270 degrees E). Each sits in the
 * middle of its edge, slid along the edge to the first spot that covers no pin and none of the
 * `avoid` boxes.
 */
export function edgeLabelSpots(
  size: number,
  dots: readonly { x: number; y: number }[],
  opts: { charWidth: number; dotRadius: number; avoid?: readonly Box[] },
): EdgeLabelSpot[] {
  const specs = [
    { text: "0°E", edge: "top" },
    { text: "90°E", edge: "right" },
    { text: "180°E", edge: "bottom" },
    { text: "270°E", edge: "left" },
  ] as const;
  return specs.map(({ text, edge }) => {
    const w = text.length * opts.charWidth;
    const build = (shift: number): EdgeLabelSpot => {
      if (edge === "top" || edge === "bottom") {
        const x = size / 2 + shift;
        const y = edge === "top" ? 13 : size - 8;
        return { text, x, y, anchor: "middle", box: { x0: x - w / 2 - 3, y0: y - 13, x1: x + w / 2 + 3, y1: y + 5 } };
      }
      const y = size / 2 + 4 + shift;
      const box = { y0: y - 15, y1: y + 6 };
      return edge === "right"
        ? { text, x: size - 6, y, anchor: "end", box: { ...box, x0: size - 6 - w - 3, x1: size } }
        : { text, x: 6, y, anchor: "start", box: { ...box, x0: 0, x1: 6 + w + 3 } };
    };
    const spots = EDGE_SHIFTS.map(build);
    const clear = (s: EdgeLabelSpot) =>
      !dots.some((d) => dotTouchesBox(s.box, d, opts.dotRadius + 2)) && !(opts.avoid ?? []).some((a) => boxesOverlap(a, s.box));
    return spots.find(clear) ?? spots[0]!;
  });
}
