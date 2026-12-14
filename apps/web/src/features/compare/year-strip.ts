/**
 * The year strips under each bar on Compare: one cell per day, brighter the more hours of that
 * day the Sun (or Earth) is in view, with the longest dark spell and the longest Earth gap
 * boxed and dated. Pure functions over the calendar the Timeline page already builds from the
 * hourly series (`features/timeline/calendar.ts`); nothing here is typed in.
 */
import { axisTicks, type Calendar, longestRun, type Run } from "@/features/timeline/calendar";
import { duration } from "@/shared/lib/format";
import { HOUR_MS } from "@/shared/lib/time/time";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** How bright a day cell is: 0 (not in view at all) to 4 (in view for more than 18 of 24 hours). */
export type Level = 0 | 1 | 2 | 3 | 4;

export const levelOf = (hours: number): Level => (hours <= 0 ? 0 : (Math.min(4, Math.ceil(hours / 6)) as Level));

export interface LevelRun {
  /** First day, and the day after the last one. */
  from: number;
  to: number;
  level: Level;
}

/** Neighbouring days of the same level, merged, so a strip is a few dozen rectangles, not 365.
 *  Level 0 is left out: it is the strip's own background. */
export function levelRuns(hoursPerDay: readonly number[]): LevelRun[] {
  const runs: LevelRun[] = [];
  let day = 0;
  while (day < hoursPerDay.length) {
    const level = levelOf(hoursPerDay[day]!);
    let end = day + 1;
    while (end < hoursPerDay.length && levelOf(hoursPerDay[end]!) === level) end += 1;
    if (level > 0) runs.push({ from: day, to: end, level });
    day = end;
  }
  return runs;
}

/** `23 Apr`, the UTC day of an instant. */
const dayName = (ms: number) => `${new Date(ms).getUTCDate()} ${MONTHS[new Date(ms).getUTCMonth()]}`;

export interface Spell {
  run: Run;
  /** `5.7 d`, or `≥ 130.2 d` when the window cuts the stretch off. */
  length: string;
  /** `23 Apr → 29 Apr` (first and last day, UTC); an edge of the window is named as such. */
  dates: string;
}

/** A stretch as text. A stretch that touches an edge of the window is a lower bound. */
export function describeSpell(run: Run): Spell {
  const cut = run.cutStart || run.cutEnd;
  const from = run.cutStart ? "start of window" : dayName(run.startMs);
  const to = run.cutEnd ? "end of window" : dayName(run.endMs - HOUR_MS);
  return { run, length: duration(run.hours * 3600, cut), dates: `${from} → ${to}` };
}

export interface StripFacts {
  days: number;
  sunLevels: LevelRun[];
  earthLevels: LevelRun[];
  /** Month starts (or day numbers over a short window) along the strip: position is 0 to 1. */
  ticks: Array<{ position: number; label: string }>;
  /** The longest stretch with no Sun above the skyline, and the longest without Earth. Null when there is none. */
  darkest: Spell | null;
  earthGap: Spell | null;
}

export function stripFacts(cal: Calendar): StripFacts {
  const dark = longestRun(cal.runs.sunDark);
  const gap = longestRun(cal.runs.earthOut);
  return {
    days: cal.days,
    sunLevels: levelRuns(cal.sunDayHours),
    earthLevels: levelRuns(cal.earthDayHours),
    ticks: axisTicks(cal.startMs, cal.endMs),
    darkest: dark ? describeSpell(dark) : null,
    earthGap: gap ? describeSpell(gap) : null,
  };
}
