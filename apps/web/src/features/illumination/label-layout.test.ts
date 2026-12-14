import { describe, expect, it } from "vitest";

import {
  boxAt,
  candidatesAround,
  gridCandidates,
  labelSize,
  layoutLabels,
  nearestOnBox,
  overlaps,
  segmentHitsBox,
  squareAt,
  textWidth,
  type Box,
  type LabelSpec,
} from "./label-layout";

const bounds: Box = { x0: 0, y0: 0, x1: 400, y1: 200 };

const spec = (id: string, prio: number, cands: LabelSpec["cands"], text = "Hello world"): LabelSpec => ({
  id,
  prio,
  lines: [{ text, kind: "mono" }],
  cands,
});

describe("text size", () => {
  it("mono is 0.6 em per character, rounded up", () => {
    expect(textWidth("abcde", "mono")).toBe(36); // 5 * 12 * 0.6
    expect(textWidth("a", "strong")).toBe(9); // ceil(14 * 0.58)
  });
  it("a label is as wide as its widest line and as tall as all its lines", () => {
    const s: LabelSpec = {
      id: "x",
      prio: 0,
      lines: [
        { text: "ab", kind: "strong" },
        { text: "abcdefgh", kind: "mono" },
      ],
      cands: [],
    };
    const { w, h } = labelSize(s);
    expect(w).toBe(textWidth("abcdefgh", "mono"));
    expect(h).toBe(18 + 16);
  });
  it("padding grows the box on every side", () => {
    const plain = labelSize(spec("a", 0, []));
    const padded = labelSize({ ...spec("a", 0, []), pad: 6 });
    expect(padded.w).toBe(plain.w + 12);
    expect(padded.h).toBe(plain.h + 12);
  });
});

describe("boxAt", () => {
  it("respects the anchor", () => {
    const s = spec("a", 0, []);
    const { w } = labelSize(s);
    expect(boxAt(s, { x: 100, y: 50, anchor: "start" }).x0).toBe(100);
    expect(boxAt(s, { x: 100, y: 50, anchor: "end" }).x1).toBe(100);
    const mid = boxAt(s, { x: 100, y: 50, anchor: "middle" });
    expect((mid.x0 + mid.x1) / 2).toBe(100);
    expect(mid.x1 - mid.x0).toBe(w);
  });
});

describe("layoutLabels", () => {
  it("takes the first candidate that is free", () => {
    const { placed } = layoutLabels([spec("a", 0, [{ x: 10, y: 30, anchor: "start" }, { x: 10, y: 100, anchor: "start" }])], [], bounds);
    expect(placed[0]!.cand.y).toBe(30);
  });
  it("skips a candidate that touches an obstacle", () => {
    const obstacle: Box = { x0: 0, y0: 0, x1: 400, y1: 60 };
    const { placed } = layoutLabels(
      [spec("a", 0, [{ x: 10, y: 30, anchor: "start" }, { x: 10, y: 120, anchor: "start" }])],
      [obstacle],
      bounds,
    );
    expect(placed[0]!.cand.y).toBe(120);
  });
  it("never lets two labels overlap, whatever order they are given", () => {
    const same = [{ x: 10, y: 30, anchor: "start" as const }, { x: 10, y: 60, anchor: "start" as const }, { x: 10, y: 90, anchor: "start" as const }];
    const { placed } = layoutLabels([spec("a", 2, same), spec("b", 1, same), spec("c", 0, same)], [], bounds);
    expect(placed).toHaveLength(3);
    for (let i = 0; i < placed.length; i += 1)
      for (let j = i + 1; j < placed.length; j += 1) expect(overlaps(placed[i]!.box, placed[j]!.box)).toBe(false);
    // priority 0 got the first spot
    expect(placed.find((p) => p.spec.id === "c")!.cand.y).toBe(30);
  });
  it("drops a label that has no free spot instead of overprinting", () => {
    const { placed, dropped } = layoutLabels(
      [spec("a", 0, [{ x: 10, y: 30, anchor: "start" }]), spec("b", 1, [{ x: 12, y: 32, anchor: "start" }])],
      [],
      bounds,
    );
    expect(placed.map((p) => p.spec.id)).toEqual(["a"]);
    expect(dropped).toEqual(["b"]);
  });
  it("drops a label that would cross the plot edge", () => {
    const { placed, dropped } = layoutLabels([spec("a", 0, [{ x: 380, y: 30, anchor: "start" }, { x: -5, y: 30, anchor: "start" }, { x: 10, y: 300, anchor: "start" }])], [], bounds);
    expect(placed).toHaveLength(0);
    expect(dropped).toEqual(["a"]);
  });
  it("records a baseline for each line", () => {
    const two: LabelSpec = {
      id: "t",
      prio: 0,
      lines: [
        { text: "head", kind: "strong" },
        { text: "sub", kind: "mono" },
      ],
      cands: [{ x: 10, y: 40, anchor: "start" }],
    };
    const { placed } = layoutLabels([two], [], bounds);
    expect(placed[0]!.baselines).toEqual([40, 58]);
  });
});

describe("box helpers", () => {
  it("squareAt and overlaps with a gap", () => {
    const a = squareAt(10, 10, 5);
    expect(a).toEqual({ x0: 5, y0: 5, x1: 15, y1: 15 });
    expect(overlaps(a, squareAt(20, 10, 5))).toBe(false); // touching edges do not overlap
    expect(overlaps(a, squareAt(20, 10, 5), 2)).toBe(true); // but are too close for a gap of 2
  });
  it("nearestOnBox clamps to the box", () => {
    const b: Box = { x0: 10, y0: 10, x1: 20, y1: 20 };
    expect(nearestOnBox(b, 0, 15)).toEqual([10, 15]);
    expect(nearestOnBox(b, 15, 99)).toEqual([15, 20]);
    expect(nearestOnBox(b, 15, 15)).toEqual([15, 15]);
  });
  it("segmentHitsBox finds a line crossing a box, and honours the gap", () => {
    const b: Box = { x0: 10, y0: 10, x1: 20, y1: 20 };
    expect(segmentHitsBox(b, 0, 15, 40, 15)).toBe(true); // straight through
    expect(segmentHitsBox(b, 0, 0, 40, 0)).toBe(false); // well above
    expect(segmentHitsBox(b, 0, 8, 40, 8)).toBe(false); // 2 above: clear with no gap
    expect(segmentHitsBox(b, 0, 8, 40, 8, 3)).toBe(true); // too close with a gap of 3
    expect(segmentHitsBox(b, 12, 12, 12, 12)).toBe(true); // a single point inside
  });
});

describe("candidatesAround", () => {
  it("offers spots nearest first, none closer than the distance, and the first is above the point", () => {
    const s = spec("a", 0, []);
    const { w, h } = labelSize(s);
    const cands = candidatesAround(s, 200, 100, [10, 40]);
    expect(cands).toHaveLength(16);
    const boxes = cands.map((c) => boxAt(s, c));
    // first candidate: centred over the point, 10 px above it
    expect((boxes[0]!.x0 + boxes[0]!.x1) / 2).toBe(200);
    expect(boxes[0]!.y1).toBe(100 - 10);
    expect(boxes[0]!.x1 - boxes[0]!.x0).toBe(w);
    expect(boxes[0]!.y1 - boxes[0]!.y0).toBe(h);
    // the "right" spot starts 10 px to the right of the point
    expect(boxes[3]!.x0).toBe(210);
    // no spot (at the first distance) covers the point itself
    for (const b of boxes.slice(0, 8)) expect(b.x0 <= 200 && b.x1 >= 200 && b.y0 <= 100 && b.y1 >= 100).toBe(false);
  });
});

describe("fallback scan", () => {
  it("takes the free grid spot nearest the point when no listed candidate is free", () => {
    const wall: Box = { x0: 0, y0: 0, x1: 400, y1: 100 }; // the whole top half is taken
    const s: LabelSpec = {
      ...spec("a", 0, [{ x: 10, y: 30, anchor: "start" }]),
      fallback: { region: bounds, toward: [200, 50] },
    };
    const { placed } = layoutLabels([s], [wall], bounds);
    expect(placed).toHaveLength(1);
    expect(overlaps(placed[0]!.box, wall, 2)).toBe(false);
    // nearest free spot to the point is right under the wall, not at the bottom edge
    expect(placed[0]!.box.y0).toBeLessThan(120);
  });
  it("still drops the label when the whole region is taken", () => {
    const s: LabelSpec = { ...spec("a", 0, [{ x: 10, y: 30, anchor: "start" }]), fallback: { region: bounds, toward: [200, 50] } };
    expect(layoutLabels([s], [bounds], bounds).dropped).toEqual(["a"]);
  });
  it("gridCandidates are sorted by distance and stay inside the region", () => {
    const s = spec("a", 0, []);
    const { w, h } = labelSize(s);
    const c = gridCandidates(s, bounds, [200, 100]);
    const first = boxAt(s, c[0]!);
    const last = boxAt(s, c[c.length - 1]!);
    const d = (b: Box) => Math.hypot((b.x0 + b.x1) / 2 - 200, (b.y0 + b.y1) / 2 - 100);
    expect(d(first)).toBeLessThanOrEqual(d(last));
    for (const k of c) {
      const b = boxAt(s, k);
      expect(b.x0 >= bounds.x0 && b.x1 <= bounds.x1 && b.y0 >= bounds.y0 && b.y1 <= bounds.y1).toBe(true);
    }
    expect(w).toBeGreaterThan(0);
    expect(h).toBeGreaterThan(0);
  });
});
