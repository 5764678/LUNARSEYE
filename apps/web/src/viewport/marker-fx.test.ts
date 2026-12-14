import { describe, expect, it } from "vitest";

import { dotScale, newMarkerFx, ringScale, stepMarkerFx } from "./marker-fx";

describe("stepMarkerFx", () => {
  it("pops the selected ring in about 160 ms and then stops asking for frames", () => {
    const fx = newMarkerFx();
    let t = 0;
    let moving = true;
    while (moving && t < 2) {
      moving = stepMarkerFx(fx, false, true, 1 / 60, false);
      t += 1 / 60;
    }
    expect(moving).toBe(false);
    expect(fx.selected).toBe(1);
    expect(t).toBeLessThan(0.5);
    // 95 % of the way after 3 tau = 165 ms.
    const again = newMarkerFx();
    for (let i = 0; i < 10; i += 1) stepMarkerFx(again, false, true, 1 / 60, false); // 167 ms
    expect(again.selected).toBeGreaterThan(0.93);
  });

  it("snaps for reduced motion", () => {
    const fx = newMarkerFx();
    expect(stepMarkerFx(fx, true, true, 1 / 60, true)).toBe(false);
    expect(fx).toEqual({ hover: 1, selected: 1 });
  });

  it("rests at hover 0 when nothing is hovered", () => {
    const fx = newMarkerFx();
    expect(stepMarkerFx(fx, false, false, 1 / 60, false)).toBe(false);
  });
});

describe("scales", () => {
  it("keeps the old selected size ratio (0.0065 / 0.0045)", () => {
    expect(dotScale({ hover: 0, selected: 1 })).toBeCloseTo(0.0065 / 0.0045, 1);
    expect(dotScale({ hover: 0, selected: 0 })).toBe(1);
  });

  it("grows a hovered dot and starts the ring small", () => {
    expect(dotScale({ hover: 1, selected: 0 })).toBeGreaterThan(1.2);
    expect(ringScale(0)).toBe(0.6);
    expect(ringScale(1)).toBe(1);
  });
});
