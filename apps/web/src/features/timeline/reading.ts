/**
 * What the Sun or the Earth is doing at the cursor, in plain words: one state, one big line,
 * and what changes next. Pure functions (tested in `reading.test.ts`).
 */

import type { PeriodInfo } from "@/shared/lib/answers";
import { bodyState, nextChange, type BodyState } from "./calendar";
import { shortSpan } from "./insight";

/** The slice of a body series (`BodySeries`) read here. */
interface BodyArrays {
  azimuth_deg: readonly number[];
  elevation_deg: readonly number[];
  angular_radius_deg: readonly number[];
  astronomical_visible_fraction: readonly number[];
  terrain_visible_fraction: readonly number[] | null;
  terrain_horizon_elevation_deg: readonly number[] | null;
  terrain_truncated: readonly boolean[] | null;
  line_of_sight?: readonly string[] | null;
}

export interface Reading {
  azimuthDeg: number;
  elevationDeg: number;
  radiusDeg: number;
  /** The terrain skyline at the body's azimuth; null when it was not computed. */
  skylineDeg: number | null;
  /** Centre of the disc minus the skyline (or minus the flat horizon, 0°, when there is none). */
  clearanceDeg: number;
  /** Visible share of the disc: against the terrain where computed, else the flat horizon. */
  visible: number;
  flat: number;
  truncated: boolean;
  los: string | null;
}

export function reading(body: BodyArrays, i: number): Reading {
  const skyline = body.terrain_horizon_elevation_deg?.[i] ?? null;
  const elevation = body.elevation_deg[i]!;
  return {
    azimuthDeg: body.azimuth_deg[i]!,
    elevationDeg: elevation,
    radiusDeg: body.angular_radius_deg[i]!,
    skylineDeg: skyline,
    clearanceDeg: elevation - (skyline ?? 0),
    visible: body.terrain_visible_fraction?.[i] ?? body.astronomical_visible_fraction[i]!,
    flat: body.astronomical_visible_fraction[i]!,
    truncated: body.terrain_truncated?.[i] ?? false,
    los: body.line_of_sight?.[i] ?? null,
  };
}

export type Name = "Sun" | "Earth";

/** A glyph and a word, so the state never rests on colour alone. */
export function stateChip(name: Name, r: Reading): { state: BodyState; text: string } {
  const state = bodyState(r.visible);
  if (name === "Sun") {
    const text = state === "full" ? "● Fully in view" : state === "part" ? "◐ Partly in view" : "○ Hidden below the skyline";
    return { state, text };
  }
  if (state === "full") return { state, text: "● In line of sight" };
  if (state === "part") return { state, text: "◐ Partly in line of sight" };
  return { state, text: r.los === "terrain_obstructed" ? "○ Blocked by terrain" : "○ Below the horizon" };
}

/** The one big line: how far below or above the skyline, or how much of the disc shows. */
export function bigLine(r: Reading): string {
  const where = r.skylineDeg === null ? "horizon" : "skyline";
  const state = bodyState(r.visible);
  if (state === "part") return `${Math.round(r.visible * 100)} % of the disc in view`;
  if (state === "hidden") return r.clearanceDeg < 0 ? `${Math.abs(r.clearanceDeg).toFixed(1)}° below the ${where}` : "Hidden behind terrain";
  return `${Math.abs(r.clearanceDeg).toFixed(1)}° above the ${where}`;
}

/** The next change in state: `first light`, `4 May 21:00 UTC`, `in 5.4 d`; or none before the end. */
export function nextLine(
  name: Name,
  series: readonly number[],
  i: number,
  cells: number,
  startMs: number,
  period: PeriodInfo,
): { label: string; ms: number | null; in: string } {
  const now = bodyState(series[i] ?? 0);
  const change = nextChange(series, i, cells, startMs);
  if (!change) return { label: `no change before ${period.endName}`, ms: null, in: "" };
  const label =
    change.to === "hidden"
      ? "out of view from"
      : change.to === "part"
        ? now === "hidden"
          ? name === "Sun"
            ? "first light"
            : "Earth rises"
          : "starts to disappear"
        : "fully in view from";
  return { label, ms: change.ms, in: `in ${shortSpan(change.hours)}` };
}
