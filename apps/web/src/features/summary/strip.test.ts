import { describe, expect, it } from "vitest";

import { axisFraction, layoutStrip } from "./strip";

const opts = { selectedId: "me", min: 0, max: 100, width: 100, radius: 4 } as const;

describe("dot strip layout", () => {
  it("puts each value at its place on the axis and the selected dot on the baseline", () => {
    const layout = layoutStrip(
      [{ id: "a", value: 10 }, { id: "me", value: 50 }, { id: "b", value: 90 }],
      50,
      opts,
    );
    const byId = new Map(layout.dots.map((d) => [d.id, d]));
    expect(byId.get("a")!.x).toBe(10);
    expect(byId.get("me")!.x).toBe(50);
    expect(byId.get("me")!.selected).toBe(true);
    expect(byId.get("me")!.level).toBe(0);
    expect(layout.medianX).toBe(50);
    expect(layout.levels).toBe(1);
  });

  it("stacks dots that would touch, so none hides another", () => {
    const layout = layoutStrip(
      [{ id: "me", value: 50 }, { id: "a", value: 50.5 }, { id: "b", value: 51 }, { id: "c", value: 80 }],
      null,
      opts,
    );
    const levels = layout.dots.map((d) => d.level);
    expect(new Set(levels.slice(0, 3)).size).toBe(3); // me, a, b each on its own level
    expect(layout.dots.find((d) => d.id === "c")!.level).toBe(0);
    for (const a of layout.dots) {
      for (const b of layout.dots) {
        if (a !== b && a.level === b.level) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(9);
      }
    }
    expect(layout.medianX).toBeNull();
  });

  it("draws a value beyond the axis on its end and marks it hollow", () => {
    const layout = layoutStrip([{ id: "me", value: 5 }, { id: "far", value: 250 }], null, opts);
    const far = layout.dots.find((d) => d.id === "far")!;
    expect(far.x).toBe(100);
    expect(far.beyond).toBe(true);
    expect(layout.dots.find((d) => d.id === "me")!.beyond).toBe(false);
  });

  it("supports a log axis for lengths of time", () => {
    expect(axisFraction(10, 10, 1000, "log")).toBeCloseTo(0, 6);
    expect(axisFraction(100, 10, 1000, "log")).toBeCloseTo(0.5, 6);
    expect(axisFraction(1000, 10, 1000, "log")).toBeCloseTo(1, 6);
    expect(axisFraction(1, 10, 1000, "log")).toBe(0); // below the axis start sits on it
  });
});
