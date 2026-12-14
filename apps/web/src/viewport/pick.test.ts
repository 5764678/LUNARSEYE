import { describe, expect, it } from "vitest";

import { isDrag, nearestPick, pickRadius } from "./pick";

const points = [
  { id: "a", x: 100, y: 100 },
  { id: "b", x: 108, y: 100 }, // a neighbour 8 px away: inside a 12 px marker sphere of both
  { id: "twin-1", x: 300, y: 50 },
  { id: "twin-2", x: 300, y: 50 }, // identical coordinates
  { id: "far", x: 500, y: 500 },
];

describe("nearestPick", () => {
  it("picks the nearest centre, not the first marker in range", () => {
    expect(nearestPick(points, 107, 101, 16)?.ids).toEqual(["b"]);
    expect(nearestPick(points, 101, 99, 16)?.ids).toEqual(["a"]);
  });

  it("returns both sites when they share a position", () => {
    expect(nearestPick(points, 303, 52, 16)?.ids).toEqual(["twin-1", "twin-2"]);
  });

  it("returns null outside the radius", () => {
    expect(nearestPick(points, 200, 300, 16)).toBeNull();
    expect(nearestPick([], 0, 0, 16)).toBeNull();
  });

  it("does not group neighbours that happen to be equally far from the pointer", () => {
    const pair = [
      { id: "left", x: 100, y: 100 },
      { id: "right", x: 110, y: 100 },
    ];
    expect(nearestPick(pair, 105.2, 100, 16)?.ids).toEqual(["right"]);
    expect(nearestPick(pair, 105, 100, 16)?.ids.length).toBe(1);
  });

  it("is generous for a fingertip", () => {
    expect(pickRadius("touch")).toBeGreaterThan(pickRadius("mouse"));
  });
});

describe("isDrag", () => {
  it("treats a small wobble as a click and a real move as a drag", () => {
    expect(isDrag(10, 10, 12, 11)).toBe(false);
    expect(isDrag(10, 10, 40, 10)).toBe(true);
  });
});
