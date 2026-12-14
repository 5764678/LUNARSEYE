/**
 * The geometry behind the sky panorama: pure functions over the arrays the timeline response
 * already carries (azimuth, elevation, visible fraction, the 1440-point skyline). No React, no
 * fetch, no typed-in results: every number the chart prints comes from these.
 *
 * Azimuth runs clockwise from north, 0 to 360. The Sun's azimuth FALLS with time (it laps the
 * horizon every ~29.5 days), so a pass is cut wherever the azimuth wraps from ~0 to ~360.
 */
import type { HorizonSummary } from "@/shared/api/client";
import { DAY_MS, HOUR_MS } from "@/shared/lib/time/time";

export { DAY_MS, HOUR_MS };

export const wrapAz = (az: number): number => ((az % 360) + 360) % 360;

/** The shortest signed turn from azimuth `a` to azimuth `b`, in -180..180. */
export const azDiff = (a: number, b: number): number => ((((b - a) % 360) + 540) % 360) - 180;

/** Samples [a, b], both included. */
export interface Run {
  a: number;
  b: number;
}

/** Maximal runs of consecutive samples in [from, to] where `test` holds. */
export function runsWhere(from: number, to: number, test: (i: number) => boolean): Run[] {
  const out: Run[] = [];
  let start = -1;
  for (let i = from; i <= to; i += 1) {
    const on = test(i);
    if (on && start < 0) start = i;
    if (start >= 0 && (!on || i === to)) {
      out.push({ a: start, b: on ? i : i - 1 });
      start = -1;
    }
  }
  return out;
}

/** The runs of a body's track between two azimuth wraps: one run per lap of the horizon. */
export function splitPasses(az: readonly number[], from: number, to: number): Run[] {
  const out: Run[] = [];
  let start = from;
  for (let i = from + 1; i <= to; i += 1) {
    if (Math.abs(az[i]! - az[i - 1]!) > 180) {
      out.push({ a: start, b: i - 1 });
      start = i;
    }
  }
  if (to >= from) out.push({ a: start, b: to });
  return out;
}

/** A polyline piece of a track: all samples of one class (`k`), with no azimuth wrap inside. */
export interface Piece {
  k: number;
  idx: number[];
}

/**
 * Cut a track into polyline pieces at every azimuth wrap and at every change of `classOf`.
 * At a change of class the two pieces share the boundary sample, so the lines join.
 */
export function pieces(az: readonly number[], from: number, to: number, classOf?: (i: number) => number): Piece[] {
  const out: Piece[] = [];
  let cur: Piece | null = null;
  for (let i = from; i <= to; i += 1) {
    const k = classOf ? classOf(i) : 0;
    if (cur && Math.abs(az[i]! - az[i - 1]!) > 180) {
      out.push(cur);
      cur = null;
    }
    if (cur && k !== cur.k) {
      out.push(cur);
      cur = { k, idx: [i - 1] };
    }
    if (!cur) cur = { k, idx: [] };
    cur.idx.push(i);
  }
  if (cur) out.push(cur);
  return out;
}

// ── skyline ────────────────────────────────────────────────────────────────────────────

/** The skyline's elevation at an azimuth: linear between the mask samples, wrapping at 360°. */
export function skylineAt(el: readonly number[], az: number): number {
  const n = el.length;
  const f = wrapAz(az) / (360 / n);
  const i0 = Math.floor(f) % n;
  const t = f - Math.floor(f);
  return el[i0]! * (1 - t) + el[(i0 + 1) % n]! * t;
}

export interface SkylineStats {
  high: { az: number; el: number };
  low: { az: number; el: number };
  /** The share of compass directions in which the skyline is below the level horizon (0° elevation). */
  belowLevelShare: number;
}

export function skylineStats(el: readonly number[]): SkylineStats {
  const n = el.length;
  const step = 360 / n;
  let hi = 0;
  let lo = 0;
  let below = 0;
  for (let i = 0; i < n; i += 1) {
    if (el[i]! > el[hi]!) hi = i;
    if (el[i]! < el[lo]!) lo = i;
    if (el[i]! < 0) below += 1;
  }
  return { high: { az: hi * step, el: el[hi]! }, low: { az: lo * step, el: el[lo]! }, belowLevelShare: below / n };
}

// ── tracks ─────────────────────────────────────────────────────────────────────────────

export function extremes(values: readonly number[], from: number, to: number): { max: number; maxAt: number; min: number; minAt: number } {
  let max = from;
  let min = from;
  for (let i = from; i <= to; i += 1) {
    if (values[i]! > values[max]!) max = i;
    if (values[i]! < values[min]! ) min = i;
  }
  return { max: values[max]!, maxAt: max, min: values[min]!, minAt: min };
}

/** Degrees of azimuth gained per day (negative: the azimuth falls, the body moves right to left on the chart). */
export function azimuthRatePerDay(az: readonly number[], from: number, to: number, stepMs: number): number {
  let total = 0;
  for (let i = from + 1; i <= to; i += 1) total += azDiff(az[i - 1]!, az[i]!);
  const days = ((to - from) * stepMs) / DAY_MS;
  return days > 0 ? total / days : 0;
}

/** The compass range a track covers. `wraps` is true when it crosses north (then min/max are not a tight range). */
export function azimuthRange(az: readonly number[], from: number, to: number): { min: number; max: number; wraps: boolean } {
  let min = 360;
  let max = 0;
  for (let i = from; i <= to; i += 1) {
    if (az[i]! < min) min = az[i]!;
    if (az[i]! > max) max = az[i]!;
  }
  return { min, max, wraps: max - min > 180 };
}

/** Sample index nearest a time, kept inside the series. */
export function indexAt(epochMs: number, startMs: number, stepMs: number, n: number): number {
  return Math.min(n - 1, Math.max(0, Math.round((epochMs - startMs) / stepMs)));
}

/**
 * The 30 days drawn bold: they start two whole UTC days before the cursor (so the labels hold
 * still for a day at a time while the cursor plays), and slide back if they would run past the end.
 */
export function trailRange(
  cursor: number,
  epochs: readonly number[],
  stepMs: number,
  days = 30,
  leadDays = 2,
): Run {
  const n = epochs.length;
  const span = Math.round((days * DAY_MS) / stepMs);
  const dayStart = Math.floor(epochs[cursor]! / DAY_MS) * DAY_MS - leadDays * DAY_MS;
  let a = indexAt(dayStart, epochs[0]!, stepMs, n);
  if (epochs[a]! < dayStart) a = Math.min(n - 1, a + 1);
  const b = Math.min(n - 1, a + span);
  if (b - a < span) a = Math.max(0, b - span);
  return { a, b };
}

/** Samples that fall on 00:00 UTC, in [from, to]: one dot per day. */
export function dayIndices(epochs: readonly number[], from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = from; i <= to; i += 1) if (epochs[i]! % DAY_MS === 0) out.push(i);
  return out;
}

// ── shares ─────────────────────────────────────────────────────────────────────────────

export interface SunShares {
  whole: number;
  partial: number;
  hidden: number;
}

type ShareSummary = Pick<HorizonSummary, "visible_time_fraction" | "fully_visible_time_fraction">;

/** Whole disc / part of it / none, as shares of the period. The three add up to 1. */
export function sunShares(s: ShareSummary): SunShares {
  const whole = Math.min(s.fully_visible_time_fraction, s.visible_time_fraction);
  return { whole, partial: s.visible_time_fraction - whole, hidden: 1 - s.visible_time_fraction };
}

export interface EarthShares {
  whole: number;
  /** In line of sight, but the ridge cuts off part of the disc. */
  cut: number;
  /** Not visible because terrain is in the way. */
  blocked: number;
  /** Not visible because it is below the level horizon, so the Moon itself hides it. */
  below: number;
}

export type LineOfSight = "clear" | "terrain_obstructed" | "below_geometric_horizon";

/** Earth's view split four ways. `blocked` is counted from the samples; the rest follows from the summary, so the four add up to 1. */
export function earthShares(s: ShareSummary, los: readonly LineOfSight[] | null): EarthShares {
  const { whole, partial } = sunShares(s);
  const blocked = los && los.length > 0 ? los.filter((v) => v === "terrain_obstructed").length / los.length : 0;
  const below = Math.max(0, 1 - whole - partial - blocked);
  return { whole, cut: partial, blocked, below };
}

// ── dots ───────────────────────────────────────────────────────────────────────────────

/**
 * Where a horizontal chord leaves `visible` of a disc's area ABOVE it, as a height in disc
 * radii above the centre (-1 = the whole disc shows, +1 = none of it). Bisection on the
 * circular-segment area, so a half-hidden dot is drawn half-hidden, not just "partly".
 */
export function chordForVisible(visible: number): number {
  if (visible <= 0) return 1;
  if (visible >= 1) return -1;
  const above = (s: number) => (Math.acos(s) - s * Math.sqrt(1 - s * s)) / Math.PI;
  let lo = -1;
  let hi = 1;
  for (let k = 0; k < 40; k += 1) {
    const mid = (lo + hi) / 2;
    if (above(mid) > visible) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ── scale ──────────────────────────────────────────────────────────────────────────────

/**
 * How much taller than wide the drawing is, compared with the real sky: pixels per degree of
 * elevation over pixels per degree of azimuth. Printed on the chart, so it is computed from the
 * layout and never typed.
 */
export function verticalStretch(plotWidthPx: number, plotHeightPx: number, elevationSpanDeg: number): number {
  return plotHeightPx / elevationSpanDeg / (plotWidthPx / 360);
}

/** Spread labels along one axis so none is closer than `gap` to another and all stay in [lo, hi]. Keeps the order. */
export function spreadAlong(positions: readonly number[], gap: number, lo: number, hi: number): number[] {
  const order = positions.map((p, i) => ({ p, i })).sort((u, v) => u.p - v.p);
  const out = new Array<number>(positions.length);
  let last = lo - gap;
  for (const { p, i } of order) {
    last = Math.max(p, last + gap);
    out[i] = last;
  }
  // If the stack ran off the bottom, walk it back up.
  let limit = hi;
  for (let k = order.length - 1; k >= 0; k -= 1) {
    const i = order[k]!.i;
    out[i] = Math.min(out[i]!, limit);
    limit = out[i]! - gap;
  }
  return out;
}

/**
 * Keep `keep` of `items`, evenly spread through the list and always including the first and the
 * last, plus the item at `must` if given. Used when a list of labels has no room to show all.
 */
export function thinEvenly<T>(items: readonly T[], keep: number, must?: number): T[] {
  const n = items.length;
  if (keep >= n) return [...items];
  if (keep <= 1) return n > 0 ? [items[must !== undefined && must >= 0 && must < n ? must : 0]!] : [];
  const at = Array.from({ length: keep }, (_, k) => Math.round((k * (n - 1)) / (keep - 1)));
  if (must !== undefined && must >= 0 && must < n && !at.includes(must)) {
    let nearest = 1;
    for (let k = 1; k < at.length - 1; k += 1) if (Math.abs(at[k]! - must) < Math.abs(at[nearest]! - must)) nearest = k;
    at[Math.min(nearest, at.length - 2)] = must;
    at.sort((u, v) => u - v);
  }
  return at.map((i) => items[i]!);
}

// ── plot frame ─────────────────────────────────────────────────────────────────────────

/** The chart's drawing frame: pixel margins, the elevation range shown, and the two scales. */
export interface Frame {
  width: number;
  height: number;
  padL: number;
  padR: number;
  padT: number;
  padB: number;
  plotW: number;
  plotH: number;
  elLo: number;
  elHi: number;
  x: (az: number) => number;
  y: (el: number) => number;
  /** Elevation drawn this many times taller than azimuth. Computed, printed on the chart. */
  stretch: number;
}

/**
 * The frame for a chart `width` px wide that must show elevations from `lo` to `hi`
 * (a little extra above and below, rounded to whole degrees). The panorama always shows the
 * full 360° of azimuth, so the stretch follows from the width and the elevation range.
 */
export function makeFrame(width: number, lo: number, hi: number): Frame {
  const padL = 56;
  const padR = 68;
  const padT = 12;
  const padB = 58;
  const height = Math.min(380, Math.max(300, Math.round(width * 0.31)));
  const elLo = Math.floor(lo - 0.3);
  const elHi = Math.ceil(hi + 0.7);
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  return {
    width,
    height,
    padL,
    padR,
    padT,
    padB,
    plotW,
    plotH,
    elLo,
    elHi,
    x: (az) => padL + (az / 360) * plotW,
    y: (el) => padT + ((elHi - el) / (elHi - elLo)) * plotH,
    stretch: verticalStretch(plotW, plotH, elHi - elLo),
  };
}

// ── time axis ──────────────────────────────────────────────────────────────────────────

export interface TimeTick {
  ms: number;
  label: string;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Labels for a time axis from `startMs` to `endMs` (UTC): the 1st of each month for a long span,
 * otherwise whole days, every 1, 2, 5, 10 or 15 days so that at most `maxTicks` are drawn (a long span
 * keeps one more, for its closing month).
 */
export function timeTicks(startMs: number, endMs: number, maxTicks = 12): TimeTick[] {
  const days = (endMs - startMs) / DAY_MS;
  const out: TimeTick[] = [];
  if (days > 120) {
    const d = new Date(startMs);
    let y = d.getUTCFullYear();
    let m = d.getUTCMonth() + (d.getUTCDate() > 1 || startMs % DAY_MS !== 0 ? 1 : 0);
    for (;;) {
      const ms = Date.UTC(y, m, 1);
      if (ms > endMs) break;
      out.push({ ms, label: MONTH_NAMES[((m % 12) + 12) % 12]! });
      m += 1;
      if (m > 11) {
        m -= 12;
        y += 1;
      }
    }
    // Narrow charts get every 2nd, 3rd, 4th or 6th month so the names never run into each other.
    const stride = [1, 2, 3, 4, 6, 12].find((k) => Math.ceil(out.length / k) <= maxTicks + 1) ?? 12;
    return out.filter((_, i) => i % stride === 0);
  }
  const step = [1, 2, 5, 10, 15].find((s) => days / s <= maxTicks) ?? 15;
  const first = Math.ceil(startMs / DAY_MS) * DAY_MS;
  for (let ms = first; ms <= endMs; ms += step * DAY_MS) {
    const d = new Date(ms);
    out.push({ ms, label: `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}` });
  }
  return out;
}
