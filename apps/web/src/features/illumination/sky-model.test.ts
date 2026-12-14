import { describe, expect, it } from "vitest";

import {
  azDiff,
  azimuthRange,
  azimuthRatePerDay,
  chordForVisible,
  dayIndices,
  earthShares,
  extremes,
  indexAt,
  makeFrame,
  pieces,
  runsWhere,
  skylineAt,
  skylineStats,
  splitPasses,
  spreadAlong,
  thinEvenly,
  sunShares,
  timeTicks,
  trailRange,
  verticalStretch,
  DAY_MS,
  HOUR_MS,
} from "./sky-model";

describe("azimuth helpers", () => {
  it("azDiff takes the short way round north", () => {
    expect(azDiff(350, 10)).toBe(20);
    expect(azDiff(10, 350)).toBe(-20);
    expect(azDiff(100, 100)).toBe(0);
  });
  it("azimuthRange says when a track crosses north", () => {
    expect(azimuthRange([130, 140, 145], 0, 2)).toEqual({ min: 130, max: 145, wraps: false });
    expect(azimuthRange([350, 355, 4, 8], 0, 3).wraps).toBe(true);
  });
  it("azimuthRatePerDay is negative for a body that moves right to left, and ignores the wrap", () => {
    // 12 degrees a day, falling, hourly samples, across north.
    const az = Array.from({ length: 49 }, (_, i) => (((10 - (12 * i) / 24) % 360) + 360) % 360);
    expect(azimuthRatePerDay(az, 0, 48, HOUR_MS)).toBeCloseTo(-12, 6);
  });
});

describe("runs and passes", () => {
  it("runsWhere finds every maximal run, ends included", () => {
    const flags = [1, 1, 0, 0, 1, 0, 1, 1];
    expect(runsWhere(0, 7, (i) => flags[i] === 1)).toEqual([
      { a: 0, b: 1 },
      { a: 4, b: 4 },
      { a: 6, b: 7 },
    ]);
    expect(runsWhere(0, 3, () => false)).toEqual([]);
    expect(runsWhere(0, 3, () => true)).toEqual([{ a: 0, b: 3 }]);
  });
  it("splitPasses cuts where the azimuth wraps", () => {
    const az = [30, 10, 350, 330, 20, 5, 340];
    expect(splitPasses(az, 0, 6)).toEqual([
      { a: 0, b: 1 },
      { a: 2, b: 3 },
      { a: 4, b: 5 },
      { a: 6, b: 6 },
    ]);
  });
  it("pieces share the boundary sample at a change of class, and break at the wrap", () => {
    const az = [100, 99, 98, 97, 96, 95];
    const cls = [1, 1, 0, 0, 1, 1];
    const out = pieces(az, 0, 5, (i) => cls[i]!);
    expect(out.map((p) => p.k)).toEqual([1, 0, 1]);
    expect(out[0]!.idx).toEqual([0, 1]);
    expect(out[1]!.idx).toEqual([1, 2, 3]);
    expect(out[2]!.idx).toEqual([3, 4, 5]);
    const wrapped = pieces([5, 2, 358, 355], 0, 3);
    expect(wrapped.map((p) => p.idx)).toEqual([[0, 1], [2, 3]]);
  });
});

describe("skyline", () => {
  const el = [0, 1, 2, 1]; // four directions, 90 degrees apart
  it("interpolates linearly and wraps at 360", () => {
    expect(skylineAt(el, 0)).toBe(0);
    expect(skylineAt(el, 45)).toBeCloseTo(0.5, 9);
    expect(skylineAt(el, 315)).toBeCloseTo(0.5, 9);
    expect(skylineAt(el, 405)).toBeCloseTo(0.5, 9);
    expect(skylineAt(el, -45)).toBeCloseTo(0.5, 9);
  });
  it("finds the highest and lowest points and the share below the level horizon", () => {
    const s = skylineStats([-1, -3, 0.5, -0.2]);
    expect(s.high).toEqual({ az: 180, el: 0.5 });
    expect(s.low).toEqual({ az: 90, el: -3 });
    expect(s.belowLevelShare).toBe(0.75);
  });
});

describe("tracks", () => {
  it("extremes reports values and where they are", () => {
    expect(extremes([1, 5, -2, 4], 0, 3)).toEqual({ max: 5, maxAt: 1, min: -2, minAt: 2 });
    expect(extremes([1, 5, -2, 4], 2, 3)).toEqual({ max: 4, maxAt: 3, min: -2, minAt: 2 });
  });
  it("indexAt stays inside the series", () => {
    expect(indexAt(5 * HOUR_MS, 0, HOUR_MS, 10)).toBe(5);
    expect(indexAt(-HOUR_MS, 0, HOUR_MS, 10)).toBe(0);
    expect(indexAt(99 * HOUR_MS, 0, HOUR_MS, 10)).toBe(9);
  });
});

describe("the bold 30 days", () => {
  const t0 = Date.UTC(2027, 0, 1);
  const epochs = Array.from({ length: 8761 }, (_, i) => t0 + i * HOUR_MS);
  const day = (m: number, d: number, h = 0) => Date.UTC(2027, m, d, h);
  it("starts two whole UTC days before the cursor and spans 30 days", () => {
    const ci = (day(3, 15, 18) - t0) / HOUR_MS;
    const { a, b } = trailRange(ci, epochs, HOUR_MS);
    expect(epochs[a]).toBe(day(3, 13));
    expect(epochs[b]).toBe(day(4, 13));
  });
  it("holds still for a whole day while the cursor moves", () => {
    const ci = (day(3, 15, 0) - t0) / HOUR_MS;
    expect(trailRange(ci, epochs, HOUR_MS)).toEqual(trailRange(ci + 23, epochs, HOUR_MS));
    expect(trailRange(ci, epochs, HOUR_MS)).not.toEqual(trailRange(ci + 24, epochs, HOUR_MS));
  });
  it("slides back at the end of the data and forward at the start", () => {
    const end = trailRange(8760, epochs, HOUR_MS);
    expect(end.b).toBe(8760);
    expect(end.b - end.a).toBe(720);
    const start = trailRange(0, epochs, HOUR_MS);
    expect(start).toEqual({ a: 0, b: 720 });
  });
  it("in a 30-day series it is the whole series", () => {
    const short = epochs.slice(0, 721);
    expect(trailRange(400, short, HOUR_MS)).toEqual({ a: 0, b: 720 });
  });
  it("dayIndices picks the samples on 00:00 UTC", () => {
    const idx = dayIndices(epochs, 0, 100);
    expect(idx).toEqual([0, 24, 48, 72, 96]);
    expect(epochs[idx[1]!]! % DAY_MS).toBe(0);
  });
});

describe("shares", () => {
  const summary = { visible_time_fraction: 0.735, fully_visible_time_fraction: 0.626 };
  it("sunShares adds up to 1", () => {
    const s = sunShares(summary);
    expect(s.whole + s.partial + s.hidden).toBeCloseTo(1, 12);
    expect(s.partial).toBeCloseTo(0.109, 12);
  });
  it("earthShares counts terrain-blocked samples and adds up to 1", () => {
    const los = ["clear", "terrain_obstructed", "below_geometric_horizon", "below_geometric_horizon"] as const;
    const e = earthShares({ visible_time_fraction: 0.25, fully_visible_time_fraction: 0.2 }, los);
    expect(e.blocked).toBe(0.25);
    expect(e.whole + e.cut + e.blocked + e.below).toBeCloseTo(1, 12);
    expect(e.below).toBeCloseTo(0.5, 12);
  });
  it("earthShares without line-of-sight samples has no blocked share", () => {
    expect(earthShares(summary, null).blocked).toBe(0);
  });
});

describe("chordForVisible", () => {
  it("is the chord that leaves that area above it", () => {
    expect(chordForVisible(0)).toBe(1);
    expect(chordForVisible(1)).toBe(-1);
    expect(chordForVisible(0.5)).toBeCloseTo(0, 9);
    // 25 % left above: the chord sits above the centre, and 75 % left above is the mirror image.
    const s = chordForVisible(0.25);
    expect(s).toBeGreaterThan(0);
    expect(chordForVisible(0.75)).toBeCloseTo(-s, 9);
  });
});

describe("vertical stretch", () => {
  it("is pixels per degree up over pixels per degree across", () => {
    // 970 px for 360 deg, 278 px for 15 deg of elevation.
    expect(verticalStretch(970, 278, 15)).toBeCloseTo(278 / 15 / (970 / 360), 12);
    expect(verticalStretch(360, 100, 10)).toBe(10);
  });
});

describe("spreadAlong", () => {
  it("leaves well-spaced labels alone", () => {
    expect(spreadAlong([10, 50, 90], 16, 0, 200)).toEqual([10, 50, 90]);
  });
  it("pushes crowded labels apart, keeps their order and stays inside the range", () => {
    const out = spreadAlong([100, 101, 102, 103], 16, 0, 200);
    for (let i = 1; i < out.length; i += 1) expect(out[i]! - out[i - 1]!).toBeGreaterThanOrEqual(16 - 1e-9);
    expect(Math.min(...out)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...out)).toBeLessThanOrEqual(200);
  });
  it("walks a stack back up when it runs off the bottom", () => {
    const out = spreadAlong([195, 196, 197], 16, 0, 200);
    expect(out[2]).toBe(200);
    expect(out[0]).toBe(168);
  });
  it("returns positions in the order they were given", () => {
    const out = spreadAlong([90, 10, 50], 16, 0, 200);
    expect(out).toEqual([90, 10, 50]);
  });
});

describe("thinEvenly", () => {
  const items = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
  it("keeps everything when there is room", () => {
    expect(thinEvenly(items, 10)).toEqual(items);
    expect(thinEvenly(items, 99)).toEqual(items);
  });
  it("keeps the first and the last and spreads the rest", () => {
    expect(thinEvenly(items, 4)).toEqual(["a", "d", "g", "j"]);
    const five = thinEvenly(items, 5);
    expect(five).toHaveLength(5);
    expect(five[0]).toBe("a");
    expect(five[4]).toBe("j");
  });
  it("keeps the one the cursor is on", () => {
    const out = thinEvenly(items, 4, 4);
    expect(out).toContain("e");
    expect(out).toHaveLength(4);
    expect(out[0]).toBe("a");
    expect(out[3]).toBe("j");
    expect(out).toEqual([...out].sort());
  });
  it("copes with one slot and with an empty list", () => {
    expect(thinEvenly(items, 1)).toEqual(["a"]);
    expect(thinEvenly(items, 1, 6)).toEqual(["g"]);
    expect(thinEvenly([], 3)).toEqual([]);
  });
});

describe("makeFrame", () => {
  it("covers the elevation range with a margin, in whole degrees", () => {
    const f = makeFrame(1086, -7.54, 6.23);
    expect(f.elLo).toBe(-8);
    expect(f.elHi).toBe(7);
  });
  it("maps azimuth 0..360 across the plot and the top of the range to the top margin", () => {
    const f = makeFrame(1000, -3, 2);
    expect(f.x(0)).toBe(f.padL);
    expect(f.x(360)).toBe(f.padL + f.plotW);
    expect(f.y(f.elHi)).toBe(f.padT);
    expect(f.y(f.elLo)).toBeCloseTo(f.padT + f.plotH, 9);
  });
  it("prints a stretch that is what the drawing really does", () => {
    const f = makeFrame(1086, -7.54, 6.23);
    const pxPerDegUp = f.y(0) - f.y(1);
    const pxPerDegAcross = f.x(1) - f.x(0);
    expect(f.stretch).toBeCloseTo(pxPerDegUp / pxPerDegAcross, 9);
    expect(f.stretch).toBeGreaterThan(5);
    expect(f.stretch).toBeLessThan(9);
  });
  it("stays between 300 and 380 px tall", () => {
    expect(makeFrame(500, -1, 1).height).toBe(300);
    expect(makeFrame(3000, -1, 1).height).toBe(380);
  });
});

describe("timeTicks", () => {
  const t0 = Date.UTC(2027, 0, 1);
  it("a year gets the 1st of every month", () => {
    const ticks = timeTicks(t0, Date.UTC(2028, 0, 1));
    expect(ticks.map((t) => t.label)).toEqual(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan"]);
    expect(ticks[3]!.ms).toBe(Date.UTC(2027, 3, 1));
  });
  it("a narrow axis keeps every 3rd month so the names do not collide", () => {
    const ticks = timeTicks(t0, Date.UTC(2028, 0, 1), 4);
    expect(ticks.map((t) => t.label)).toEqual(["Jan", "Apr", "Jul", "Oct", "Jan"]);
    expect(timeTicks(t0, Date.UTC(2028, 0, 1), 1).map((t) => t.label)).toEqual(["Jan", "Jan"]); // only the two ends
  });
  it("a window starting mid-month begins at the next month", () => {
    const ticks = timeTicks(Date.UTC(2027, 0, 20), Date.UTC(2027, 8, 1));
    expect(ticks[0]).toEqual({ ms: Date.UTC(2027, 1, 1), label: "Feb" });
  });
  it("30 days get day labels, at most twelve of them", () => {
    const ticks = timeTicks(t0, t0 + 30 * DAY_MS);
    expect(ticks.length).toBeLessThanOrEqual(12);
    expect(ticks[0]!.label).toBe("1 Jan");
    expect([1, 2, 5].map((d) => d * DAY_MS)).toContain(ticks[1]!.ms - ticks[0]!.ms);
  });
  it("90 days use a wider step than 30 days", () => {
    const a = timeTicks(t0, t0 + 30 * DAY_MS);
    const b = timeTicks(t0, t0 + 90 * DAY_MS);
    expect(b[1]!.ms - b[0]!.ms).toBeGreaterThan(a[1]!.ms - a[0]!.ms);
  });
});
