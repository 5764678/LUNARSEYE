import { describe, expect, it } from "vitest";

import { boxesOverlap, type Box } from "@/shared/lib/globe/labels";
import { MERIDIAN_LONGITUDES_DEG, RING_LATITUDES_DEG } from "@/shared/lib/globe/polar";

import { anchorId } from "./globe-anchors";
import { DAY_TAG, layoutOverlay, MERIDIAN_TAG, NIGHT_TAG, RING_TAG } from "./globe-layout";
import type { ScreenPoint } from "./globe-projection";

const W = 1000;
const H = 520;
const PX_PER_KM = 1.2;
const C = { x: W / 2, y: H / 2 };

/** A flat map straight over the pole: 0 deg E up, 90 deg E right, `km` from the pole at `east`. */
const at = (km: number, eastDeg: number): ScreenPoint => ({
  x: C.x + km * PX_PER_KM * Math.sin((eastDeg * Math.PI) / 180),
  y: C.y - km * PX_PER_KM * Math.cos((eastDeg * Math.PI) / 180),
  visible: true,
});

const SITES = [
  { id: "a", km: 16, east: 222 },
  { id: "b", km: 36, east: 150 },
  { id: "c", km: 121, east: 5 },
  { id: "d", km: 185, east: 95 },
  { id: "e", km: 7, east: 100 },
];

function projection(extra: Record<string, ScreenPoint> = {}) {
  const points: Record<string, ScreenPoint> = {
    [anchorId.pole]: { ...C, visible: true },
    [anchorId.poleEast0]: at(30, 0),
    [anchorId.poleEast90]: at(30, 90),
  };
  for (const s of SITES) points[anchorId.site(s.id)] = at(s.km, s.east);
  const ringKm: Record<number, number> = { [-80]: 200, [-85]: 120, [-89]: 30 };
  for (const lat of RING_LATITUDES_DEG) points[anchorId.ring(lat)] = at(ringKm[lat]!, 135);
  for (const lon of MERIDIAN_LONGITUDES_DEG) points[anchorId.meridian(lon)] = at(330, lon);
  return { width: W, height: H, pxPerKm: PX_PER_KM, points: { ...points, ...extra } };
}

const base = {
  siteIds: SITES.map((s) => s.id),
  flags: [
    { id: "a", w: 190, h: 44 },
    { id: "c", w: 170, h: 44 },
    { id: "d", w: 170, h: 44 },
  ],
  reserved: [] as Box[],
  pinRadius: 9,
};

describe("layoutOverlay", () => {
  it("keeps a ring tag on a ring when it fits, and drops one that would leave the canvas", () => {
    const l = layoutOverlay({ ...base, projection: projection() });
    expect(l.rings.map((r) => r.latDeg)).toEqual([-80, -85, -89]);
    // The 80 degree S tag moved off the bottom edge: not drawn.
    const low = projection({ [anchorId.ring(-80)]: { x: 500, y: H - 2, visible: true } });
    expect(layoutOverlay({ ...base, projection: low }).rings.map((r) => r.latDeg)).toEqual([-85, -89]);
  });

  it("drops a tag that is on the far side of the Moon", () => {
    const hidden = projection({ [anchorId.meridian(90)]: { ...at(330, 90), visible: false } });
    expect(layoutOverlay({ ...base, projection: hidden }).meridians.map((m) => m.lonDeg)).not.toContain(90);
  });

  it("keeps tags out from under a panel", () => {
    const panel: Box = { x0: 0, y0: 0, x1: W, y1: 80 }; // the whole top strip
    const l = layoutOverlay({ ...base, projection: projection(), reserved: [panel] });
    for (const m of l.meridians) expect(m.y - MERIDIAN_TAG.h / 2).toBeGreaterThanOrEqual(80);
  });

  it("puts DAY on the Sun's side of the day/night line and NIGHT on the other", () => {
    // The line runs vertically through the pole; the Sun is to the right.
    const line = at(0, 0);
    const l = layoutOverlay({
      ...base,
      projection: projection({
        [anchorId.line(-80, 0)]: { x: C.x, y: C.y + 150, visible: true },
        [anchorId.lineSun(-80, 0)]: { x: C.x + 20, y: C.y + 150, visible: true },
      }),
    });
    expect(line).toBeTruthy();
    expect(l.dayNight).not.toBeNull();
    expect(l.dayNight!.day.x).toBeGreaterThan(l.dayNight!.line.x);
    expect(l.dayNight!.night.x).toBeLessThan(l.dayNight!.line.x);
    expect(boxesOverlap(boxAt(l.dayNight!.day, DAY_TAG), boxAt(l.dayNight!.night, NIGHT_TAG))).toBe(false);
  });

  it("draws no day/night tags without a crossing on screen", () => {
    expect(layoutOverlay({ ...base, projection: projection() }).dayNight).toBeNull();
  });

  it("places name flags with no overlap with each other, tags, panels or pins", () => {
    const panel: Box = { x0: 0, y0: 0, x1: 380, y1: 140 };
    const l = layoutOverlay({ ...base, projection: projection(), reserved: [panel] });
    expect(l.flags.length).toBe(3);
    const boxes = l.flags.map((f) => f.box);
    for (let i = 0; i < boxes.length; i++) {
      expect(boxesOverlap(boxes[i]!, panel)).toBe(false);
      for (let j = i + 1; j < boxes.length; j++) expect(boxesOverlap(boxes[i]!, boxes[j]!)).toBe(false);
      for (const s of SITES) {
        const p = at(s.km, s.east);
        const near = Math.hypot(p.x - Math.min(Math.max(p.x, boxes[i]!.x0), boxes[i]!.x1), p.y - Math.min(Math.max(p.y, boxes[i]!.y0), boxes[i]!.y1));
        if (l.flags[i]!.id !== s.id) expect(near).toBeGreaterThanOrEqual(base.pinRadius);
      }
      for (const t of [...l.rings.map((r) => boxAt(r, RING_TAG)), ...l.meridians.map((m) => boxAt(m, MERIDIAN_TAG))])
        expect(boxesOverlap(boxes[i]!, t)).toBe(false);
    }
  });

  it("leaves a flag out rather than overlap when a site is off screen", () => {
    const l = layoutOverlay({
      ...base,
      projection: projection({ [anchorId.site("c")]: { x: -40, y: -40, visible: true } }),
    });
    expect(l.flags.map((f) => f.id)).not.toContain("c");
  });

  it("keeps the DAY and NIGHT tags off the pins when another crossing is free", () => {
    const l = layoutOverlay({
      ...base,
      siteIds: [...base.siteIds, "z"],
      projection: projection({
        // First crossing (80 S): its DAY tag would land on the pin "z".
        [anchorId.line(-80, 0)]: { x: C.x, y: C.y + 150, visible: true },
        [anchorId.lineSun(-80, 0)]: { x: C.x + 20, y: C.y + 150, visible: true },
        [anchorId.site("z")]: { x: C.x + 29, y: C.y + 150, visible: true },
        // Second crossing (85 S): free.
        [anchorId.line(-85, 0)]: { x: C.x, y: C.y - 200, visible: true },
        [anchorId.lineSun(-85, 0)]: { x: C.x + 20, y: C.y - 200, visible: true },
      }),
    });
    expect(l.dayNight!.line.y).toBe(C.y - 200);
    // With no free crossing, the first fit is still drawn (the tags are never dropped for a pin).
    const crowded = layoutOverlay({
      ...base,
      siteIds: [...base.siteIds, "z"],
      projection: projection({
        [anchorId.line(-80, 0)]: { x: C.x, y: C.y + 150, visible: true },
        [anchorId.lineSun(-80, 0)]: { x: C.x + 20, y: C.y + 150, visible: true },
        [anchorId.site("z")]: { x: C.x + 29, y: C.y + 150, visible: true },
      }),
    });
    expect(crowded.dayNight!.line.y).toBe(C.y + 150);
  });

  it("always names the selected site: ring and meridian tags give way to its flag", () => {
    // Everything is a panel except one strip, and a ring tag sits in the strip.
    const strip: Box = { x0: 518, y0: 256, x1: 718, y1: 292 };
    const reserved: Box[] = [
      { x0: 0, y0: 0, x1: W, y1: strip.y0 },
      { x0: 0, y0: strip.y1, x1: W, y1: H },
      { x0: 0, y0: strip.y0, x1: strip.x0, y1: strip.y1 },
      { x0: strip.x1, y0: strip.y0, x1: W, y1: strip.y1 },
    ];
    const input = {
      ...base,
      siteIds: ["a"],
      flags: [{ id: "a", w: 190, h: 26, must: true }],
      reserved,
      projection: projection({ [anchorId.ring(-85)]: { x: 620, y: 274, visible: true } }),
    };
    // Without a tag in the way the flag fits; with it, the tag is dropped and the flag stays.
    const l = layoutOverlay(input);
    expect(l.flags.map((f) => f.id)).toEqual(["a"]);
    expect(l.rings.map((r) => r.latDeg)).not.toContain(-85);
    const f = l.flags[0]!.box;
    expect(f.x0).toBeGreaterThanOrEqual(strip.x0);
    expect(f.x1).toBeLessThanOrEqual(strip.x1);
    expect(f.y0).toBeGreaterThanOrEqual(strip.y0);
    expect(f.y1).toBeLessThanOrEqual(strip.y1);
    // A flag that is not the selected one is left out instead.
    const plain = layoutOverlay({ ...input, flags: [{ id: "a", w: 190, h: 26 }] });
    expect(plain.flags).toEqual([]);
    expect(plain.rings.map((r) => r.latDeg)).toContain(-85);
  });

  it("works out the compass from the pole and the two reference points, and the scale from px per km", () => {
    const l = layoutOverlay({ ...base, projection: projection() });
    expect(l.compass!.east0).toBeCloseTo(-Math.PI / 2, 6); // up
    expect(l.compass!.east90).toBeCloseTo(0, 6); // right
    expect(l.scale).toEqual({ km: 100, px: 120 });
    const noPole = projection({ [anchorId.pole]: { ...C, visible: false } });
    expect(layoutOverlay({ ...base, projection: noPole }).compass).toBeNull();
  });
});

function boxAt(s: { x: number; y: number }, t: { w: number; h: number }): Box {
  return { x0: s.x - t.w / 2, y0: s.y - t.h / 2, x1: s.x + t.w / 2, y1: s.y + t.h / 2 };
}
