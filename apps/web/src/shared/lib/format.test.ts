import { describe, expect, it } from "vitest";

import { bound, deg, duration, NBSP, pct, quantity, splitDecimalPoint, tightenUnits, withUnit } from "./format";

describe("number and unit", () => {
  it("joins them with a non-breaking space, never a plain one", () => {
    expect(pct(0.735)).toBe(`73.5${NBSP}%`);
    expect(duration(19.7 * 86_400)).toBe(`19.7${NBSP}d`);
    expect(duration(5 * 3_600)).toBe(`5.0${NBSP}h`);
    expect(withUnit(20, "m")).toBe(`20${NBSP}m`);
  });

  it("keeps the degree sign attached", () => {
    expect(withUnit("5.45", "°")).toBe("5.45°");
    expect(quantity(5.449, 2, "°")).toBe("5.45°");
    expect(deg(-0.85)).toBe("−0.85°");
  });

  it("never leaves a breakable space between a digit and a unit", () => {
    const samples = [pct(1), pct(0.0425, 2), duration(86_400 * 30), duration(7200, true), quantity(1739.5, 0, "m")!];
    for (const text of samples) expect(text).not.toMatch(/\d [%°dhm]/);
  });

  it("keeps a bound sign with its number and 'none' for a zero run", () => {
    expect(duration(3 * 86_400, true)).toBe(`≥${NBSP}3.0${NBSP}d`);
    expect(bound("≤", pct(0.5))).toBe(`≤${NBSP}50.0${NBSP}%`);
    expect(duration(0)).toBe("none");
  });

  it("uses the true minus sign for negatives", () => {
    expect(deg(-12.345, 1)).toBe("−12.3°");
    expect(deg(3, 0)).toBe("3°");
  });

  it("passes a missing value through as null", () => {
    expect(quantity(null, 1, "m")).toBeNull();
    expect(quantity(undefined, 1, "m")).toBeNull();
  });
});

describe("splitDecimalPoint", () => {
  it("splits plain decimals so the point can be tucked", () => {
    expect(splitDecimalPoint("73.5")).toEqual(["73", "5"]);
    expect(splitDecimalPoint("0.38")).toEqual(["0", "38"]);
  });

  it("leaves anything else alone", () => {
    expect(splitDecimalPoint("144")).toEqual(["144", null]);
    expect(splitDecimalPoint("−0.85")).toEqual(["−0.85", null]);
    expect(splitDecimalPoint("≥ 3.0")).toEqual(["≥ 3.0", null]);
    expect(splitDecimalPoint("")).toEqual(["", null]);
  });
});

describe("tightenUnits", () => {
  it("glues a number to its unit in sentences from the API", () => {
    expect(tightenUnits("sunlit 88.3 % of the time, longest darkness 5.7 d, roughness 0.52 m."))
      .toBe(`sunlit 88.3${NBSP}% of the time, longest darkness 5.7${NBSP}d, roughness 0.52${NBSP}m.`);
    expect(tightenUnits("the DEM is 20 m/pixel, 125 km wide, 5.45 ° steep")).toBe(
      `the DEM is 20${NBSP}m/pixel, 125${NBSP}km wide, 5.45${NBSP}° steep`,
    );
  });

  it("leaves words that only start with a unit letter alone", () => {
    const text = "3 measures, 5 days, 2 hours and 4 months";
    expect(tightenUnits(text)).toBe(text);
  });

  it("is idempotent", () => {
    const once = tightenUnits("2 m above 3 %");
    expect(tightenUnits(once)).toBe(once);
  });
});
