/**
 * The two sentences at the top of the panel, written from the numbers. Nothing here is typed in:
 * a different site gets its own sentence, and a number that is not there yet (the 27-site ranks
 * are still loading) is left out, never guessed. The words for a rank follow one printed rule
 * (rank.ts), so "one of the top 3" always means rank 1 to 3 of the sites that have a number.
 * Pure; tested in verdict.test.ts.
 */
import { describeSeconds, type PeriodInfo } from "@/shared/lib/answers";
import { deg, NBSP, pct } from "@/shared/lib/format";

import { ordinal, type Placement, type RankBand } from "./rank";

/** Which of the response's evidence objects a number belongs to; the panel maps it to the real one. */
export type VerdictSource = "sun" | "earth" | "slope";

export interface Piece {
  text: string;
  /** A data hue: only for the word that names the Sun or the Earth. */
  tone?: "sun" | "earth";
  /** Set on a number, so the panel can make it open its evidence. */
  source?: VerdictSource;
}

export interface VerdictFacts {
  period: Pick<PeriodInfo, "of">;
  sunShare: number;
  sunFlat: number | null;
  darkS: number;
  darkCut: boolean;
  earthShare: number;
  /** Where this site falls among the 27; null for each that is not known (yet). */
  sunPlace: Placement | null;
  earthPlace: Placement | null;
  slopePlace: Placement | null;
  slopeDeg: number | null;
}

const FOR_SUNLIGHT: Record<RankBand, string> = {
  best: "The best of the sites for ",
  top3: "One of the top 3 for ",
  "top-third": "In the top third for ",
  "middle-third": "In the middle third for ",
  "bottom-third": "In the bottom third for ",
  bottom3: "One of the lowest 3 for ",
  last: "The lowest of the sites for ",
};

const GENTLE: Record<RankBand, string> = {
  best: "the gentlest of the sites",
  top3: "one of the 3 gentlest",
  "top-third": "in the gentlest third",
  "middle-third": "in the middle third for gentleness",
  "bottom-third": "in the steepest third",
  bottom3: "one of the 3 steepest",
  last: "the steepest of the sites",
};

/** `3rd of 27`, or `6th shortest of 27` when the end that is rank 1 needs a word. */
export const rankText = (p: Placement, word?: string): string =>
  `${ordinal(p.rank)}${NBSP}${word ? `${word}${NBSP}` : ""}of${NBSP}${p.of}`;

export function verdictPieces(f: VerdictFacts): Piece[] {
  const out: Piece[] = [];
  const say = (text: string, extra: Omit<Piece, "text"> = {}) => out.push({ text, ...extra });

  // Sunlight.
  if (f.sunPlace) {
    say(FOR_SUNLIGHT[f.sunPlace.band]);
    say("sunlight", { tone: "sun" });
    say(` (${rankText(f.sunPlace)}): the Sun is above the skyline `);
  } else {
    say("The ");
    say("Sun", { tone: "sun" });
    say(" is above the skyline ");
  }
  say(pct(f.sunShare), { source: "sun" });
  say(` ${f.period.of}`);
  if (f.sunFlat !== null) {
    const pts = (f.sunShare - f.sunFlat) * 100;
    if (Math.abs(pts) >= 0.05) {
      say(` (${pts > 0 ? "+" : "−"}${Math.abs(pts).toFixed(1)}${NBSP}pts against a flat Moon)`);
    }
  }
  say(f.darkS > 0 ? `, and the longest dark spell is ${f.darkCut ? "at least " : ""}` : ", and it is never fully dark.");
  if (f.darkS > 0) {
    say(describeSeconds(f.darkS), { source: "sun" });
    say(".");
  }

  // Earth.
  say(" ");
  say("Earth", { tone: "earth" });
  say(" is in view ");
  say(pct(f.earthShare), { source: "earth" });
  say(f.earthPlace ? ` of the time (${rankText(f.earthPlace)}).` : " of the time.");

  // The ground.
  if (f.slopePlace && f.slopeDeg !== null) {
    say(` The ground is ${GENTLE[f.slopePlace.band]} (slope `);
    say(deg(f.slopeDeg, 1), { source: "slope" });
    say(`, ${rankText(f.slopePlace)}).`);
  }
  return out;
}

/** The sentence as plain text (for tests and for the reader of a screen reader label). */
export const piecesText = (pieces: readonly Piece[]): string => pieces.map((p) => p.text).join("");

// ── Terrain against a flat Moon ────────────────────────────────────────────────────────

export interface TerrainFacts {
  sunTerrain: number;
  sunFlat: number;
  /** The share of compass directions in which the skyline is below 0°; null with no skyline. */
  belowLevelShare: number | null;
  skylineMinDeg: number | null;
  skylineMaxDeg: number | null;
  surfaceHeightM: number | null;
}

/**
 * Why the Terrain column is not the Flat column, in one sentence that flips with the sign.
 * Terrain can give MORE Sun than a flat Moon (a high perch sees over the curve), and that looks
 * like an error unless it is said.
 */
export function terrainSentence(f: TerrainFacts): string {
  const pts = (f.sunTerrain - f.sunFlat) * 100;
  if (Math.abs(pts) < 1) {
    return `Terrain makes little difference to the Sun here: ${pct(f.sunTerrain)} with the real skyline, ${pct(f.sunFlat)} on a flat Moon.`;
  }
  if (pts > 0) {
    const where =
      f.belowLevelShare !== null && f.belowLevelShare >= 0.5
        ? `in ${Math.round(f.belowLevelShare * 100)}${NBSP}% of directions the skyline is below the flat horizon, as the ground falls away from the site${
            f.surfaceHeightM !== null ? ` (${Math.round(f.surfaceHeightM).toLocaleString("en-US")}${NBSP}m above the reference sphere)` : ""
          }`
        : f.skylineMinDeg !== null && f.skylineMaxDeg !== null
          ? `the skyline runs from ${signed(f.skylineMinDeg)} to ${signed(f.skylineMaxDeg)}, lower than a flat Moon would hide`
          : "the real skyline is lower than a flat Moon would hide";
    return `Terrain helps here: ${where}. So more of the Sun is in view than on a smooth Moon.`;
  }
  const high = f.skylineMaxDeg !== null && f.skylineMaxDeg > 0 ? ` up to ${signed(f.skylineMaxDeg, 1)}` : "";
  return `Terrain hurts here: hills and crater walls rise${high} above the flat horizon and hide the Sun for longer than on a smooth Moon.`;
}

/** `+1.29°` or `\u22123.36°`: always signed, so above and below the flat horizon read at a glance. */
const signed = (value: number, digits = 2): string => `${value < 0 ? "\u2212" : "+"}${Math.abs(value).toFixed(digits)}\u00b0`;
