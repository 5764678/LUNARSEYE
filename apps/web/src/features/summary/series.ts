/**
 * Counting hours. Everything here is recounted from the hourly series the timeline response
 * already carries (the Sun's and the Earth's visible fraction at each sample); nothing is
 * estimated. Pure (no React, no fetch); tested in series.test.ts against the real 2027 series for
 * Connecting ridge.
 *
 * The service's own summaries count the samples that start an interval: a year of hourly samples
 * has 8,761 points (1 Jan 00:00 to 1 Jan of the next year), but only the first 8,760 start an hour.
 * `periodSamples` finds that count, so a share recounted here matches the service's to the digit.
 */

/** How many leading samples start an interval: those before the end of the period. */
export function periodSamples(epochsMs: readonly number[], endMs: number): number {
  let n = 0;
  while (n < epochsMs.length && epochsMs[n]! < endMs) n += 1;
  return n;
}

/** 1 for each of the first `n` samples where any of the disc is up, else 0. */
export function visibleFlags(fraction: ArrayLike<number>, n: number): Uint8Array {
  const flags = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) flags[i] = fraction[i]! > 0 ? 1 : 0;
  return flags;
}

/**
 * 1 for each of the first `n` samples where Earth is in view. The service counts a sample as in
 * view when the line of sight is clear (which includes one sliver of an hour in 2027 where the
 * disc fraction is 0), so that is used when the response has it; else any disc fraction above 0.
 */
export function earthFlags(
  lineOfSight: ReadonlyArray<string> | null | undefined,
  fraction: ArrayLike<number>,
  n: number,
): Uint8Array {
  if (!lineOfSight || lineOfSight.length < n) return visibleFlags(fraction, n);
  const flags = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) flags[i] = lineOfSight[i] === "clear" ? 1 : 0;
  return flags;
}

export interface Together {
  n: number;
  both: number;
  sunOnly: number;
  earthOnly: number;
  neither: number;
}

/** How many hours have both bodies up, only the Sun, only the Earth, or neither. */
export function together(sun: Uint8Array, earth: Uint8Array): Together {
  const n = Math.min(sun.length, earth.length);
  const out: Together = { n, both: 0, sunOnly: 0, earthOnly: 0, neither: 0 };
  for (let i = 0; i < n; i += 1) {
    if (sun[i]) {
      if (earth[i]) out.both += 1;
      else out.sunOnly += 1;
    } else if (earth[i]) out.earthOnly += 1;
    else out.neither += 1;
  }
  return out;
}

/**
 * Percentages of a whole, rounded to `digits` decimals so that they add up to exactly 100
 * (largest remainder: the parts that lost the most in rounding get the spare units). Printing
 * three independently rounded shares can total 100.1, which reads like an error.
 */
export function shares100(parts: readonly number[], digits = 1): number[] {
  const total = parts.reduce((a, b) => a + b, 0);
  if (total <= 0) return parts.map(() => 0);
  const unit = 10 ** digits;
  const exact = parts.map((p) => (p / total) * 100 * unit);
  const floors = exact.map(Math.floor);
  let spare = 100 * unit - floors.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, rest: x - floors[i]! })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (spare <= 0) break;
    floors[i]! += 1;
    spare -= 1;
  }
  return floors.map((f) => f / unit);
}

/** The share of each column's hours with the body up, for a barcode `columns` wide. */
export function columnShares(flags: Uint8Array, columns: number): number[] {
  const n = flags.length;
  const up = new Array<number>(columns).fill(0);
  const all = new Array<number>(columns).fill(0);
  for (let i = 0; i < n; i += 1) {
    const c = Math.min(columns - 1, Math.floor((i * columns) / n));
    all[c]! += 1;
    up[c]! += flags[i]!;
  }
  return up.map((u, c) => (all[c]! > 0 ? u / all[c]! : 0));
}

/** Position of a time along a period, 0 to 1 (clamped). */
export function along(ms: number, startMs: number, endMs: number): number {
  return Math.min(1, Math.max(0, (ms - startMs) / (endMs - startMs)));
}

/** A share of hours split into fully lit, partly lit and dark, from the service's two numbers. */
export function litSplit(fullyVisible: number, visible: number): { full: number; partly: number; dark: number } {
  const full = Math.min(Math.max(fullyVisible, 0), 1);
  const any = Math.min(Math.max(visible, full), 1);
  return { full, partly: any - full, dark: 1 - any };
}
