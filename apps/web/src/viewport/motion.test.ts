import { describe, expect, it } from "vitest";

import { damp, dampAngle, MAX_DT, TAU, wrapPi } from "./motion";

/** Runs `steps` frames of `dt` seconds. */
function run(fn: (x: number, dt: number) => number, x0: number, dt: number, steps: number): number {
  let x = x0;
  for (let i = 0; i < steps; i += 1) x = fn(x, dt);
  return x;
}

describe("damp", () => {
  it("reaches the same value at 30, 60 and 120 Hz after the same real time", () => {
    const at = (hz: number) => run((x, dt) => damp(x, 10, TAU.glide, dt), 0, 1 / hz, hz / 2); // half a second
    expect(at(30)).toBeCloseTo(at(60), 10);
    expect(at(120)).toBeCloseTo(at(60), 10);
  });

  it("covers 95 % of the distance after 3 tau", () => {
    const x = run((v, dt) => damp(v, 1, 0.25, dt), 0, 1 / 120, 90); // 0.75 s
    expect(x).toBeGreaterThan(0.94);
    expect(x).toBeLessThan(0.96);
  });

  it("does not teleport on a stalled frame", () => {
    const x = damp(0, 1, 0.25, 30); // a 30 s tab switch counts as MAX_DT
    expect(x).toBeCloseTo(1 - Math.exp(-MAX_DT / 0.25), 12);
    expect(x).toBeLessThan(0.4);
  });

  it("snaps when tau is zero (reduced motion)", () => {
    expect(damp(0, 7, 0, 1 / 60)).toBe(7);
  });
});

describe("wrapPi and dampAngle", () => {
  it("wraps into [-pi, pi)", () => {
    expect(wrapPi(3 * Math.PI)).toBeCloseTo(-Math.PI, 12);
    expect(wrapPi(-0.5)).toBeCloseTo(-0.5, 12);
    expect(wrapPi(2 * Math.PI + 0.25)).toBeCloseTo(0.25, 12);
  });

  it("takes the short way across the 180 degree seam", () => {
    // 170 deg to -170 deg is 20 deg forward, not 340 deg back.
    const from = (170 * Math.PI) / 180;
    const to = (-170 * Math.PI) / 180;
    const next = dampAngle(from, to, 0.25, 1 / 60);
    expect(next).toBeGreaterThan(from);
  });
});
