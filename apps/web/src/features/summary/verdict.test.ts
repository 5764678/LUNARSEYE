import { describe, expect, it } from "vitest";

import { piecesText, terrainSentence, verdictPieces, type VerdictFacts } from "./verdict";

const period = { of: "of 2027" };
// Connecting ridge, 2027: the service's own numbers; ranks as counted over the 27 sites.
const facts: VerdictFacts = {
  period,
  sunShare: 0.7352739726,
  sunFlat: 0.5730593607,
  darkS: 1_699_200,
  darkCut: false,
  earthShare: 0.5417808219,
  sunPlace: { rank: 3, of: 27, band: "top3" },
  earthPlace: { rank: 6, of: 27, band: "top-third" },
  slopePlace: { rank: 17, of: 27, band: "middle-third" },
  slopeDeg: 5.454,
};

describe("verdict", () => {
  it("writes the ranked sentence from the numbers", () => {
    expect(piecesText(verdictPieces(facts))).toBe(
      "One of the top 3 for sunlight (3rd of 27): the Sun is above the skyline 73.5 % of 2027 (+16.2 pts against a flat Moon), and the longest dark spell is 19.7 days. Earth is in view 54.2 % of the time (6th of 27). The ground is in the middle third for gentleness (slope 5.5°, 17th of 27).",
    );
  });

  it("leaves the ranks out, and does not guess them, while the 27 sites are still loading", () => {
    const text = piecesText(verdictPieces({ ...facts, sunPlace: null, earthPlace: null, slopePlace: null }));
    expect(text).toBe(
      "The Sun is above the skyline 73.5 % of 2027 (+16.2 pts against a flat Moon), and the longest dark spell is 19.7 days. Earth is in view 54.2 % of the time.",
    );
  });

  it("marks a cut dark spell as a lower bound and says so when the Sun is never fully hidden", () => {
    expect(piecesText(verdictPieces({ ...facts, darkCut: true }))).toContain("at least 19.7 days");
    expect(piecesText(verdictPieces({ ...facts, darkS: 0 }))).toContain("and it is never fully dark.");
  });

  it("tags only numbers with a source, and only the two body words with a hue", () => {
    const pieces = verdictPieces(facts);
    expect(pieces.filter((p) => p.source).map((p) => p.text)).toEqual(["73.5 %", "19.7 days", "54.2 %", "5.5°"]);
    expect(pieces.filter((p) => p.tone).map((p) => p.text)).toEqual(["sunlight", "Earth"]);
  });

  it("flips the Terrain sentence with the sign", () => {
    const helps = terrainSentence({ sunTerrain: 0.735, sunFlat: 0.573, belowLevelShare: 0.774, skylineMinDeg: -3.36, skylineMaxDeg: 1.29, surfaceHeightM: 1942 });
    expect(helps).toContain("Terrain helps here: in 77 % of directions the skyline is below the flat horizon");
    expect(helps).toContain("1,942 m above the reference sphere");
    const hurts = terrainSentence({ sunTerrain: 0.4, sunFlat: 0.6, belowLevelShare: 0.1, skylineMinDeg: -0.2, skylineMaxDeg: 8.3, surfaceHeightM: null });
    expect(hurts).toBe("Terrain hurts here: hills and crater walls rise up to +8.3° above the flat horizon and hide the Sun for longer than on a smooth Moon.");
    const same = terrainSentence({ sunTerrain: 0.5, sunFlat: 0.498, belowLevelShare: null, skylineMinDeg: null, skylineMaxDeg: null, surfaceHeightM: null });
    expect(same).toContain("makes little difference");
  });
});
