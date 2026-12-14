"use client";

import { useIsFetching, useQueries, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { DEFAULT_MISSION } from "@/features/compare/mission";
import { resolveWindow } from "@/features/time/windows";
import { api, type SiteOut } from "@/shared/api/client";

import { chunk, mergeShares, sharesFromComparison, SHARE_CHUNK, type SharesChunk } from "./shares";

/** The list always shows the whole of 2027: one fixed basis, so the numbers do not change
 *  when the page's own period buttons do. */
const YEAR = resolveWindow("2027");

/** The page's own heavy reads: the list waits until these are done. */
const isPageRead = (key: readonly unknown[]) => key[0] === "timeline" || key[0] === "terrain";

/**
 * Sunlit and Earth shares for every site, read after the page's own timeline (or terrain) has
 * arrived so the answer the visitor asked for is never queued behind the list. They are cached for the
 * whole visit. The sites are fetched in parallel (the service queues them) and shown as each
 * part arrives.
 */
export function useSiteShares(sites: readonly SiteOut[] | undefined) {
  // The page's own query subscribes in the same commit as this hook, a moment later. Wait one
  // task so it is already counted as "fetching" and the list does not start ahead of it.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), 0);
    return () => clearTimeout(timer);
  }, []);
  const pageBusy = useIsFetching({ predicate: (query) => isPageRead(query.queryKey) }) > 0;
  const client = useQueryClient();
  const parts = useMemo(() => chunk((sites ?? []).map((s) => s.id), SHARE_CHUNK), [sites]);
  const results = useQueries({
    queries: parts.map((ids) => ({
      queryKey: ["site-shares", ids.join(","), YEAR.startUtc, YEAR.endUtc, YEAR.stepS] as const,
      queryFn: async ({ signal }: { signal: AbortSignal }): Promise<SharesChunk> =>
        sharesFromComparison(await api.compare(ids, YEAR, DEFAULT_MISSION, signal)),
      enabled: armed && !pageBusy,
      retry: 1,
    })),
  });

  const merged = useMemo(() => mergeShares(results.map((r) => r.data)), [results]);
  const done = results.filter((r) => r.isSuccess).length;
  const failed = results.filter((r) => r.isError).length;
  const pending = results.length > 0 && done + failed < results.length;
  const firstError = results.find((r) => r.isError)?.error;

  /** What <LoadState> reads: pending until the first part arrives, an error only when none did. */
  const query = {
    isPending: results.length === 0 || (done === 0 && failed < results.length),
    isError: results.length > 0 && done === 0 && failed === results.length,
    error: firstError,
    fetchStatus: results.some((r) => r.fetchStatus === "paused")
      ? ("paused" as const)
      : results.some((r) => r.fetchStatus === "fetching")
        ? ("fetching" as const)
        : ("idle" as const),
    refetch: async () => {
      // A request that is stuck is not restarted by a refetch: stop it first.
      await client.cancelQueries({
        predicate: (q) => q.queryKey[0] === "site-shares" && q.state.status !== "success",
      });
      await Promise.all(results.filter((r) => !r.isSuccess).map((r) => r.refetch({ cancelRefetch: true })));
    },
  };

  return {
    shares: merged.shares,
    /** The extra numbers the summary and Terrain page rank on (same requests as `shares`). */
    metrics: merged.metrics,
    evidence: merged.evidence,
    total: results.length,
    done,
    failed,
    pending,
    query,
    /** Try again for the parts that failed (or are stuck). */
    retry: query.refetch,
  };
}
