import { describe, expect, it } from "vitest";

import { dashedRingGeometry } from "./dashed-ring";

describe("dashedRingGeometry", () => {
  it("has one arc per dash, all between the two radii", () => {
    const g = dashedRingGeometry(0.01, 0.012, 12, 0.5);
    const pos = g.getAttribute("position");
    // A 4-segment ring arc has (4 + 1) * 2 = 10 vertices.
    expect(pos.count).toBe(12 * 10);
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      expect(r).toBeGreaterThanOrEqual(0.01 - 1e-9);
      expect(r).toBeLessThanOrEqual(0.012 + 1e-9);
    }
  });
  it("leaves gaps: the arcs cover only the `fill` share of the circle", () => {
    const g = dashedRingGeometry(0.01, 0.012, 10, 0.5);
    const pos = g.getAttribute("position");
    let gap = false;
    // The direction exactly between the first two arcs (at 0.75 of a step) has no vertex near it.
    const t = (2 * Math.PI) / 10 * 0.75;
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getY(i), pos.getX(i));
      if (Math.abs(a - t) < 0.02) gap = true;
    }
    expect(gap).toBe(false);
  });
});
