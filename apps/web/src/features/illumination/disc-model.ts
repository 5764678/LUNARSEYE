/**
 * The words and numbers beside a true-size disc: how far the skyline is from the disc, what
 * that means for a reader, and when the current spell started and ends. Pure; tested in
 * disc-model.test.ts. Every number comes from the timeline arrays or the service's windows.
 */
import {
  describeSeconds,
  formatStamp,
  hiddenSpells,
  visibleSpells,
  type PeriodInfo,
  type VisibleWindow,
} from "@/shared/lib/answers";

import { azDiff } from "./sky-model";

/** One edge of a spell: a time, or "cut" when the spell runs on past the edge of the period. */
export interface SpellEdge {
  ms: number;
  cut: boolean;
}

export interface SpellAround {
  visible: boolean;
  since: SpellEdge;
  until: SpellEdge;
}

/**
 * The spell the time `ms` falls in: a stretch with some of the disc visible, or a gap between two.
 * Null if the period holds no windows at all and `ms` is outside it.
 */
export function spellAround(windows: readonly VisibleWindow[], startUtc: string, endUtc: string, ms: number): SpellAround | null {
  const inside = visibleSpells(windows, startUtc, endUtc).find((w) => w.startMs <= ms && ms < w.endMs);
  if (inside) {
    return { visible: true, since: { ms: inside.startMs, cut: inside.cutAtStart }, until: { ms: inside.endMs, cut: inside.cutAtEnd } };
  }
  const gap = hiddenSpells(windows, startUtc, endUtc).find((w) => w.startMs <= ms && ms <= w.endMs);
  if (!gap) return null;
  return { visible: false, since: { ms: gap.startMs, cut: gap.cutAtStart }, until: { ms: gap.endMs, cut: gap.cutAtEnd } };
}

/** `13 hours ago` / `in 19.7 days`: a time relative to the cursor. */
export function relative(deltaMs: number, past: boolean): string {
  const text = describeSeconds(Math.abs(deltaMs) / 1000);
  return past ? `${text} ago` : `in ${text}`;
}

/** The sentence about when the current spell began and when it ends. */
export function spellSentence(spell: SpellAround | null, cursorMs: number, period: PeriodInfo): string {
  if (!spell) return "";
  const since = spell.since.cut ? `${period.startName}` : `${formatStamp(spell.since.ms)} UTC (${relative(cursorMs - spell.since.ms, true)})`;
  const until = spell.until.cut ? `${period.endName}` : `${formatStamp(spell.until.ms)} UTC (${relative(spell.until.ms - cursorMs, false)})`;
  if (spell.visible) {
    return `In view ${spell.since.cut ? "from " : "since "}${since}${spell.until.cut ? ", and still in view at " : "; hidden from "}${until}.`;
  }
  return `Hidden ${spell.since.cut ? "from " : "since "}${since}${spell.until.cut ? "; not back in view before " : "; back in view "}${until}.`;
}

// ── the disc against the skyline ───────────────────────────────────────────────────────

export interface DiscState {
  name: "Sun" | "Earth";
  /** Visible share of the disc's area, 0..1 (the service's terrain value). */
  vis: number;
  /** Disc centre and radius, degrees. */
  el: number;
  radius: number;
  /** The skyline's elevation at the disc's azimuth. */
  skylineEl: number;
  /** Visible share at the next sample, to say whether the disc is rising or sinking. */
  nextVis: number | null;
  /** The Earth's line-of-sight class, when known. */
  los?: "clear" | "terrain_obstructed" | "below_geometric_horizon" | null;
}

const deg2 = (v: number) => `${Math.abs(v).toFixed(2)}°`;

/**
 * Distance from the skyline to the disc's top edge, in degrees: positive when the skyline is
 * ABOVE the top edge (none of the disc shows), negative when the whole disc clears it.
 */
export const skylineAboveTop = (d: Pick<DiscState, "el" | "radius" | "skylineEl">): number => d.skylineEl - (d.el + d.radius);

/** How much the disc's lowest edge clears the skyline, degrees (negative when it does not). */
export const bottomClearance = (d: Pick<DiscState, "el" | "radius" | "skylineEl">): number => d.el - d.radius - d.skylineEl;

/** One plain sentence: what the skyline does to this disc right now. */
export function discSentence(d: DiscState): string {
  const subject = `The ${d.name}`;
  const possessive = `the ${d.name}'s`;
  if (d.vis >= 0.995) return `The whole disc is above the skyline: its lower edge clears it by ${deg2(bottomClearance(d))}.`;
  if (d.vis > 0.004) {
    const trend =
      d.nextVis === null || Math.abs(d.nextVis - d.vis) < 0.005
        ? ""
        : d.nextVis > d.vis
          ? ` ${subject} is rising out of it.`
          : ` ${subject} is sinking behind it.`;
    return `${Math.round((1 - d.vis) * 100)} % of the disc is cut off by the skyline.${trend}`;
  }
  if (d.los === "below_geometric_horizon") {
    return `The Moon itself hides the ${d.name}: its centre is ${deg2(d.el)} ${d.el < 0 ? "below" : "above"} the level horizon.`;
  }
  const gap = skylineAboveTop(d);
  if (gap > 0) return `The skyline is ${deg2(gap)} above ${possessive} top edge, so none of the disc shows.`;
  return "None of the disc shows: it is below the skyline.";
}

// ── ghosts: where the disc was and will be ─────────────────────────────────────────────

/** Steps, in hours, tried in order when spacing the ghost discs along the track. */
export const GHOST_HOURS = [1, 2, 3, 6, 12, 24, 48, 72];

/** `1 h`, `3 h`, `2 d`. */
export const hoursLabel = (hours: number): string => (hours % 24 === 0 ? `${hours / 24}d` : `${hours}h`);

/**
 * The smallest step (in hours) at which the disc has moved about one disc-width between ghosts, so
 * the ghosts sit side by side without overlapping. Capped at the last entry of GHOST_HOURS.
 */
export function ghostHours(
  az: readonly number[],
  el: readonly number[],
  radius: number,
  index: number,
  stepMs: number,
): number {
  const n = az.length;
  for (const hours of GHOST_HOURS) {
    const k = Math.max(1, Math.round((hours * 3_600_000) / stepMs));
    const j = Math.min(n - 1, index + k);
    const i = j === index ? Math.max(0, index - k) : index;
    const dx = azDiff(az[i]!, az[j]!) * Math.cos((el[index]! * Math.PI) / 180);
    const dy = el[j]! - el[i]!;
    const perHour = Math.hypot(dx, dy) / Math.max(1, ((j - i) * stepMs) / 3_600_000) * hours;
    if (perHour >= 0.9 * 2 * radius) return hours;
  }
  return GHOST_HOURS[GHOST_HOURS.length - 1]!;
}

export interface Ghost {
  /** Sample index. */
  i: number;
  /** Offset from the disc centre in degrees on the sky, east-positive (later is to the left) and up-positive. */
  dx: number;
  dy: number;
  text: string;
}

export interface DiscView {
  hours: number;
  ghosts: Ghost[];
  /** Half the width and height of the close-up, degrees: the same scale both ways, so the disc is its true shape. */
  half: number;
}

/** The close-up's frame and the ghost discs two steps before and after the cursor. */
export function discView(
  az: readonly number[],
  el: readonly number[],
  radius: number,
  index: number,
  stepMs: number,
): DiscView {
  const n = az.length;
  const hours = ghostHours(az, el, radius, index, stepMs);
  const k = Math.max(1, Math.round((hours * 3_600_000) / stepMs));
  const cos = Math.cos((el[index]! * Math.PI) / 180);
  const ghosts: Ghost[] = [];
  for (const m of [-2, -1, 1, 2]) {
    const i = index + m * k;
    if (i < 0 || i >= n) continue;
    ghosts.push({
      i,
      dx: azDiff(az[index]!, az[i]!) * cos,
      dy: el[i]! - el[index]!,
      text: `${m > 0 ? "+" : "−"}${hoursLabel(Math.abs(m) * hours)}`,
    });
  }
  const far = Math.max(0, ...ghosts.map((g) => Math.max(Math.abs(g.dx), Math.abs(g.dy))));
  return { hours, ghosts, half: Math.min(4.5 * radius, Math.max(3.3 * radius, far + 1.25 * radius)) };
}
