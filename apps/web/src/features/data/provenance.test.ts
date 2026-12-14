import { describe, expect, it } from "vitest";

import { NBSP as NB } from "@/shared/lib/format";

import registry from "./fixtures/datasets.json";
import siteList from "./fixtures/sites.json";
import timeline from "./fixtures/timeline-connecting-ridge-year.json";
import {
  coverageSummary,
  evidenceTally,
  followNumber,
  formatBytes,
  hashRows,
  mapRings,
  mapSites,
  parseCoverageLatDeg,
  parseResolutionM,
  shortHash,
  sourceEvidence,
  sourceFacts,
  verifyCommand,
  type DatasetRecord,
  type FollowInput,
  type TallyInput,
} from "./provenance";

// Real responses from the live service (see fixtures/*.json).
const datasets = registry.datasets as unknown as DatasetRecord[];
const facts = datasets.map(sourceFacts);
const byId = (id: string) => facts.find((f) => f.id === id)!;
const tl = timeline as unknown as FollowInput & TallyInput["timeline"];

describe("sizes and hashes", () => {
  it("never rounds a small file to zero and names the unit", () => {
    expect(formatBytes(null)).toBe("size unknown");
    expect(formatBytes(512)).toBe(`512${NB}B`);
    expect(formatBytes(4_990)).toBe(`5.0${NB}kB`);
    expect(formatBytes(29_062_688)).toBe(`29.1${NB}MB`);
    expect(formatBytes(2_696_082_051)).toBe(`2.70${NB}GB`);
  });

  it("cuts the stub and splits a hash into four rows of 16", () => {
    const sha = byId("lola-ldem-75s-240m").main!.sha256!;
    expect(shortHash(sha)).toBe("d031efe2");
    expect(hashRows(sha)).toEqual(["d031efe2611b17df", "bf3c158f5e15dc04", "cd571934" + "9dcbf638", "4bb21fd97697c490"]);
    expect(hashRows(sha).join("")).toBe(sha);
  });
});

describe("dataset records (real registry)", () => {
  it("reads the detail and the edge of the cap from the title", () => {
    expect(parseResolutionM("LOLA GDR south-polar stereographic DEM, 75°S–90°S, 240 m/pixel")).toBe(240);
    expect(parseResolutionM("PGDA LOLA south-pole DEM, 80°S–90°S, 20 m/pixel (LDEM_80S_20MPP_ADJ)")).toBe(20);
    expect(parseCoverageLatDeg("LOLA GDR south-polar stereographic DEM, 75°S–90°S, 240 m/pixel")).toBe(75);
    expect(parseResolutionM("NASA SVS CGI Moon Kit — global color map (visualization only)")).toBeNull();
    expect(parseCoverageLatDeg("NAIF SPICE generic kernel set for lunar surface geometry")).toBeNull();
  });

  it("adds up the size, counts the hashes and picks the file to show", () => {
    const ldem = byId("lola-ldem-75s-240m");
    expect(ldem.bytesTotal).toBe(4_990 + 29_062_688);
    expect(ldem.hashedFiles).toBe(2);
    expect(ldem.main!.name).toBe("LDEM_75S_240M.IMG"); // the file marked "data", not the label
    expect(ldem.resolutionM).toBe(240);
    expect(ldem.coverageLatDeg).toBe(75);

    const naif = byId("naif-generic-kernels-lunar");
    expect(naif.files).toHaveLength(5);
    expect(naif.main!.name).toBe("de440s.bsp"); // no "data" role: the largest file
    expect(naif.resolutionM).toBeNull();
  });

  it("tells a stored dataset from the one that is only read over the web", () => {
    expect(facts.map((f) => [f.id, f.state])).toEqual([
      ["lola-ldem-75s-240m", "stored"],
      ["naif-generic-kernels-lunar", "stored"],
      ["nasa-svs-cgi-moon-kit", "stored"],
      ["pgda-lola-20mpp-80s", "remote"],
    ]);
    const pgda = byId("pgda-lola-20mpp-80s");
    expect(pgda.main!.sha256).toBeNull();
    expect(pgda.hashedFiles).toBe(0);
    expect(pgda.bytesTotal).toBe(2_696_082_051);
    expect(pgda.bytesOnDisk).toBe(0);
  });

  it("marks a dataset with an unhashed stored file as incomplete", () => {
    const broken: DatasetRecord = {
      ...datasets[0]!,
      files: datasets[0]!.files.map((f, i) => (i === 0 ? { ...f, sha256: null } : f)),
    };
    expect(sourceFacts(broken).state).toBe("incomplete");
    expect(sourceFacts({ ...datasets[0]!, local: { ...datasets[0]!.local, status: "missing" } }).state).toBe("incomplete");
  });

  it("falls back to the registry's own words for a dataset it has no plain name for", () => {
    const unknown = sourceFacts({ ...datasets[0]!, id: "some-new-dataset" });
    expect(unknown.name).toBe("LOLA GDR south-polar stereographic DEM");
    expect(unknown.gives.length).toBeGreaterThan(10);
  });

  it("builds a verify command only for a dataset that can be acquired", () => {
    expect(verifyCommand(byId("lola-ldem-75s-240m"))).toBe("uv run lunaris-data verify lola-ldem-75s-240m");
    expect(verifyCommand(byId("pgda-lola-20mpp-80s"))).toBeNull();
  });

  it("gives the drawer the remote caveat instead of a hash for the unhashed file", () => {
    const e = sourceEvidence(byId("pgda-lola-20mpp-80s"));
    expect(e.kind).toBe("derived_product");
    expect(e.sources?.[0]?.sha256).toBeNull();
    expect(e.limitations?.[0]).toMatch(/never stored whole/);
    expect(sourceEvidence(byId("lola-ldem-75s-240m")).sources?.[0]?.sha256).toBe(byId("lola-ldem-75s-240m").main!.sha256);
  });
});

describe("counts per evidence tag", () => {
  const tally = evidenceTally({
    datasets,
    sites: siteList as unknown as TallyInput["sites"],
    timeline: tl,
  });
  const row = (kind: string) => tally.rows.find((r) => r.kind === kind)!;

  it("lists all six tags, most trusted first", () => {
    expect(tally.rows.map((r) => r.kind)).toEqual([
      "observation",
      "derived_product",
      "model",
      "calculation",
      "assumption",
      "placeholder",
    ]);
  });

  it("counts the loaded datasets, site positions and Sun and Earth results", () => {
    expect(row("observation").count).toBe(0);
    expect(row("derived_product").count).toBe(3 + 27); // 3 datasets + 27 site positions
    expect(row("derived_product").parts.map((p) => [p.count, p.text])).toEqual([
      [3, "datasets"],
      [27, "site positions"],
    ]);
    expect(row("model").count).toBe(1 + 2); // NAIF + the Sun and Earth directions
    expect(row("calculation").count).toBe(3); // horizon mask, Sun visibility, Earth visibility
    expect(row("calculation").parts[0]!.text).toBe("results for Connecting ridge");
    expect(row("calculation").parts[0]!.detail).toBe("horizon mask, Sun visibility, Earth visibility");
    expect(row("assumption").count).toBe(0);
    expect(row("placeholder").count).toBe(0);
  });

  it("adds up to everything it counted, and says what that was", () => {
    expect(tally.rows.reduce((s, r) => s + r.count, 0)).toBe(4 + 27 + 5);
    expect(tally.scope).toEqual(["4 dataset records", "27 site positions", "5 results for Connecting ridge"]);
  });

  it("counts only what is loaded", () => {
    const early = evidenceTally({ datasets });
    expect(early.rows.reduce((s, r) => s + r.count, 0)).toBe(4);
    expect(early.scope).toEqual(["4 dataset records"]);
    expect(evidenceTally({}).rows.every((r) => r.count === 0)).toBe(true);
  });

  it("ignores a kind it does not know rather than inventing a row", () => {
    const t = evidenceTally({ datasets: [{ evidence_kind: "rumour" }, { evidence_kind: "model" }] });
    expect(t.rows.reduce((s, r) => s + r.count, 0)).toBe(1);
  });
});

describe("follow one number (real timeline, Connecting ridge, 2027)", () => {
  const f = followNumber(tl);

  it("counts the lit hours from the series and they agree with the service's share", () => {
    expect(f.readings).toBe(8760);
    expect(f.lit).toBe(6441);
    expect(f.countAgrees).toBe(true);
    expect(f.share).toBeCloseTo(6441 / 8760, 9);
    expect((f.share * 100).toFixed(1)).toBe("73.5");
    expect(f.unit).toBe("hours");
    expect(f.skyline).toBe(true);
  });

  it("reads the horizon mask and the Sun directions", () => {
    expect(f.azimuths).toBe(1440);
    expect(f.stepDeg).toBe(0.25);
    expect(f.rayKm).toBe(200);
    expect(f.directions).toBe(8761);
  });

  it("reads the other two numbers shown beside it", () => {
    expect(f.earthShare).toBeCloseTo(0.5418, 4);
    expect(f.longestDarkS / 86_400).toBeCloseTo(19.667, 3);
    expect(f.siteName).toBe("Connecting ridge");
  });

  it("falls back to the service's share, and says so, when the series is missing", () => {
    const bare = followNumber({ ...tl, sun: { ...tl.sun, terrain_visible_fraction: null } });
    expect(bare.lit).toBe(6441); // round(share x readings)
    expect(bare.countAgrees).toBe(false);
  });

  it("flags a count that disagrees with the share", () => {
    const wrong = followNumber({ ...tl, sun: { ...tl.sun, terrain_visible_fraction: tl.sun.terrain_visible_fraction!.map(() => 0) } });
    expect(wrong.lit).toBe(0);
    expect(wrong.countAgrees).toBe(false);
  });

  it("uses a flat horizon when the terrain skyline is not available", () => {
    const flat = followNumber({
      ...tl,
      horizon: { available: false, azimuth_deg: [], max_range_m: null },
      sun: { ...tl.sun, terrain: null, terrain_visible_fraction: null, astronomical_visible_fraction: [1, 0, 1, 1, 0] },
      start_utc: "2027-01-01T00:00:00Z",
      end_utc: "2027-01-01T05:00:00Z",
    });
    expect(flat.skyline).toBe(false);
    expect(flat.azimuths).toBeNull();
    expect(flat.rayKm).toBeNull();
    expect(flat.readings).toBe(5);
    expect(flat.lit).toBe(3);
  });

  it("calls the unit readings when the step is not an hour", () => {
    expect(followNumber({ ...tl, step_s: 1800 }).unit).toBe("readings");
  });
});

describe("the coverage map (real sites)", () => {
  const sites = mapSites(siteList.sites);
  const rings = mapRings(facts);

  it("puts the rings at 75°S and 80°S, widest first, from the dataset titles", () => {
    expect(rings.map((r) => [r.latDeg, r.resolutionM])).toEqual([
      [75, 240],
      [80, 20],
    ]);
    expect(rings[0]!.radiusKm).toBeCloseTo(457.5, 0);
    expect(rings[1]!.radiusKm).toBeCloseTo(304.4, 0);
    expect(rings[1]!.label).toBe(`PGDA close-up height map, 20${NB}m a pixel`);
  });

  it("places Connecting ridge just off the pole, lower left (0°E up, 90°E right)", () => {
    const ridge = sites.find((s) => s.name === "Connecting ridge")!;
    expect(ridge.radiusKm).toBeLessThan(20);
    expect(ridge.xKm).toBeLessThan(0);
    expect(ridge.yKm).toBeLessThan(0);
  });

  it("counts the sites and finds the farthest one", () => {
    const c = coverageSummary(sites, rings);
    expect(c.total).toBe(27);
    expect(c.farthestKm).toBeGreaterThan(150);
    expect(c.farthestKm).toBeLessThan(200);
    expect(c.insideInner).toBe(27); // every site is inside the 80°S ring
    expect(c.innerLatDeg).toBe(80);
  });

  it("has nothing inside a ring that does not exist", () => {
    const c = coverageSummary(sites, []);
    expect(c.insideInner).toBe(0);
    expect(c.innerLatDeg).toBeNull();
  });
});
