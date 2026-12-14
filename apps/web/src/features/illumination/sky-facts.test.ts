import { describe, expect, it } from "vitest";

import { periodInfo } from "@/shared/lib/answers";

import { compass16, compass8, numSegs, plainText, shortDate, signedDeg, skyHeadline, skySubline, type SkyFacts } from "./sky-facts";

const NB = " ";

// What the service gave for Connecting ridge, 2027: the sentences must come out of these numbers alone.
const connecting: SkyFacts = {
  site: "Connecting ridge",
  period: periodInfo("2027-01-01T00:00:00Z", "2028-01-01T00:00:00Z"),
  sunMaxEl: 2.0485,
  sunMaxAtMs: Date.UTC(2027, 9, 26),
  sunShare: 0.7352739726,
  sunShareFlat: 0.5730593607,
  sunShareIsBound: false,
  dark: { durationS: 472 * 3600, censored: false, span: `15${NB}Apr → 4${NB}May` },
  skylineBelowLevel: 0.774,
  earthShare: 0.5417808,
  earthAzMin: 129.76,
  earthAzMax: 145.13,
  earthAzWraps: false,
  earthElMin: -7.5351,
  earthElMax: 6.2267,
  outage: { durationS: 12.7 * 86400, censored: false, span: null },
};

describe("the headline", () => {
  it("says how high the Sun gets and how long the skyline hides it", () => {
    expect(plainText(skyHeadline(connecting))).toBe(
      `From Connecting ridge the Sun hugs the horizon: it never climbs above 2.05° and the skyline hides it for up to 19.7${NB}days in a row (15${NB}Apr → 4${NB}May).`,
    );
  });
  it("puts the data hue on the numbers only", () => {
    const segs = skyHeadline(connecting);
    expect(segs.filter((s) => s.tone === "sun").map((s) => s.text)).toEqual(["2.05°"]);
    expect(segs.filter((s) => s.tone === "ground").map((s) => s.text)).toEqual(["19.7"]);
  });
  it("says 'at least' for a spell cut off at the edge of the period", () => {
    const text = plainText(skyHeadline({ ...connecting, dark: { durationS: 154.5 * 86400, censored: true, span: null } }));
    expect(text).toContain(`at least 154.5${NB}days in a row`);
    expect(text).not.toContain("up to");
  });
  it("copes with a Sun that is never fully hidden, and one that never clears the skyline", () => {
    expect(plainText(skyHeadline({ ...connecting, dark: null }))).toContain("the skyline never hides all of it");
    expect(plainText(skyHeadline({ ...connecting, sunShare: 0 }))).toBe("From Connecting ridge the Sun never clears the skyline.");
  });
  it("does not say 'hugs the horizon' for a Sun that climbs high", () => {
    expect(plainText(skyHeadline({ ...connecting, sunMaxEl: 25 }))).toContain("climbs no higher than 25.00°");
  });
  it("writes a negative height with a minus sign", () => {
    expect(plainText(skyHeadline({ ...connecting, sunMaxEl: -0.31 }))).toContain("−0.31°");
  });
});

describe("the supporting sentences", () => {
  it("compares with a flat horizon and places the Earth", () => {
    const text = plainText(skySubline(connecting));
    expect(text).toBe(
      `The Sun is above the skyline 73.5${NB}% of 2027, against 57.3${NB}% for a flat horizon. The skyline is below the level horizon in 77${NB}% of directions. ` +
        `The Earth is in view 54.2${NB}%, low in the south-east (az 130° to 145°), from 7.5° below to 6.2° above the level horizon; its longest outage is 12.7${NB}days.`,
    );
  });
  it("marks a share that may be too low because skyline rays left the map", () => {
    expect(plainText(skySubline({ ...connecting, sunShareIsBound: true }))).toContain(`above the skyline at most 73.5${NB}% of 2027`);
  });
  it("leaves out the compass direction when the Earth crosses north", () => {
    expect(plainText(skySubline({ ...connecting, earthAzWraps: true }))).not.toContain("low in the");
  });
  it("says so when the Earth is never in view", () => {
    expect(plainText(skySubline({ ...connecting, earthShare: 0 }))).toMatch(/The Earth is never in view\.$/);
  });
});

describe("small helpers", () => {
  it("numSegs splits the number from its unit", () => {
    expect(numSegs(`19.7${NB}days`, "ground")).toEqual([{ text: "19.7", tone: "ground" }, { text: `${NB}days` }]);
    expect(numSegs("2.05°", "sun")).toEqual([{ text: "2.05°", tone: "sun" }]);
  });
  it("compass names", () => {
    expect(compass8(140)).toBe("south-east");
    expect(compass8(359)).toBe("north");
    expect(compass16(17)).toBe("NNE");
    expect(compass16(306)).toBe("NW");
  });
  it("signed degrees always carry a sign", () => {
    expect(signedDeg(1.29, 2)).toBe("+1.29°");
    expect(signedDeg(-3.3646, 2)).toBe("−3.36°");
    expect(signedDeg(0, 0)).toBe("+0°");
  });
  it("shortDate is a UTC day and month", () => {
    expect(shortDate(Date.UTC(2027, 3, 15, 23))).toBe(`15${NB}Apr`);
  });
});
