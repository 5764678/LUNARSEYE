import { describe, expect, it } from "vitest";

import type { HorizonSummary } from "@/shared/api/client";
import connecting from "@/shared/lib/fixtures/timeline-connecting-ridge.json";
import peak from "@/shared/lib/fixtures/timeline-peak-near-shackleton.json";

import { gapDuringSpell, spellMiddle, terrainInsight, type InsightInput } from "./insight";

const HOUR = 3_600_000;
const START = "2027-01-01T00:00:00Z";
const t0 = Date.parse(START);

/** The real 2027 summaries of a site (the fixtures hold the summaries but not the hourly series). */
const fromFixture = (t: typeof connecting, name: string): InsightInput => ({
  siteName: name,
  start_utc: t.start_utc,
  end_utc: t.end_utc,
  step_s: t.step_s,
  sun: {
    terrain: t.sun.terrain as unknown as HorizonSummary,
    astronomical: t.sun.astronomical as unknown as HorizonSummary,
    elevation_deg: [],
    terrain_horizon_elevation_deg: null,
  },
});

describe("terrainInsight on the real Connecting ridge response", () => {
  const insight = terrainInsight(fromFixture(connecting, "Connecting ridge"))!;

  it("says the longest dark spell in plain words, with the figure from the service", () => {
    expect(insight.headline).toBe("Connecting ridge loses the Sun for up to 19.7 days in a row.");
  });

  it("gives the dates and sets the spell against a flat Moon", () => {
    expect(insight.detail).toContain("15 Apr 05:00 to 4 May 21:00 UTC");
    expect(insight.detail).toContain("137.5 days");
    expect(insight.detail).toContain("cuts it to 19.7 days");
    expect(insight.flatDarkS).toBeCloseTo(11_883_600, -2);
  });

  it("offers a shown instant in the middle of the spell, on an hourly sample", () => {
    expect(insight.midMs).not.toBeNull();
    const mid = insight.midMs!;
    expect((mid - t0) % HOUR).toBe(0);
    expect(mid).toBeGreaterThan(insight.spell!.startMs);
    expect(mid).toBeLessThan(insight.spell!.endMs);
    expect(new Date(mid).toISOString().slice(0, 10)).toBe("2027-04-25");
  });

  it("gives no gap range without the hourly series, rather than inventing one", () => {
    expect(insight.gapMinDeg).toBeNull();
    expect(insight.detail).not.toContain("under the skyline");
  });
});

describe("terrainInsight edge cases", () => {
  it("is null when the terrain skyline is not available", () => {
    const input = fromFixture(connecting, "X");
    expect(terrainInsight({ ...input, sun: { ...input.sun, terrain: null } })).toBeNull();
  });

  it("is null when the Sun is never fully hidden", () => {
    const input = fromFixture(peak, "Peak near Shackleton");
    const none = { ...input.sun.terrain!, longest_hidden_s: 0, visible_windows: [] } as HorizonSummary;
    expect(terrainInsight({ ...input, sun: { ...input.sun, terrain: none } })).toBeNull();
  });
});

describe("gapDuringSpell", () => {
  // Sun 1° below a skyline that rises from 0° to 1° during hours 10 to 19.
  const skyline = Array.from({ length: 40 }, (_, i) => (i >= 10 && i < 20 ? (i - 10) / 9 : 0));
  const elevation = skyline.map((s, i) => (i >= 10 && i < 20 ? s - 1 - (i - 10) * 0.1 : -5));

  it("takes the smallest and largest distance under the skyline over the spell's own hours", () => {
    const spell = { startMs: t0 + 10 * HOUR, endMs: t0 + 20 * HOUR };
    const gap = gapDuringSpell(spell, START, 3600, elevation, skyline)!;
    expect(gap.min).toBeCloseTo(1, 9);
    expect(gap.max).toBeCloseTo(1.9, 9);
  });

  it("is null for a spell outside the series", () => {
    expect(gapDuringSpell({ startMs: t0 + 100 * HOUR, endMs: t0 + 110 * HOUR }, START, 3600, elevation, skyline)).toBeNull();
  });
});

describe("spellMiddle", () => {
  it("snaps the middle to a sample", () => {
    expect(spellMiddle({ startMs: t0 + 10 * HOUR, endMs: t0 + 15 * HOUR }, START, 3600)).toBe(t0 + 13 * HOUR); // 12.5 h rounds to 13 h
    expect((spellMiddle({ startMs: t0 + 10 * HOUR + 1, endMs: t0 + 20 * HOUR }, START, 3600) - t0) % HOUR).toBe(0);
  });
});
