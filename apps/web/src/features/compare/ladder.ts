/**
 * The mission-fit ladder: every site's 0-100 score split into the measures behind it, and the
 * gap between two sites split the same way. Pure functions (no React, no fetch), tested with a
 * real response (`fixtures/trio.json`).
 *
 * Nothing is invented. The service returns, for the mission asked, each scored measure with its
 * share of the 100 points (`scales[].weight`) and a fixed reference scale (`worst` scores 0,
 * `best` scores 1, straight line between, clamped). A site's points on one measure are
 * `share x score x 100`. The points of all measures add up to the site's mission-fit score; if
 * they do not (within a rounding allowance) the split is withheld, never faked.
 */
import type { SiteComparison } from "@/shared/api/client";

export type NeedId = "power" | "comms" | "landing";
type Rec = SiteComparison["summary"]["recommendation"];

/** Plain, short names for the measures the service scores today. A measure it adds later
 *  keeps the service's own label. */
const SHORT_LABEL: Record<string, string> = {
  sun_mean_visible_disk_fraction: "Sun disc visible",
  sun_illuminated_fraction: "Time in sunlight",
  sun_longest_hidden_s: "Longest dark spell",
  earth_visible_fraction: "Earth in view",
  earth_longest_outage_s: "Longest Earth gap",
  slope_at_site_deg: "Slope at site",
  slope_p95_deg: "Steep patches",
  roughness_rms_m: "Ground roughness",
};

export const measureLabel = (key: string, fallback: string) => SHORT_LABEL[key] ?? fallback;

/** How far the points of the measures may differ from the service's score (in points of 100). */
const TOLERANCE_POINTS = 0.15;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export interface Measure {
  key: string;
  label: string;
  need: NeedId;
  /** Share of the 100 points this measure can earn, 0 to 1. */
  share: number;
}

export interface Block {
  key: string;
  need: NeedId;
  share: number;
  /** Score on the measure's fixed scale, 0 to 1. */
  fill: number;
  /** Points earned, out of 100 (`share x fill x 100`). */
  earned: number;
}

export interface LadderSite {
  siteId: string;
  name: string;
  rank: number;
  /** Mission-fit score, out of 100. */
  points: number;
  /** Points per measure, or null when they could not be rebuilt from the response. */
  blocks: Block[] | null;
  /** Points earned per need, out of that need's share of the 100. */
  needPoints: Record<NeedId, number>;
  /** The score on each need alone, out of 100 (what the service calls `need_scores`). */
  needScore: Record<NeedId, number>;
}

export interface Ladder {
  measures: Measure[];
  needs: Array<{ need: NeedId; label: string; share: number }>;
  /** Scored sites, best first. */
  sites: LadderSite[];
  /** Sites with no score (excluded by a limit, or not scorable) and why. */
  skipped: Array<{ siteId: string; name: string; reason: string }>;
}

/** The parts of a comparison the ladder reads. A full `SiteComparison` fits. */
export interface LadderInput {
  rows: ReadonlyArray<{ site_id: string; cells: Record<string, { value: number | null }> }>;
  summary: {
    recommendation: Pick<Rec, "needs" | "scales" | "ranking">;
  };
}

/** Points per measure for one site, or null when a cell is missing or they do not add up. */
export function siteBlocks(
  scales: Rec["scales"],
  cells: Record<string, { value: number | null }>,
  scorePoints: number,
): Block[] | null {
  const blocks: Block[] = [];
  let sum = 0;
  for (const scale of scales) {
    if (scale.weight <= 0) continue;
    const value = cells[scale.key]?.value;
    if (value === null || value === undefined) return null;
    const span = scale.best - scale.worst;
    const fill = span === 0 ? 0 : clamp01((value - scale.worst) / span);
    const earned = scale.weight * fill * 100;
    sum += earned;
    blocks.push({ key: scale.key, need: scale.need, share: scale.weight, fill, earned });
  }
  return blocks.length > 0 && Math.abs(sum - scorePoints) <= TOLERANCE_POINTS ? blocks : null;
}

/** The ladder for a comparison, or null when no site has a score. */
export function buildLadder(data: LadderInput): Ladder | null {
  const rec = data.summary.recommendation;
  const needWeight = new Map(rec.needs.map((n) => [n.need, n.weight] as const));
  const measures: Measure[] = rec.scales
    .filter((s) => s.weight > 0)
    .map((s) => ({ key: s.key, label: measureLabel(s.key, s.label), need: s.need, share: s.weight }));
  const cellsBySite = new Map(data.rows.map((r) => [r.site_id, r.cells] as const));

  const sites: LadderSite[] = [];
  const skipped: Ladder["skipped"] = [];
  for (const entry of rec.ranking) {
    if (entry.score === null || entry.score === undefined || entry.rank === null || entry.rank === undefined) {
      skipped.push({ siteId: entry.site_id, name: entry.name, reason: (entry.reasons ?? []).join("; ") });
      continue;
    }
    const points = entry.score * 100;
    const needPoints = { power: 0, comms: 0, landing: 0 } as Record<NeedId, number>;
    const needScore = { power: 0, comms: 0, landing: 0 } as Record<NeedId, number>;
    for (const need of ["power", "comms", "landing"] as const) {
      needScore[need] = (entry.need_scores?.[need] ?? 0) * 100;
      needPoints[need] = needScore[need] * (needWeight.get(need) ?? 0);
    }
    sites.push({
      siteId: entry.site_id,
      name: entry.name,
      rank: entry.rank,
      points,
      blocks: siteBlocks(rec.scales, cellsBySite.get(entry.site_id) ?? {}, points),
      needPoints,
      needScore,
    });
  }
  if (sites.length === 0) return null;
  sites.sort((a, b) => a.rank - b.rank);
  return {
    measures,
    needs: rec.needs.filter((n) => n.weight > 0).map((n) => ({ need: n.need, label: n.label, share: n.weight })),
    sites,
    skipped,
  };
}

// ── the gap between two sites ──────────────────────────────────────────────────────────

export interface GapStep {
  key: string;
  need: NeedId;
  /** Points the first site earned on this measure, and the second. */
  a: number;
  b: number;
  /** `a - b`: positive when the first site is ahead. */
  delta: number;
}

/** Per-measure points of `a` against `b`, in the order of the scales. Null when either split is missing. */
export function gapSteps(a: LadderSite, b: LadderSite): GapStep[] | null {
  if (!a.blocks || !b.blocks || a.blocks.length !== b.blocks.length) return null;
  const steps: GapStep[] = [];
  for (let i = 0; i < a.blocks.length; i += 1) {
    const x = a.blocks[i]!;
    const y = b.blocks[i]!;
    if (x.key !== y.key) return null;
    steps.push({ key: x.key, need: x.need, a: x.earned, b: y.earned, delta: x.earned - y.earned });
  }
  return steps;
}

/** The gap per need: how many points each need adds to (or takes from) the lead. */
export function gapByNeed(a: LadderSite, b: LadderSite): Record<NeedId, number> {
  return {
    power: a.needPoints.power - b.needPoints.power,
    comms: a.needPoints.comms - b.needPoints.comms,
    landing: a.needPoints.landing - b.needPoints.landing,
  };
}

export interface WaterfallBar {
  key: string;
  delta: number;
  /** Where the step starts and ends, in points. */
  from: number;
  to: number;
  /** Position and length as a share of the track, 0 to 1. */
  left: number;
  width: number;
}

export interface Waterfall {
  /** The points axis; it does not start at 0 (the plot is zoomed on the gap). */
  lo: number;
  hi: number;
  ticks: number[];
  bars: WaterfallBar[];
  /** Where the runner-up and the leader sit on the track, 0 to 1. */
  startAt: number;
  endAt: number;
}

/**
 * A waterfall from the second site's score to the first site's, one step per measure. The axis
 * is zoomed to the steps (padded by a point, rounded to a tidy tick), so the page has to say
 * that it does not start at 0.
 */
export function waterfall(startPoints: number, deltas: ReadonlyArray<{ key: string; delta: number }>): Waterfall {
  let level = startPoints;
  let min = startPoints;
  let max = startPoints;
  const raw = deltas.map(({ key, delta }) => {
    const from = level;
    level += delta;
    min = Math.min(min, level);
    max = Math.max(max, level);
    return { key, delta, from, to: level };
  });
  const range = max - min;
  const step = range <= 16 ? 2 : range <= 40 ? 5 : 10;
  const lo = Math.floor((min - 1) / step) * step;
  const hi = Math.ceil((max + 1) / step) * step;
  const span = hi - lo;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(t);
  return {
    lo,
    hi,
    ticks,
    bars: raw.map((r) => ({
      ...r,
      left: (Math.min(r.from, r.to) - lo) / span,
      width: Math.abs(r.delta) / span,
    })),
    startAt: (startPoints - lo) / span,
    endAt: (level - lo) / span,
  };
}

/** `13.2`, `71.3`: points to one decimal. */
export const pts = (points: number) => points.toFixed(1);

/** `+9.4`, `−0.7` (a true minus sign); a step that rounds to zero is `0.0`. */
export function signedPts(delta: number): string {
  const text = Math.abs(delta).toFixed(1);
  if (Number(text) === 0) return "0.0";
  return `${delta > 0 ? "+" : "−"}${text}`;
}
