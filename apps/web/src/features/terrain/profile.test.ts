import { describe, expect, it } from "vitest";

import { latLonToMap, REFERENCE_RADIUS_M } from "@/shared/lib/terrain/polar";

import { bearingToMapDirection } from "./map-geometry";
import type { MeshGrid } from "./lit";
import { mapPointAlongBearing, rayHeightAt, sunProfile } from "./profile";

/** A mesh ±125 km, 65 x 65 (3.9 km spacing), heights from a function of the map position (m). */
const mesh = (heightAt: (mapX: number, mapY: number) => number): MeshGrid => {
  const n = 65;
  const half = 125_000;
  const spacing = (2 * half) / (n - 1);
  return {
    gridSize: n,
    halfExtentM: half,
    heights: Array.from({ length: n * n }, (_, i) => heightAt(-half + (i % n) * spacing, half - Math.floor(i / n) * spacing)),
  };
};

describe("walking along a bearing", () => {
  it("moves outward for north, toward the pole for south, and agrees with the map direction of the bearing", () => {
    const [x0, y0] = latLonToMap(-85, 30);
    const [xn, yn] = mapPointAlongBearing(-85, 30, 0, 10_000);
    expect(Math.hypot(xn, yn)).toBeGreaterThan(Math.hypot(x0, y0) + 9_900);
    const [xs, ys] = mapPointAlongBearing(-85, 30, 180, 10_000);
    expect(Math.hypot(xs, ys)).toBeLessThan(Math.hypot(x0, y0) - 9_900);
    for (const bearing of [0, 37, 92.66, 200, 315]) {
      const [x1, y1] = mapPointAlongBearing(-89.4632, 222.51, bearing, 10_000);
      const [x00, y00] = latLonToMap(-89.4632, 222.51);
      const [dx, dy] = bearingToMapDirection(222.51, bearing);
      const len = Math.hypot(x1 - x00, y1 - y00);
      expect(((x1 - x00) * dx + (y1 - y00) * dy) / len).toBeGreaterThan(0.9999);
      expect(len).toBeGreaterThan(9_900);
      expect(len).toBeLessThan(10_100);
    }
  });
});

describe("the ray over a curved Moon", () => {
  it("stays at the origin height at zero distance", () => {
    expect(rayHeightAt(REFERENCE_RADIUS_M + 1942, -1.57, 0)).toBeCloseTo(1942, 6);
  });

  it("bends up away from a level line by s^2 / 2R (about 352 m at 35 km)", () => {
    expect(rayHeightAt(REFERENCE_RADIUS_M, 0, 35_000)).toBeCloseTo(35_000 ** 2 / (2 * REFERENCE_RADIUS_M), 0);
  });

  it("matches the 3D reference for the Sun 1.57° below the horizon: about 1,339 m at 35 km from 1,942 m", () => {
    expect(rayHeightAt(REFERENCE_RADIUS_M + 1942.2, -1.5682, 35_000)).toBeCloseTo(1339, -1);
  });
});

describe("sunProfile", () => {
  const site = { latDeg: -89.5, lonDeg: 0 }; // 15 km from the pole, on the 0°E meridian: map (0, 15 km)

  it("finds no blocker over flat ground with the Sun above the horizon", () => {
    const p = sunProfile({ grid: mesh(() => 0), ...site, bearingDeg: 90, sunElevationDeg: 3, observerHeightM: 2, maxM: 50_000 });
    expect(p).not.toBeNull();
    expect(p!.blockedAtM).toBeNull();
    for (const point of p!.points) expect(point.ray).toBeGreaterThan(point.ground);
    expect(p!.originM).toBe(2);
  });

  it("is blocked at the first sample when the Sun is under the horizon and the ground is level", () => {
    const p = sunProfile({ grid: mesh(() => 0), ...site, bearingDeg: 90, sunElevationDeg: -3, observerHeightM: 2, maxM: 50_000 });
    expect(p!.blockedAtM).not.toBeNull();
    expect(p!.blockedAtM!).toBeLessThanOrEqual(2_000); // one sample step (half the 3.9 km spacing)
  });

  it("finds a wall in the ray's way, and the crest above the horizon", () => {
    // Bearing 90 at 0°E runs along map +x. An 800 m wall from x = 30 km.
    const wall = mesh((mapX) => (mapX > 30_000 ? 800 : 0));
    const p = sunProfile({ grid: wall, ...site, bearingDeg: 90, sunElevationDeg: 0.5, observerHeightM: 2, maxM: 50_000 });
    expect(p!.blockedAtM).toBeGreaterThan(20_000);
    expect(p!.blockedAtM).toBeLessThan(36_000);
    expect(p!.blockedGroundM).toBeGreaterThan(0);
    expect(p!.blockedClearanceM).toBeGreaterThanOrEqual(0);
    expect(p!.crestDeg).toBeGreaterThan(0.5);
    expect(p!.crestDeg).toBeLessThan(1.6);
    expect(p!.crestAtM).toBeGreaterThan(20_000);
  });

  it("ends where the mesh ends, and refuses a site that is off the mesh", () => {
    // 15 km out on 0°E, due north (away from the pole) leaves the +/-125 km square after about 110 km.
    const p = sunProfile({ grid: mesh(() => 0), ...site, bearingDeg: 0, sunElevationDeg: 3, observerHeightM: 2, maxM: 120_000 });
    expect(p!.endsAtM).toBeGreaterThan(104_000);
    expect(p!.endsAtM).toBeLessThan(112_000);
    // 5 degrees from the pole is 152 km out: off the square.
    expect(sunProfile({ grid: mesh(() => 0), latDeg: -85, lonDeg: 90, bearingDeg: 0, sunElevationDeg: 3, observerHeightM: 2, maxM: 50_000 })).toBeNull();
  });
});
