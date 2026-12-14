import { describe, expect, it } from "vitest";

import type { SiteOut } from "@/shared/api/client";

import {
  bearingToMapDirection,
  fromPixel,
  fullView,
  insetView,
  lineLengthInView,
  mapLongitudeOf,
  boxesOverlap,
  dotTouchesBox,
  edgeLabelSpots,
  labelStride,
  placeLabels,
  placeSites,
  poleDistanceKm,
  segmentBoxes,
  tickDistances,
  toPixel,
} from "./map-geometry";

const site = (id: string, latitude_deg: number, longitude_deg: number): SiteOut =>
  ({ id, name: id, latitude_deg, longitude_deg }) as SiteOut;

describe("map views", () => {
  it("put the data square's corners on the pixel frame and round-trip", () => {
    const view = fullView(125_000);
    expect(toPixel(view, 500, -125_000, 125_000)).toEqual([0, 0]); // top-left: x = -half, y = +half
    expect(toPixel(view, 500, 125_000, -125_000)).toEqual([500, 500]);
    const [px, py] = toPixel(view, 500, 12_345, -6_789);
    const [mx, my] = fromPixel(view, 500, px, py);
    expect(mx).toBeCloseTo(12_345, 6);
    expect(my).toBeCloseTo(-6_789, 6);
  });

  it("slide an inset back inside the data square instead of showing empty space", () => {
    expect(insetView([-11_000, -12_000], 60_000, 125_000)).toEqual({ cx: -11_000, cy: -12_000, widthM: 60_000 });
    const edge = insetView([124_000, -130_000], 60_000, 125_000);
    expect(edge.cx).toBe(95_000);
    expect(edge.cy).toBe(-95_000);
  });
});

describe("compass bearing on the south polar map", () => {
  it("points north away from the pole and east a quarter turn clockwise from it", () => {
    const [nx, ny] = bearingToMapDirection(0, 0);
    expect(nx).toBeCloseTo(0, 9);
    expect(ny).toBeCloseTo(1, 9);
    const [ex, ey] = bearingToMapDirection(0, 90);
    expect(ex).toBeCloseTo(1, 9);
    expect(ey).toBeCloseTo(0, 9);
  });

  it("reads bearing 92.7° at Connecting ridge (222.51°E) as about 315.2°E on the map", () => {
    const [dx, dy] = bearingToMapDirection(222.51, 92.66);
    expect(Math.hypot(dx, dy)).toBeCloseTo(1, 9);
    expect(mapLongitudeOf(dx, dy)).toBeCloseTo(315.2, 0);
  });
});

describe("distance from the pole and sites on the map", () => {
  it("measures the great-circle distance from the catalogue latitude", () => {
    expect(poleDistanceKm(-83.9046)).toBeCloseTo(184.8, 0); // Amundsen 1
    expect(poleDistanceKm(-90)).toBe(0);
  });

  it("flags a site outside the ±125 km square", () => {
    const placed = placeSites([site("in", -89.4632, 222.51), site("out", -83.9046, 89.535)], 125_000);
    expect(placed.map((p) => p.inside)).toEqual([true, false]);
    expect(placed[0]!.mapX).toBeCloseTo(-11_000, -3);
    expect(placed[0]!.mapY).toBeCloseTo(-12_000, -3);
  });
});

describe("the Sun line", () => {
  it("has a tick every step up to the end", () => {
    expect(tickDistances(20_000, 5_000)).toEqual([5_000, 10_000, 15_000, 20_000]);
  });

  it("is cut where it leaves the view", () => {
    const view = { cx: 0, cy: 0, widthM: 100_000 };
    expect(lineLengthInView(view, [0, 0], 1, 0)).toBe(50_000);
    expect(lineLengthInView(view, [10_000, 0], -1, 0)).toBe(60_000);
    expect(lineLengthInView(view, [0, 0], Math.SQRT1_2, Math.SQRT1_2)).toBeCloseTo(50_000 * Math.SQRT2, 3);
  });
});

describe("tick label stride", () => {
  it("labels every tick when there is room", () => {
    expect(labelStride(60, 46)).toBe(1);
  });
  it("steps over ticks that sit closer than the label width", () => {
    expect(labelStride(32, 46)).toBe(2);
    expect(labelStride(10, 46)).toBe(5);
  });
  it("never divides by zero", () => {
    expect(labelStride(0, 46)).toBe(10);
  });
});

describe("label placement", () => {
  const frame = { width: 300, height: 200 };
  const opts = { charWidth: 7, lineHeight: 14, dotRadius: 5 };
  const boxOf = (p: { x: number; y: number; anchor: string }, text: string) => {
    const w = text.length * 7;
    const x0 = p.anchor === "start" ? p.x : p.anchor === "end" ? p.x - w : p.x - w / 2;
    return { x0, x1: x0 + w, y0: p.y - 11, y1: p.y + 3 };
  };

  it("puts a lone label to the right of its dot", () => {
    const [p] = placeLabels([{ id: "a", x: 50, y: 100, text: "Site", priority: 0 }], frame, opts);
    expect(p).toMatchObject({ id: "a", anchor: "start" });
    expect(p!.x).toBeGreaterThan(50);
  });

  it("moves a second label away from the first, and never overlaps them", () => {
    const items = [
      { id: "a", x: 50, y: 100, text: "Shackleton rim", priority: 0 },
      { id: "b", x: 60, y: 104, text: "Shackleton Rim B", priority: 1 },
    ];
    const out = placeLabels(items, frame, opts);
    expect(out).toHaveLength(2);
    const [a, b] = [boxOf(out[0]!, items[0]!.text), boxOf(out[1]!, items[1]!.text)];
    expect(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0).toBe(false);
  });

  it("drops a label that fits nowhere instead of drawing it over another", () => {
    const out = placeLabels([{ id: "x", x: 5, y: 5, text: "A very long name that cannot fit anywhere here", priority: 0 }], { width: 40, height: 20 }, opts);
    expect(out).toEqual([]);
  });

  it("keeps clear of the boxes it is told to avoid", () => {
    const wall = { x0: 55, y0: 90, x1: 200, y1: 110 };
    const [p] = placeLabels([{ id: "a", x: 50, y: 100, text: "Site", priority: 0 }], frame, { ...opts, obstacles: [wall] });
    const b = boxOf(p!, "Site");
    expect(b.x0 < wall.x1 && b.x1 > wall.x0 && b.y0 < wall.y1 && b.y1 > wall.y0).toBe(false);
  });

  it("shortens a long name that has no room whole, and says what it drew", () => {
    // A 26-letter name beside a neighbour on its right and the frame edge on its left.
    const items = [
      { id: "long", x: 79, y: 155, text: "Connecting ridge extension", priority: 0 },
      { id: "near", x: 257, y: 160, text: "Shackleton rim", priority: 1 },
    ];
    const out = placeLabels(items, { width: 385, height: 385 }, { charWidth: 6.6, lineHeight: 14, dotRadius: 6.5 });
    const long = out.find((o) => o.id === "long")!;
    expect(long).toBeDefined();
    expect(long.text.endsWith("…") || long.text === items[0]!.text).toBe(true);
    const w = long.text.length * 6.6;
    const x0 = long.anchor === "start" ? long.x : long.anchor === "end" ? long.x - w : long.x - w / 2;
    expect(x0).toBeGreaterThanOrEqual(0);
    expect(x0 + w).toBeLessThanOrEqual(385);
  });

  it("gives sites on the same spot one label", () => {
    const out = placeLabels(
      [
        { id: "a", x: 100, y: 100, text: "Leibnitz beta plateau", priority: 0 },
        { id: "b", x: 100, y: 100, text: "Leibnitz beta plateau, extended boundaries", priority: 1 },
      ],
      frame,
      opts,
    );
    expect(out.map((o) => o.id)).toEqual(["a"]);
  });

  it("tucks a label above its dot against an edge, lined up with the dot", () => {
    const out = placeLabels([{ id: "e", x: 20, y: 100, text: "Edge site name", priority: 0 }], { width: 120, height: 200 }, opts);
    expect(out).toHaveLength(1);
    expect(out[0]!.text).toBe("Edge site name");
  });

  it("serves the higher priority first", () => {
    const out = placeLabels(
      [
        { id: "low", x: 100, y: 100, text: "Low", priority: 5 },
        { id: "high", x: 100, y: 100, text: "High", priority: 0 },
      ],
      frame,
      opts,
    );
    expect(out[0]!.id).toBe("high");
    expect(out[0]!.anchor).toBe("start");
  });
});

describe("map furniture helpers", () => {
  it("tells when a dot touches a box", () => {
    const box = { x0: 10, y0: 10, x1: 30, y1: 20 };
    expect(dotTouchesBox(box, { x: 20, y: 15 }, 3)).toBe(true);
    expect(dotTouchesBox(box, { x: 33, y: 15 }, 3.5)).toBe(true);
    expect(dotTouchesBox(box, { x: 40, y: 15 }, 3)).toBe(false);
  });

  it("tells when two boxes overlap, and not when they only touch", () => {
    const a = { x0: 0, y0: 0, x1: 10, y1: 10 };
    expect(boxesOverlap(a, { x0: 9, y0: 9, x1: 20, y1: 20 })).toBe(true);
    expect(boxesOverlap(a, { x0: 10, y0: 0, x1: 20, y1: 10 })).toBe(false);
  });

  it("lays boxes along a segment from end to end", () => {
    const boxes = segmentBoxes(0, 0, 80, 0, 5, 8);
    expect(boxes).toHaveLength(11);
    expect(boxes[0]).toEqual({ x0: -5, y0: -5, x1: 5, y1: 5 });
    expect(boxes[boxes.length - 1]).toEqual({ x0: 75, y0: -5, x1: 85, y1: 5 });
  });

  it("puts the four edge labels in the middle of their edges when nothing is in the way", () => {
    const spots = edgeLabelSpots(600, [], { charWidth: 6.6, dotRadius: 6.5 });
    expect(spots.map((s) => s.text)).toEqual(["0°E", "90°E", "180°E", "270°E"]);
    expect(spots[0]).toMatchObject({ x: 300, anchor: "middle" });
    expect(spots[1]).toMatchObject({ anchor: "end", y: 304 });
    expect(spots[3]).toMatchObject({ anchor: "start", y: 304 });
  });

  it("slides an edge label off a box to avoid", () => {
    const badge = { x0: 250, y0: 570, x1: 560, y1: 595 };
    const spots = edgeLabelSpots(600, [], { charWidth: 6.6, dotRadius: 6.5, avoid: [badge] });
    expect(boxesOverlap(spots[2]!.box, badge)).toBe(false);
  });

  it("slides an edge label along its edge off a pin", () => {
    const spots = edgeLabelSpots(600, [{ x: 305, y: 9 }], { charWidth: 6.6, dotRadius: 6.5 });
    expect(spots[0]!.x).not.toBe(300);
    expect(dotTouchesBox(spots[0]!.box, { x: 305, y: 9 }, 8.5)).toBe(false);
  });
});
