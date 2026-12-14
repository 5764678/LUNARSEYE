import { describe, expect, it } from "vitest";

import { sceneToBodyFixed, selenographicToBodyFixed, type Vec3 } from "@/shared/lib/geo/selenographic";

import {
  distanceFromPoleKm,
  farthestFromPoleKm,
  latLonOf,
  meridianPoints,
  niceScale,
  normalise,
  parseHex,
  polarStereographicKm,
  rampColour,
  ringPoints,
  shareRange,
  sunlitRanks,
  terminatorCrossingsDeg,
  terminatorMapRuns,
  terminatorPoints,
  toHex,
  type Rgb,
} from "./polar";

const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

describe("distanceFromPoleKm", () => {
  it("is 0 at the pole and 303 km at 80° S", () => {
    expect(distanceFromPoleKm(-90)).toBe(0);
    expect(distanceFromPoleKm(-80)).toBeCloseTo(303.2, 1);
  });
  it("gives 16.3 km for Connecting ridge's tile centre (89.4632° S)", () => {
    expect(distanceFromPoleKm(-89.4632)).toBeCloseTo(16.28, 1);
  });
  it("finds the farthest site", () => {
    expect(farthestFromPoleKm([{ latitude_deg: -89.5 }, { latitude_deg: -83.905 }, { latitude_deg: -88 }])).toBeCloseTo(184.8, 0);
    expect(farthestFromPoleKm([])).toBe(0);
  });
});

describe("rings and meridians", () => {
  it("puts every ring point at its latitude and radius", () => {
    const pts = ringPoints(-85, 1.002, 36);
    expect(pts).toHaveLength(36 * 3);
    for (let i = 0; i < pts.length; i += 3) {
      const [x, y, z] = [pts[i]!, pts[i + 1]!, pts[i + 2]!];
      expect(Math.hypot(x, y, z)).toBeCloseTo(1.002, 9);
      expect(y / 1.002).toBeCloseTo(Math.sin((-85 * Math.PI) / 180), 9); // scene Y is MOON_ME Z
    }
  });
  it("runs a meridian between two latitudes, ends included", () => {
    const pts = meridianPoints(90, -89, -80, 1, 4);
    expect(pts).toHaveLength(5 * 3);
    const [lat0] = [Math.asin(pts[1]!) / (Math.PI / 180)];
    expect(lat0).toBeCloseTo(-89, 6);
    const last = Math.asin(pts[13]!) / (Math.PI / 180);
    expect(last).toBeCloseTo(-80, 6);
  });
});

describe("the day/night line", () => {
  const sun: Vec3 = (() => {
    const v = selenographicToBodyFixed(1.01, 263.12);
    return v;
  })();

  it("keeps every point 90° from the Sun, on the sphere", () => {
    const pts = terminatorPoints(sun, 1, 90);
    for (let i = 0; i < pts.length; i += 3) {
      const body = sceneToBodyFixed([pts[i]!, pts[i + 1]!, pts[i + 2]!]);
      expect(Math.hypot(...body)).toBeCloseTo(1, 9);
      expect(dot(body, sun)).toBeCloseTo(0, 9);
    }
  });

  it("works when the Sun is straight over a pole", () => {
    const pts = terminatorPoints([0, 0, 1], 1, 8);
    expect(pts).toHaveLength(8 * 3);
    for (let i = 0; i < pts.length; i += 3) expect(Math.hypot(pts[i]!, pts[i + 1]!, pts[i + 2]!)).toBeCloseTo(1, 9);
  });

  it("finds the two crossings of a parallel, each exactly on the line", () => {
    const lons = terminatorCrossingsDeg(sun, -80);
    expect(lons).toHaveLength(2);
    for (const lon of lons) {
      const p = selenographicToBodyFixed(-80, lon);
      expect(dot(p, sun)).toBeCloseTo(0, 9);
    }
  });

  it("returns none when the line misses the parallel, and none for a Sun on the axis", () => {
    // The Sun low over 0° E on the equator: the line is the 90° E / 270° E meridian pair, which reaches every latitude...
    expect(terminatorCrossingsDeg([1, 0, 0], -80)).toHaveLength(2);
    // ...but a Sun well north of the equator puts the line far from the south pole.
    const high = selenographicToBodyFixed(60, 0);
    expect(terminatorCrossingsDeg(high, -80)).toEqual([]);
    expect(terminatorCrossingsDeg([0, 0, 1], -80)).toEqual([]);
  });
});

describe("pin colour", () => {
  const stops: Rgb[] = [
    [0, 0, 0],
    [100, 100, 100],
    [200, 100, 0],
  ];
  it("reads hex, short hex and rejects the rest", () => {
    expect(parseHex("#ffd166")).toEqual([255, 209, 102]);
    expect(parseHex(" #fa0 ")).toEqual([255, 170, 0]);
    expect(parseHex("rgb(1,2,3)")).toBeNull();
    expect(parseHex("magenta")).toBeNull();
  });
  it("round-trips hex", () => {
    expect(toHex([255, 209, 102])).toBe("#ffd166");
    expect(toHex([-5, 300, 0.4])).toBe("#00ff00");
  });
  it("sits on the end stops at 0 and 1 and blends between them", () => {
    expect(rampColour(stops, 0)).toBe("#000000");
    expect(rampColour(stops, 1)).toBe("#c86400");
    expect(rampColour(stops, 0.5)).toBe("#646464");
    expect(rampColour(stops, 0.25)).toBe("#323232");
    expect(rampColour(stops, -3)).toBe("#000000");
    expect(rampColour(stops, 9)).toBe("#c86400");
  });
  it("handles a one-stop ramp", () => {
    expect(rampColour([[10, 20, 30]], 0.7)).toBe("#0a141e");
    expect(rampColour([], 0.7)).toBe("#000000");
  });
  it("spreads the range of the sites over 0..1", () => {
    expect(normalise(0.038, 0.038, 0.883)).toBe(0);
    expect(normalise(0.883, 0.038, 0.883)).toBe(1);
    expect(normalise(0.5, 0.2, 0.8)).toBeCloseTo(0.5);
    expect(normalise(0.4, 0.4, 0.4)).toBe(0.5);
  });
});

describe("ranking", () => {
  const sites = [
    { id: "a", name: "Alpha" },
    { id: "b", name: "Bravo" },
    { id: "c", name: "Charlie" },
    { id: "d", name: "Delta" },
  ];
  it("ranks the sunniest first, ties by name, and gives no rank without a share", () => {
    const ranks = sunlitRanks(
      sites,
      new Map<string, number | null>([
        ["a", 0.4],
        ["b", 0.9],
        ["c", 0.4],
        ["d", null],
      ]),
    );
    expect(ranks.get("b")).toBe(1);
    expect(ranks.get("a")).toBe(2);
    expect(ranks.get("c")).toBe(3);
    expect(ranks.has("d")).toBe(false);
  });
  it("finds the range and ignores missing values", () => {
    expect(shareRange([0.2, null, 0.9, undefined, 0.5])).toEqual({ min: 0.2, max: 0.9, count: 3 });
    expect(shareRange([null, undefined])).toBeNull();
    expect(shareRange([])).toBeNull();
  });
});

describe("niceScale", () => {
  it("takes the longest round length that fits", () => {
    expect(niceScale(2.8, 140)).toEqual({ km: 50, px: 140 });
    expect(niceScale(1.0, 140)).toEqual({ km: 100, px: 100 });
    expect(niceScale(0.43, 140)).toEqual({ km: 200, px: 86 });
  });
  it("is null when the scale is unusable or even 1 km does not fit", () => {
    expect(niceScale(0)).toBeNull();
    expect(niceScale(Number.NaN)).toBeNull();
    expect(niceScale(500, 140)).toBeNull();
  });
});

describe("the flat map", () => {
  it("is true scale at the pole: 0° E up, 90° E right, distance matches the surface distance", () => {
    const up = polarStereographicKm(-89, 0);
    expect(up.x).toBeCloseTo(0, 9);
    expect(up.y).toBeCloseTo(30.32, 1); // 1 degree = 30.32 km
    const right = polarStereographicKm(-89, 90);
    expect(right.x).toBeCloseTo(30.32, 1);
    expect(right.y).toBeCloseTo(0, 9);
    // 80° S is 303.2 km along the surface and 304.0 km on the map (+0.26 %).
    const ring = polarStereographicKm(-80, 180);
    expect(Math.hypot(ring.x, ring.y)).toBeCloseTo(304.0, 0);
    expect(ring.y).toBeLessThan(0);
  });

  it("places Connecting ridge's tile centre 16 km from the pole, toward 222.5° E (down and to the left)", () => {
    const p = polarStereographicKm(-89.4632, 222.51);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(16.28, 1);
    expect(p.x).toBeLessThan(0);
    expect(p.y).toBeLessThan(0);
  });

  it("reads latitude and longitude back from a direction", () => {
    const v = selenographicToBodyFixed(-83.9, 289.5);
    const back = latLonOf(v);
    expect(back.latDeg).toBeCloseTo(-83.9, 9);
    expect(back.lonDeg).toBeCloseTo(289.5, 9);
  });

  it("draws the day/night line as runs of points inside the map, each on the great circle", () => {
    const sun = selenographicToBodyFixed(1.01, 263.12);
    const runs = terminatorMapRuns(sun, 330, 720);
    expect(runs.length).toBeGreaterThan(0);
    // The line crosses the 80 degree S edge, so its points reach the map edge (about 304 km) and stay inside it.
    const radii = runs.flat().map((p) => Math.hypot(p.x, p.y));
    expect(Math.max(...radii)).toBeLessThanOrEqual(330);
    expect(Math.max(...radii)).toBeGreaterThan(250);
    // It passes close to the pole (the Sun is near the equator).
    expect(Math.min(...radii)).toBeLessThan(40);
  });

  it("has no line on the map when the Sun is far north", () => {
    expect(terminatorMapRuns(selenographicToBodyFixed(60, 0), 330, 360)).toEqual([]);
  });
});
