import { describe, expect, it } from "vitest";

import { LIT, NO_DATA, SHADOW, type MeshGrid } from "./lit";
import {
  composeRelief,
  contourLevels,
  contourSegments,
  hillshade,
  parseHex,
  rampColor,
  smoothLit,
  type ReliefColors,
} from "./relief";

const mesh = (heightAt: (col: number, row: number) => number | null, n = 9): MeshGrid => ({
  gridSize: n,
  halfExtentM: 4_000, // 1 km spacing
  heights: Array.from({ length: n * n }, (_, i) => heightAt(i % n, Math.floor(i / n))),
});

describe("colour helpers", () => {
  it("reads #rrggbb and #rgb, and shows mid grey for anything else", () => {
    expect(parseHex("#ffd166")).toEqual([255, 209, 102]);
    expect(parseHex("#fa0")).toEqual([255, 170, 0]);
    expect(parseHex("magenta")).toEqual([128, 128, 128]);
  });

  it("walks an evenly spaced ramp and clamps outside 0..1", () => {
    const stops = [[0, 0, 0], [100, 100, 100], [200, 200, 200]] as const;
    expect(rampColor(stops, 0)).toEqual([0, 0, 0]);
    expect(rampColor(stops, 0.5)).toEqual([100, 100, 100]);
    expect(rampColor(stops, 0.75)).toEqual([150, 150, 150]);
    expect(rampColor(stops, 2)).toEqual([200, 200, 200]);
    expect(rampColor(stops, -1)).toEqual([0, 0, 0]);
  });
});

describe("hillshade", () => {
  it("gives flat ground the sine of the light's height", () => {
    const shade = hillshade(mesh(() => 0), 1, 0, 30, 1);
    expect(shade[4 * 9 + 4]).toBeCloseTo(Math.sin((30 * Math.PI) / 180), 5);
  });

  it("is brighter on a slope that faces the light and darker on one that faces away", () => {
    const light = [1, 0] as const; // light shines from +x (the right of the map)
    const facing = hillshade(mesh((col) => -col * 100), light[0], light[1], 30, 1)[4 * 9 + 4]!;
    const away = hillshade(mesh((col) => col * 100), light[0], light[1], 30, 1)[4 * 9 + 4]!;
    const flat = hillshade(mesh(() => 0), light[0], light[1], 30, 1)[4 * 9 + 4]!;
    expect(facing).toBeGreaterThan(flat);
    expect(away).toBeLessThan(flat);
  });

  it("treats +y as up the picture: a slope falling toward the top faces a light from the top", () => {
    // Row 0 is the top (+y). Heights falling toward row 0 face +y.
    const facingUp = hillshade(mesh((_, row) => row * 100), 0, 1, 30, 1)[4 * 9 + 4]!;
    const flat = hillshade(mesh(() => 0), 0, 1, 30, 1)[4 * 9 + 4]!;
    expect(facingUp).toBeGreaterThan(flat);
  });

  it("stays between 0 and 1 and leaves holes at 0", () => {
    const shade = hillshade(mesh((col) => (col === 0 ? null : col * 3000)), 1, 0, 40, 3);
    for (const v of shade) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    expect(shade[0]).toBe(0);
  });
});

describe("smoothLit", () => {
  it("is 1 inside a lit region, 0 inside shadow, and a gradient across the edge", () => {
    const n = 9;
    const mask = new Uint8Array(n * n).map((_, i) => (i % n < 4 ? SHADOW : LIT));
    const f = smoothLit(mask, n);
    expect(f[4 * n + 0]).toBe(0);
    expect(f[4 * n + 8]).toBe(1);
    expect(f[4 * n + 3]).toBeGreaterThan(0);
    expect(f[4 * n + 3]).toBeLessThan(1);
  });

  it("ignores points with no data", () => {
    const n = 3;
    const mask = new Uint8Array(n * n).fill(NO_DATA);
    mask[4] = LIT;
    expect(smoothLit(mask, n)[4]).toBe(1);
  });
});

describe("composeRelief", () => {
  const colors: ReliefColors = {
    ramp: [[20, 20, 20], [200, 200, 200]],
    sun: [255, 209, 102],
    shadow: [3, 5, 8],
    noData: [10, 0, 10],
  };
  const grid = mesh((col) => (col === 0 ? null : col * 100), 3);
  const shade = new Float32Array(9).fill(0.6);

  it("is opaque, paints holes with the no-data colour and lifts higher ground", () => {
    const out = composeRelief({ grid, hMin: 0, hMax: 200, shade, lit: null, colors });
    expect(out).toHaveLength(9 * 4);
    expect([out[0], out[1], out[2], out[3]]).toEqual([10, 0, 10, 255]);
    expect(out[2 * 4]!).toBeGreaterThan(out[1 * 4]!); // column 2 is higher than column 1
  });

  it("adds gold on lit ground and a darker veil in shadow, but nothing while the Sun's reach is unknown", () => {
    const base = composeRelief({ grid, hMin: 0, hMax: 200, shade, lit: null, colors });
    const lit = composeRelief({ grid, hMin: 0, hMax: 200, shade, lit: new Float32Array(9).fill(1), colors });
    const dark = composeRelief({ grid, hMin: 0, hMax: 200, shade, lit: new Float32Array(9).fill(0), colors });
    const i = 4 * 1; // column 1, row 0
    expect(lit[i]! - lit[i + 2]!).toBeGreaterThan(base[i]! - base[i + 2]!); // redder-than-blue: warmer
    expect(dark[i]!).toBeLessThan(base[i]!);
    expect(lit[i]!).toBeGreaterThan(base[i]!);
  });
});

describe("contours", () => {
  it("draws a straight line across a plane that rises to the right, one segment per row", () => {
    const n = 9;
    const grid = mesh((col) => col * 100, n);
    const seg = contourSegments(grid, 250);
    expect(seg.length / 4).toBe(n - 1);
    for (let k = 0; k < seg.length; k += 4) {
      expect(seg[k]).toBeCloseTo(2.5, 5);
      expect(seg[k + 2]).toBeCloseTo(2.5, 5);
    }
  });

  it("skips cells with a missing corner and finds nothing outside the height range", () => {
    expect(contourSegments(mesh(() => null), 0)).toHaveLength(0);
    expect(contourSegments(mesh(() => 50), 500)).toHaveLength(0);
  });

  it("lists round levels inside a range", () => {
    expect(contourLevels(-120, 1200, 500)).toEqual([0, 500, 1000]);
    expect(contourLevels(-5237, 7018, 1000)[0]).toBe(-5000);
  });
});
