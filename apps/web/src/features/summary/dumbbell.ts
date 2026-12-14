/**
 * The "Terrain against Flat Moon" rows: eight numbers the service already gives for each of the
 * two horizons, put in one plain list. Terrain is the real skyline (LOLA 240 m terrain, out to
 * 200 km); Flat Moon is a smooth Moon whose horizon is 0° in every direction. Pure; tested in
 * dumbbell.test.ts.
 */
import type { HorizonSummary } from "@/shared/api/client";
import { bound, duration, NBSP, pct } from "@/shared/lib/format";

import type { BestEnd } from "./rank";

export type RowKind = "share" | "span";

export interface DumbbellRow {
  id: string;
  body: "sun" | "earth";
  label: string;
  /** One line that says what the number counts. */
  hint: string;
  kind: RowKind;
  /** A share (0 to 1) or a length of time (seconds); null when there is no terrain horizon. */
  terrain: number | null;
  flat: number;
  /** A length of time still going at the end of the period: its true length is longer. */
  terrainCut: boolean;
  flatCut: boolean;
  /** The terrain share may be an upper bound (a ray left the map). */
  terrainUpper: boolean;
  /** The end of the axis, in the same unit as the values. */
  axisMax: number;
  /** Whether a bigger number is the better end for the rank (shown beside the row). */
  rankKey: "sunlit" | "darkS" | "earth" | "outageS" | null;
  best: BestEnd | null;
}

const MINUS = "−";
const DAY_S = 86_400;
/** Axis ends for a span row, in days: the smallest one that holds both numbers. */
const SPAN_STOPS_D = [2, 5, 10, 15, 30, 60, 90, 180, 365, 730];

/** The smallest "round" axis end (seconds) that holds `seconds`, never above the period. */
export function spanAxisMax(seconds: number, periodS: number): number {
  const days = seconds / DAY_S;
  const stop = SPAN_STOPS_D.find((d) => d >= days) ?? Math.ceil(days);
  return Math.min(stop * DAY_S, Math.max(periodS, DAY_S));
}

/** `+16.2 pts` or `−4.4 pts`: a change between two shares, from the unrounded numbers. */
export function shareDelta(terrain: number, flat: number): string {
  const pts = (terrain - flat) * 100;
  if (Math.abs(pts) < 0.05) return `0.0${NBSP}pts`;
  return `${pts > 0 ? "+" : MINUS}${Math.abs(pts).toFixed(1)}${NBSP}pts`;
}

/** `−117.8 d` or `+1.2 d`; whole hours when both spells are under two days. */
export function spanDelta(terrainS: number, flatS: number): string {
  const diff = terrainS - flatS;
  const days = Math.max(terrainS, flatS) >= 2 * DAY_S;
  const value = days ? Math.abs(diff) / DAY_S : Math.abs(diff) / 3_600;
  const text = days ? value.toFixed(1) : Math.round(value).toString();
  if (Number(text) === 0) return days ? `0.0${NBSP}d` : `0${NBSP}h`;
  return `${diff > 0 ? "+" : MINUS}${text}${NBSP}${days ? "d" : "h"}`;
}

/** The text of one cell: `73.5 %`, `19.7 d`, `≥ 154.5 d`, `≤ 5.0 %`. */
export function cellText(row: DumbbellRow, side: "terrain" | "flat"): string {
  const value = side === "terrain" ? row.terrain : row.flat;
  if (value === null) return "not computed";
  if (row.kind === "share") {
    const text = pct(value);
    return side === "terrain" && row.terrainUpper ? bound("≤", text) : text;
  }
  return duration(value, side === "terrain" ? row.terrainCut : row.flatCut);
}

/**
 * The change chip for a row. Two lower bounds cannot be subtracted (their true gap is not
 * known), so a row where both ends were cut off says so instead of showing a number.
 */
export function changeText(row: DumbbellRow): { text: string; cut: boolean } | null {
  if (row.terrain === null) return null;
  if (row.kind === "share") return { text: shareDelta(row.terrain, row.flat), cut: false };
  if (row.terrainCut || row.flatCut) return { text: "cut by the period end", cut: true };
  return { text: spanDelta(row.terrain, row.flat), cut: false };
}

interface Inputs {
  terrain: HorizonSummary | null;
  flat: HorizonSummary;
}

/** The four rows for one body. `periodS` is the length of the analysis window. */
export function bodyRows(body: "sun" | "earth", { terrain, flat }: Inputs, periodS: number): DumbbellRow[] {
  const sun = body === "sun";
  const spec = sun
    ? {
        mean: ["Average Sun disc in view", "On average, how much of the Sun’s disc stood above the skyline each hour."],
        time: ["Sunlit time", "Hours with any part of the Sun’s disc above the skyline."],
        hidden: ["Longest dark spell", "The longest time the whole Sun stayed below the skyline."],
        visible: ["Longest sunlit run", "The longest time in a row with some Sun above the skyline."],
      }
    : {
        mean: ["Average Earth disc in view", "On average, how much of Earth’s disc stood above the skyline each hour."],
        time: ["Earth in view", "Hours with a clear line of sight to Earth."],
        hidden: ["Longest gap without Earth", "The longest time Earth stayed out of view."],
        visible: ["Longest time Earth stays in view", "The longest time in a row with Earth in view."],
      };
  const upper = terrain?.any_truncated === true;
  const make = (
    id: string,
    kind: RowKind,
    [label, hint]: readonly string[],
    pick: (s: HorizonSummary) => number,
    cut: ((s: HorizonSummary) => boolean) | null,
    rankKey: DumbbellRow["rankKey"],
    best: BestEnd | null,
  ): DumbbellRow => {
    const terrainValue = terrain ? pick(terrain) : null;
    const flatValue = pick(flat);
    return {
      id: `${body}-${id}`,
      body,
      label: label!,
      hint: hint!,
      kind,
      terrain: terrainValue,
      flat: flatValue,
      terrainCut: terrain && cut ? cut(terrain) : false,
      flatCut: cut ? cut(flat) : false,
      terrainUpper: kind === "share" && upper,
      axisMax: kind === "share" ? 1 : spanAxisMax(Math.max(terrainValue ?? 0, flatValue), periodS),
      rankKey,
      best,
    };
  };
  return [
    make("mean", "share", spec.mean, (s) => s.mean_visible_disk_fraction, null, null, null),
    make("time", "share", spec.time, (s) => s.visible_time_fraction, null, sun ? "sunlit" : "earth", "high"),
    make("hidden", "span", spec.hidden, (s) => s.longest_hidden_s, (s) => s.longest_hidden_censored, sun ? "darkS" : "outageS", "low"),
    make("visible", "span", spec.visible, (s) => s.longest_visible_s, (s) => s.longest_visible_censored, null, null),
  ];
}
