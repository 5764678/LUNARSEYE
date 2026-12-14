import { describe, expect, it } from "vitest";

import type { TimelineFacts } from "@/shared/lib/answers";
import connectingSummary from "@/shared/lib/fixtures/timeline-connecting-ridge.json";
import malapertSummary from "@/shared/lib/fixtures/timeline-malapert-massif.json";

import { buildCalendar, type CalendarInput } from "./calendar";
import hourly from "./fixtures/connecting-ridge-hourly.json";
import { calendarFacts, fractionWords, percent1, runSpell, shortSpan, thousands } from "./insight";

const NB = " ";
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
const facts = connectingSummary as unknown as TimelineFacts;
const text = (parts: Array<{ text: string }>) => parts.map((p) => p.text).join("");

describe("fractionWords", () => {
  it("uses a familiar word when one is near and none when it is not", () => {
    expect(fractionWords(0.735)).toBe("about three-quarters");
    expect(fractionWords(0.52)).toBe("about half");
    expect(fractionWords(0.6)).toBeNull();
    expect(fractionWords(0)).toBe("none");
    expect(fractionWords(1)).toBe("all");
  });
});

describe("number formats", () => {
  it("formats shares, counts and spans", () => {
    expect(percent1(0.73527)).toBe("73.5");
    expect(thousands(8760)).toBe("8\u00a0760");
    expect(shortSpan(472)).toBe(`19.7${NB}d`);
    expect(shortSpan(30)).toBe(`30${NB}h`);
  });

  it("turns a run into a spell that knows the edge of the period", () => {
    const spell = runSpell({ i0: 0, i1: 10, hours: 10, startMs: 0, endMs: 36_000_000, cutStart: true, cutEnd: false });
    expect(spell).toMatchObject({ durationS: 36_000, cutAtStart: true, cutAtEnd: false });
  });
});

describe("the headline and tiles for Connecting ridge, 2027 (real data)", () => {
  const cal = buildCalendar(real)!;
  const { headline, tiles } = calendarFacts(facts, cal);

  it("says the answer in plain words with the real numbers", () => {
    expect(text(headline)).toBe(
      `At Connecting ridge the Sun is above the skyline about three-quarters of 2027 (73.5${NB}%), with dark spells of up to 19.7${NB}days (15 Apr to 4 May). ` +
        `Earth is in line of sight 54.2${NB}% of the time, never for more than 15.4${NB}days in a row.`,
    );
  });

  it("colours only the numbers, in the hue of the body they are about", () => {
    const tones = headline.filter((p) => p.tone).map((p) => [p.tone, p.text]);
    expect(tones).toEqual([
      ["sun", "about three-quarters"],
      ["sun", `73.5${NB}%`],
      ["sun", `19.7${NB}days`],
      ["earth", `54.2${NB}%`],
      ["earth", `15.4${NB}days`],
    ]);
  });

  it("gives four tiles: Sun, dark spell, Earth, Sun and Earth together", () => {
    expect(tiles.map((t) => [t.id, t.value, t.unit])).toEqual([
      ["sun", "73.5", "%"],
      ["dark", "19.7", "days"],
      ["earth", "54.2", "%"],
      ["both", "43.4", "%"],
    ]);
  });

  it("puts the dates, the flat Moon and the counts in the hints", () => {
    const hint = (id: string) => tiles.find((t) => t.id === id)!.hint.join(" | ");
    expect(hint("sun")).toContain("flat Moon: 57.3");
    expect(hint("sun")).toContain("adds 16.2 points");
    expect(hint("sun")).toContain("6\u00a0441 of 8\u00a0760");
    expect(hint("dark")).toContain("15 Apr 05:00 to 4 May 21:00 UTC");
    expect(hint("dark")).toContain("flat Moon, no terrain: 137.5");
    expect(hint("earth")).toContain("longest in view 15.4");
    expect(hint("earth")).toContain("longest gap 12.7");
    expect(hint("earth")).toContain("14 passes in 2027");
  });

  it("labels Sun-and-Earth-together as arithmetic on the two series", () => {
    const both = tiles.find((t) => t.id === "both")!;
    expect(both.source).toBe("both");
    expect(both.hint[0]).toBe("from the two series");
    expect(both.hint[1]).toContain("neither: 15.7");
    expect(both.hint[1]).toContain("12.3");
  });
});

describe("the headline at other sites and edge cases", () => {
  it("names a longer dark spell at Malapert massif from its own data", () => {
    const cal = buildCalendar(real)!;
    const { headline } = calendarFacts(malapertSummary as unknown as TimelineFacts, cal);
    expect(text(headline)).toContain("At Malapert massif the Sun is above the skyline");
    expect(text(headline)).toMatch(/dark spells of up to 2\d\.\d/);
  });

  it("says never, and all, instead of a share", () => {
    const flat = (v: number): CalendarInput => ({
      start_utc: "2027-01-01T00:00:00Z",
      end_utc: "2027-01-31T00:00:00Z",
      step_s: 3600,
      sun: { terrain_visible_fraction: Array(721).fill(v), astronomical_visible_fraction: Array(721).fill(v) },
      earth: { terrain_visible_fraction: Array(721).fill(v), astronomical_visible_fraction: Array(721).fill(v) },
    });
    const none = JSON.parse(JSON.stringify(connectingSummary)) as TimelineFacts;
    for (const body of [none.sun, none.earth]) {
      for (const s of [body.terrain!, body.astronomical]) {
        Object.assign(s, { visible_time_fraction: 0, longest_hidden_s: 2_592_000, longest_visible_s: 0, visible_windows: [] });
      }
    }
    none.start_utc = "2027-01-01T00:00:00Z";
    none.end_utc = "2027-01-31T00:00:00Z";
    expect(text(calendarFacts(none, buildCalendar(flat(0))!).headline)).toBe(
      "At Connecting ridge the Sun is never above the skyline in the first 30 days of 2027. Earth is never in line of sight.",
    );
    const all = JSON.parse(JSON.stringify(none)) as TimelineFacts;
    for (const body of [all.sun, all.earth]) {
      for (const s of [body.terrain!, body.astronomical]) {
        Object.assign(s, { visible_time_fraction: 1, longest_hidden_s: 0, longest_visible_s: 2_592_000 });
      }
    }
    expect(text(calendarFacts(all, buildCalendar(flat(1))!).headline)).toBe(
      "At Connecting ridge the Sun is above the skyline for the first 30 days of 2027, and it never goes dark. Earth is always in line of sight.",
    );
  });
});
