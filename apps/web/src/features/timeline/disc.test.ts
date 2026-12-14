import { describe, expect, it } from "vitest";

import { discCentre, discSpan, findSpot, maskElevation, type Box } from "./disc";

describe("maskElevation", () => {
  const az = [0, 90, 180, 270];
  const el = [0, 1, 2, 3];
  it("interpolates between samples", () => {
    expect(maskElevation(az, el, 45)).toBeCloseTo(0.5, 9);
    expect(maskElevation(az, el, 180)).toBe(2);
  });
  it("wraps past north in both directions", () => {
    expect(maskElevation(az, el, 315)).toBeCloseTo(1.5, 9);
    expect(maskElevation(az, el, 360 + 45)).toBeCloseTo(0.5, 9);
    expect(maskElevation(az, el, -45)).toBeCloseTo(1.5, 9);
  });
  it("is 0 for an empty mask", () => {
    expect(maskElevation([], [], 10)).toBe(0);
  });
});

describe("discSpan and discCentre", () => {
  const sun = { elevationDeg: 1.4, radiusDeg: 0.27, skylineDeg: 0.6 };
  const earth = { elevationDeg: -0.3, radiusDeg: 1.0, skylineDeg: 0.4 };

  it("never goes below the floor", () => {
    expect(discSpan([], 4)).toBe(4);
    expect(discSpan([sun], 4)).toBeGreaterThanOrEqual(4);
  });

  it("is one height that holds every body and its skyline", () => {
    const span = discSpan([sun, earth], 4);
    for (const b of [sun, earth]) {
      const c = discCentre(b, span);
      expect(c - span / 2).toBeLessThanOrEqual(b.elevationDeg - b.radiusDeg + 1e-9);
      expect(c + span / 2).toBeGreaterThanOrEqual(b.elevationDeg + b.radiusDeg - 1e-9);
      expect(c - span / 2).toBeLessThanOrEqual((b.skylineDeg ?? 0) + 1e-9);
      expect(c + span / 2).toBeGreaterThanOrEqual((b.skylineDeg ?? 0) - 1e-9);
    }
  });

  it("grows for a body far below the skyline", () => {
    const deep = { elevationDeg: -10, radiusDeg: 0.27, skylineDeg: 0.4 };
    expect(discSpan([deep], 4)).toBeGreaterThan(discSpan([sun], 4));
  });
});

describe("findSpot", () => {
  const overlap = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

  it("takes the wanted place when it is free", () => {
    const box = findSpot([], 148, 40, 14, 50, 50, 30);
    expect(box).toEqual({ x0: 50, y0: 50, x1: 90, y1: 64 });
  });

  it("steps off a box already taken", () => {
    const taken: Box[] = [{ x0: 40, y0: 40, x1: 100, y1: 70 }];
    const box = findSpot(taken, 148, 40, 14, 50, 50, 60)!;
    expect(box).not.toBeNull();
    expect(overlap(box, taken[0]!)).toBe(false);
  });

  it("stays inside the picture", () => {
    const box = findSpot([], 148, 40, 14, 140, 140, 60)!;
    expect(box.x1).toBeLessThanOrEqual(144);
    expect(box.y1).toBeLessThanOrEqual(144);
  });

  it("keeps off the disc", () => {
    const disc = { cx: 70, cy: 60, r: 20 };
    const box = findSpot([], 148, 30, 12, 60, 55, 80, disc)!;
    const nx = Math.max(box.x0, Math.min(disc.cx, box.x1));
    const ny = Math.max(box.y0, Math.min(disc.cy, box.y1));
    expect(Math.hypot(nx - disc.cx, ny - disc.cy)).toBeGreaterThanOrEqual(disc.r);
  });

  it("gives null when nothing fits within reach", () => {
    expect(findSpot([{ x0: 0, y0: 0, x1: 148, y1: 148 }], 148, 40, 14, 50, 50, 30)).toBeNull();
  });
});
