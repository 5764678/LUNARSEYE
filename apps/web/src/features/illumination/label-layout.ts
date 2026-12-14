/**
 * Collision-free label placement for the sky chart. Each label offers a few candidate spots,
 * best first; the placer takes the first spot that touches no obstacle (a dot, a line, another
 * label, the plot edge). A label with no free spot is dropped, never printed over something.
 *
 * Pure: widths come from `measure`, so the same code is tested without a browser.
 */

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** How a line of chart text is set. Sizes are the type scale's floor (12 px) and body (14 px). */
export type LineKind = "mono" | "caption" | "strong";

/** The colour a piece of chart text takes: a data hue or a neutral. */
export type Tone = "sun" | "earth" | "ground" | "fg" | "muted";

export interface TextLine {
  text: string;
  kind: LineKind;
  /** Defaults to the label's own tone. */
  tone?: Tone;
}

const SIZE: Record<LineKind, number> = { mono: 12, caption: 12, strong: 14 };
/** Line pitch in px for each kind. */
export const LINE_HEIGHT: Record<LineKind, number> = { mono: 16, caption: 16, strong: 18 };
export const FONT_SIZE = SIZE;

/**
 * Text width in px. Plex Mono is exactly 0.6 em per character; Plex Sans averages about 0.52 em
 * at weight 500 and 0.56 em at 600, and the numbers below round up, so a box is never too small.
 */
export function textWidth(text: string, kind: LineKind): number {
  const em = kind === "mono" ? 0.6 : kind === "strong" ? 0.58 : 0.54;
  return Math.ceil(text.length * SIZE[kind] * em);
}

export type Anchor = "start" | "middle" | "end";

export interface Candidate {
  /** The text anchor point: x, and y of the FIRST baseline. */
  x: number;
  y: number;
  anchor: Anchor;
}

export interface LabelSpec {
  id: string;
  /** Lower is placed first (gets the best spot). */
  prio: number;
  tone?: Tone;
  lines: TextLine[];
  cands: Candidate[];
  /** Pad the box by this many px on every side (a callout with a frame). */
  pad?: number;
  /**
   * A last resort when none of `cands` is free: scan this region on a grid and take the free spot
   * nearest to `toward`. Without it, the label is dropped.
   */
  fallback?: { region: Box; toward: readonly [number, number] };
}

export interface Placed {
  spec: LabelSpec;
  cand: Candidate;
  box: Box;
  /** Baselines of each line, top to bottom. */
  baselines: number[];
}

export function labelSize(spec: LabelSpec): { w: number; h: number; ascent: number } {
  const pad = spec.pad ?? 0;
  const w = Math.max(...spec.lines.map((l) => textWidth(l.text, l.kind))) + 2 * pad;
  const h = spec.lines.reduce((sum, l) => sum + LINE_HEIGHT[l.kind], 0) + 2 * pad;
  // The first baseline sits this far below the top of the box.
  const ascent = LINE_HEIGHT[spec.lines[0]!.kind] - 4 + pad;
  return { w, h, ascent };
}

export function boxAt(spec: LabelSpec, c: Candidate): Box {
  const { w, h, ascent } = labelSize(spec);
  const x0 = c.anchor === "end" ? c.x - w : c.anchor === "middle" ? c.x - w / 2 : c.x;
  const y0 = c.y - ascent;
  return { x0, y0, x1: x0 + w, y1: y0 + h };
}

/**
 * Candidate spots around a point, nearest first: for each distance, above, above-right,
 * above-left, right, left, below-right, below-left, below. `distance` is the gap between the
 * point and the nearest edge of the label.
 */
export function candidatesAround(spec: LabelSpec, ax: number, ay: number, distances: readonly number[]): Candidate[] {
  const { w, h, ascent } = labelSize(spec);
  const dirs: Array<[number, number]> = [
    [0, -1],
    [1, -1],
    [-1, -1],
    [1, 0],
    [-1, 0],
    [1, 1],
    [-1, 1],
    [0, 1],
  ];
  const out: Candidate[] = [];
  for (const d of distances) {
    for (const [ux, uy] of dirs) {
      const cx = ax + ux * (d + w / 2);
      const cy = ay + uy * (d + h / 2);
      out.push({ x: cx - w / 2, y: cy - h / 2 + ascent, anchor: "start" });
    }
  }
  return out;
}

/** Grid spots inside `region` for a label, nearest to `toward` first. */
export function gridCandidates(spec: LabelSpec, region: Box, toward: readonly [number, number], step = 14): Candidate[] {
  const { w, h, ascent } = labelSize(spec);
  const spots: Array<{ cand: Candidate; d: number }> = [];
  for (let y0 = region.y0; y0 + h <= region.y1; y0 += step) {
    for (let x0 = region.x0; x0 + w <= region.x1; x0 += step) {
      spots.push({ cand: { x: x0, y: y0 + ascent, anchor: "start" }, d: Math.hypot(x0 + w / 2 - toward[0], y0 + h / 2 - toward[1]) });
    }
  }
  return spots.sort((a, b) => a.d - b.d).map((q) => q.cand);
}

export const overlaps = (a: Box, b: Box, gap = 0): boolean =>
  a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.y0 < b.y1 + gap && a.y1 > b.y0 - gap;

/** True when the straight line (x1,y1)-(x2,y2) passes through the box, widened by `gap` on every side. */
export const segmentHitsBox = (b: Box, x1: number, y1: number, x2: number, y2: number, gap = 0): boolean => {
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 4));
  for (let k = 0; k <= steps; k += 1) {
    const x = x1 + ((x2 - x1) * k) / steps;
    const y = y1 + ((y2 - y1) * k) / steps;
    if (x > b.x0 - gap && x < b.x1 + gap && y > b.y0 - gap && y < b.y1 + gap) return true;
  }
  return false;
};

export const squareAt = (cx: number, cy: number, r: number): Box => ({ x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r });

/** The point on a box nearest to (px, py): where a leader line should meet the label. */
export const nearestOnBox = (b: Box, px: number, py: number): [number, number] => [
  Math.max(b.x0, Math.min(b.x1, px)),
  Math.max(b.y0, Math.min(b.y1, py)),
];

/**
 * Greedy placement. Labels are tried in priority order; each takes its first candidate that stays
 * inside `bounds` and clear (by `gap` px) of every obstacle and every label placed before it.
 * Returns the placed labels and the ids of those dropped.
 */
export function layoutLabels(
  specs: readonly LabelSpec[],
  obstacles: readonly Box[],
  bounds: Box,
  gap = 2,
): { placed: Placed[]; dropped: string[] } {
  const taken: Box[] = [...obstacles];
  const placed: Placed[] = [];
  const dropped: string[] = [];
  for (const spec of [...specs].sort((a, b) => a.prio - b.prio)) {
    let found: Placed | null = null;
    const tries = spec.fallback ? [...spec.cands, ...gridCandidates(spec, spec.fallback.region, spec.fallback.toward)] : spec.cands;
    for (const cand of tries) {
      const box = boxAt(spec, cand);
      if (box.x0 < bounds.x0 || box.x1 > bounds.x1 || box.y0 < bounds.y0 || box.y1 > bounds.y1) continue;
      if (taken.some((t) => overlaps(box, t, gap))) continue;
      const baselines: number[] = [];
      let y = cand.y;
      for (const line of spec.lines) {
        baselines.push(y);
        y += LINE_HEIGHT[line.kind];
      }
      found = { spec, cand, box, baselines };
      break;
    }
    if (found) {
      taken.push(found.box);
      placed.push(found);
    } else dropped.push(spec.id);
  }
  return { placed, dropped };
}
