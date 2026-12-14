import { describe, expect, it } from "vitest";

import type { SiteComparison } from "@/shared/api/client";

import compareTrio from "@/shared/lib/fixtures/compare-demo-trio.json";

import { chunk, mergeShares, sharesFromComparison, SHARE_CHUNK } from "./shares";

describe("site shares", () => {
  it("splits 27 sites into the requests /v1/compare allows (10, 10, 7)", () => {
    const ids = Array.from({ length: 27 }, (_, i) => `s${i}`);
    expect(chunk(ids, SHARE_CHUNK).map((c) => c.length)).toEqual([10, 10, 7]);
    expect(chunk([], SHARE_CHUNK)).toEqual([]);
  });

  it("keeps only the two shares a site (real demo trio, 2027)", () => {
    const part = sharesFromComparison(compareTrio as unknown as SiteComparison);
    const byName = new Map(
      (compareTrio.rows as Array<{ site_id: string; name: string }>).map((r) => [r.name, part.shares.find(([id]) => id === r.site_id)![1]]),
    );
    expect(byName.get("Connecting ridge")!.sunlit).toBeCloseTo(0.7353, 4);
    expect(byName.get("Connecting ridge")!.earth).toBeCloseTo(0.5418, 4);
    expect(byName.get("Peak near Shackleton")!.sunlit).toBeCloseTo(0.8825, 4);
    expect(part.shares).toHaveLength(3);
  });

  it("gives no number, not a made-up one, when the service gave none", () => {
    const part = sharesFromComparison({
      rows: [{ site_id: "x", name: "X", origin: "catalog", latitude_deg: 0, longitude_deg: 0, cells: { sun_illuminated_fraction: { value: null, unit: "fraction" } } }],
    } as unknown as SiteComparison);
    expect(part.shares).toEqual([["x", { sunlit: null, earth: null }]]);
  });

  it("merges the chunks that have arrived and skips the rest", () => {
    const a = { shares: [["a", { sunlit: 0.5, earth: 0.4 }]], evidence: { sunlit: null, earth: null } } as never;
    const merged = mergeShares([a, undefined]);
    expect([...merged.shares.keys()]).toEqual(["a"]);
  });
});
