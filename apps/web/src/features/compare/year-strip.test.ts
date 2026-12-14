import { describe, expect, it } from "vitest";

import { buildCalendar, type CalendarInput } from "@/features/timeline/calendar";
import hourly from "@/features/timeline/fixtures/connecting-ridge-hourly.json";
import { NBSP } from "@/shared/lib/format";

import { describeSpell, levelOf, levelRuns, stripFacts } from "./year-strip";

// Real hourly series for Connecting ridge, 2027 (the Timeline page's fixture).
const digits = (s: string) => Array.from(s, (c) => Number(c) / 9);
const real: CalendarInput = {
  start_utc: hourly.start_utc,
  end_utc: hourly.end_utc,
  step_s: hourly.step_s,
  sun: { terrain_visible_fraction: digits(hourly.sun), astronomical_visible_fraction: digits(hourly.sunFlat) },
  earth: { terrain_visible_fraction: digits(hourly.earth), astronomical_visible_fraction: digits(hourly.earth) },
};
const cal = buildCalendar(real)!;

describe("levelOf", () => {
  it("is 0 for a day with no hour in view and 4 for more than 18 hours", () => {
    expect([0, 1, 6, 7, 12, 13, 18, 19, 24].map(levelOf)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe("levelRuns", () => {
  it("merges neighbouring days of the same level and leaves the dark days out", () => {
    expect(levelRuns([24, 24, 24, 0, 0, 5, 6, 12, 0, 20])).toEqual([
      { from: 0, to: 3, level: 4 },
      { from: 5, to: 7, level: 1 },
      { from: 7, to: 8, level: 2 },
      { from: 9, to: 10, level: 4 },
    ]);
    expect(levelRuns([])).toEqual([]);
    expect(levelRuns([0, 0, 0])).toEqual([]);
  });

  it("covers every lit day of a real year exactly once", () => {
    const runs = levelRuns(cal.sunDayHours);
    const covered = runs.reduce((sum, r) => sum + (r.to - r.from), 0);
    expect(covered).toBe(cal.sunDayHours.filter((h) => h > 0).length);
    for (let i = 1; i < runs.length; i += 1) expect(runs[i]!.from).toBeGreaterThanOrEqual(runs[i - 1]!.to);
  });
});

describe("describeSpell", () => {
  it("names the first and last day of a stretch and its length", () => {
    const run = { i0: 24 * 100 + 5, i1: 24 * 105 + 8, hours: 24 * 5 + 3, startMs: Date.UTC(2027, 3, 11, 5), endMs: Date.UTC(2027, 3, 16, 8), cutStart: false, cutEnd: false };
    expect(describeSpell(run)).toMatchObject({ length: `5.1${NBSP}d`, dates: "11 Apr → 16 Apr" });
  });

  it("marks a stretch cut off by the window as a lower bound", () => {
    const run = { i0: 0, i1: 48, hours: 48, startMs: Date.UTC(2027, 0, 1), endMs: Date.UTC(2027, 0, 3), cutStart: true, cutEnd: false };
    expect(describeSpell(run)).toMatchObject({ length: `≥${NBSP}2.0${NBSP}d`, dates: "start of window → 2 Jan" });
  });
});

describe("stripFacts for Connecting ridge, 2027", () => {
  const facts = stripFacts(cal);

  it("covers the 365 days", () => {
    expect(facts.days).toBe(365);
  });

  it("finds the longest dark spell and Earth gap the compare table also shows (19.7 d and 12.7 d)", () => {
    expect(facts.darkest!.length).toBe(`19.7${NBSP}d`);
    expect(facts.earthGap!.length).toBe(`12.7${NBSP}d`);
    expect(facts.darkest!.dates).toMatch(/^\d{1,2} [A-Z][a-z]{2} → \d{1,2} [A-Z][a-z]{2}$/);
  });
});
