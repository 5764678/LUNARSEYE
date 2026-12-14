import { describe, expect, it } from "vitest";

import { REFERENCE_RADIUS_KM } from "@/shared/lib/geo/selenographic";
import { polarStereographicKm } from "@/shared/lib/globe/polar";

import { HORIZON_BINS_DEG } from "./horizon-profile";
import {
  alignPeak,
  CENTRE,
  crescentPath,
  detailFor,
  horizonBins,
  IRIS_R,
  LUNAR_RADIUS_KM,
  mapRadiusKm,
  markNodes,
  markSvg,
  nodeToString,
  poolMax,
  PUPIL_88_R,
  RING_85_R,
  sitesToMark,
  skylineFor,
  tileSvg,
  unitRange,
  CSS_TOKENS,
  type MarkNode,
} from "./mark";

const count = (nodes: MarkNode[], tag: string): number =>
  nodes.reduce((n, node) => n + (node.tag === tag ? 1 : 0) + count(node.children ?? [], tag), 0);

describe("the map geometry", () => {
  it("uses the same radius and projection as the app's polar map", () => {
    expect(LUNAR_RADIUS_KM).toBe(REFERENCE_RADIUS_KM);
    for (const lat of [-80, -85, -88, -89.46]) {
      const p = polarStereographicKm(lat, 37);
      expect(mapRadiusKm(lat)).toBeCloseTo(Math.hypot(p.x, p.y), 9);
    }
  });
  it("puts the iris at 80 deg S, the ring at 85 and the pupil at 88", () => {
    expect(mapRadiusKm(-80)).toBeCloseTo(304.0, 0);
    expect(mapRadiusKm(-85)).toBeCloseTo(151.7, 0);
    expect(mapRadiusKm(-88)).toBeCloseTo(60.7, 0);
    expect(RING_85_R / IRIS_R).toBeCloseTo(mapRadiusKm(-85) / mapRadiusKm(-80), 9);
    expect(PUPIL_88_R / IRIS_R).toBeCloseTo(mapRadiusKm(-88) / mapRadiusKm(-80), 9);
  });
});

describe("sitesToMark", () => {
  it("puts 0 deg E straight up and 90 deg E to the right of the centre", () => {
    const [north, east] = sitesToMark([
      { latitude_deg: -85, longitude_deg: 0 },
      { latitude_deg: -85, longitude_deg: 90 },
    ]);
    expect(north!.x).toBeCloseTo(CENTRE, 9);
    expect(north!.y).toBeCloseTo(CENTRE - RING_85_R, 9);
    expect(east!.x).toBeCloseTo(CENTRE + RING_85_R, 9);
    expect(east!.y).toBeCloseTo(CENTRE, 9);
  });
  it("keeps a site at the pole on the centre and a site on the 80 deg S ring on the iris edge", () => {
    const [pole, edge] = sitesToMark([
      { latitude_deg: -90, longitude_deg: 12 },
      { latitude_deg: -80, longitude_deg: 180 },
    ]);
    expect(pole).toEqual({ x: CENTRE, y: CENTRE });
    expect(edge!.x).toBeCloseTo(CENTRE, 9);
    expect(edge!.y).toBeCloseTo(CENTRE + IRIS_R, 9);
  });
});

describe("the skyline", () => {
  it("takes the highest elevation in each azimuth bin", () => {
    const az = [0, 50, 100, 150, 200, 250, 300, 350];
    const el = [1, 5, 2, 3, -1, -4, 0, 2];
    expect(horizonBins(az, el, 4)).toEqual([5, 3, -1, 2]);
  });
  it("wraps azimuths and leaves an empty bin as NaN", () => {
    const out = horizonBins([-10, 365], [3, 4], 4);
    expect(out[3]).toBe(3); // -10 deg is 350 deg
    expect(out[0]).toBe(4); // 365 deg is 5 deg
    expect(Number.isNaN(out[1])).toBe(true);
  });
  it("rotates so the highest bin lands where asked", () => {
    const values = [1, 9, 2, 3, 4, 5, 6, 7, 8, 0];
    expect(alignPeak(values, 0.3).indexOf(9)).toBe(3);
    expect(alignPeak(values, 0).indexOf(9)).toBe(0);
    expect([...alignPeak(values, 0.6)].sort()).toEqual([...values].sort());
    expect(alignPeak([], 0.3)).toEqual([]);
  });
  it("pools neighbouring bins by their maximum", () => {
    expect(poolMax([1, 4, 2, 2, 9, 0], 3)).toEqual([4, 2, 9]);
    expect(poolMax([1, 2, 3], 2)).toEqual([]);
  });
  it("scales to 0..1 and calls a flat profile 0.5", () => {
    expect(unitRange([2, 4, 6])).toEqual([0, 0.5, 1]);
    expect(unitRange([3, 3])).toEqual([0.5, 0.5]);
  });
  it("gives 36 values in the full cut, 9 in the mid cut and none in the tiny cut", () => {
    expect(skylineFor(HORIZON_BINS_DEG, "full")).toHaveLength(36);
    expect(skylineFor(HORIZON_BINS_DEG, "mid")).toHaveLength(9);
    expect(skylineFor(HORIZON_BINS_DEG, "tiny")).toBeNull();
    expect(skylineFor([], "mid")).toBeNull();
    expect(skylineFor(HORIZON_BINS_DEG.map((v, i) => (i === 3 ? NaN : v)), "full")).toBeNull();
  });
  it("puts the highest ridge about a third of the way along", () => {
    const sky = skylineFor(HORIZON_BINS_DEG, "full")!;
    expect(Math.max(...sky)).toBe(1);
    expect(sky.indexOf(1) / (sky.length - 1)).toBeCloseTo(0.3, 1);
  });
  it("ships 36 finite bins between the 0.006 deg ridge and the 3.1 deg dip of the live horizon", () => {
    expect(HORIZON_BINS_DEG).toHaveLength(36);
    expect(HORIZON_BINS_DEG.every(Number.isFinite)).toBe(true);
    expect(Math.max(...HORIZON_BINS_DEG)).toBeLessThanOrEqual(0.0064);
    expect(Math.min(...HORIZON_BINS_DEG)).toBeGreaterThanOrEqual(-3.1419);
  });
});

describe("detailFor", () => {
  it("switches cut at 34 and 100 px", () => {
    expect([16, 34, 35, 100, 101, 512].map(detailFor)).toEqual(["tiny", "tiny", "mid", "mid", "full", "full"]);
  });
});

describe("crescentPath", () => {
  it("is one closed path of two arcs that start and end on the same point", () => {
    const d = crescentPath(120, 120, 52, -4, 4);
    expect(d.match(/A/g)).toHaveLength(2);
    expect(d.startsWith("M")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
    const [x, y] = d.slice(1).split("A")[0]!.split(",").map(Number);
    const tail = d.split("A")[2]!.replace("Z", "").trim().split(" ").slice(-1)[0]!.split(",").map(Number);
    expect(tail[0]).toBeCloseTo(x!, 1);
    expect(tail[1]).toBeCloseTo(y!, 1);
  });
});

describe("markNodes", () => {
  const sites = [
    { latitude_deg: -89.46, longitude_deg: 222.5 },
    { latitude_deg: -85.99, longitude_deg: 359.8 },
    { latitude_deg: -88.81, longitude_deg: 123.7 },
  ];
  const circles = (detail: "tiny" | "mid" | "full", withSites = true) =>
    count(markNodes({ detail, horizon: HORIZON_BINS_DEG, sites: withSites ? sites : null }), "circle");

  it("draws one dot per site in the full cut only", () => {
    // iris fill, iris rim, 85 deg S ring, pupil = 4, plus the sites
    expect(circles("full")).toBe(4 + sites.length);
    expect(circles("full", false)).toBe(4);
    expect(circles("mid")).toBe(3); // iris fill, rim, pupil
    expect(circles("tiny")).toBe(2); // iris fill, pupil
  });
  it("draws the skyline from the cut's bins and not at all when there is no horizon", () => {
    const paths = (n: MarkNode[]) => count(n, "path");
    expect(paths(markNodes({ detail: "full", horizon: HORIZON_BINS_DEG }))).toBeGreaterThan(paths(markNodes({ detail: "full" })));
    expect(paths(markNodes({ detail: "tiny", horizon: HORIZON_BINS_DEG }))).toBe(paths(markNodes({ detail: "tiny" })));
  });
  it("uses the Sun gold only for the crescent and no raw colour in the dark theme", () => {
    const text = markNodes({ detail: "full", horizon: HORIZON_BINS_DEG, sites }).map(nodeToString).join("");
    expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(text.match(/var\(--sun\)/g)).toHaveLength(1);
  });
  it("draws the one-colour theme in a single ink", () => {
    const text = markNodes({ theme: "mono", ink: "#123456", detail: "full", horizon: HORIZON_BINS_DEG, sites }).map(nodeToString).join("");
    const colours = new Set([...text.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1]).filter((c) => c !== "none" && !c!.startsWith("url(")));
    expect([...colours]).toEqual(["#123456"]);
    // the pupil is an outline, so the dots inside 88 deg S can be seen
    expect(text).toContain('fill="none" stroke="#123456" stroke-width="1.6"');
  });
  it("gives each drawing its own clip and gradient ids", () => {
    const a = markNodes({ id: "a" }).map(nodeToString).join("");
    const b = markNodes({ id: "b" }).map(nodeToString).join("");
    expect(a).toContain('id="lm-clip-a"');
    expect(a).toContain("url(#lm-clip-a)");
    expect(b).toContain('id="lm-clip-b"');
    expect(a).not.toContain("lm-clip-b");
  });
});

describe("the files", () => {
  const tokens = { ...CSS_TOKENS, plate: "#020305", fgHot: "#f4f7fa", fg: "#e6eaef" };
  it("writes the kebab-case SVG attribute names", () => {
    const svg = markSvg({ tokens, detail: "mid", horizon: HORIZON_BINS_DEG, label: "LUNARSEYE mark" });
    expect(svg).toContain('stroke-width="');
    expect(svg).toContain('clip-path="url(#lm-clip-m)"');
    expect(svg).toContain('aria-label="LUNARSEYE mark"');
    expect(svg).not.toMatch(/strokeWidth|clipPath="|stopColor/);
  });
  it("crops the tight box to the eye's aspect", () => {
    expect(markSvg({ box: "tight", size: 206 })).toContain('viewBox="17 50 206 140" width="206" height="140"');
  });
  it("draws a tile with an edge ring from 32 px and not at 16 px", () => {
    expect(tileSvg({ size: 180, full: true, tokens })).not.toContain('stroke-width="1.5"');
    expect(tileSvg({ size: 32, scale: 1, tokens })).toContain('stroke-width="1.5"');
    expect(tileSvg({ size: 16, scale: 1, tokens })).not.toContain('stroke-width="1.5"');
  });
  it("picks the cut from the size the eye really is", () => {
    // 16 px tile at 1.0 is 16 px: tiny cut, so no ring and no skyline stroke
    expect(tileSvg({ size: 16, scale: 1, tokens, horizon: HORIZON_BINS_DEG })).not.toContain('stroke-opacity="0.7"');
    expect(tileSvg({ size: 16, scale: 1, tokens, horizon: HORIZON_BINS_DEG })).not.toContain('stroke-linecap="round"');
    // 180 px tile at 0.8 is 144 px: full cut, so the 85 deg S ring is there
    expect(tileSvg({ size: 180, full: true, tokens, horizon: HORIZON_BINS_DEG })).toContain('stroke-opacity="0.7"');
    // 48 px tile at 0.8 is 38 px: mid cut, no ring
    expect(tileSvg({ size: 48, tokens, horizon: HORIZON_BINS_DEG })).not.toContain('stroke-opacity="0.7"');
  });
});
