import { describe, expect, it } from "vitest";

import flags from "./fixtures/connecting-ridge-flags.json";
import { along, columnShares, earthFlags, litSplit, periodSamples, shares100, together, visibleFlags } from "./series";

const decode = (text: string, up: (c: string) => boolean) => Uint8Array.from(text, (c) => (up(c) ? 1 : 0));
const sun = decode(flags.sun, (c) => c !== "0");
const earth = decode(flags.earth, (c) => c === "1");

describe("series (real Connecting ridge, 2027, hourly)", () => {
  it("recounts the service's own sunlit and Earth-in-view shares to the digit", () => {
    expect(sun.length).toBe(8760);
    expect(sun.reduce((a, b) => a + b, 0) / sun.length).toBeCloseTo(flags.summary.sunVisible, 12);
    expect(earth.reduce((a, b) => a + b, 0) / earth.length).toBeCloseTo(flags.summary.earthVisible, 12);
  });

  it("splits the year into both, Sun only, Earth only and neither (43.4 / 30.1 / 10.8 / 15.7 %)", () => {
    const t = together(sun, earth);
    expect([t.both, t.sunOnly, t.earthOnly, t.neither]).toEqual([3800, 2641, 946, 1373]);
    expect(t.both + t.sunOnly + t.earthOnly + t.neither).toBe(t.n);
    expect(shares100([t.both, t.sunOnly, t.earthOnly, t.neither])).toEqual([43.4, 30.1, 10.8, 15.7]);
  });
});

describe("series helpers", () => {
  it("counts the samples that start an interval (8,761 points, 8,760 hours)", () => {
    const start = Date.UTC(2027, 0, 1);
    const epochs = Array.from({ length: 8761 }, (_, i) => start + i * 3_600_000);
    expect(periodSamples(epochs, Date.UTC(2028, 0, 1))).toBe(8760);
  });

  it("counts Earth by clear line of sight when the response has it, else by disc fraction", () => {
    expect([...earthFlags(["clear", "below_geometric_horizon", "terrain_obstructed", "clear"], [0, 0.5, 0, 1], 4)]).toEqual([1, 0, 0, 1]);
    expect([...earthFlags(null, [0, 0.5, 0, 1], 4)]).toEqual([0, 1, 0, 1]);
    expect([...visibleFlags([0, 0.0001, 1], 3)]).toEqual([0, 1, 1]);
  });

  it("rounds shares so they total exactly 100 (62.6 + 10.9 + 26.5, not 100.1)", () => {
    // The service's own fractions for the terrain horizon: full 0.6256849, any 0.7352740.
    const split = litSplit(0.6256849315068493, 0.7352739726027397);
    const parts = shares100([split.full, split.partly, split.dark]);
    expect(parts).toEqual([62.6, 10.9, 26.5]);
    expect(parts.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
    expect(shares100([1, 1, 1])).toEqual([33.4, 33.3, 33.3]);
    expect(shares100([0, 0])).toEqual([0, 0]);
  });

  it("bins hours into barcode columns", () => {
    const flagsArr = Uint8Array.from([1, 1, 0, 0, 1, 0, 0, 0]);
    expect(columnShares(flagsArr, 4)).toEqual([1, 0, 0.5, 0]);
    expect(columnShares(flagsArr, 2)).toEqual([0.5, 0.25]);
  });

  it("places a time along the period", () => {
    expect(along(50, 0, 100)).toBe(0.5);
    expect(along(-5, 0, 100)).toBe(0);
    expect(along(500, 0, 100)).toBe(1);
  });
});
