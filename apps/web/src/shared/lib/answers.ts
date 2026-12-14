/**
 * The answer first: plain sentences and keynote numbers built from responses the page has
 * already fetched. Nothing here is typed in by hand: every number comes from the response, and
 * every number names the evidence object it belongs to (`source`), so the page can put the
 * right tag beside it.
 *
 * Pure functions (no React, no fetch), so they are tested with real responses
 * (`fixtures/timeline-*.json`, copied from the live service).
 *
 * Words: grade-7 reading level. "Dark spell" is a stretch when the whole Sun is below the
 * skyline; "Earth outage" is a stretch when Earth is out of view. "At least" marks a stretch
 * that was still going when the period began or ended (a lower bound).
 */
import type { HorizonSummary, SiteComparison, SiteTerrain } from "@/shared/api/client";

import { NBSP } from "./format";

const SECOND_MS = 1_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad2 = (n: number) => String(n).padStart(2, "0");

/** The evidence object a number belongs to; the page maps it to the response's own evidence. */
export type EvidenceSource = "sun" | "earth" | "terrain" | "mission" | "registry";

export interface StatFact {
  id: string;
  label: string;
  /** The number as text, already formatted ("73.5", "19.7", "≥ 154.5", "none"). */
  value: string;
  unit?: string;
  /** One short line each: the dates, the flat-horizon value, the caveat. */
  hint: string[];
  source: EvidenceSource;
  /** Which data hue the label may take (Sun gold or Earth blue); neutral when absent. */
  tone?: "sun" | "earth";
}

export interface Answer {
  /** The one answer sentence. */
  headline: string;
  /** One supporting sentence (may be empty). */
  detail: string;
  stats: StatFact[];
  /** Whose evidence the numbers in the headline come from. Default: every source the stats use. */
  sources?: EvidenceSource[];
}

// ── time ───────────────────────────────────────────────────────────────────────────────

export type VisibleWindow = HorizonSummary["visible_windows"][number];

/** A stretch of time in which a body is out of view. */
export interface Spell {
  startMs: number;
  endMs: number;
  durationS: number;
  /** The stretch began before the period did, so its true length is longer than shown. */
  cutAtStart: boolean;
  /** The stretch was still going when the period ended. */
  cutAtEnd: boolean;
}

/**
 * The gaps between visible windows, in order, including a gap before the first window and one
 * after the last. A gap that touches the edge of the period is cut off (a lower bound).
 * The result matches the service's own `longest_hidden_s` (checked in the tests).
 */
export function hiddenSpells(windows: readonly VisibleWindow[], startUtc: string, endUtc: string): Spell[] {
  const periodStart = Date.parse(startUtc);
  const periodEnd = Date.parse(endUtc);
  const sorted = [...windows].sort((a, b) => Date.parse(a.start_utc) - Date.parse(b.start_utc));
  const spells: Spell[] = [];
  let cursor = periodStart;
  const push = (startMs: number, endMs: number) => {
    if (endMs <= startMs) return;
    spells.push({
      startMs,
      endMs,
      durationS: (endMs - startMs) / SECOND_MS,
      cutAtStart: startMs <= periodStart,
      cutAtEnd: endMs >= periodEnd,
    });
  };
  for (const w of sorted) {
    push(cursor, Date.parse(w.start_utc));
    cursor = Math.max(cursor, Date.parse(w.end_utc));
  }
  push(cursor, periodEnd);
  return spells;
}

/** The visible windows as spells, so one table can list either kind. */
export function visibleSpells(windows: readonly VisibleWindow[], startUtc: string, endUtc: string): Spell[] {
  const periodStart = Date.parse(startUtc);
  const periodEnd = Date.parse(endUtc);
  return [...windows]
    .sort((a, b) => Date.parse(a.start_utc) - Date.parse(b.start_utc))
    .map((w) => {
      const startMs = Date.parse(w.start_utc);
      const endMs = Date.parse(w.end_utc);
      return {
        startMs,
        endMs,
        durationS: (endMs - startMs) / SECOND_MS,
        cutAtStart: w.censored_start || startMs <= periodStart,
        cutAtEnd: w.censored_end || endMs >= periodEnd,
      };
    });
}

/** The longest spell; the earliest one when two are equally long. Null for an empty list. */
export function longestSpell(spells: readonly Spell[]): Spell | null {
  let best: Spell | null = null;
  for (const spell of spells) if (best === null || spell.durationS > best.durationS) best = spell;
  return best;
}

export interface PeriodInfo {
  /** "of 2027", "of the first 90 days of 2027": follows a share ("73.5 % of 2027"). */
  of: string;
  /** "in 2027": follows a verb ("never in view in 2027"). */
  in: string;
  /** "all of 2027": the basis line. */
  all: string;
  /** What the end of the period is called: "the end of 2027", "the end of the period". */
  endName: string;
  startName: string;
  /** The same two without "the", for a table cell: "start of 2027". */
  startShort: string;
  endShort: string;
}

const isJan1 = (ms: number) => {
  const d = new Date(ms);
  return d.getUTCMonth() === 0 && d.getUTCDate() === 1 && ms % DAY_MS === 0;
};

/** A name for the analysis period, so a sentence never hard-codes "2027". */
export function periodInfo(startUtc: string, endUtc: string): PeriodInfo {
  const start = Date.parse(startUtc);
  const end = Date.parse(endUtc);
  const year = new Date(start).getUTCFullYear();
  if (isJan1(start) && isJan1(end) && new Date(end).getUTCFullYear() === year + 1) {
    return {
      of: `of ${year}`,
      in: `in ${year}`,
      all: `all of ${year}`,
      startName: `the start of ${year}`,
      endName: `the end of ${year}`,
      startShort: `start of ${year}`,
      endShort: `end of ${year}`,
    };
  }
  const days = Math.round((end - start) / DAY_MS);
  if (isJan1(start)) {
    return {
      of: `of the first ${days} days of ${year}`,
      in: `in the first ${days} days of ${year}`,
      all: `the first ${days} days of ${year}`,
      startName: "the start of the period",
      endName: "the end of the period",
      startShort: "start of period",
      endShort: "end of period",
    };
  }
  const from = `${new Date(start).getUTCDate()} ${MONTHS[new Date(start).getUTCMonth()]} ${year}`;
  return {
    of: `of the ${days} days from ${from}`,
    in: `in the ${days} days from ${from}`,
    all: `the ${days} days from ${from}`,
    startName: "the start of the period",
    endName: "the end of the period",
    startShort: "start of period",
    endShort: "end of period",
  };
}

/** `15 Apr 05:00` (UTC). */
export function formatStamp(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/**
 * `15 Apr 05:00 to 4 May 21:00 UTC`. A spell cut off at an edge of the period names the edge
 * instead of a time: `30 Jul 12:00 UTC to the end of 2027`.
 */
export function formatSpellRange(spell: Spell, period: PeriodInfo): string {
  if (spell.cutAtStart && spell.cutAtEnd) return period.all;
  const start = spell.cutAtStart ? period.startName : formatStamp(spell.startMs);
  const end = spell.cutAtEnd ? period.endName : formatStamp(spell.endMs);
  return spell.cutAtEnd ? `${start} UTC to ${end}` : `${start} to ${end} UTC`;
}

/** A table cell for the start or end of a spell: `15 Apr 05:00`, or `start of 2027` / `end of 2027`
 *  where the spell is cut off at the edge of the period. */
export function formatEdgeStamp(ms: number, cut: boolean, edge: "start" | "end", period: PeriodInfo): string {
  if (!cut) return formatStamp(ms);
  return edge === "start" ? period.startShort : period.endShort;
}

/** `23 d 3 h`, `27 h`: whole hours, because the data are hourly. Rounds the total first, so
 *  95.99999997 h reads `4 d 0 h`, never `3 d 24 h`. */
export function dayHour(hours: number): string {
  const total = Math.round(hours);
  const d = Math.floor(total / 24);
  const h = total % 24;
  return d > 0 ? `${d}${NBSP}d ${h}${NBSP}h` : `${h}${NBSP}h`;
}

/** The number and unit of a duration for a keynote: days from 2 days up, else whole hours. */
export function durationParts(seconds: number): { value: string; unit: string } {
  if (seconds >= 2 * 86_400) return { value: (seconds / 86_400).toFixed(1), unit: "days" };
  return { value: String(Math.round(seconds / 3_600)), unit: "hours" };
}

/** `19.7 days`, `46 hours`, joined by a non-breaking space. */
export function describeSeconds(seconds: number): string {
  const { value, unit } = durationParts(seconds);
  return `${value}${NBSP}${unit}`;
}

const percent1 = (fraction: number) => (fraction * 100).toFixed(1);
const percentText = (fraction: number) => `${percent1(fraction)}${NBSP}%`;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

// ── a body's longest hidden / visible stretch ──────────────────────────────────────────

interface Stretch {
  durationS: number;
  /** Cut off at an edge of the period: a lower bound. */
  censored: boolean;
  /** The dates, when the windows show them (never guessed). */
  spell: Spell | null;
  /** The text of the dates ("15 Apr 05:00 to 4 May 21:00 UTC"), or null. */
  range: string | null;
}

/** The service's own longest hidden stretch, with the dates found in the windows. If no gap
 *  in the windows matches the service's length (within one step), the dates are left out. */
export function longestHidden(
  summary: Pick<HorizonSummary, "longest_hidden_s" | "longest_hidden_censored" | "resolution_s" | "visible_windows">,
  startUtc: string,
  endUtc: string,
  period: PeriodInfo,
): Stretch {
  const spell = longestSpell(hiddenSpells(summary.visible_windows, startUtc, endUtc));
  const agrees = spell !== null && Math.abs(spell.durationS - summary.longest_hidden_s) <= summary.resolution_s;
  return {
    durationS: summary.longest_hidden_s,
    censored: summary.longest_hidden_censored,
    spell: agrees ? spell : null,
    range: agrees ? formatSpellRange(spell, period) : null,
  };
}

/** The service's own longest visible stretch, with the dates of the matching window. */
export function longestVisible(
  summary: Pick<HorizonSummary, "longest_visible_s" | "longest_visible_censored" | "resolution_s" | "visible_windows">,
  startUtc: string,
  endUtc: string,
  period: PeriodInfo,
): Stretch {
  const spell = longestSpell(visibleSpells(summary.visible_windows, startUtc, endUtc));
  const agrees = spell !== null && Math.abs(spell.durationS - summary.longest_visible_s) <= summary.resolution_s;
  return {
    durationS: summary.longest_visible_s,
    censored: summary.longest_visible_censored,
    spell: agrees ? spell : null,
    range: agrees ? formatSpellRange(spell, period) : null,
  };
}

const atLeast = (text: string, censored: boolean) => (censored ? `at least ${text}` : text);
const bound = (value: string, censored: boolean) => (censored ? `≥${NBSP}${value}` : value);

// ── the timeline pages: Overview and Illumination ──────────────────────────────────────

type Summary = Pick<
  HorizonSummary,
  | "visible_time_fraction"
  | "mean_visible_disk_fraction"
  | "longest_visible_s"
  | "longest_visible_censored"
  | "longest_hidden_s"
  | "longest_hidden_censored"
  | "resolution_s"
  | "any_truncated"
  | "visible_windows"
>;

/** The parts of a site timeline the answers read. A full `SiteTimeline` fits. */
export interface TimelineFacts {
  site: { name: string };
  start_utc: string;
  end_utc: string;
  step_s: number;
  sun: { terrain: Summary | null; astronomical: Summary };
  earth: { terrain: Summary | null; astronomical: Summary };
}

/** The line under the site name: what the numbers are of. */
export function basisLine(
  t: Pick<TimelineFacts, "start_utc" | "end_utc" | "step_s">,
  horizonAvailable: boolean,
  observerHeightM: number | null,
): string {
  const step = t.step_s === 3600 ? "one reading an hour" : `one reading every ${t.step_s} s`;
  return [
    periodInfo(t.start_utc, t.end_utc).all,
    step,
    horizonAvailable ? "240 m terrain map" : "flat horizon only (terrain skyline not available)",
    observerHeightM === null ? null : `eye height ${observerHeightM} m`,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}

/** The answer on the Overview: how sunny, how long the longest dark, how much Earth. */
export function overviewAnswer(t: TimelineFacts): Answer {
  const period = periodInfo(t.start_utc, t.end_utc);
  const sun = t.sun.terrain ?? t.sun.astronomical;
  const flatSun = t.sun.astronomical;
  const hasSkyline = t.sun.terrain !== null;
  const earth = t.earth.terrain ?? t.earth.astronomical;
  const name = t.site.name;

  const share = sun.visible_time_fraction;
  const shareText = percentText(share);
  const lead = sun.any_truncated ? `at most ${shareText}` : shareText;
  let headline: string;
  if (share >= 1) headline = `The Sun never sets at ${name} ${period.in}.`;
  else if (share <= 0) headline = `The Sun never clears the skyline at ${name} ${period.in}.`;
  else headline = `${name} is in sunlight ${lead} ${period.of}.`;

  const dark = longestHidden(sun, t.start_utc, t.end_utc, period);
  const sentences: string[] = [];
  if (hasSkyline && share > 0 && share < 1) {
    const diffPoints = (share - flatSun.visible_time_fraction) * 100;
    if (Math.abs(diffPoints) < 0.05) {
      sentences.push(`That matches a flat horizon (${percentText(flatSun.visible_time_fraction)}).`);
    } else {
      sentences.push(
        `That is ${Math.abs(diffPoints).toFixed(1)}${NBSP}percentage points ${diffPoints > 0 ? "more" : "less"} than a flat horizon would give (${percentText(flatSun.visible_time_fraction)}).`,
      );
    }
  } else if (!hasSkyline) {
    sentences.push("The terrain skyline is not available, so this assumes a flat horizon.");
  }
  if (dark.durationS > 0) {
    sentences.push(
      `The longest dark spell lasts ${atLeast(describeSeconds(dark.durationS), dark.censored)}${dark.range ? `, ${dark.range}` : ""}.`,
    );
  }

  const stats: StatFact[] = [];
  stats.push({
    id: "sunlit",
    label: "Sunlit time",
    value: percent1(share),
    unit: "%",
    hint: [
      sun.any_truncated ? "at most: some skyline rays left the map" : "any part of the Sun above the skyline",
      hasSkyline ? `flat horizon ${percentText(flatSun.visible_time_fraction)}` : "flat horizon only",
    ],
    source: "sun",
    tone: "sun",
  });
  stats.push(darkStat(sun, flatSun, hasSkyline, dark, "sun"));
  stats.push({
    id: "earth",
    label: "Earth in view",
    value: percent1(earth.visible_time_fraction),
    unit: "%",
    hint: earthViewHint(earth, t, period),
    source: "earth",
    tone: "earth",
  });
  return { headline, detail: sentences.join(" "), stats, sources: ["sun"] };
}

function darkStat(sun: Summary, flat: Summary, hasSkyline: boolean, dark: Stretch, source: EvidenceSource): StatFact {
  const none = dark.durationS === 0;
  const parts = durationParts(dark.durationS);
  const hint: string[] = [];
  if (none) hint.push("the Sun is never fully hidden");
  else {
    if (dark.range) hint.push(dark.range);
    if (dark.censored) hint.push("cut off at an edge of the period, so it may be longer");
  }
  if (hasSkyline) hint.push(`flat horizon ${bound(describeSeconds(flat.longest_hidden_s), flat.longest_hidden_censored)}`);
  return {
    id: "dark",
    label: "Longest dark spell",
    value: none ? "none" : bound(parts.value, dark.censored),
    unit: none ? undefined : parts.unit,
    hint,
    source,
    tone: "sun",
  };
}

function earthViewHint(earth: Summary, t: TimelineFacts, period: PeriodInfo): string[] {
  if (earth.visible_time_fraction <= 0) return [`Earth is never in view ${period.in}`];
  if (earth.longest_hidden_s <= 0) return [`Earth is in view all the time ${period.in}`];
  const gap = longestHidden(earth, t.start_utc, t.end_utc, period);
  return [`longest gap without Earth: ${atLeast(describeSeconds(gap.durationS), gap.censored)}`];
}

/** The answer on Illumination: how many stretches, and when the longest ones are. */
export function illuminationAnswer(t: TimelineFacts): Answer {
  const period = periodInfo(t.start_utc, t.end_utc);
  const sun = t.sun.terrain ?? t.sun.astronomical;
  const earth = t.earth.terrain ?? t.earth.astronomical;
  const hasSkyline = t.sun.terrain !== null;
  const sunStretches = sun.visible_windows.length;
  const earthStretches = earth.visible_windows.length;

  const earthPart =
    earthStretches === 0
      ? "Earth is never in view"
      : `Earth is in view in ${earthStretches} ${plural(earthStretches, "stretch", "stretches")}`;
  const headline =
    sunStretches === 0
      ? `The Sun never clears the skyline at ${t.site.name} ${period.in}.`
      : `At ${t.site.name} the Sun is up in ${sunStretches} ${plural(sunStretches, "stretch", "stretches")} ${period.in}, and ${earthPart}.`;

  const dark = longestHidden(sun, t.start_utc, t.end_utc, period);
  const sunny = longestVisible(sun, t.start_utc, t.end_utc, period);
  const outage = longestHidden(earth, t.start_utc, t.end_utc, period);
  const detail = hasSkyline ? "" : "The terrain skyline is not available, so these use a flat horizon.";

  const rangeHint = (s: Stretch, extra: string) => {
    const hint: string[] = [];
    if (s.range) hint.push(s.range);
    // A stretch that fills the whole period has nothing left to be cut off from.
    const wholePeriod = s.spell !== null && s.spell.cutAtStart && s.spell.cutAtEnd;
    if (s.censored && !wholePeriod) hint.push("cut off at an edge of the period, so it may be longer");
    if (hint.length === 0) hint.push(extra);
    return hint;
  };
  const stat = (
    id: string,
    label: string,
    s: Stretch,
    source: EvidenceSource,
    tone: "sun" | "earth",
    zero: string,
  ): StatFact => {
    const none = s.durationS === 0;
    const parts = durationParts(s.durationS);
    return {
      id,
      label,
      value: none ? "none" : bound(parts.value, s.censored),
      unit: none ? undefined : parts.unit,
      hint: none ? [zero] : rangeHint(s, "dates not available"),
      source,
      tone,
    };
  };
  return {
    headline,
    detail,
    sources: sunStretches === 0 ? ["sun"] : ["sun", "earth"],
    stats: [
      stat("dark", "Longest dark spell", dark, "sun", "sun", "the Sun is never fully hidden"),
      stat("sunny", "Longest sunny stretch", sunny, "sun", "sun", "the Sun never clears the skyline"),
      stat("outage", "Longest Earth outage", outage, "earth", "earth", "Earth is never out of view"),
    ],
  };
}

// ── Terrain ────────────────────────────────────────────────────────────────────────────

const deg1 = (value: number) => `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}`;

/** The answer on Terrain: how steep and how bumpy the ground is where the site is. */
export function terrainAnswer(siteName: string, t: Pick<SiteTerrain, "slope_at_site" | "footprint">): Answer {
  const slope = t.slope_at_site.slope_deg;
  const fp = t.footprint;
  const relief = fp.height_max_m - fp.height_min_m;
  const headline =
    slope === null
      ? `The slope at ${siteName} could not be measured here.`
      : `The ground at ${siteName} tilts ${deg1(slope)}°.`;
  const detail =
    fp.slope_p95_deg === null
      ? ""
      : `95${NBSP}% of the ground within ${fp.radius_m}${NBSP}m is flatter than ${deg1(fp.slope_p95_deg)}°, and heights there vary by ${relief.toFixed(1)}${NBSP}m. No line is drawn between safe and unsafe: set your own below.`;
  return {
    headline,
    detail,
    stats: [
      {
        id: "slope",
        label: "Slope at the site",
        value: slope === null ? "N/C" : deg1(slope),
        unit: slope === null ? undefined : "°",
        hint: [`measured over ${t.slope_at_site.baseline_m.toFixed(0)}${NBSP}m`],
        source: "terrain",
      },
      {
        id: "p95",
        label: `Steepest 5${NBSP}% of the landing area`,
        value: fp.slope_p95_deg === null ? "N/C" : deg1(fp.slope_p95_deg),
        unit: fp.slope_p95_deg === null ? undefined : "°",
        hint: [`ground within ${fp.radius_m}${NBSP}m, ${fp.cell_count} map cells`],
        source: "terrain",
      },
      {
        id: "rough",
        label: "Bumpiness",
        value: fp.roughness_rms_m === null ? "N/C" : fp.roughness_rms_m.toFixed(2),
        unit: fp.roughness_rms_m === null ? undefined : "m",
        hint: [`how far the ground bumps off a flat plane, over ${fp.roughness_baseline_m.toFixed(0)}${NBSP}m`],
        source: "terrain",
      },
    ],
  };
}

// ── Compare ────────────────────────────────────────────────────────────────────────────

const LEAD_PHRASE: Record<string, string> = {
  clear: "a clear lead over",
  moderate: "a moderate lead over",
  narrow: "a narrow lead over",
  tie: "tied with",
};

const score1 = (score: number | null | undefined) => (score === null || score === undefined ? null : (score * 100).toFixed(1));

type Cell = SiteComparison["rows"][number]["cells"][string];
const cellValue = (cell: Cell | undefined): number | null => (cell && typeof cell.value === "number" ? cell.value : null);

/** The answer on Compare, for the recommended site (or a plain "no site fits" when none qualifies). */
export function compareAnswer(c: SiteComparison): Answer {
  const rec = c.summary.recommendation;
  const period = periodInfo(c.start_utc, c.end_utc);
  const top = rec.ranking.find((e) => e.site_id === rec.site_id);
  if (rec.site_id === null || rec.site_id === undefined || !rec.name || !top) {
    return {
      headline: "No site fits this mission.",
      detail: rec.headline,
      stats: [],
    };
  }
  const runner = rec.ranking.find((e) => e.site_id === rec.runner_up_site_id);
  const topScore = score1(top.score);
  const runnerScore = score1(runner?.score);
  const lead = LEAD_PHRASE[rec.confidence];
  const detail = [
    topScore === null ? "" : `It scores ${topScore}${NBSP}out of 100`,
    runner && lead && runnerScore !== null ? `, ${lead} ${runner.name} (${runnerScore})` : "",
    topScore === null ? "" : ".",
    rec.confidence === "only_option" ? " It is the only site in the comparison." : "",
  ].join("");

  const row = c.rows.find((r) => r.site_id === rec.site_id);
  const sunShare = cellValue(row?.cells["sun_illuminated_fraction"]);
  const earthShare = cellValue(row?.cells["earth_visible_fraction"]);
  const dark = cellValue(row?.cells["sun_longest_hidden_s"]);
  const outage = cellValue(row?.cells["earth_longest_outage_s"]);
  const stats: StatFact[] = [
    {
      id: "fit",
      label: "Mission fit",
      value: topScore ?? "N/C",
      unit: topScore === null ? undefined : "/ 100",
      hint: ["our weights and scales are assumptions"],
      source: "mission",
    },
    {
      id: "sunlit",
      label: "Sunlit time",
      value: sunShare === null ? "N/C" : percent1(sunShare),
      unit: sunShare === null ? undefined : "%",
      hint: [dark === null ? "" : `longest dark spell ${describeSeconds(dark)}`, period.of].filter(Boolean),
      source: "sun",
      tone: "sun",
    },
    {
      id: "earth",
      label: "Earth in view",
      value: earthShare === null ? "N/C" : percent1(earthShare),
      unit: earthShare === null ? undefined : "%",
      hint: [outage === null ? "" : `longest gap without Earth: ${describeSeconds(outage)}`, period.of].filter(Boolean),
      source: "earth",
      tone: "earth",
    },
  ];
  return { headline: `${rec.name} is the best fit for this mission.`, detail, stats, sources: ["mission"] };
}

// ── Data ───────────────────────────────────────────────────────────────────────────────

/** The parts of a dataset the answer counts. A full `Dataset` fits. */
export interface DatasetFacts {
  provider: string;
  evidence_kind: string;
  local: { status: string; bytes_on_disk: number };
  files: ReadonlyArray<{ sha256: string | null }>;
}

/** The answer on Data: how many datasets, how many files carry a SHA-256, what is stored here. */
export function dataAnswer(datasets: readonly DatasetFacts[]): Answer {
  const total = datasets.length;
  const stored = datasets.filter((d) => d.local.status === "acquired").length;
  const remote = datasets.filter((d) => d.local.status === "remote_window").length;
  const missing = total - stored - remote;
  const files = datasets.reduce((sum, d) => sum + d.files.length, 0);
  const hashed = datasets.reduce((sum, d) => sum + d.files.filter((f) => f.sha256 !== null).length, 0);
  const raw = datasets.filter((d) => d.evidence_kind === "observation").length;
  const onDisk = datasets.reduce((sum, d) => sum + d.local.bytes_on_disk, 0);
  const nasa = total > 0 && datasets.every((d) => d.provider.startsWith("NASA"));

  const noun = `${nasa ? "NASA " : ""}${plural(total, "dataset", "datasets")}`;
  const rawText =
    raw === 0
      ? total === 1
        ? "It is not a raw measurement."
        : "None is a raw measurement."
      : `${raw} ${plural(raw, "is a raw measurement", "are raw measurements")}.`;
  const headline = `${total} ${noun} ${plural(total, "feeds", "feed")} these numbers. ${rawText}`;

  const parts: string[] = [];
  if (files > 0) parts.push(`${hashed} of ${files} ${plural(files, "file has", "files have")} a SHA-256 fingerprint.`);
  if (remote > 0) {
    parts.push(
      `${remote} ${plural(remote, "dataset is", "datasets are")} read from the source in small pieces and never stored whole, so ${plural(remote, "it has", "they have")} no fingerprint.`,
    );
  }
  if (missing > 0) parts.push(`${missing} ${plural(missing, "is", "are")} not on our server yet.`);

  const disk = onDisk >= 1e9 ? { value: (onDisk / 1e9).toFixed(2), unit: "GB" } : { value: (onDisk / 1e6).toFixed(1), unit: "MB" };
  return {
    headline,
    detail: parts.join(" "),
    stats: [
      {
        id: "datasets",
        label: "Datasets",
        value: String(total),
        hint: ["each is listed below with its files"],
        source: "registry",
      },
      {
        id: "hashed",
        label: "Files with a SHA-256 fingerprint",
        value: String(hashed),
        unit: `of ${files}`,
        hint: ["a fingerprint shows a file has not changed"],
        source: "registry",
      },
      {
        id: "stored",
        label: "Stored on our server",
        value: disk.value,
        unit: disk.unit,
        hint: [remote > 0 ? "the rest is read from the source when needed" : "all of it is here"],
        source: "registry",
      },
    ],
  };
}

// ── Site list: ranking by the shares the service gives ─────────────────────────────────

export type SiteSort = "name" | "sunlit" | "earth";

export interface SiteShares {
  sunlit: number | null;
  earth: number | null;
}

/**
 * Sorts catalogue sites by name (A to Z), sunlit share or Earth share (highest first). A site
 * without a value goes last; ties fall back to the name, so the order never jumps.
 */
export function sortSites<T extends { id: string; name: string }>(
  sites: readonly T[],
  shares: ReadonlyMap<string, SiteShares>,
  by: SiteSort,
): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  if (by === "name") return [...sites].sort(byName);
  const key: keyof SiteShares = by === "sunlit" ? "sunlit" : "earth";
  return [...sites].sort((a, b) => {
    const av = shares.get(a.id)?.[key] ?? null;
    const bv = shares.get(b.id)?.[key] ?? null;
    if (av === null && bv === null) return byName(a, b);
    if (av === null) return 1;
    if (bv === null) return -1;
    return bv - av || byName(a, b);
  });
}
