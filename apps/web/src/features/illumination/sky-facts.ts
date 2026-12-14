/**
 * The sentences above the sky chart, written from the numbers in the timeline response. Nothing
 * here is typed in: the headline for Connecting ridge ("never climbs above 2.05°, hidden up to
 * 19.7 days") is what these functions return for that site's data, and a different site gets its
 * own sentence. Pure; tested in sky-facts.test.ts.
 */
import type { SiteTimeline } from "@/shared/api/client";
import {
  describeSeconds,
  longestHidden,
  periodInfo,
  type PeriodInfo,
} from "@/shared/lib/answers";
import { deg, NBSP, pct } from "@/shared/lib/format";

import { azimuthRange, extremes, skylineStats } from "./sky-model";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const COMPASS8 = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

/** `15 Apr` (UTC). */
export const shortDate = (ms: number): string => `${new Date(ms).getUTCDate()}${NBSP}${MONTHS[new Date(ms).getUTCMonth()]}`;

/** `north-east`, from an azimuth in degrees. */
export const compass8 = (az: number): string => COMPASS8[Math.round((((az % 360) + 360) % 360) / 45) % 8]!;

const COMPASS16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

/** `NNE`, from an azimuth in degrees. */
export const compass16 = (az: number): string => COMPASS16[Math.round((((az % 360) + 360) % 360) / 22.5) % 16]!;

/** `+1.29°` / `−3.36°`: always signed, so "above" and "below" the level horizon read at a glance. */
export const signedDeg = (value: number, digits = 1): string => `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(digits)}°`;

/** A sentence is a list of pieces; a piece may carry the data hue its number belongs to. */
export type Tone = "sun" | "earth" | "ground";
export interface Seg {
  text: string;
  tone?: Tone;
}

export interface SpellFact {
  durationS: number;
  censored: boolean;
  /** "15 Apr → 4 May", or null when the windows do not give the dates. */
  span: string | null;
  /** The middle of the spell, to jump the time cursor into it; null when the windows do not give it. */
  midMs?: number | null;
}

export interface SkyFacts {
  site: string;
  period: PeriodInfo;
  /** The highest the Sun gets in the period, degrees above the level horizon. */
  sunMaxEl: number;
  sunMaxAtMs: number;
  /** The Sun's share of the period above the skyline, and the flat-horizon share. */
  sunShare: number;
  sunShareFlat: number;
  sunShareIsBound: boolean;
  dark: SpellFact | null;
  /** Share of compass directions in which the skyline is below the level horizon. */
  skylineBelowLevel: number;
  earthShare: number;
  earthAzMin: number;
  earthAzMax: number;
  earthAzWraps: boolean;
  earthElMin: number;
  earthElMax: number;
  outage: SpellFact | null;
}

/** `15 Apr → 4 May`; an end that is the edge of the period says so. */
function spanText(
  spell: { startMs: number; endMs: number; cutAtStart: boolean; cutAtEnd: boolean } | null,
  period: PeriodInfo,
): string | null {
  if (!spell) return null;
  const from = spell.cutAtStart ? period.startName : shortDate(spell.startMs);
  const to = spell.cutAtEnd ? period.endName : shortDate(spell.endMs);
  return `${from} → ${to}`;
}

/** Everything the sentences need, from a timeline whose terrain skyline is available. */
export function skyFacts(tl: SiteTimeline, epochs: readonly number[]): SkyFacts | null {
  const { horizon, sun, earth } = tl;
  if (!horizon.available || !horizon.elevation_deg || !sun.terrain || !earth.terrain) return null;
  const n = epochs.length;
  const period = periodInfo(tl.start_utc, tl.end_utc);
  const sunMax = extremes(sun.elevation_deg, 0, n - 1);
  const earthEl = extremes(earth.elevation_deg, 0, n - 1);
  const earthAz = azimuthRange(earth.azimuth_deg, 0, n - 1);
  const stretch = (body: typeof sun): SpellFact | null => {
    const s = body.terrain!;
    if (s.longest_hidden_s <= 0) return null;
    const found = longestHidden(s, tl.start_utc, tl.end_utc, period);
    const spell = found.spell;
    return {
      durationS: found.durationS,
      censored: found.censored,
      span: spanText(spell, period),
      midMs: spell ? Math.round((spell.startMs + spell.endMs) / 2) : null,
    };
  };
  return {
    site: tl.site.name,
    period,
    sunMaxEl: sunMax.max,
    sunMaxAtMs: epochs[sunMax.maxAt]!,
    sunShare: sun.terrain.visible_time_fraction,
    sunShareFlat: sun.astronomical.visible_time_fraction,
    sunShareIsBound: sun.terrain.any_truncated,
    dark: stretch(sun),
    skylineBelowLevel: skylineStats(horizon.elevation_deg).belowLevelShare,
    earthShare: earth.terrain.visible_time_fraction,
    earthAzMin: earthAz.min,
    earthAzMax: earthAz.max,
    earthAzWraps: earthAz.wraps,
    earthElMin: earthEl.min,
    earthElMax: earthEl.max,
    outage: stretch(earth),
  };
}

const lengthOf = (s: SpellFact): string => describeSeconds(s.durationS);

/** A number with its unit ("19.7 days", "73.5 %"): the number takes the data hue, the unit stays plain. */
export function numSegs(text: string, tone: Tone): Seg[] {
  const at = text.search(/[\u00A0 ]/);
  if (at < 0) return [{ text, tone }];
  return [{ text: text.slice(0, at), tone }, { text: text.slice(at) }];
}

/** The one sentence the chart says: how high the Sun gets, and how long the skyline hides it. */
export function skyHeadline(f: SkyFacts): Seg[] {
  const out: Seg[] = [{ text: `From ${f.site} the Sun ` }];
  if (f.sunShare <= 0) return [...out, { text: "never clears the skyline." }];
  if (f.sunMaxEl < 10) out.push({ text: "hugs the horizon: it never climbs above " });
  else out.push({ text: "climbs no higher than " });
  out.push({ text: deg(f.sunMaxEl, 2), tone: "sun" });
  if (f.dark) {
    out.push({ text: ` and the skyline hides it for ${f.dark.censored ? "at least" : "up to"} ` }, ...numSegs(lengthOf(f.dark), "ground"));
    out.push({ text: " in a row" });
    if (f.dark.span) out.push({ text: ` (${f.dark.span})` });
    out.push({ text: "." });
  } else out.push({ text: ", and the skyline never hides all of it." });
  return out;
}

/** The supporting sentences: the sunlit share against a flat horizon, and where the Earth hangs. */
export function skySubline(f: SkyFacts): Seg[] {
  const out: Seg[] = [{ text: `The Sun is above the skyline ` }];
  if (f.sunShareIsBound) out.push({ text: "at most " });
  out.push(...numSegs(pct(f.sunShare), "sun"));
  out.push({ text: ` ${f.period.of}, against ${pct(f.sunShareFlat)} for a flat horizon. The skyline is below the level horizon in ` });
  out.push(...numSegs(pct(f.skylineBelowLevel, 0), "ground"));
  out.push({ text: " of directions. " });
  if (f.earthShare <= 0) return [...out, { text: "The Earth is never in view.", tone: "earth" }];
  out.push({ text: "The Earth is in view " }, ...numSegs(pct(f.earthShare), "earth"));
  if (!f.earthAzWraps) {
    const mid = (f.earthAzMin + f.earthAzMax) / 2;
    out.push({ text: `, low in the ${compass8(mid)} (az ${Math.round(f.earthAzMin)}° to ${Math.round(f.earthAzMax)}°)` });
  }
  out.push({ text: `, from ${deg(Math.abs(f.earthElMin), 1)} ${f.earthElMin < 0 ? "below" : "above"} to ${deg(Math.abs(f.earthElMax), 1)} ${f.earthElMax < 0 ? "below" : "above"} the level horizon` });
  if (f.outage) {
    out.push({ text: `; its longest outage is ${f.outage.censored ? "at least " : ""}` }, ...numSegs(lengthOf(f.outage), "earth"));
  }
  out.push({ text: "." });
  return out;
}

export const plainText = (segs: readonly Seg[]): string => segs.map((s) => s.text).join("");
