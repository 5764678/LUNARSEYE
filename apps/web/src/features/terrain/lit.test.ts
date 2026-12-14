import { describe, expect, it } from "vitest";

import type { Vec3 } from "@/shared/lib/geo/selenographic";

import { computeLit, LIT, litAt, NO_DATA, SHADOW, type MeshGrid } from "./lit";

/** A unit vector toward the Sun, `elevationDeg` above the horizon at the south pole, toward 0°E (MOON_ME +x). */
const sunToward0E = (elevationDeg: number): Vec3 => {
  const e = (elevationDeg * Math.PI) / 180;
  return [Math.cos(e), 0, -Math.sin(e)];
};

/** A square mesh ±20 km (1 km spacing) with heights from a function of (column, row). */
const mesh = (heightAt: (col: number, row: number) => number | null, n = 41): MeshGrid => ({
  gridSize: n,
  halfExtentM: 20_000,
  heights: Array.from({ length: n * n }, (_, i) => heightAt(i % n, Math.floor(i / n))),
});

describe("computeLit", () => {
  it("lights flat ground when the Sun is well above the horizon, and counts it all", () => {
    const grid = mesh(() => 0);
    const r = computeLit(grid, sunToward0E(10));
    expect(r.share).toBe(1);
    expect(r.litCount).toBe(41 * 41);
  });

  it("leaves flat ground dark when the Sun is below the horizon, except where the ray leaves the square", () => {
    const r = computeLit(mesh(() => 0), sunToward0E(-10));
    const at = (col: number, row: number) => r.mask[row * 41 + col];
    // Ground beyond the +/-20 km edge is unknown, so the top rows (whose ray leaves at once) count as reached.
    expect(at(20, 0)).toBe(LIT);
    for (const row of [6, 20, 40]) expect(at(20, row)).toBe(SHADOW);
    expect(r.share).toBeLessThan(0.1);
  });

  it("puts the ground behind a ridge in shadow and the ground beyond it in light", () => {
    // Map +y is toward 0°E, so the Sun is at the top of the picture. A 5 km ridge across rows 4-5.
    const grid = mesh((_, row) => (row === 4 || row === 5 ? 5000 : 0));
    const r = computeLit(grid, sunToward0E(5));
    const at = (col: number, row: number) => r.mask[row * 41 + col];
    expect(at(20, 0)).toBe(LIT); // beyond the ridge, toward the Sun
    expect(at(20, 4)).toBe(LIT); // the ridge top
    expect(at(20, 12)).toBe(SHADOW); // behind it
    expect(at(20, 38)).toBe(SHADOW);
    expect(r.share).toBeGreaterThan(0.05);
    expect(r.share).toBeLessThan(0.4);
  });

  it("counts holes in the data as no data and keeps them out of the share", () => {
    const grid = mesh((col, row) => (col < 10 ? null : 0));
    const r = computeLit(grid, sunToward0E(10));
    expect(r.mask[5]).toBe(NO_DATA);
    expect(r.validCount).toBe(41 * 41 - 10 * 41);
    expect(r.share).toBe(1);
  });

  it("has no share when there is no data at all", () => {
    expect(computeLit(mesh(() => null, 5), sunToward0E(10)).share).toBeNull();
  });
});

describe("litAt", () => {
  it("reads the nearest mesh point and is null off the square", () => {
    const grid = mesh((_, row) => (row < 20 ? 0 : 0));
    const r = computeLit(grid, sunToward0E(10));
    expect(litAt(r, grid, 0, 0)).toBe(LIT);
    expect(litAt(r, grid, 30_000, 0)).toBeNull();
  });
});
