import { describe, expect, it } from "vitest";

import type { SiteTimeline } from "@/shared/api/client";
import timeline from "@/shared/lib/fixtures/timeline-connecting-ridge.json";

import { bodyRows, cellText, changeText, shareDelta, spanAxisMax, spanDelta } from "./dumbbell";

const t = timeline as unknown as SiteTimeline;
const periodS = (Date.parse(t.end_utc) - Date.parse(t.start_utc)) / 1000;
const sun = bodyRows("sun", { terrain: t.sun.terrain, flat: t.sun.astronomical }, periodS);
const earth = bodyRows("earth", { terrain: t.earth.terrain, flat: t.earth.astronomical }, periodS);
const row = (rows: typeof sun, id: string) => rows.find((r) => r.id === id)!;

describe("Terrain against Flat Moon rows (real Connecting ridge, 2027)", () => {
  it("shows every number the old table showed, as the service gives it", () => {
    expect(sun.map((r) => [cellText(r, "terrain"), cellText(r, "flat")])).toEqual([
      ["68.5 %", "51.9 %"],
      ["73.5 %", "57.3 %"],
      ["19.7 d", "137.5 d"],
      ["≥ 154.5 d", "≥ 139.8 d"],
    ]);
    expect(earth.map((r) => [cellText(r, "terrain"), cellText(r, "flat")])).toEqual([
      ["49.7 %", "45.2 %"],
      ["54.2 %", "49.8 %"],
      ["12.7 d", "13.8 d"],
      ["15.4 d", "14.2 d"],
    ]);
  });

  it("computes each change from the unrounded numbers", () => {
    expect(changeText(row(sun, "sun-time"))!.text).toBe("+16.2 pts");
    expect(changeText(row(sun, "sun-hidden"))!.text).toBe("−117.9 d");
    expect(changeText(row(earth, "earth-time"))!.text).toBe("+4.4 pts");
    expect(changeText(row(earth, "earth-hidden"))!.text).toBe("−1.2 d");
  });

  it("does not subtract two lower bounds: the longest sunlit run was cut by the year end", () => {
    const run = row(sun, "sun-visible");
    expect(run.terrainCut && run.flatCut).toBe(true);
    expect(changeText(run)).toEqual({ text: "cut by the period end", cut: true });
  });

  it("has no terrain value, and no change, when the skyline is not available", () => {
    const rows = bodyRows("sun", { terrain: null, flat: t.sun.astronomical }, periodS);
    expect(rows[1]!.terrain).toBeNull();
    expect(cellText(rows[1]!, "terrain")).toBe("not computed");
    expect(changeText(rows[1]!)).toBeNull();
  });

  it("ranks only the four numbers the 27-site comparison carries", () => {
    expect(sun.map((r) => r.rankKey)).toEqual([null, "sunlit", "darkS", null]);
    expect(earth.map((r) => r.rankKey)).toEqual([null, "earth", "outageS", null]);
  });

  it("puts shares on 0 to 100 % and lengths on a round axis that holds both numbers", () => {
    expect(row(sun, "sun-time").axisMax).toBe(1);
    expect(row(sun, "sun-hidden").axisMax).toBe(180 * 86_400); // 137.5 d fits 180 d
    expect(row(earth, "earth-hidden").axisMax).toBe(15 * 86_400);
    expect(spanAxisMax(500 * 86_400, 365 * 86_400)).toBe(365 * 86_400);
  });

  it("formats changes with a real minus and units that stay with the number", () => {
    expect(shareDelta(0.5, 0.5)).toBe("0.0 pts");
    expect(shareDelta(0.4, 0.5)).toBe("−10.0 pts");
    expect(spanDelta(5 * 3600, 2 * 3600)).toBe("+3 h");
  });
});
