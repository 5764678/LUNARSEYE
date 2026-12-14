/**
 * Ranking one site against the catalogue, and the plain words for it. Pure (no React, no fetch).
 *
 * A rank is descriptive: "3rd of 27" says where this site's number falls among the 27 sites'
 * numbers, nothing more. There is no overall score and no recommendation here (the Compare page
 * has the mission questions). Rank 1 is the end that is easiest to read as "more": most
 * sunlight, most Earth view, shortest dark spell, gentlest slope, lowest bumpiness, highest ground.
 * Ties share a rank, so two sites with the same number are never split by the order of a list.
 */

/** Which end of the numbers is rank 1. */
export type BestEnd = "high" | "low";

/** Two numbers closer than this are the same number (the service rounds to 4 decimals at most). */
const TIE = 1e-9;

/** 1 + how many values are better than this one. Ties share the better rank. */
export function rankOf(value: number, all: readonly number[], best: BestEnd): number {
  let better = 0;
  for (const other of all) {
    if (best === "high" ? other - value > TIE : value - other > TIE) better += 1;
  }
  return better + 1;
}

/** The middle value (mean of the two middle ones for an even count); null for an empty list. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 22nd … */
export function ordinal(n: number): string {
  const hundred = n % 100;
  if (hundred >= 11 && hundred <= 13) return `${n}th`;
  const last = n % 10;
  return `${n}${last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th"}`;
}

export type RankBand = "best" | "top3" | "top-third" | "middle-third" | "bottom-third" | "bottom3" | "last";

/**
 * The rule that turns a rank into words (printed in the panel's footer):
 * 1st is "the best"; 2nd and 3rd are "one of the top 3"; then the top third; the bottom three
 * are "one of the lowest 3" ("the lowest" for the last); then the bottom third; the rest are the
 * middle third. A third of 27 is 9 sites.
 */
export function rankBand(rank: number, n: number): RankBand {
  const third = Math.round(n / 3);
  if (rank <= 1) return "best";
  if (rank <= 3) return "top3";
  if (rank >= n) return "last";
  if (rank > n - 3) return "bottom3";
  if (rank <= third) return "top-third";
  if (rank > n - third) return "bottom-third";
  return "middle-third";
}

/** "the best", "one of the top 3", "in the top third", "in the middle third" … for a sentence. */
export function bandWords(band: RankBand): string {
  switch (band) {
    case "best":
      return "the best";
    case "top3":
      return "one of the top 3";
    case "top-third":
      return "in the top third";
    case "middle-third":
      return "in the middle third";
    case "bottom-third":
      return "in the bottom third";
    case "bottom3":
      return "one of the lowest 3";
    case "last":
      return "the lowest";
  }
}

/** One site's place among the sites that have a number. */
export interface Placement {
  rank: number;
  of: number;
  band: RankBand;
}

/**
 * Where `value` falls among `all` (which includes it). Null when fewer than two sites have a
 * number, so a lone site is never called "the best of 1".
 */
export function place(value: number, all: readonly number[], best: BestEnd): Placement | null {
  if (all.length < 2) return null;
  const rank = rankOf(value, all, best);
  return { rank, of: all.length, band: rankBand(rank, all.length) };
}

/** The rule in plain words, for the panel's footer and the evidence drawer. */
export const RANK_RULE =
  "Rank 1 = most sunlight, most Earth view, shortest dark spell or outage, gentlest slope, smoothest ground, highest ground. Ties share a rank. The words: 1st is “the best”, 2nd and 3rd are “one of the top 3”, then top third, middle third and bottom third of the 27. It is a description, not an overall score.";

/** One metric across the catalogue, ready to draw as a strip and to rank one site on. */
export interface MetricRank {
  /** Every site's number (sites without one are left out). */
  items: Array<{ id: string; value: number }>;
  median: number | null;
  /** This site's own number and its place among the 27; null when this site has no number. */
  own: number | null;
  place: Placement | null;
}

/**
 * Ranks `siteId` on one number of the 27-site comparison. Returns null until every one of the
 * `expected` sites has answered: a rank among 17 of 27 would be a different (wrong) rank.
 */
export function metricRank<K extends string>(
  metrics: ReadonlyMap<string, Record<K, number | null>>,
  key: K,
  siteId: string,
  best: BestEnd,
  expected: number,
): MetricRank | null {
  if (expected === 0 || metrics.size < expected) return null;
  const items: MetricRank["items"] = [];
  for (const [id, m] of metrics) {
    const value = m[key];
    if (value !== null) items.push({ id, value });
  }
  const own = metrics.get(siteId)?.[key] ?? null;
  const values = items.map((i) => i.value);
  return {
    items,
    median: median(values),
    own,
    place: own === null ? null : place(own, values, best),
  };
}
