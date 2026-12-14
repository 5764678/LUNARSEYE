/**
 * Small, pure helpers for the Terrain context kit: plain words for a slope, round axis ends for
 * the three strips, and "steeper than 16 of the other 26" counts. Tested in kit.test.ts.
 */

const TIE = 1e-9;

/** A slope in degrees as metres of rise per 100 m of ground: 5.45° is 9.5 m. */
export const risePer100m = (slopeDeg: number): number => Math.tan((slopeDeg * Math.PI) / 180) * 100;

/** How many of the other sites have a smaller number than `value` (this site is not counted). */
export const othersBelow = (value: number, all: readonly number[]): number => all.filter((v) => v < value - TIE).length;

/** How many sites lie beyond an axis end (they are drawn hollow on it). */
export const beyondAxis = (all: readonly number[], max: number): number => all.filter((v) => v > max).length;

/** The smallest round slope axis (degrees) that holds `valueDeg`: 10, 15, 20, 30 or 45. */
export function slopeAxisMax(valueDeg: number): number {
  return [10, 15, 20, 30, 45].find((m) => valueDeg <= m) ?? 90;
}

/** A symmetric height axis in metres (±2, 4, 6 or 8 km …) that holds every value. */
export function heightAxisM(values: readonly number[]): number {
  const widest = values.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return Math.max(2, Math.ceil(widest / 2000) * 2) * 1000;
}

/** The smallest round bumpiness axis (metres) that holds `value`: 0.5, 1, 2 or 5. */
export function roughnessAxisM(value: number): number {
  return [0.5, 1, 2, 5].find((m) => value <= m) ?? Math.ceil(value);
}
