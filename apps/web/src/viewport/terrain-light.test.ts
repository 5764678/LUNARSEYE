import { describe, expect, it } from "vitest";

import { fillLightDirection } from "./terrain-light";

describe("fillLightDirection", () => {
  it("is a unit vector 30 degrees above the horizon", () => {
    const [x, y, z] = fillLightDirection([0.9, 0.02, 0.43]);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 12);
    expect(y).toBeCloseTo(0.5, 12);
  });

  it("sits on the side away from the Sun", () => {
    const [x, , z] = fillLightDirection([1, 0.02, 0]);
    expect(x).toBeLessThan(0);
    expect(z).toBeCloseTo(0, 12);
    const [x2, , z2] = fillLightDirection([0, 0.02, -1]);
    expect(x2).toBeCloseTo(0, 12);
    expect(z2).toBeGreaterThan(0);
  });

  it("copes with a Sun straight overhead", () => {
    const dir = fillLightDirection([0, 1, 0]);
    expect(dir.every(Number.isFinite)).toBe(true);
    expect(Math.hypot(...dir)).toBeCloseTo(1, 12);
  });
});
