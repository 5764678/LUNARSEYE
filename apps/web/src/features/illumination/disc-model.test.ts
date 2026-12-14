import { describe, expect, it } from "vitest";

import { periodInfo } from "@/shared/lib/answers";

import {
  bottomClearance,
  discSentence,
  discView,
  ghostHours,
  hoursLabel,
  relative,
  skylineAboveTop,
  spellAround,
  spellSentence,
  type DiscState,
} from "./disc-model";

const HOUR = 3_600_000;
const NB = "\u00A0";
const t = (m: number, d: number, h = 0) => Date.UTC(2027, m, d, h);
const iso = (ms: number) => new Date(ms).toISOString().replace(".000", "");

// Two visible windows in 2027; the gap between them is 15 Apr 05:00 to 4 May 21:00.
const windows = [
  { start_utc: iso(t(0, 1)), end_utc: iso(t(3, 15, 5)), censored_start: true, censored_end: false },
  { start_utc: iso(t(4, 4, 21)), end_utc: iso(t(11, 31)), censored_start: false, censored_end: false },
] as never;
const start = iso(t(0, 1));
const end = iso(t(0, 1) + 365 * 24 * HOUR);
const period = periodInfo(start, end);

describe("spellAround", () => {
  it("finds the gap the time falls in, with its edges", () => {
    const s = spellAround(windows, start, end, t(3, 15, 18))!;
    expect(s.visible).toBe(false);
    expect(s.since).toEqual({ ms: t(3, 15, 5), cut: false });
    expect(s.until).toEqual({ ms: t(4, 4, 21), cut: false });
  });
  it("finds the visible window the time falls in, and says when it is cut off at the period's start", () => {
    const s = spellAround(windows, start, end, t(1, 10))!;
    expect(s.visible).toBe(true);
    expect(s.since.cut).toBe(true);
    expect(s.until.ms).toBe(t(3, 15, 5));
  });
  it("a gap that runs to the end of the period is cut there", () => {
    const s = spellAround(windows, start, end, t(11, 31, 12))!;
    expect(s.visible).toBe(false);
    expect(s.until.cut).toBe(true);
  });
});

describe("spellSentence", () => {
  it("says since when and until when, with times relative to the cursor", () => {
    const cursor = t(3, 15, 18);
    const text = spellSentence(spellAround(windows, start, end, cursor), cursor, period);
    expect(text).toBe(`Hidden since 15 Apr 05:00 UTC (13${NB}hours ago); back in view 4 May 21:00 UTC (in 19.1${NB}days).`);
  });
  it("names the edge of the period when a spell is cut off", () => {
    const cursor = t(1, 10);
    const text = spellSentence(spellAround(windows, start, end, cursor), cursor, period);
    expect(text.startsWith("In view from the start of 2027")).toBe(true);
    expect(text).toContain("hidden from 15 Apr 05:00 UTC");
  });
  it("is empty when no spell is known", () => {
    expect(spellSentence(null, 0, period)).toBe("");
  });
  it("relative() words", () => {
    expect(relative(13 * HOUR, true)).toContain("13");
    expect(relative(13 * HOUR, true).endsWith("ago")).toBe(true);
    expect(relative(5 * 24 * HOUR, false).startsWith("in ")).toBe(true);
  });
});

describe("the disc against the skyline", () => {
  const sun = (over: Partial<DiscState>): DiscState => ({ name: "Sun", vis: 0, el: -1.9, radius: 0.2653, skylineEl: -1.07, nextVis: 0, ...over });
  it("measures the gap above the top edge and the clearance below the bottom edge", () => {
    expect(skylineAboveTop({ el: -1.9, radius: 0.2653, skylineEl: -1.07 })).toBeCloseTo(0.5647, 4);
    expect(bottomClearance({ el: 1, radius: 0.25, skylineEl: 0.34 })).toBeCloseTo(0.41, 9);
  });
  it("hidden: says how far the skyline is above the disc", () => {
    expect(discSentence(sun({}))).toBe("The skyline is 0.56° above the Sun's top edge, so none of the disc shows.");
  });
  it("partly hidden: gives the cut-off share and whether it is rising or sinking", () => {
    expect(discSentence({ name: "Earth", vis: 0.56, el: -0.81, radius: 0.98, skylineEl: -0.91, nextVis: 0.5 })).toBe(
      "44 % of the disc is cut off by the skyline. The Earth is sinking behind it.",
    );
    expect(discSentence({ name: "Earth", vis: 0.56, el: -0.81, radius: 0.98, skylineEl: -0.91, nextVis: 0.6 })).toContain("rising out of it");
    expect(discSentence({ name: "Earth", vis: 0.56, el: -0.81, radius: 0.98, skylineEl: -0.91, nextVis: 0.56 })).not.toContain("rising");
  });
  it("whole: gives the clearance", () => {
    expect(discSentence(sun({ vis: 1, el: 1, skylineEl: 0.34, radius: 0.25 }))).toBe("The whole disc is above the skyline: its lower edge clears it by 0.41°.");
  });
  it("below the level horizon: the Moon itself hides it", () => {
    expect(discSentence({ name: "Earth", vis: 0, el: -4.2, radius: 0.98, skylineEl: -0.9, nextVis: 0, los: "below_geometric_horizon" })).toBe(
      "The Moon itself hides the Earth: its centre is 4.20° below the level horizon.",
    );
  });
});

describe("ghost spacing", () => {
  // A body that moves 0.5 degrees an hour straight left along the horizon.
  const az = Array.from({ length: 200 }, (_, i) => 200 - 0.5 * i);
  const el = az.map(() => 0);
  it("uses 1 hour when the disc moves about a disc-width in an hour", () => {
    expect(ghostHours(az, el, 0.265, 100, HOUR)).toBe(1);
  });
  it("uses longer steps for a slow disc", () => {
    const slow = az.map((_, i) => 100 - 0.02 * i);
    expect(ghostHours(slow, el, 0.98, 100, HOUR)).toBeGreaterThan(6);
  });
  it("labels hours and days", () => {
    expect(hoursLabel(3)).toBe("3h");
    expect(hoursLabel(48)).toBe("2d");
  });
});

describe("discView", () => {
  const az = Array.from({ length: 200 }, (_, i) => 200 - 0.5 * i);
  const el = az.map(() => 0);
  it("puts later positions to the left and earlier ones to the right, at 1 h steps for a fast Sun", () => {
    const v = discView(az, el, 0.2653, 100, HOUR);
    expect(v.hours).toBe(1);
    expect(v.ghosts.map((g) => g.text)).toEqual(["−2h", "−1h", "+1h", "+2h"]);
    expect(v.ghosts.find((g) => g.text === "+1h")!.dx).toBeCloseTo(-0.5, 9);
    expect(v.ghosts.find((g) => g.text === "−1h")!.dx).toBeCloseTo(0.5, 9);
  });
  it("frames the view to hold the ghosts and stays between 3.3 and 4.5 radii", () => {
    const v = discView(az, el, 0.2653, 100, HOUR);
    expect(v.half).toBeGreaterThanOrEqual(3.3 * 0.2653 - 1e-9);
    expect(v.half).toBeLessThanOrEqual(4.5 * 0.2653 + 1e-9);
    expect(v.half).toBeGreaterThan(1.0);
  });
  it("leaves out ghosts that fall outside the series", () => {
    expect(discView(az, el, 0.2653, 0, HOUR).ghosts.map((g) => g.text)).toEqual(["+1h", "+2h"]);
  });
});
