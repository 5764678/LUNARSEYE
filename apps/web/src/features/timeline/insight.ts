/**
 * The words and numbers above the calendar: one plain headline and four answer tiles, built
 * from the response the page already fetched and from the hourly series (`calendar.ts`).
 * Pure functions, tested in `insight.test.ts`. Every number is worked out here from the data,
 * never typed per site.
 */

import type { Evidence } from "@/shared/api/client";
import {
  durationParts,
  longestHidden,
  longestVisible,
  periodInfo,
  type Spell,
  type TimelineFacts,
} from "@/shared/lib/answers";
import { bound, NBSP } from "@/shared/lib/format";

import type { Calendar, Run } from "./calendar";
import { longestRun } from "./calendar";

/** A stretch of the headline; a tone colours a number with the hue of the body it is about. */
export interface Part {
  text: string;
  tone?: "sun" | "earth";
}

export interface Tile {
  id: "sun" | "dark" | "earth" | "both";
  label: string;
  value: string;
  unit: string;
  /** Short lines under the number: the counts, the dates, the baseline. */
  hint: string[];
  /** 0…1, for the bar under the number; `shareFlat` is a second, grey bar (the flat-Moon length). */
  share: number;
  shareFlat?: number;
  tone?: "sun" | "earth";
  /** Whose evidence the number comes from: the Sun or Earth series, or arithmetic on both. */
  source: "sun" | "earth" | "both";
}

/** The Sun and Earth shares and counts are the service's; both / neither are our arithmetic. */
export const CALC_EVIDENCE: Evidence = {
  kind: "calculation",
  statement:
    "Counted in the browser from the hourly Sun and Earth series this page already received. Nothing new is measured.",
  sources: [],
  method:
    "An hour counts as lit, or in view, when more than 0 % of the body's disc is above the terrain skyline in that hour's sample. " +
    "Together = the Sun and the Earth are both counted in the same hour; neither = neither is. A stretch is a run of consecutive hours.",
  assumptions: ["One reading an hour is taken to hold for the whole hour."],
  limitations: [
    "Earth in view is geometric line of sight only. It says nothing about a radio link.",
    "The series keep four decimals, so an hour with a sliver of a disc (under 0.005 %) reads as not visible here; the service's own shares can differ from these counts by an hour or two a year.",
    "The skyline is the 240 m terrain map; features smaller than that are not resolved.",
  ],
};

const FRACTIONS: Array<[number, string]> = [
  [0.1, "about a tenth"],
  [0.25, "about a quarter"],
  [1 / 3, "about a third"],
  [0.5, "about half"],
  [2 / 3, "about two-thirds"],
  [0.75, "about three-quarters"],
  [0.8, "about four-fifths"],
  [0.9, "about nine-tenths"],
];

/** A familiar word for a share ("about three-quarters"), or null when no familiar fraction is near. */
export function fractionWords(share: number): string | null {
  if (share <= 0) return "none";
  if (share >= 1) return "all";
  let best = FRACTIONS[0]!;
  for (const f of FRACTIONS) if (Math.abs(f[0] - share) < Math.abs(best[0] - share)) best = f;
  return Math.abs(best[0] - share) <= 0.04 ? best[1] : null;
}

/** `73.5`, from a 0…1 share. */
export const percent1 = (share: number) => (share * 100).toFixed(1);
/** `6 441`: a count with a no-break space for thousands. */
export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);

/** A run as a `Spell`, so the shared date formatting can name the edge of the period it hits. */
export const runSpell = (run: Run): Spell => ({
  startMs: run.startMs,
  endMs: run.endMs,
  durationS: run.hours * 3600,
  cutAtStart: run.cutStart,
  cutAtEnd: run.cutEnd,
});

const days1 = (hours: number) => (hours / 24).toFixed(1);

/** `19.7 d`, or `46 h` under two days. */
export function shortSpan(hours: number): string {
  return hours >= 48 ? `${days1(hours)}${NBSP}d` : `${Math.round(hours)}${NBSP}h`;
}

export interface Facts {
  headline: Part[];
  tiles: Tile[];
}

/** The headline and the four tiles for one timeline. */
export function calendarFacts(t: TimelineFacts, cal: Calendar): Facts {
  const period = periodInfo(t.start_utc, t.end_utc);
  const sunSummary = t.sun.terrain ?? t.sun.astronomical;
  const flatSummary = t.sun.astronomical;
  const earthSummary = t.earth.terrain ?? t.earth.astronomical;
  const skyline = cal.sunHasTerrain ? "skyline" : "horizon";
  const sunShare = sunSummary.visible_time_fraction;
  const earthShare = earthSummary.visible_time_fraction;
  const bothShare = cal.hours.both / cal.cells;
  const neitherShare = cal.hours.neither / cal.cells;
  const dark = longestHidden(sunSummary, t.start_utc, t.end_utc, period);
  const darkValue = durationParts(dark.durationS);
  const inView = longestVisible(earthSummary, t.start_utc, t.end_utc, period);
  const gap = longestHidden(earthSummary, t.start_utc, t.end_utc, period);
  const neitherLongest = longestRun(cal.runs.neither);
  const words = fractionWords(sunShare);

  // ── headline ──
  const headline: Part[] = [{ text: `At ${t.site.name} the Sun is ` }];
  const pctSun = { text: `${percent1(sunShare)}${NBSP}%`, tone: "sun" } as const;
  if (sunShare <= 0) {
    headline.push({ text: `never above the ${skyline} ${period.in}.` });
  } else {
    headline.push({ text: `above the ${skyline} ` });
    if (sunShare >= 1) headline.push({ text: `for ${period.all}`, tone: "sun" });
    else if (words !== null) headline.push({ text: words, tone: "sun" }, { text: ` ${period.of} (` }, pctSun, { text: ")" });
    else headline.push(pctSun, { text: ` ${period.of}` });
    if (cal.runs.sunDark.length === 0) {
      headline.push({ text: ", and it never goes dark." });
    } else {
      headline.push({ text: ", with dark spells of up to " }, { text: `${darkValue.value}${NBSP}${darkValue.unit}`, tone: "sun" });
      headline.push({ text: dark.spell && !dark.censored ? ` (${formatDay(dark.spell.startMs)} to ${formatDay(dark.spell.endMs)}).` : "." });
    }
  }
  headline.push({ text: " Earth is " });
  if (earthShare <= 0) {
    headline.push({ text: "never in line of sight." });
  } else if (earthShare >= 1) {
    headline.push({ text: "always in line of sight." });
  } else {
    const pass = durationParts(inView.durationS);
    headline.push({ text: "in line of sight " }, { text: `${percent1(earthShare)}${NBSP}%`, tone: "earth" });
    headline.push({ text: inView.censored ? " of the time, for " : " of the time, never for more than " });
    headline.push({ text: `${pass.value}${NBSP}${pass.unit}`, tone: "earth" });
    headline.push({ text: inView.censored ? " or more in a row." : " in a row." });
  }

  // ── tiles ──
  const sunHours = Math.round(sunShare * cal.cells);
  const delta = (sunShare - flatSummary.visible_time_fraction) * 100;
  const sunHint = [`${thousands(sunHours)} of ${thousands(cal.cells)}${NBSP}h`];
  sunHint.push(
    cal.sunHasTerrain
      ? `flat Moon: ${percent1(flatSummary.visible_time_fraction)}${NBSP}% (terrain ${delta >= 0 ? "adds" : "removes"} ${Math.abs(delta).toFixed(1)} points)`
      : "flat horizon only: the terrain skyline was not computed",
  );
  const darkHint: string[] = [];
  if (dark.durationS > 0) darkHint.push(dark.range ?? "dates not shown");
  const flatDark = flatSummary.longest_hidden_s;
  if (cal.sunHasTerrain) darkHint.push(`flat Moon, no terrain: ${flatDark > 0 ? durationLabel(flatDark, flatSummary.longest_hidden_censored) : "none"}`);

  const earthHint: string[] = [];
  earthHint.push(
    `longest in view ${inView.durationS > 0 ? durationLabel(inView.durationS, inView.censored) : "none"} · longest gap ${gap.durationS > 0 ? durationLabel(gap.durationS, gap.censored) : "none"}`,
  );
  earthHint.push(`${cal.runs.earthIn.length} ${cal.runs.earthIn.length === 1 ? "pass" : "passes"} ${period.in}`);

  const tiles: Tile[] = [
    {
      id: "sun",
      label: `Sun above ${skyline === "skyline" ? "the skyline" : "the horizon"}`,
      value: percent1(sunShare),
      unit: "%",
      hint: sunHint,
      share: sunShare,
      tone: "sun",
      source: "sun",
    },
    {
      id: "dark",
      label: "Longest dark spell",
      value: dark.durationS > 0 ? (dark.censored ? bound("≥", darkValue.value) : darkValue.value) : "none",
      unit: dark.durationS > 0 ? darkValue.unit : "",
      hint: darkHint,
      share: dark.durationS / Math.max(dark.durationS, flatDark, 1),
      ...(cal.sunHasTerrain ? { shareFlat: flatDark / Math.max(dark.durationS, flatDark, 1) } : {}),
      source: "sun",
    },
    {
      id: "earth",
      label: "Earth in line of sight",
      value: percent1(earthShare),
      unit: "%",
      hint: earthHint,
      share: earthShare,
      tone: "earth",
      source: "earth",
    },
    {
      id: "both",
      label: "Sun and Earth together",
      value: percent1(bothShare),
      unit: "%",
      hint: [
        "from the two series",
        `neither: ${percent1(neitherShare)}${NBSP}% of hours${neitherLongest ? `, up to ${shortSpan(neitherLongest.hours)} in a row` : ""}`,
      ],
      share: bothShare,
      source: "both",
    },
  ];
  return { headline, tiles };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `15 Apr` (UTC). */
export function formatDay(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

const durationLabel = (seconds: number, censored: boolean) => {
  const { value, unit } = durationParts(seconds);
  const short = unit === "days" ? "d" : "h";
  return `${censored ? `≥${NBSP}` : ""}${value}${NBSP}${short}`;
};
