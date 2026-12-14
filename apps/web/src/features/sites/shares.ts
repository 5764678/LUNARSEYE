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

/** The other numbers the same `/v1/compare` answer carries for each site. The summary panel and
 *  the Terrain page rank a site against the 27 with them; nothing here is a new request. */
export interface SiteMetrics {
  sunlit: number | null;
  earth: number | null;
  /** Longest stretch with the whole Sun hidden, seconds. */
  darkS: number | null;
  /** Longest stretch with Earth out of view, seconds. */
  outageS: number | null;
  slopeDeg: number | null;
  roughnessM: number | null;
  /** Height above the 1,737.4 km sphere on the 240 m terrain map. */
  heightM: number | null;
}

export interface SharesChunk {
  shares: Array<[string, SiteShares]>;
  /** The same sites with the extra numbers the summary ranks on. */
  metrics?: Array<[string, SiteMetrics]>;
  /** The evidence the service gives for each share, with the cell's own limits. */
  evidence: {
    sunlit: Evidence | null;
    earth: Evidence | null;
    slope?: Evidence | null;
    roughness?: Evidence | null;
    height?: Evidence | null;
  };
}

type Cell = SiteComparison["rows"][number]["cells"][string];

const valueOf = (cell: Cell | undefined): number | null => (cell && typeof cell.value === "number" ? cell.value : null);
const evidenceOf = (cell: Cell | undefined): Evidence | null =>
  cell?.evidence ? { ...cell.evidence, limitations: cell.limitations } : null;

/** Keeps only what the list and the summary show (a handful of numbers a site and their
 *  evidence), so the cache does not hold the whole comparison. */
export function sharesFromComparison(c: Pick<SiteComparison, "rows">): SharesChunk {
  const shares: SharesChunk["shares"] = c.rows.map((row) => [
    row.site_id,
    { sunlit: valueOf(row.cells["sun_illuminated_fraction"]), earth: valueOf(row.cells["earth_visible_fraction"]) },
  ]);
  const metrics: NonNullable<SharesChunk["metrics"]> = c.rows.map((row) => [
    row.site_id,
    {
      sunlit: valueOf(row.cells["sun_illuminated_fraction"]),
      earth: valueOf(row.cells["earth_visible_fraction"]),
      darkS: valueOf(row.cells["sun_longest_hidden_s"]),
      outageS: valueOf(row.cells["earth_longest_outage_s"]),
      slopeDeg: valueOf(row.cells["slope_at_site_deg"]),
      roughnessM: valueOf(row.cells["roughness_rms_m"]),
      heightM: valueOf(row.cells["surface_height_m"]),
    },
  ]);
  const first = c.rows[0];
  return {
    shares,
    metrics,
    evidence: {
      sunlit: evidenceOf(first?.cells["sun_illuminated_fraction"]),
      earth: evidenceOf(first?.cells["earth_visible_fraction"]),
      slope: evidenceOf(first?.cells["slope_at_site_deg"]),
      roughness: evidenceOf(first?.cells["roughness_rms_m"]),
      height: evidenceOf(first?.cells["surface_height_m"]),
    },
  };
}

/** Merges the chunks that have arrived. */
export function mergeShares(chunks: ReadonlyArray<SharesChunk | undefined>): {
  shares: Map<string, SiteShares>;
  metrics: Map<string, SiteMetrics>;
  evidence: SharesChunk["evidence"];
} {
  const shares = new Map<string, SiteShares>();
  const metrics = new Map<string, SiteMetrics>();
  let evidence: SharesChunk["evidence"] = { sunlit: null, earth: null, slope: null, roughness: null, height: null };
  for (const part of chunks) {
    if (!part) continue;
    for (const [id, value] of part.shares) shares.set(id, value);
    for (const [id, value] of part.metrics ?? []) metrics.set(id, value);
    evidence = {
      sunlit: evidence.sunlit ?? part.evidence.sunlit,
      earth: evidence.earth ?? part.evidence.earth,
      slope: evidence.slope ?? part.evidence.slope ?? null,
      roughness: evidence.roughness ?? part.evidence.roughness ?? null,
      height: evidence.height ?? part.evidence.height ?? null,
    };
  }
  return { shares, metrics, evidence };
}
