/**
 * The plain-language answer on Compare: who wins and why, and the one thing that costs.
 * Built from the response only (the winner, the runner-up, the points per measure, the cell
 * values), so no site, number or measure is typed in. Words are grade 7: short sentences, no
 * jargon. Pure functions, tested with a real response.
 */
import type { SiteComparison } from "@/shared/api/client";
import { type Answer, type EvidenceSource, describeSeconds, periodInfo } from "@/shared/lib/answers";
import { pct, quantity } from "@/shared/lib/format";

import { gapSteps, type Ladder, type LadderSite } from "./ladder";

type Cells = SiteComparison["rows"][number]["cells"];

/** A measure's value as plain words: `88.3 %`, `5.7 days`, `3.7°`, `0.52 m`. */
function plainValue(key: string, cells: Cells): string | null {
  const cell = cells[key];
  if (!cell || cell.value === null || cell.value === undefined) return null;
  switch (cell.unit) {
    case "fraction":
      return pct(cell.value);
    case "s":
      return describeSeconds(cell.value);
    case "deg":
      return `${cell.value.toFixed(1)}°`;
    case "m":
      return quantity(cell.value, 2, "m");
    default:
      return String(Math.round(cell.value));
  }
}

/** How a measure the winner is good at reads after "it" (`it is in sunlight 88.3 % of 2027`).
 *  `superlative` is true when the winner is better than every other site on the measure. */
type Strength = (value: string, superlative: boolean, of: string) => string;

/** The measures that read well in a sentence. "Sun disc visible" is left to the ladder: it is a
 *  second way of counting sunlight and needs a paragraph to explain. */
const STRENGTH: Record<string, Strength> = {
  sun_illuminated_fraction: (v, _s, of) => `is in sunlight ${v} ${of}`,
  sun_longest_hidden_s: (v, s) => (s ? `has the shortest dark spell (${v})` : `goes dark for at most ${v}`),
  earth_visible_fraction: (v) => `sees Earth ${v} of the time`,
  earth_longest_outage_s: (v, s) => (s ? `has the shortest gap without Earth (${v})` : `loses Earth for at most ${v}`),
  slope_at_site_deg: (v, s) => (s ? `has the gentlest slope at the site (${v})` : `has a ${v} slope at the site`),
  slope_p95_deg: (v) => `has steep patches of up to just ${v}`,
  roughness_rms_m: (v, s) => (s ? `has the smoothest ground (${v})` : `has ground roughness of ${v}`),
};

/** What another site has more of, for "Site X has ___ (value)". */
const BETTER: Record<string, string> = {
  sun_illuminated_fraction: "more sunlight",
  sun_longest_hidden_s: "shorter dark spells",
  earth_visible_fraction: "more time with Earth in view",
  earth_longest_outage_s: "shorter gaps without Earth",
  slope_at_site_deg: "a gentler slope at the site",
  slope_p95_deg: "gentler steep patches",
  roughness_rms_m: "smoother ground",
};

/** What that other site gives up, for "but ___". */
const WEAKNESS: Record<string, (value: string, of: string) => string> = {
  sun_illuminated_fraction: (v, of) => `is in sunlight only ${v} ${of}`,
  sun_longest_hidden_s: (v) => `goes dark for up to ${v}`,
  earth_visible_fraction: (v) => `sees Earth only ${v} of the time`,
  earth_longest_outage_s: (v) => `loses Earth for up to ${v}`,
  slope_at_site_deg: (v) => `has a ${v} slope at the site`,
  slope_p95_deg: (v) => `has steep patches up to ${v}`,
  roughness_rms_m: (v) => `has rougher ground (${v})`,
};

const sourceOf = (key: string): EvidenceSource =>
  key.startsWith("sun_") ? "sun" : key.startsWith("earth_") ? "earth" : "terrain";

const fillOf = (site: LadderSite, key: string) => site.blocks?.find((b) => b.key === key)?.fill ?? 0;
const earnedOf = (site: LadderSite, key: string) => site.blocks?.find((b) => b.key === key)?.earned ?? 0;

/**
 * The measures that put the winner ahead of the runner-up: the need it gains most on first
 * (sunlight, Earth or landing), then the measures inside it with the biggest gain, up to `max`.
 * They come back in the order of the scales, so Sun reads before Earth before ground.
 */
function strengths(
  winner: LadderSite,
  runnerUp: LadderSite,
  others: LadderSite[],
  max: number,
): Array<{ key: string; superlative: boolean }> {
  const steps = (gapSteps(winner, runnerUp) ?? []).filter((s) => s.delta > 0 && STRENGTH[s.key] !== undefined);
  const gain = (need: string) => steps.filter((s) => s.need === need).reduce((sum, s) => sum + s.delta, 0);
  const needs = [...new Set(steps.map((s) => s.need))].sort((a, b) => gain(b) - gain(a));
  const picked = new Set<string>();
  for (const need of needs) {
    const inNeed = steps.filter((s) => s.need === need).sort((a, b) => b.delta - a.delta);
    for (const s of inNeed) if (picked.size < max) picked.add(s.key);
  }
  return steps
    .filter((s) => picked.has(s.key))
    .map((s) => ({ key: s.key, superlative: others.every((o) => fillOf(winner, s.key) > fillOf(o, s.key)) }));
}

/** The one cost: the measure on which another site beats the winner by the most points, and
 *  that site's own weakest measure against the winner. Null when the winner is ahead everywhere. */
function tradeoff(
  winner: LadderSite,
  others: LadderSite[],
  rows: ReadonlyMap<string, Cells>,
  of: string,
): string | null {
  let best: { site: LadderSite; key: string; gain: number } | null = null;
  for (const site of others) {
    for (const block of site.blocks ?? []) {
      if (BETTER[block.key] === undefined) continue;
      const gain = block.earned - earnedOf(winner, block.key);
      if (gain > 0.05 && (best === null || gain > best.gain)) best = { site, key: block.key, gain };
    }
  }
  if (best === null) return null;
  const cells = rows.get(best.site.siteId) ?? {};
  const value = plainValue(best.key, cells);
  if (value === null) return null;
  let weak: { key: string; loss: number } | null = null;
  for (const block of best.site.blocks ?? []) {
    if (block.key === best.key || WEAKNESS[block.key] === undefined) continue;
    const loss = earnedOf(winner, block.key) - block.earned;
    if (loss > 0.05 && (weak === null || loss > weak.loss)) weak = { key: block.key, loss };
  }
  const weakValue = weak ? plainValue(weak.key, cells) : null;
  const but = weak && weakValue !== null ? ` but ${WEAKNESS[weak.key]!(weakValue, of)}` : "";
  return `${best.site.name} has ${BETTER[best.key]} (${value})${but}.`;
}

/**
 * The page's answer: a headline that says who wins and the measures that put it ahead, and
 * a detail that names the one cost and the score. Falls back to `base` (the generic answer)
 * when the split of the score is missing, there is one site only, or the result is a tie.
 */
export function plainAnswer(data: SiteComparison, ladder: Ladder | null, base: Answer): Answer {
  const rec = data.summary.recommendation;
  const winner = ladder?.sites[0];
  const runnerUp = ladder?.sites[1];
  if (!ladder || !winner || !runnerUp || !winner.blocks || winner.siteId !== rec.site_id) return base;
  if (rec.confidence === "tie" || rec.confidence === "only_option" || rec.confidence === "none") return base;

  const period = periodInfo(data.start_utc, data.end_utc);
  const rows = new Map(data.rows.map((r) => [r.site_id, r.cells] as const));
  const cells = rows.get(winner.siteId) ?? {};
  const others = ladder.sites.slice(1);

  const picked = strengths(winner, runnerUp, others, 2);
  const parts = picked.flatMap(({ key, superlative }) => {
    const value = plainValue(key, cells);
    return value === null ? [] : [STRENGTH[key]!(value, superlative, period.of)];
  });
  if (parts.length === 0) return base;

  const verb = rec.confidence === "narrow" ? "is only just ahead" : "wins";
  const headline = `${winner.name} ${verb}: it ${parts.join(" and ")}.`;
  const cost = tradeoff(winner, others, rows, period.of);
  const detail = [cost ?? "No other site is ahead of it on any measure.", base.detail].filter(Boolean).join(" ");
  const sources = ["mission" as EvidenceSource, ...new Set(picked.map((p) => sourceOf(p.key)))];
  return { ...base, headline, detail, sources: [...new Set(sources)] };
}
