import { describe, expect, it } from "vitest";

import {
  boxesOverlap,
  placeLabels,
  segmentHitsBox,
  segmentPinDistance,
  segmentsCross,
  type Box,
  type LabelItem,
  type Pin,
} from "./labels";

const BOUNDS: Box = { x0: 0, y0: 0, x1: 600, y1: 400 };

/** A tight cluster like the centre of the south pole, plus a few spread pins. */
const PINS: Pin[] = [
  { id: "a", x: 300, y: 200, r: 7 },
  { id: "b", x: 312, y: 206, r: 7 },
  { id: "c", x: 292, y: 212, r: 7 },
  { id: "d", x: 306, y: 188, r: 7 },
  { id: "e", x: 380, y: 130, r: 7 },
  { id: "f", x: 210, y: 300, r: 7 },
  { id: "g", x: 450, y: 320, r: 7 },
];
const itemFor = (p: Pin, w = 120, h = 36): LabelItem => ({ id: p.id!, ax: p.x, ay: p.y, w, h });

describe("geometry helpers", () => {
  it("detects overlapping boxes and ignores touching ones", () => {
    expect(boxesOverlap({ x0: 0, y0: 0, x1: 10, y1: 10 }, { x0: 5, y0: 5, x1: 15, y1: 15 })).toBe(true);
    expect(boxesOverlap({ x0: 0, y0: 0, x1: 10, y1: 10 }, { x0: 10, y0: 0, x1: 20, y1: 10 })).toBe(false);
  });
  it("detects crossing segments, not shared end points", () => {
    expect(segmentsCross([0, 0, 10, 10], [0, 10, 10, 0])).toBe(true);
    expect(segmentsCross([0, 0, 10, 10], [10, 10, 20, 0])).toBe(false);
    expect(segmentsCross([0, 0, 10, 0], [0, 5, 10, 5])).toBe(false);
  });
  it("tells when a segment goes through a box", () => {
    const box: Box = { x0: 10, y0: 10, x1: 20, y1: 20 };
    expect(segmentHitsBox(0, 15, 30, 15, box)).toBe(true);
    expect(segmentHitsBox(0, 5, 30, 5, box)).toBe(false);
    expect(segmentHitsBox(0, 15, 9, 15, box)).toBe(false);
  });
  it("measures the distance from a pin to a segment", () => {
    expect(segmentPinDistance(0, 0, 10, 0, { x: 5, y: 3, r: 1 })).toBe(3);
    expect(segmentPinDistance(0, 0, 10, 0, { x: 13, y: 4, r: 1 })).toBe(5);
  });
});

describe("placeLabels", () => {
  it("places every flag inside the bounds with no overlap, a 6 px gap, clear of every pin", () => {
    const items = [PINS[0]!, PINS[4]!, PINS[5]!, PINS[6]!].map((p) => itemFor(p));
    const placed = placeLabels(items, { pins: PINS, bounds: BOUNDS });
    expect(placed.every((p) => !p.failed)).toBe(true);
    for (const p of placed) {
      expect(p.box.x0).toBeGreaterThanOrEqual(BOUNDS.x0);
      expect(p.box.y0).toBeGreaterThanOrEqual(BOUNDS.y0);
      expect(p.box.x1).toBeLessThanOrEqual(BOUNDS.x1);
      expect(p.box.y1).toBeLessThanOrEqual(BOUNDS.y1);
      expect(p.gap).toBe(6);
      for (const pin of PINS) {
        const near = Math.hypot(
          pin.x - Math.min(Math.max(pin.x, p.box.x0), p.box.x1),
          pin.y - Math.min(Math.max(pin.y, p.box.y0), p.box.y1),
        );
        if (pin.id === p.id) expect(near).toBeGreaterThanOrEqual(2);
        else expect(near).toBeGreaterThanOrEqual(pin.r + 6);
      }
    }
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++) {
        const grown = { x0: placed[i]!.box.x0 - 6, y0: placed[i]!.box.y0 - 6, x1: placed[i]!.box.x1 + 6, y1: placed[i]!.box.y1 + 6 };
        expect(boxesOverlap(grown, placed[j]!.box)).toBe(false);
      }
  });

  it("draws leaders that never cross each other or pass through another flag", () => {
    const items = PINS.map((p) => itemFor(p, 100, 30));
    const placed = placeLabels(items, { pins: PINS, bounds: { x0: 0, y0: 0, x1: 800, y1: 600 } });
    const leaders = placed.map((p, i) => [items[i]!.ax, items[i]!.ay, p.nx, p.ny] as const);
    for (let i = 0; i < placed.length; i++) {
      if (placed[i]!.failed) continue;
      for (let j = 0; j < placed.length; j++) {
        if (i === j || placed[j]!.failed) continue;
        if (j > i) expect(segmentsCross(leaders[i]!, leaders[j]!)).toBe(false);
        expect(segmentHitsBox(...leaders[i]!, placed[j]!.box)).toBe(false);
      }
    }
  });

  it("keeps out of fixed boxes and their gap", () => {
    const hud: Box = { x0: 0, y0: 0, x1: 360, y1: 140 };
    const pin: Pin = { id: "p", x: 200, y: 160, r: 7 };
    const [placed] = placeLabels([itemFor(pin, 140, 40)], { pins: [pin], fixed: [hud], bounds: BOUNDS });
    expect(placed!.failed).toBe(false);
    expect(boxesOverlap({ x0: placed!.box.x0 - 6, y0: placed!.box.y0 - 6, x1: placed!.box.x1 + 6, y1: placed!.box.y1 + 6 }, hud)).toBe(false);
  });

  it("marks a flag that cannot fit as failed, and never overlaps anything to place it", () => {
    const pin: Pin = { id: "p", x: 50, y: 50, r: 7 };
    const tiny: Box = { x0: 0, y0: 0, x1: 100, y1: 100 };
    const [placed] = placeLabels([itemFor(pin, 400, 40)], { pins: [pin], bounds: tiny });
    expect(placed!.failed).toBe(true);
    expect(placed!.gap).toBe(-1);
  });

  it("places a must-show flag under looser rules when the full ones leave no room, never over another flag", () => {
    // A pin boxed in by a ring of other pins: no spot keeps the 6 px gap, but the flag must be shown.
    const centre: Pin = { id: "sel", x: 300, y: 200, r: 7 };
    const ring: Pin[] = Array.from({ length: 16 }, (_, i) => ({
      id: `r${i}`,
      x: 300 + Math.cos((i / 16) * 2 * Math.PI) * 60,
      y: 200 + Math.sin((i / 16) * 2 * Math.PI) * 60,
      r: 40,
    }));
    const pins = [centre, ...ring];
    const bounds: Box = { x0: 150, y0: 100, x1: 450, y1: 300 };
    const loose = placeLabels([{ ...itemFor(centre, 80, 30), must: true }], { pins, bounds });
    expect(loose[0]!.failed).toBe(false);
    const strict = placeLabels([itemFor(centre, 80, 30)], { pins, bounds });
    expect(strict[0]!.failed).toBe(true);
    // Two must-show flags still do not overlap each other.
    const second: Pin = { id: "sel2", x: 310, y: 205, r: 7 };
    const two = placeLabels([{ ...itemFor(centre, 80, 30), must: true }, { ...itemFor(second, 80, 30), must: true }], {
      pins: [...pins, second],
      bounds: { x0: 0, y0: 0, x1: 600, y1: 400 },
    });
    expect(boxesOverlap(two[0]!.box, two[1]!.box)).toBe(false);
  });

  it("is deterministic and keeps the order of the items", () => {
    const items = [PINS[0]!, PINS[5]!].map((p) => itemFor(p));
    const a = placeLabels(items, { pins: PINS, bounds: BOUNDS });
    const b = placeLabels(items, { pins: PINS, bounds: BOUNDS });
    expect(a).toEqual(b);
    expect(a.map((p) => p.id)).toEqual(["a", "f"]);
  });

  it("gives the first (most important) flag the nearest spot", () => {
    const pin: Pin = { id: "p", x: 300, y: 200, r: 7 };
    const [placed] = placeLabels([itemFor(pin, 100, 30)], { pins: [pin], bounds: BOUNDS });
    const centreDistance = Math.hypot((placed!.box.x0 + placed!.box.x1) / 2 - 300, (placed!.box.y0 + placed!.box.y1) / 2 - 200);
    expect(centreDistance).toBeLessThan(90);
  });
});
