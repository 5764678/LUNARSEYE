/**
 * The Sun and Earth calendar: counts, runs and shapes worked out in the browser from the
 * hourly series the timeline response already carries. Pure functions (no React, no fetch), so
 * they are tested with real data (`calendar.test.ts`). Nothing here is typed in by hand.
 *
 * One cell is one hour: cell `i` stands for [start + i h, start + (i + 1) h). A "run" is a
 * stretch of cells for which a test holds; a run that starts at the first cell or ends at the
 * last one is cut off by the window, so its true length is longer (`cutStart` / `cutEnd`).
 */

import { clamp, DAY_MS, HOUR_MS } from "@/shared/lib/time/time";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface Run {
  /** First cell, and the cell after the last one. */
  i0: number;
  i1: number;
  hours: number;
  startMs: number;
  endMs: number;
  cutStart: boolean;
  cutEnd: boolean;
}

/** Runs of consecutive cells for which `on(i)` is true, in order. */
export function runsOf(on: (i: number) => boolean, cells: number, startMs: number): Run[] {
  const runs: Run[] = [];
  let i = 0;
  while (i < cells) {
    if (!on(i)) {
      i += 1;
      continue;
    }
    const i0 = i;
    while (i < cells && on(i)) i += 1;
    runs.push({
      i0,
      i1: i,
      hours: i - i0,
      startMs: startMs + i0 * HOUR_MS,
      endMs: startMs + i * HOUR_MS,
      cutStart: i0 === 0,
      cutEnd: i === cells,
    });
  }
  return runs;
}

/** The longest run; the earliest when two are equally long. Null for none. */
export function longestRun(runs: readonly Run[]): Run | null {
  let best: Run | null = null;
  for (const run of runs) if (best === null || run.hours > best.hours) best = run;
  return best;
}

/** The first run that starts after `ms` and began inside the window (not cut at the start). */
export function nextStart(runs: readonly Run[], ms: number): Run | null {
  return runs.find((run) => run.startMs > ms && !run.cutStart) ?? null;
}

/** The run that holds the instant `ms`, or null. */
export function runAt(runs: readonly Run[], ms: number): Run | null {
  return runs.find((run) => run.startMs <= ms && ms < run.endMs) ?? null;
}

/** The slice of a timeline response the calendar reads. A full `SiteTimeline` fits. */
export interface CalendarInput {
  start_utc: string;
  end_utc: string;
  step_s: number;
  sun: SeriesInput;
  earth: SeriesInput;
}
interface SeriesInput {
  terrain_visible_fraction: readonly number[] | null;
  astronomical_visible_fraction: readonly number[];
  line_of_sight?: readonly string[] | null;
}

export interface Calendar {
  startMs: number;
  endMs: number;
  days: number;
  cells: number;
  /** The Sun and Earth series use the terrain skyline (false: only the flat horizon was computed). */
  sunHasTerrain: boolean;
  earthHasTerrain: boolean;
  /** Visible share of the disc, 0…1, one value per hour: terrain horizon where computed. */
  sun: readonly number[];
  sunFlat: readonly number[];
  earth: readonly number[];
  /** Why the Earth is out of view, per hour, when the response says. */
  earthLos: readonly string[] | null;
  /** Hours lit (disc visible at all) per day. */
  sunDayHours: number[];
  earthDayHours: number[];
  runs: {
    sunLit: Run[];
    sunDark: Run[];
    sunFlatDark: Run[];
    earthIn: Run[];
    earthOut: Run[];
    both: Run[];
    neither: Run[];
  };
  /** Hours counted, out of `cells`. */
  hours: { sun: number; sunFlat: number; earth: number; both: number; neither: number };
  /** Hours Earth is out of view, by reason (null when the response has no reason). */
  los: { belowHorizon: number; blocked: number } | null;
}

const lit = (v: number | undefined) => (v ?? 0) > 0;

function perDay(series: readonly number[], days: number): number[] {
  const out = new Array<number>(days).fill(0);
  for (let d = 0; d < days; d += 1) for (let h = 0; h < 24; h += 1) if (lit(series[d * 24 + h])) out[d] += 1;
  return out;
}

/** Null when the response is not hourly or has no whole day of samples. */
export function buildCalendar(t: CalendarInput): Calendar | null {
  const startMs = Date.parse(t.start_utc);
  const endMs = Date.parse(t.end_utc);
  if (t.step_s !== 3600 || !(endMs > startMs)) return null;
  const sun = t.sun.terrain_visible_fraction ?? t.sun.astronomical_visible_fraction;
  const earth = t.earth.terrain_visible_fraction ?? t.earth.astronomical_visible_fraction;
  const wanted = Math.round((endMs - startMs) / HOUR_MS);
  const days = Math.floor(Math.min(wanted, sun.length, earth.length) / 24);
  if (days < 1) return null;
  const cells = days * 24;
  const flat = t.sun.astronomical_visible_fraction;
  const los = t.earth.line_of_sight ?? null;

  const sunOn = (i: number) => lit(sun[i]);
  const earthOn = (i: number) => lit(earth[i]);
  let sunH = 0;
  let flatH = 0;
  let earthH = 0;
  let bothH = 0;
  let neitherH = 0;
  let below = 0;
  let blocked = 0;
  for (let i = 0; i < cells; i += 1) {
    const s = sunOn(i);
    const e = earthOn(i);
    if (s) sunH += 1;
    if (lit(flat[i])) flatH += 1;
    if (e) earthH += 1;
    if (s && e) bothH += 1;
    if (!s && !e) neitherH += 1;
    if (!e && los) {
      if (los[i] === "terrain_obstructed") blocked += 1;
      else if (los[i] === "below_geometric_horizon") below += 1;
    }
  }
  return {
    startMs,
    endMs: startMs + cells * HOUR_MS,
    days,
    cells,
    sunHasTerrain: t.sun.terrain_visible_fraction !== null,
    earthHasTerrain: t.earth.terrain_visible_fraction !== null,
    sun,
    sunFlat: flat,
    earth,
    earthLos: los,
    sunDayHours: perDay(sun, days),
    earthDayHours: perDay(earth, days),
    runs: {
      sunLit: runsOf(sunOn, cells, startMs),
      sunDark: runsOf((i) => !sunOn(i), cells, startMs),
      sunFlatDark: runsOf((i) => !lit(flat[i]), cells, startMs),
      earthIn: runsOf(earthOn, cells, startMs),
      earthOut: runsOf((i) => !earthOn(i), cells, startMs),
      both: runsOf((i) => sunOn(i) && earthOn(i), cells, startMs),
      neither: runsOf((i) => !sunOn(i) && !earthOn(i), cells, startMs),
    },
    hours: { sun: sunH, sunFlat: flatH, earth: earthH, both: bothH, neither: neitherH },
    los: los ? { belowHorizon: below, blocked } : null,
  };
}

// ── what a body is doing at one hour ───────────────────────────────────────────────────

export type BodyState = "full" | "part" | "hidden";

export const bodyState = (visible: number): BodyState => (visible >= 0.999 ? "full" : visible > 0 ? "part" : "hidden");

/** The first hour after `i` in which the state differs, or null when it never changes. */
export function nextChange(
  series: readonly number[],
  i: number,
  cells: number,
  startMs: number,
): { ms: number; hours: number; to: BodyState } | null {
  const now = bodyState(series[i] ?? 0);
  for (let j = i + 1; j < cells; j += 1) {
    const state = bodyState(series[j] ?? 0);
    if (state !== now) return { ms: startMs + j * HOUR_MS, hours: j - i, to: state };
  }
  return null;
}

// ── the outline of a run on the day-by-hour grid ───────────────────────────────────────

/**
 * The step-shaped outline of a run on the grid (x in days, y in hours, 0 at the top), as the
 * corners of a closed polygon. Its area is the run's length in hours (tested).
 */
export function stairPoints(i0: number, i1: number): Array<[number, number]> {
  const d0 = Math.floor(i0 / 24);
  const h0 = i0 % 24;
  const d1 = Math.floor(i1 / 24);
  const h1 = i1 % 24;
  let points: Array<[number, number]>;
  if (d1 === d0) {
    points = [[d0, h0], [d0, h1], [d0 + 1, h1], [d0 + 1, h0]];
  } else {
    points = [[d0, h0], [d0, 24], [d1, 24]];
    if (h1 > 0) points.push([d1, h1], [d1 + 1, h1], [d1 + 1, 0]);
    else points.push([d1, 0]);
    points.push([d0 + 1, 0], [d0 + 1, h0]);
  }
  return points.filter((p, k) => k === 0 || p[0] !== points[k - 1]![0] || p[1] !== points[k - 1]![1]);
}

// ── time axis ──────────────────────────────────────────────────────────────────────────

/** Tick marks along the window: month starts over a long window, day numbers over a short one. */
export function axisTicks(startMs: number, endMs: number): Array<{ position: number; label: string }> {
  const span = endMs - startMs;
  const out: Array<{ position: number; label: string }> = [];
  if (span > 120 * DAY_MS) {
    const d = new Date(startMs);
    for (let m = d.getUTCMonth(), y = d.getUTCFullYear(); ; m += 1) {
      const t = Date.UTC(y, m, 1);
      if (t >= endMs) break;
      if (t >= startMs) out.push({ position: (t - startMs) / span, label: MONTHS[m % 12]! });
    }
    return out;
  }
  const every = span > 45 * DAY_MS ? 10 : 5;
  for (let t = startMs, i = 0; t < endMs; t += DAY_MS, i += 1) {
    if (i % every === 0) {
      const d = new Date(t);
      out.push({ position: (t - startMs) / span, label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` });
    }
  }
  return out;
}

/** The sample index for an instant, kept inside the cells. */
export const cellAt = (cal: Pick<Calendar, "startMs" | "cells">, ms: number) =>
  clamp(Math.floor((ms - cal.startMs) / HOUR_MS), 0, cal.cells - 1);

// ── rhythm and sky position ────────────────────────────────────────────────────────────

/**
 * The repeating pattern in a list of runs: how many of the long ones there are, how long the
 * shortest and longest are, and the median days between their starts. "Long" means at least
 * half the longest run and not cut by the window. Null when fewer than two repeat.
 */
export function rhythm(runs: readonly Run[]): { count: number; minHours: number; maxHours: number; everyDays: number } | null {
  const longest = longestRun(runs);
  if (!longest) return null;
  const long = runs.filter((r) => r.hours >= 0.5 * longest.hours && !r.cutStart && !r.cutEnd);
  if (long.length < 2) return null;
  const gaps = long.slice(1).map((r, k) => (r.startMs - long[k]!.startMs) / DAY_MS).sort((a, b) => a - b);
  const mid = gaps.length >> 1;
  const everyDays = gaps.length % 2 ? gaps[mid]! : (gaps[mid - 1]! + gaps[mid]!) / 2;
  const hours = long.map((r) => r.hours);
  return { count: long.length, minHours: Math.min(...hours), maxHours: Math.max(...hours), everyDays };
}

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

/** The compass word for an azimuth in degrees: `SE`. */
export const compassWord = (azimuthDeg: number) => COMPASS[Math.round((((azimuthDeg % 360) + 360) % 360) / 22.5) % 16]!;

/** The lowest and highest azimuth over the first `cells` samples, or null when the body sweeps
 *  more than half the compass (the range would say little). */
export function azimuthRange(azimuthDeg: readonly number[], cells: number): { min: number; max: number } | null {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < Math.min(cells, azimuthDeg.length); i += 1) {
    const a = ((azimuthDeg[i]! % 360) + 360) % 360;
    if (a < min) min = a;
    if (a > max) max = a;
  }
  return Number.isFinite(min) && max - min <= 180 ? { min, max } : null;
}
