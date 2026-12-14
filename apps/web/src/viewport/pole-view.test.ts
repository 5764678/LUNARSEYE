import { describe, expect, it } from "vitest";

import { POLE_TILT_RAD, POLE_VIEW, vectorFromOffset } from "./glide";

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V): V => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

describe("POLE_VIEW", () => {
  const position = vectorFromOffset({ radius: POLE_VIEW.distance, theta: POLE_VIEW.theta, phi: POLE_VIEW.phi });
  const forward = norm(sub([0, 0, 0], position));
  // three.js camera: the screen's up is world +Y with the part along the view direction removed.
  const up = norm(sub([0, 1, 0], forward.map((c) => c * dot([0, 1, 0], forward)) as V));
  const right = norm(cross(forward, up));

  it("sits over the south pole, a hair off the axis, at the stated distance", () => {
    expect(Math.hypot(...position)).toBeCloseTo(POLE_VIEW.distance, 9);
    expect(position[1]).toBeLessThan(0); // scene -Y is the south pole
    const off = Math.acos(-position[1] / POLE_VIEW.distance);
    expect(off).toBeCloseTo(POLE_TILT_RAD, 9);
    expect(off).toBeLessThan((1 * Math.PI) / 180); // under a degree: the pole is at the centre of the picture
    expect(off).toBeGreaterThan(0.005); // but never exactly on the axis
  });

  it("puts 0 degrees E at the top of the screen (scene +X) and 90 degrees E on the right (scene -Z)", () => {
    expect(dot(up, [1, 0, 0])).toBeGreaterThan(0.99);
    expect(dot(right, [0, 0, -1])).toBeGreaterThan(0.99);
  });
});
