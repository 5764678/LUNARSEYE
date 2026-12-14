import { describe, expect, it } from "vitest";

import type { SiteComparison } from "@/shared/api/client";

import {
  compareAnswer,
  dataAnswer,
  dayHour,
  describeSeconds,
  formatSpellRange,
  hiddenSpells,
  illuminationAnswer,
  longestSpell,
  overviewAnswer,
  periodInfo,
  sortSites,
  visibleSpells,
  type TimelineFacts,
} from "./answers";
import datasets from "@/features/data/fixtures/datasets.json";

import compareTrio from "./fixtures/compare-demo-trio.json";
import connecting from "./fixtures/timeline-connecting-ridge.json";
import malapert from "./fixtures/timeline-malapert-massif.json";
import peak from "./fixtures/timeline-peak-near-shackleton.json";
import rim from "./fixtures/timeline-shackleton-rim.json";

// Real responses from the live service, 2027, hourly (see fixtures/*.json).
const timelines = { connecting, malapert, peak, rim } as unknown as Record<string, TimelineFacts>;
const NB = " ";

describe("hidden spells found in the windows", () => {
  it("match the service's own longest hidden stretch for every real body and horizon", () => {
    for (const [name, t] of Object.entries(timelines)) {
      for (const [bodyName, body] of [["sun", t.sun], ["earth", t.earth]] as const) {
        for (const [horizon, summary] of [["terrain", body.terrain], ["flat", body.astronomical]] as const) {
          if (summary === null) continue;
          const label = `${name} ${bodyName} ${horizon}`;
          const spell = longestSpell(hiddenSpells(summary.visible_windows, t.start_utc, t.end_utc));
          const found = spell?.durationS ?? 0;
          // Same length to the second, and the cut-off flag agrees with the service.
          expect(Math.abs(found - summary.longest_hidden_s), label).toBeLessThan(1);
          if (spell) expect(spell.cutAtStart || spell.cutAtEnd, label).toBe(summary.longest_hidden_censored);
        }
      }
    }
  });

  it("finds the Connecting ridge dark spell: 472 h, 15 Apr 05:00 to 4 May 21:00 UTC", () => {
    const sun = connecting.sun.terrain;
    const spell = longestSpell(hiddenSpells(sun.visible_windows, connecting.start_utc, connecting.end_utc))!;
    expect(spell.durationS / 3600).toBe(472);
    expect(formatSpellRange(spell, periodInfo(connecting.start_utc, connecting.end_utc))).toBe(
      "15 Apr 05:00 to 4 May 21:00 UTC",
    );
  });

  it("treats a gap before the first window and after the last as cut off", () => {
    const windows = [
      { start_utc: "2027-01-02T00:00:00Z", end_utc: "2027-01-03T00:00:00Z", duration_s: 86400, censored_start: false, censored_end: false },
    ];
    const spells = hiddenSpells(windows, "2027-01-01T00:00:00Z", "2027-01-05T00:00:00Z");
    expect(spells.map((s) => [s.durationS / 3600, s.cutAtStart, s.cutAtEnd])).toEqual([
      [24, true, false],
      [48, false, true],
    ]);
  });

  it("is the whole period, cut off both ways, when there are no windows", () => {
    const spells = hiddenSpells([], "2027-01-01T00:00:00Z", "2027-01-11T00:00:00Z");
    expect(spells).toHaveLength(1);
    expect(spells[0]).toMatchObject({ durationS: 10 * 86400, cutAtStart: true, cutAtEnd: true });
  });

  it("lists visible windows as spells and keeps the censored flags", () => {
    const spells = visibleSpells(connecting.sun.terrain.visible_windows, connecting.start_utc, connecting.end_utc);
    expect(spells).toHaveLength(13);
    expect(spells[0]!.cutAtStart).toBe(true);
    expect(spells.at(-1)!.cutAtEnd).toBe(true);
  });
});

describe("formatting", () => {
  it("rounds the total hours first, so it never says 24 h", () => {
    expect(dayHour(95.99999997)).toBe(`4${NB}d 0${NB}h`);
    expect(dayHour(479.9999998)).toBe(`20${NB}d 0${NB}h`);
    expect(dayHour(27)).toBe(`1${NB}d 3${NB}h`);
    expect(dayHour(23)).toBe(`23${NB}h`);
    expect(dayHour(0)).toBe(`0${NB}h`);
  });

  it("describes a duration in days from two days up, else in hours", () => {
    expect(describeSeconds(1699200)).toBe(`19.7${NB}days`);
    expect(describeSeconds(46 * 3600)).toBe(`46${NB}hours`);
    expect(describeSeconds(2 * 86400)).toBe(`2.0${NB}days`);
  });

  it("names the period from the window, never a fixed year", () => {
    expect(periodInfo("2027-01-01T00:00:00Z", "2028-01-01T00:00:00Z")).toMatchObject({
      of: "of 2027",
      in: "in 2027",
      all: "all of 2027",
      endName: "the end of 2027",
    });
    expect(periodInfo("2027-01-01T00:00:00Z", "2027-04-01T00:00:00Z")).toMatchObject({
      of: "of the first 90 days of 2027",
      endName: "the end of the period",
    });
    expect(periodInfo("2027-03-05T00:00:00Z", "2027-04-04T00:00:00Z").of).toBe("of the 30 days from 5 Mar 2027");
  });

  it("names the edge of the period for a cut-off spell", () => {
    const period = periodInfo("2027-01-01T00:00:00Z", "2028-01-01T00:00:00Z");
    const end = { startMs: Date.UTC(2027, 6, 30, 12), endMs: Date.UTC(2028, 0, 1), durationS: 1, cutAtStart: false, cutAtEnd: true };
    expect(formatSpellRange(end, period)).toBe("30 Jul 12:00 UTC to the end of 2027");
    const start = { startMs: Date.UTC(2027, 0, 1), endMs: Date.UTC(2027, 0, 31, 13), durationS: 1, cutAtStart: true, cutAtEnd: false };
    expect(formatSpellRange(start, period)).toBe("the start of 2027 to 31 Jan 13:00 UTC");
  });
});

describe("overview answer (real Connecting ridge, 2027)", () => {
  const answer = overviewAnswer(timelines.connecting!);

  it("leads with the sunlit share and says how it compares with a flat horizon", () => {
    expect(answer.headline).toBe(`Connecting ridge is in sunlight 73.5${NB}% of 2027.`);
    expect(answer.detail).toBe(
      `That is 16.2${NB}percentage points more than a flat horizon would give (57.3${NB}%). ` +
        `The longest dark spell lasts 19.7${NB}days, 15 Apr 05:00 to 4 May 21:00 UTC.`,
    );
  });

  it("gives three keynote stats, each tied to its evidence", () => {
    expect(answer.stats.map((s) => [s.label, s.value, s.unit, s.source])).toEqual([
      ["Sunlit time", "73.5", "%", "sun"],
      ["Longest dark spell", "19.7", "days", "sun"],
      ["Earth in view", "54.2", "%", "earth"],
    ]);
    expect(answer.stats[1]!.hint).toEqual(["15 Apr 05:00 to 4 May 21:00 UTC", `flat horizon 137.5${NB}days`]);
    expect(answer.stats[2]!.hint).toEqual([`longest gap without Earth: 12.7${NB}days`]);
  });

  it("says fewer when the skyline costs sunlight (Malapert massif)", () => {
    const a = overviewAnswer(timelines.malapert!);
    expect(a.headline).toBe(`Malapert massif is in sunlight 46.4${NB}% of 2027.`);
    expect(a.detail).toContain(`4.6${NB}percentage points less than a flat horizon would give (51.0${NB}%)`);
    expect(a.detail).toContain("3 May 05:00 to 30 May 18:00 UTC");
  });

  it("says Earth is never in view when it is not (Shackleton rim)", () => {
    const a = overviewAnswer(timelines.rim!);
    expect(a.stats[2]).toMatchObject({ value: "0.0", unit: "%", hint: ["Earth is never in view in 2027"] });
  });

  it("follows the 90-day window instead of saying 2027", () => {
    const t = { ...timelines.connecting!, end_utc: "2027-04-01T00:00:00Z" } as TimelineFacts;
    expect(overviewAnswer(t).headline).toContain("of the first 90 days of 2027");
  });

  it("handles a Sun that never sets, a Sun that never rises and a missing skyline", () => {
    const base = timelines.connecting!;
    const summary = (visible: number, hidden: number) => ({
      ...base.sun.astronomical,
      visible_time_fraction: visible,
      longest_hidden_s: hidden,
      longest_hidden_censored: false,
      visible_windows: [],
    });
    const always = overviewAnswer({ ...base, sun: { terrain: summary(1, 0), astronomical: summary(1, 0) } });
    expect(always.headline).toBe("The Sun never sets at Connecting ridge in 2027.");
    expect(always.stats[1]).toMatchObject({ value: "none", unit: undefined });
    const never = overviewAnswer({ ...base, sun: { terrain: summary(0, 365 * 86400), astronomical: summary(0, 365 * 86400) } });
    expect(never.headline).toBe("The Sun never clears the skyline at Connecting ridge in 2027.");
    const flat = overviewAnswer({ ...base, sun: { terrain: null, astronomical: base.sun.astronomical } });
    expect(flat.detail).toContain("terrain skyline is not available");
    expect(flat.stats[0]!.hint).toContain("flat horizon only");
  });

  it("marks a share that may be higher or lower as at most", () => {
    const base = timelines.connecting!;
    const t = { ...base, sun: { ...base.sun, terrain: { ...base.sun.terrain!, any_truncated: true } } } as TimelineFacts;
    expect(overviewAnswer(t).headline).toBe(`Connecting ridge is in sunlight at most 73.5${NB}% of 2027.`);
  });
});

describe("illumination answer (real data)", () => {
  it("counts the stretches and dates the three longest", () => {
    const a = illuminationAnswer(timelines.connecting!);
    expect(a.headline).toBe("At Connecting ridge the Sun is up in 13 stretches in 2027, and Earth is in view in 14 stretches.");
    expect(a.stats.map((s) => [s.label, s.value, s.unit])).toEqual([
      ["Longest dark spell", "19.7", "days"],
      ["Longest sunny stretch", "≥ 154.5", "days"],
      ["Longest Earth outage", "12.7", "days"],
    ]);
    expect(a.stats[1]!.hint[0]).toBe("30 Jul 12:00 UTC to the end of 2027");
    expect(a.stats[2]!.hint[0]).toBe("24 Jan 10:00 to 6 Feb 02:00 UTC");
  });

  it("says Earth is never in view, and that the outage is the whole period (Shackleton rim)", () => {
    const a = illuminationAnswer(timelines.rim!);
    expect(a.headline).toBe("At Shackleton rim the Sun is up in 11 stretches in 2027, and Earth is never in view.");
    expect(a.stats[2]).toMatchObject({ value: "≥ 365.0", hint: ["all of 2027"] });
  });
});

describe("compare answer (real demo trio, default mission)", () => {
  const answer = compareAnswer(compareTrio as unknown as SiteComparison);

  it("names the best fit, its score and its lead", () => {
    expect(answer.headline).toBe("Peak near Shackleton is the best fit for this mission.");
    expect(answer.detail).toBe(`It scores 71.3${NB}out of 100, a clear lead over Connecting ridge (58.2).`);
  });

  it("reads the recommended site's own shares", () => {
    expect(answer.stats.map((s) => [s.label, s.value, s.unit, s.source])).toEqual([
      ["Mission fit", "71.3", "/ 100", "mission"],
      ["Sunlit time", "88.3", "%", "sun"],
      ["Earth in view", "60.6", "%", "earth"],
    ]);
  });

  it("says plainly when no site qualifies and keeps the service's own sentence", () => {
    const none = {
      ...compareTrio,
      summary: { recommendation: { ...compareTrio.summary.recommendation, site_id: null, name: null, headline: "Every site breaks a limit; the nearest miss is X." } },
    } as unknown as SiteComparison;
    const a = compareAnswer(none);
    expect(a.headline).toBe("No site fits this mission.");
    expect(a.detail).toBe("Every site breaks a limit; the nearest miss is X.");
    expect(a.stats).toEqual([]);
  });
});

describe("data answer (real registry)", () => {
  it("states the takeaway and counts the fingerprints from the registry", () => {
    const a = dataAnswer(datasets.datasets);
    expect(a.headline).toBe("4 NASA datasets feed these numbers. None is a raw measurement.");
    expect(a.detail).toBe(
      "8 of 9 files have a SHA-256 fingerprint. 1 dataset is read from the source in small pieces and never stored whole, so it has no fingerprint.",
    );
    expect(a.stats.map((s) => [s.value, s.unit])).toEqual([
      ["4", undefined],
      ["8", "of 9"],
      ["87.9", "MB"],
    ]);
  });

  it("counts a raw measurement when a dataset is one, and drops NASA when a provider is not", () => {
    const [first, ...rest] = datasets.datasets;
    const a = dataAnswer([{ ...first!, evidence_kind: "observation" }, { ...rest[0]!, provider: "ESA" }]);
    expect(a.headline).toBe("2 datasets feed these numbers. 1 is a raw measurement.");
  });

  it("speaks in the singular for one dataset and says what is not on the server", () => {
    const [first] = datasets.datasets;
    const a = dataAnswer([{ ...first!, local: { ...first!.local, status: "missing", bytes_on_disk: 0 } }]);
    expect(a.headline).toBe("1 NASA dataset feeds these numbers. It is not a raw measurement.");
    expect(a.detail).toContain("1 is not on our server yet.");
    expect(a.stats[2]).toMatchObject({ value: "0.0", unit: "MB" });
  });
});

describe("site ranking", () => {
  const sites = [
    { id: "a", name: "Zeta" },
    { id: "b", name: "alpha" },
    { id: "c", name: "Mid" },
    { id: "d", name: "Late" },
  ];
  const shares = new Map([
    ["a", { sunlit: 0.9, earth: 0.1 }],
    ["b", { sunlit: 0.5, earth: 0.1 }],
    ["c", { sunlit: 0.5, earth: 0.7 }],
  ]);

  it("sorts by name without regard to case", () => {
    expect(sortSites(sites, shares, "name").map((s) => s.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("sorts highest first, ties by name, sites without a value last", () => {
    expect(sortSites(sites, shares, "sunlit").map((s) => s.id)).toEqual(["a", "b", "c", "d"]);
    expect(sortSites(sites, shares, "earth").map((s) => s.id)).toEqual(["c", "b", "a", "d"]);
  });
});
