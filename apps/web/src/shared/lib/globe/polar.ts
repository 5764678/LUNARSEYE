/**
 * Pure helpers for the south-pole view of the Overview globe: rings, spokes, the day/night
 * line, the pin colour ramp, a scale bar and the site ranking. No React, no three.js, no
 * fetches: everything here is tested on its own.
 *
 * Nothing is invented. Distances are great-circle distances on the lunar reference sphere
 * (1737.4 km), the sunlit share is whatever the service returned, and the day/night line is
 * the geometric one (the Sun on the horizon of a smooth sphere), not a terrain-aware one.
 */
import {
  bodyFixedToScene,
  REFERENCE_RADIUS_KM,
  sceneToBodyFixed,
  selenographicToScene,
  type Vec3,
} from "@/shared/lib/geo/selenographic";

const RAD = Math.PI / 180;

/** The rings drawn on the globe: 80° S is the edge of the polar map data, 89° S the centre. */
export const RING_LATITUDES_DEG = [-80, -85, -89] as const;
/** The four meridians named on the globe (east longitude). */
export const MERIDIAN_LONGITUDES_DEG = [0, 90, 180, 270] as const;

/** Distance along the surface from the south pole, in km. */
export function distanceFromPoleKm(latDeg: number): number {
  return REFERENCE_RADIUS_KM * (latDeg + 90) * RAD;
}

/** Scene-space points (x, y, z, ...) of a parallel, `segments` steps round, at `radius`. */
export function ringPoints(latDeg: number, radius: number, segments = 180): number[] {
  const out: number[] = [];
  for (let i = 0; i < segments; i++) out.push(...selenographicToScene(latDeg, (360 * i) / segments, radius));
  return out;
}

/** Scene-space points of a meridian from `fromLatDeg` to `toLatDeg`, both ends included. */
export function meridianPoints(
  lonDeg: number,
  fromLatDeg: number,
  toLatDeg: number,
  radius: number,
  steps = 24,
): number[] {
  const out: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const lat = fromLatDeg + ((toLatDeg - fromLatDeg) * i) / steps;
    out.push(...selenographicToScene(lat, lonDeg, radius));
  }
  return out;
}

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * Scene-space points of the day/night line: the great circle at 90° from the Sun, where the Sun
 * stands on the horizon of a smooth sphere. `sunBodyFixed` is the MOON_ME direction to the Sun.
 */
export function terminatorPoints(sunBodyFixed: Vec3, radius: number, segments = 360): number[] {
  const s = unit(sunBodyFixed);
  // Any axis that is not (nearly) parallel to the Sun gives a first direction on the circle.
  const seed: Vec3 = Math.abs(s[2]) > 0.99 ? [1, 0, 0] : [0, 0, 1];
  const u = unit(cross(s, seed));
  const v = cross(s, u);
  const out: number[] = [];
  for (let i = 0; i < segments; i++) {
    const t = (2 * Math.PI * i) / segments;
    const c = Math.cos(t);
    const d = Math.sin(t);
    const p: Vec3 = [c * u[0] + d * v[0], c * u[1] + d * v[1], c * u[2] + d * v[2]];
    out.push(...bodyFixedToScene([p[0] * radius, p[1] * radius, p[2] * radius]));
  }
  return out;
}

/**
 * East longitudes (degrees, 0..360) where the day/night line crosses a parallel: none, or two.
 * A point at latitude `lat` and longitude `lon` is on the line when its dot product with the Sun
 * direction is zero: `cos(lat)(sx cos lon + sy sin lon) + sin(lat) sz = 0`.
 */
export function terminatorCrossingsDeg(sunBodyFixed: Vec3, latDeg: number): number[] {
  const [sx, sy, sz] = unit(sunBodyFixed);
  const a = Math.hypot(sx, sy);
  if (a < 1e-9) return [];
  const c = (-Math.tan(latDeg * RAD) * sz) / a;
  if (Math.abs(c) > 1) return [];
  const centre = Math.atan2(sy, sx);
  const half = Math.acos(c);
  return [centre + half, centre - half].map((r) => (((r / RAD) % 360) + 360) % 360);
}

// ── the flat map ──────────────────────────────────────────────────────────────────────

/**
 * Polar stereographic position on the map plane, in km, for the south polar map: 0° E is up
 * (+y), 90° E is right (+x), as seen from above the south pole. The scale is true at the pole
 * (rho = 2R tan(colatitude / 2)), so it stretches by 0.8 % at 80° S.
 */
export function polarStereographicKm(latDeg: number, lonDeg: number): { x: number; y: number } {
  const colat = (latDeg + 90) * RAD;
  const rho = 2 * REFERENCE_RADIUS_KM * Math.tan(colat / 2);
  const lon = lonDeg * RAD;
  return { x: rho * Math.sin(lon), y: rho * Math.cos(lon) };
}

/** Latitude and east longitude (degrees) of a MOON_ME direction. */
export function latLonOf([x, y, z]: Vec3): { latDeg: number; lonDeg: number } {
  const lon = (Math.atan2(y, x) / RAD + 360) % 360;
  return { latDeg: Math.atan2(z, Math.hypot(x, y)) / RAD, lonDeg: lon };
}

/**
 * The day/night line on the south polar map: runs of (x, y) points in km, each run an unbroken
 * stretch of the great circle that lies within `maxKm` of the pole. Empty when the line stays
 * farther away than that.
 */
export function terminatorMapRuns(sunBodyFixed: Vec3, maxKm: number, segments = 1440): Array<Array<{ x: number; y: number }>> {
  type P = { x: number; y: number };
  const pts = terminatorPoints(sunBodyFixed, 1, segments);
  const runs: P[][] = [];
  let run: P[] = [];
  let startsInside = false;
  for (let i = 0; i < segments; i++) {
    const { latDeg, lonDeg } = latLonOf(sceneToBodyFixed([pts[3 * i]!, pts[3 * i + 1]!, pts[3 * i + 2]!]));
    const p = latDeg < 0 ? polarStereographicKm(latDeg, lonDeg) : null;
    const inside = p !== null && Math.hypot(p.x, p.y) <= maxKm;
    if (i === 0) startsInside = inside;
    if (inside) run.push(p!);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  // The circle is closed: a stretch that runs off the end and carries on at the start is one run.
  if (startsInside && run.length > 0 && runs.length > 1) {
    const tail = runs.pop()!;
    runs[0] = [...tail, ...runs[0]!];
  }
  return runs;
}

// ── pin colour ────────────────────────────────────────────────────────────────────────

export type Rgb = readonly [number, number, number];

/** `#rgb` or `#rrggbb` to 0..255 channels; null for anything else. */
export function parseHex(text: string): Rgb | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (!m) return null;
  const h = m[1]!.length === 3 ? [...m[1]!].map((x) => x + x).join("") : m[1]!;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

const hex2 = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");
export const toHex = ([r, g, b]: Rgb): string => `#${hex2(r)}${hex2(g)}${hex2(b)}`;

/** Position of `value` between the smallest and largest of the sites, 0..1 (0.5 when all equal). */
export function normalise(value: number, min: number, max: number): number {
  if (!(max > min)) return 0.5;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/** A colour on a ramp of evenly spaced stops (the `--ramp-sun-*` tokens), blended in sRGB. */
export function rampColour(stops: readonly Rgb[], t: number): string {
  if (stops.length === 0) return "#000000";
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  if (stops.length === 1) return toHex(stops[0]!);
  const f = x - i;
  const a = stops[i]!;
  const b = stops[i + 1]!;
  return toHex([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
}

// ── ranking and range ─────────────────────────────────────────────────────────────────

export interface ShareRange {
  min: number;
  max: number;
  /** How many sites have a value. */
  count: number;
}

/** Smallest and largest sunlit share among the sites that have one; null when none does. */
export function shareRange(values: ReadonlyArray<number | null | undefined>): ShareRange | null {
  const have = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (have.length === 0) return null;
  return { min: Math.min(...have), max: Math.max(...have), count: have.length };
}

/** Rank 1 is the sunniest. Sites without a share get no rank; ties are ordered by name. */
export function sunlitRanks<T extends { id: string; name: string }>(
  sites: readonly T[],
  sunlit: ReadonlyMap<string, number | null>,
): Map<string, number> {
  const ranked = sites
    .filter((s) => typeof sunlit.get(s.id) === "number")
    .sort(
      (a, b) =>
        (sunlit.get(b.id) as number) - (sunlit.get(a.id) as number) ||
        a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
    );
  return new Map(ranked.map((s, i) => [s.id, i + 1]));
}

/** The farthest of the sites from the pole, in km (surface distance). */
export function farthestFromPoleKm(sites: ReadonlyArray<{ latitude_deg: number }>): number {
  return sites.reduce((far, s) => Math.max(far, distanceFromPoleKm(s.latitude_deg)), 0);
}

// ── scale bar ─────────────────────────────────────────────────────────────────────────

const SCALE_STEPS_KM = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

/**
 * The round length (1, 2, 5, 10, 20, 50 ... km) whose bar is the longest that still fits
 * `maxPx`; its length in px is returned too. Null when the scale is not usable.
 */
export function niceScale(pxPerKm: number, maxPx = 140): { km: number; px: number } | null {
  if (!(pxPerKm > 0) || !Number.isFinite(pxPerKm)) return null;
  let pick: number | null = null;
  for (const km of SCALE_STEPS_KM) if (km * pxPerKm <= maxPx) pick = km;
  return pick === null ? null : { km: pick, px: pick * pxPerKm };
}
