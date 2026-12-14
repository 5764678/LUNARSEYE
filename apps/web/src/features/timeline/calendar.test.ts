import { describe, expect, it } from "vitest";

import connectingSummary from "@/shared/lib/fixtures/timeline-connecting-ridge.json";
import { HOUR_MS } from "@/shared/lib/time/time";

import {
  axisTicks,
  azimuthRange,
  bodyState,
  buildCalendar,
  compassWord,
  longestRun,
  nextChange,
  nextStart,
  rhythm,
  runAt,
  runsOf,
  stairPoints,
  type CalendarInput,
} from "./calendar";
import hourly from "./fixtures/connecting-ridge-hourly.json";

// Real hourly series for Connecting ridge, 2027 (fixtures/connecting-ridge-hourly.json).
const digits = (s: string) => Array.from(s, (c) => Number(c) / 9);
const real: CalendarInput = {
  start_utc: hourly.start_utc,
  end_utc: hourly.end_utc,
  step_s: hourly.step_s,
  sun: { terrain_visible_fraction: digits(hourly.sun), astronomical_visible_fraction: digits(hourly.sunFlat) },
  earth: {
    terrain_visible_fraction: digits(hourly.earth),
    astronomical_visible_fraction: digits(hourly.earth),
    line_of_sight: Array.from(hourly.earthLos, (c) => (c === "c" ? "clear" : c === "t" ? "terrain_obstructed" : "below_geometric_horizon")),
  },
};
const cal = buildCalendar(real)!;
const stamp = (ms: number) => new Date(ms).toISOString().slice(5, 16).replace("T", " ");

describe("runsOf", () => {
  it("finds runs, their hours and which ones the window cuts off", () => {
    const flags = [1, 1, 0, 0, 1, 0, 1, 1, 1];
    const runs = runsOf((i) => flags[i] === 1, flags.length, 0);
    expect(runs.map((r) => [r.i0, r.i1, r.hours, r.cutStart, r.cutEnd])).toEqual([
      [0, 2, 2, true, false],
      [4, 5, 1, false, false],
      [6, 9, 3, false, true],
    ]);
    expect(runs[1]!.startMs).toBe(4 * HOUR_MS);
    expect(runs[1]!.endMs).toBe(5 * HOUR_MS);
  });

  it("gives one run for all-true and none for all-false", () => {
    expect(runsOf(() => true, 5, 0)).toHaveLength(1);
    expect(runsOf(() => false, 5, 0)).toHaveLength(0);
  });

  it("picks the earliest of two equally long runs, and null for none", () => {
    const runs = runsOf((i) => [1, 1, 0, 1, 1].includes(i), 5, 0);
    expect(longestRun(runs)!.i0).toBe(0);
    expect(longestRun([])).toBeNull();
  });

  it("finds the next start and the run that holds an instant, ignoring a run cut at the start", () => {
    const runs = runsOf((i) => [0, 1, 4, 5, 8].includes(i), 10, 0);
    expect(nextStart(runs, 0)!.i0).toBe(4);
    expect(nextStart(runs, 4 * HOUR_MS)!.i0).toBe(8);
    expect(nextStart(runs, 8 * HOUR_MS)).toBeNull();
    expect(runAt(runs, 5 * HOUR_MS)!.i0).toBe(4);
    expect(runAt(runs, 6 * HOUR_MS)).toBeNull();
  });
});

describe("the calendar of Connecting ridge, 2027 (real data)", () => {
  it("is 365 days of 24 hourly cells", () => {
    expect(cal.days).toBe(365);
    expect(cal.cells).toBe(8760);
    expect(cal.sunDayHours).toHaveLength(365);
    expect(Math.max(...cal.sunDayHours)).toBeLessThanOrEqual(24);
  });

  it("agrees with the service's own Sun and Earth shares and longest stretches", () => {
    const sun = connectingSummary.sun.terrain;
    const flat = connectingSummary.sun.astronomical;
    const earth = connectingSummary.earth.terrain;
    expect(cal.hours.sun / cal.cells).toBeCloseTo(sun.visible_time_fraction, 9);
    // The series keep four decimals, so an hour with a sliver of the disc (under 0.005 %) reads
    // as 0 here but counts as visible in the service: the flat Sun differs by 2 hours of 8 760
    // and the Earth by 1. The pages quote the service's shares for the Sun and the Earth.
    expect(Math.abs(cal.hours.sunFlat - flat.visible_time_fraction * cal.cells)).toBeLessThanOrEqual(2);
    expect(Math.abs(cal.hours.earth - earth.visible_time_fraction * cal.cells)).toBeLessThanOrEqual(1);
    expect(longestRun(cal.runs.sunDark)!.hours * 3600).toBeCloseTo(sun.longest_hidden_s, 0);
    expect(longestRun(cal.runs.sunLit)!.hours * 3600).toBeCloseTo(sun.longest_visible_s, 0);
    expect(Math.abs(longestRun(cal.runs.sunFlatDark)!.hours * 3600 - flat.longest_hidden_s)).toBeLessThan(3601);
    expect(longestRun(cal.runs.earthIn)!.hours * 3600).toBeCloseTo(earth.longest_visible_s, 0);
    expect(longestRun(cal.runs.earthOut)!.hours * 3600).toBeCloseTo(earth.longest_hidden_s, 0);
  });

  it("finds the dark spell, the open bright window and the Earth passes the pages quote", () => {
    const dark = longestRun(cal.runs.sunDark)!;
    expect(dark.hours).toBe(472);
    expect([stamp(dark.startMs), stamp(dark.endMs)]).toEqual(["04-15 05:00", "05-04 21:00"]);
    const bright = longestRun(cal.runs.sunLit)!;
    expect(bright.cutEnd).toBe(true);
    expect(stamp(bright.startMs)).toBe("07-30 12:00");
    expect(cal.runs.sunLit).toHaveLength(13);
    expect(cal.runs.earthIn).toHaveLength(14);
    expect(stamp(longestRun(cal.runs.earthOut)!.startMs)).toBe("01-24 10:00");
  });

  it("counts both and neither as arithmetic on the two series", () => {
    expect(cal.hours.both / cal.cells).toBeCloseTo(0.434, 3);
    expect(cal.hours.neither / cal.cells).toBeCloseTo(0.157, 3);
    // Every hour is in exactly one of: both, Sun only, Earth only, neither.
    const sunOnly = cal.hours.sun - cal.hours.both;
    const earthOnly = cal.hours.earth - cal.hours.both;
    expect(cal.hours.both + sunOnly + earthOnly + cal.hours.neither).toBe(cal.cells);
    const neither = longestRun(cal.runs.neither)!;
    expect(neither.hours).toBeCloseTo(12.3 * 24, -1);
    expect(stamp(neither.startMs).slice(0, 5)).toBe("03-20");
  });

  it("splits the hours Earth is out of view by reason", () => {
    expect(cal.los).not.toBeNull();
    // One hour is "clear" with a sliver of Earth too small to show at four decimals, so the
    // three groups add up to the year within one hour.
    expect(cal.cells - (cal.los!.belowHorizon + cal.los!.blocked + cal.hours.earth)).toBeLessThanOrEqual(1);
    expect(cal.los!.belowHorizon).toBe(4014);
    expect(cal.los!.blocked).toBe(0);
  });
});

describe("buildCalendar", () => {
  const body = (n: number, v: number) => Array.from({ length: n }, () => v);
  const small = (hours: number, step = 3600): CalendarInput => ({
    start_utc: "2027-03-01T00:00:00Z",
    end_utc: new Date(Date.UTC(2027, 2, 1) + hours * HOUR_MS).toISOString().replace(".000Z", "Z"),
    step_s: step,
    sun: { terrain_visible_fraction: body(hours + 1, 1), astronomical_visible_fraction: body(hours + 1, 1) },
    earth: { terrain_visible_fraction: null, astronomical_visible_fraction: body(hours + 1, 0) },
  });

  it("reads a 30-day window as 30 days and falls back to the flat series when no terrain was computed", () => {
    const c = buildCalendar(small(720))!;
    expect(c.days).toBe(30);
    expect(c.earthHasTerrain).toBe(false);
    expect(c.sunHasTerrain).toBe(true);
    expect(c.runs.sunDark).toHaveLength(0);
    expect(c.runs.earthIn).toHaveLength(0);
    expect(c.runs.neither).toHaveLength(0);
    expect(c.los).toBeNull();
  });

  it("returns null for readings that are not hourly or have no whole day", () => {
    expect(buildCalendar(small(720, 1800))).toBeNull();
    expect(buildCalendar(small(12))).toBeNull();
  });
});

describe("bodyState and nextChange", () => {
  it("names the three states", () => {
    expect([bodyState(0), bodyState(0.4), bodyState(1)]).toEqual(["hidden", "part", "full"]);
  });

  it("finds the next hour in which the state differs", () => {
    const series = [0, 0, 0.5, 1, 1];
    expect(nextChange(series, 0, 5, 0)).toEqual({ ms: 2 * HOUR_MS, hours: 2, to: "part" });
    expect(nextChange(series, 2, 5, 0)).toEqual({ ms: 3 * HOUR_MS, hours: 1, to: "full" });
    expect(nextChange(series, 3, 5, 0)).toBeNull();
  });
});

describe("stairPoints", () => {
  const area = (p: Array<[number, number]>) => {
    let sum = 0;
    for (let k = 0; k < p.length; k += 1) {
      const [x1, y1] = p[k]!;
      const [x2, y2] = p[(k + 1) % p.length]!;
      sum += x1 * y2 - x2 * y1;
    }
    return Math.abs(sum) / 2;
  };

  it("encloses exactly the run's hours", () => {
    for (const [i0, i1] of [[5, 9], [5, 29], [5, 53], [24, 72], [30, 48], [0, 24], [7, 100], [0, 8760]] as const) {
      expect(area(stairPoints(i0, i1)), `${i0}-${i1}`).toBe(i1 - i0);
    }
  });

  it("outlines the longest dark spell of Connecting ridge", () => {
    const dark = longestRun(cal.runs.sunDark)!;
    expect(area(stairPoints(dark.i0, dark.i1))).toBe(472);
  });
});

describe("axisTicks", () => {
  const y = Date.UTC(2027, 0, 1);
  it("marks month starts over a year", () => {
    const ticks = axisTicks(y, Date.UTC(2028, 0, 1));
    expect(ticks).toHaveLength(12);
    expect(ticks[0]).toEqual({ position: 0, label: "Jan" });
    expect(ticks[2]!.label).toBe("Mar");
  });

  it("marks every 10 days over 90 days and every 5 over 30", () => {
    expect(axisTicks(y, y + 90 * 86_400_000).map((t) => t.label).slice(0, 3)).toEqual(["Jan 1", "Jan 11", "Jan 21"]);
    expect(axisTicks(y, y + 30 * 86_400_000)).toHaveLength(6);
  });
});

describe("rhythm, compass and azimuth range", () => {
  it("finds the four dark spells of Connecting ridge, one about every lunar day", () => {
    const r = rhythm(cal.runs.sunDark)!;
    expect(r.count).toBe(4);
    expect(r.minHours / 24).toBeCloseTo(19.0, 1);
    expect(r.maxHours / 24).toBeCloseTo(19.7, 1);
    expect(r.everyDays).toBeGreaterThan(29);
    expect(r.everyDays).toBeLessThan(30);
  });

  it("finds Earth's passes about every 27 days", () => {
    expect(rhythm(cal.runs.earthIn)!.everyDays).toBeCloseTo(27.2, 0);
  });

  it("has no rhythm for one run or none", () => {
    expect(rhythm([])).toBeNull();
    expect(rhythm(runsOf((i) => i < 5, 10, 0))).toBeNull();
  });

  it("names compass points and bounds a narrow azimuth range", () => {
    expect([compassWord(0), compassWord(134.8), compassWord(359), compassWord(-90)]).toEqual(["N", "SE", "N", "W"]);
    expect(azimuthRange([130, 145, 138], 3)).toEqual({ min: 130, max: 145 });
    expect(azimuthRange([10, 200], 2)).toBeNull();
  });
});
