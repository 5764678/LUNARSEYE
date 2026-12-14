import { describe, expect, it } from "vitest";

import { GLOSSARY, GLOSSARY_GROUPS, TAG_LEGEND } from "./glossary";

describe("glossary", () => {
  it("has unique ids and only known groups", () => {
    const ids = GLOSSARY.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of GLOSSARY) expect(GLOSSARY_GROUPS).toContain(entry.group);
    for (const group of GLOSSARY_GROUPS) expect(GLOSSARY.some((e) => e.group === group)).toBe(true);
  });

  it("defines the terms the information review found undefined", () => {
    const terms = GLOSSARY.map((e) => e.term).join(" | ");
    for (const word of ["Terrain and Flat", "Skyline", "≥ at least", "DEM", "SPICE", "UTC", "LOLA", "PGDA", "Azimuth", "Elevation", "SHA-256", "Mission fit", "Dark spell", "Earth outage"]) {
      expect(terms).toContain(word);
    }
  });

  it("keeps each definition short and plain", () => {
    for (const entry of GLOSSARY) {
      const words = entry.definition.split(/\s+/).length;
      expect(words, entry.id).toBeLessThanOrEqual(45);
      expect(entry.definition.endsWith("."), entry.id).toBe(true);
    }
  });

  it("explains every evidence tag the app can show, plus N/C", () => {
    expect(TAG_LEGEND.map((t) => t.kind)).toEqual([
      "observation",
      "derived_product",
      "model",
      "calculation",
      "assumption",
      "placeholder",
      "none",
    ]);
    expect(TAG_LEGEND.map((t) => t.tag)).toEqual(["OBS", "DERIVED", "MODEL", "CALC", "ASSUMED", "PLACEHOLDER", "N/C"]);
  });
});
