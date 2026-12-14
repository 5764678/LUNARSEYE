"use client";

import { useMemo } from "react";

import { useSiteShares } from "@/features/sites/use-site-shares";
import type { SiteMetrics } from "@/features/sites/shares";
import type { Evidence } from "@/shared/api/client";
import { useSites } from "@/shared/api/queries";

import { metricRank, RANK_RULE, type BestEnd, type MetricRank } from "./rank";

export type RankingState =
  /** The period is not the whole of 2027, so the 27-site numbers (which are for 2027) do not apply. */
  | "off"
  | "pending"
  /** Some of the 27 did not answer: a rank among fewer would be a different rank. */
  | "failed"
  | "ready";

/**
 * The 27-site numbers the panel ranks on, from the same cached `/v1/compare` answers the site
 * list reads (no new request). Ranks appear only once all 27 sites have answered.
 */
export function useRanking(siteId: string | null, enabled: boolean) {
  const sites = useSites();
  const list = sites.data?.sites;
  const stats = useSiteShares(list);
  const total = list?.length ?? 0;
  const names = useMemo(() => new Map((list ?? []).map((s) => [s.id, s.name] as const)), [list]);
  const complete = total > 0 && stats.metrics.size >= total;
  const state: RankingState = !enabled ? "off" : complete ? "ready" : !list || stats.pending ? "pending" : "failed";

  const rank = (key: keyof SiteMetrics, best: BestEnd): MetricRank | null =>
    state === "ready" && siteId ? metricRank(stats.metrics, key, siteId, best, total) : null;

  return { state, total, names, rank, evidence: stats.evidence, retry: stats.retry, metrics: stats.metrics };
}

/** The evidence a rank opens: what it counts, the rule, and that it is not a score. */
export function rankEvidence(what: string, bestEnd: string, base: Evidence | null | undefined): Evidence {
  return {
    kind: "calculation",
    statement: `Where this site falls among the catalogue sites on ${what} for the whole of 2027 (${bestEnd}).`,
    sources: base?.sources ?? [],
    method:
      "Every catalogue site's value comes from the same comparison answers the site list uses. The rank is 1 plus the number of sites with a better value; ties share a rank.",
    assumptions: [RANK_RULE],
    limitations: [
      "A rank says where a number falls among the sites. It is not an overall score and not a recommendation; the Compare page weighs what a mission needs.",
      ...(base?.limitations ?? []),
    ],
  };
}
