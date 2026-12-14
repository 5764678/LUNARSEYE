/**
 * The sunlit and Earth-in-view shares for every catalogue site, as the service gives them.
 * `/v1/compare` returns both for up to 10 sites, so 27 sites take three requests. Nothing is
 * estimated here: a site the service did not answer for simply has no value.
 */
import type { Evidence, SiteComparison } from "@/shared/api/client";
import type { SiteShares } from "@/shared/lib/answers";

/** The most sites `/v1/compare` takes in one request. */
export const SHARE_CHUNK = 10;

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export interface SharesChunk {
  shares: Array<[string, SiteShares]>;
  /** The evidence the service gives for each share, with the cell's own limits. */
  evidence: { sunlit: Evidence | null; earth: Evidence | null };
}

type Cell = SiteComparison["rows"][number]["cells"][string];

const valueOf = (cell: Cell | undefined): number | null => (cell && typeof cell.value === "number" ? cell.value : null);
const evidenceOf = (cell: Cell | undefined): Evidence | null =>
  cell?.evidence ? { ...cell.evidence, limitations: cell.limitations } : null;

/** Keeps only what the list shows (two shares a site and their evidence), so the cache does
 *  not hold the whole comparison. */
export function sharesFromComparison(c: Pick<SiteComparison, "rows">): SharesChunk {
  const shares: SharesChunk["shares"] = c.rows.map((row) => [
    row.site_id,
    { sunlit: valueOf(row.cells["sun_illuminated_fraction"]), earth: valueOf(row.cells["earth_visible_fraction"]) },
  ]);
  const first = c.rows[0];
  return {
    shares,
    evidence: {
      sunlit: evidenceOf(first?.cells["sun_illuminated_fraction"]),
      earth: evidenceOf(first?.cells["earth_visible_fraction"]),
    },
  };
}

/** Merges the chunks that have arrived. */
export function mergeShares(chunks: ReadonlyArray<SharesChunk | undefined>): {
  shares: Map<string, SiteShares>;
  evidence: SharesChunk["evidence"];
} {
  const shares = new Map<string, SiteShares>();
  let evidence: SharesChunk["evidence"] = { sunlit: null, earth: null };
  for (const part of chunks) {
    if (!part) continue;
    for (const [id, value] of part.shares) shares.set(id, value);
    evidence = { sunlit: evidence.sunlit ?? part.evidence.sunlit, earth: evidence.earth ?? part.evidence.earth };
  }
  return { shares, evidence };
}
