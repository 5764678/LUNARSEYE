/** A space that never breaks. A number and its unit (`73.5 %`, `20 m`) must stay on one line:
 *  a "73.5" left alone at the end of a line and a "%" on the next is a misreading risk.
 *  Same width as a normal space in Plex Sans; U+00A0 is also right inside Plex Mono. */
export const NBSP = " ";

/** `20 m`, `5.7 d`: value, a non-breaking space, unit. A degree sign attaches directly (`5.45°`). */
export const withUnit = (value: string | number, unit: string): string =>
  unit === "°" ? `${value}°` : `${value}${NBSP}${unit}`;

/** A number rounded to `digits` with its unit; null stays null so callers can say "not computed". */
export const quantity = (value: number | null | undefined, digits: number, unit: string): string | null =>
  value == null ? null : withUnit(value.toFixed(digits), unit);

/** A bound sign ("≤", "≥") that stays with its number. */
export const bound = (sign: "≤" | "≥", text: string): string => `${sign}${NBSP}${text}`;

export const pct = (fraction: number, digits = 1) => withUnit((fraction * 100).toFixed(digits), "%");

export const deg = (value: number, digits = 2) =>
  `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}°`;

/** `5.7 d`, `13.2 h`; a censored run is a lower bound and is shown as "≥". */
export function duration(seconds: number, censored = false): string {
  if (seconds === 0) return "none";
  const text =
    seconds >= 2 * 86_400
      ? withUnit((seconds / 86_400).toFixed(1), "d")
      : withUnit((seconds / 3_600).toFixed(1), "h");
  return censored ? bound("≥", text) : text;
}

/** Split "73.5" into ["73", "5"] so a big number can tuck its decimal point (`.dp`). A value
 *  without a decimal point, or with anything but digits around it ("−0.85", "≥ 3.0"), comes
 *  back as [value, null] and is drawn as it is. */
export function splitDecimalPoint(value: string): [string, string | null] {
  const match = /^(\d+)\.(\d+)$/.exec(value);
  return match ? [match[1]!, match[2]!] : [value, null];
}

/** For sentences written elsewhere (the API's headlines, methods and limits): put a
 *  non-breaking space between a number and its unit, so "88.3 %" or "20 m" cannot be split
 *  across two lines. Only `%`, `°`, `km`, `m`, `d`, `h` directly after a digit and a space;
 *  "3 measures" and "5 days" are left alone. */
export const tightenUnits = (text: string): string =>
  text.replace(/(\d) (?=(?:%|°|km|m|d|h)(?![\p{L}\p{N}]))/gu, `$1${NBSP}`);
