import { describe, expect, it } from "vitest";

import { POLE_VIEW } from "./glide";
import { pinZoomScale } from "./pins";

describe("pinZoomScale", () => {
  it("is 1 at the first view and follows the distance to the surface", () => {
    expect(pinZoomScale(POLE_VIEW.distance)).toBeCloseTo(1, 9);
    expect(pinZoomScale(2.4)).toBeCloseTo(2, 9);
  });
  it("is clamped when zoomed right in or right out", () => {
    expect(pinZoomScale(1.12)).toBe(0.45);
    expect(pinZoomScale(6)).toBe(3.5);
  });
});
