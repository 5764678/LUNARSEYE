import { describe, expect, it } from "vitest";

import { beyondAxis, heightAxisM, othersBelow, risePer100m, roughnessAxisM, slopeAxisMax } from "./kit";

describe("terrain kit helpers", () => {
  it("turns Connecting ridge's 5.45° slope into 9.5 m of rise per 100 m", () => {
    expect(risePer100m(5.454)).toBeCloseTo(9.55, 1);
    expect(risePer100m(0)).toBe(0);
    expect(risePer100m(45)).toBeCloseTo(100, 6);
  });

  it("counts the other sites below a value, never the site itself", () => {
    const all = [1, 2, 3, 3, 9];
    expect(othersBelow(3, all)).toBe(2);
    expect(othersBelow(1, all)).toBe(0);
    expect(othersBelow(9, all)).toBe(4);
    expect(beyondAxis([1, 5, 11, 12], 10)).toBe(2);
  });

  it("picks round axes that hold the numbers", () => {
    expect(slopeAxisMax(7.8)).toBe(10);
    expect(slopeAxisMax(10)).toBe(10);
    expect(slopeAxisMax(12)).toBe(15);
    expect(slopeAxisMax(80)).toBe(90);
    expect(heightAxisM([-3100, 1942, 3900])).toBe(4000);
    expect(heightAxisM([-4100])).toBe(6000);
    expect(heightAxisM([])).toBe(2000);
    expect(roughnessAxisM(0.45)).toBe(0.5);
    expect(roughnessAxisM(0.9)).toBe(1);
    expect(roughnessAxisM(7.2)).toBe(8);
  });
});
