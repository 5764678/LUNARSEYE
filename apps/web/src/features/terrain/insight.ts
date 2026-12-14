/**
 * The takeaway sentence for the Terrain page: how long the ground around the site keeps the Sun
 * hidden, set against a flat Moon, and how far under the skyline the Sun sits during that spell.
 * Built only from the site timeline the page already fetched (so every number has an evidence
 * object): nothing is typed in by hand. Pure functions: no React, no fetch.
 *
 * Words: grade-7 reading level, like `shared/lib/answers.ts`.
 */
import type { HorizonSummary } from "@/shared/api/client";
import { describeSeconds, formatSpellRange, longestHidden, periodInfo, type Spell } from "@/shared/lib/answers";

export interface InsightInput {
  siteName: string;
  start_utc: string;
  end_utc: string;
  step_s: number;
  sun: {
    terrain: HorizonSummary | null;
    astronomical: HorizonSummary;
    /** The centre of the Sun's disc above the flat horizon, one value per sample. */
    elevation_deg: readonly number[];
    /** The skyline in the Sun's direction, one value per sample; null when the terrain skyline is not available. */
    terrain_horizon_elevation_deg: readonly number[] | null;
  };
}

export interface Insight {
  headline: string;
  detail: string;
  /** The longest spell with the whole Sun hidden. */
  spell: Spell | null;
  /** A time inside the spell to show it at: its middle, snapped to a sample. */
  midMs: number | null;
  /** How far the Sun's centre sits under the skyline, smallest and largest, during the spell (degrees). */
  gapMinDeg: number | null;
  gapMaxDeg: number | null;
  /** The flat-horizon longest dark spell, for comparison (seconds). */
  flatDarkS: number;
  flatDarkCensored: boolean;
}

const one = (value: number) => value.toFixed(1);

/** The Sun's distance under the skyline (skyline minus Sun elevation) over the samples of a spell. */
export function gapDuringSpell(
  spell: Pick<Spell, "startMs" | "endMs">,
  startUtc: string,
  stepS: number,
  elevationDeg: readonly number[],
  skylineDeg: readonly number[],
): { min: number; max: number } | null {
  const t0 = Date.parse(startUtc);
  const stepMs = stepS * 1000;
  const first = Math.max(0, Math.ceil((spell.startMs - t0) / stepMs));
  const last = Math.min(elevationDeg.length, skylineDeg.length) - 1;
  const end = Math.min(last, Math.ceil((spell.endMs - t0) / stepMs) - 1);
  let min = Infinity;
  let max = -Infinity;
  for (let i = first; i <= end; i += 1) {
    const gap = skylineDeg[i]! - elevationDeg[i]!;
    if (gap < min) min = gap;
    if (gap > max) max = gap;
  }
  return min <= max ? { min, max } : null;
}

/** The middle of a spell, on a sample time (so the shown instant is one the service computed). */
export function spellMiddle(spell: Pick<Spell, "startMs" | "endMs">, startUtc: string, stepS: number): number {
  const t0 = Date.parse(startUtc);
  const stepMs = stepS * 1000;
  const mid = (spell.startMs + spell.endMs) / 2;
  return t0 + Math.round((mid - t0) / stepMs) * stepMs;
}

/**
 * The insight, or null when there is nothing to say about the skyline: no terrain skyline, or the
 * Sun is never fully hidden in the period (the page then keeps its plain slope answer).
 */
export function terrainInsight(input: InsightInput): Insight | null {
  const terrain = input.sun.terrain;
  if (terrain === null) return null;
  const period = periodInfo(input.start_utc, input.end_utc);
  const dark = longestHidden(terrain, input.start_utc, input.end_utc, period);
  if (dark.durationS <= 0) return null;
  const flat = longestHidden(input.sun.astronomical, input.start_utc, input.end_utc, period);

  const lead = dark.censored ? "at least " : "up to ";
  const headline = `${input.siteName} loses the Sun for ${lead}${describeSeconds(dark.durationS)} in a row.`;

  const gap =
    dark.spell && input.sun.terrain_horizon_elevation_deg
      ? gapDuringSpell(dark.spell, input.start_utc, input.step_s, input.sun.elevation_deg, input.sun.terrain_horizon_elevation_deg)
      : null;

  const parts: string[] = [];
  if (dark.range) {
    parts.push(
      gap
        ? `That is ${dark.range}, when the Sun sits ${one(gap.min)}° to ${one(gap.max)}° under the skyline.`
        : `That is ${dark.range}.`,
    );
  }
  if (flat.durationS > 0) {
    const flatText = describeSeconds(flat.durationS);
    const shorter = flat.durationS > dark.durationS;
    parts.push(
      `On a flat Moon the longest dark spell would be ${flat.censored ? "at least " : ""}${flatText}; the shape of the ground here ${shorter ? "cuts it to" : "stretches it to"} ${describeSeconds(dark.durationS)}.`,
    );
  } else {
    parts.push(`On a flat Moon the Sun would never be fully hidden here.`);
  }

  return {
    headline,
    detail: parts.join(" "),
    spell: dark.spell,
    midMs: dark.spell ? spellMiddle(dark.spell, input.start_utc, input.step_s) : null,
    gapMinDeg: gap?.min ?? null,
    gapMaxDeg: gap?.max ?? null,
    flatDarkS: flat.durationS,
    flatDarkCensored: flat.censored,
  };
}

/** `15 Apr 05:00 to 4 May 21:00 UTC` for a spell, in the period's own words for a cut-off edge. */
export const spellRangeText = (spell: Spell, startUtc: string, endUtc: string): string =>
  formatSpellRange(spell, periodInfo(startUtc, endUtc));
