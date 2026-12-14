import { describe, expect, it } from "vitest";

import { selenographicToScene } from "@/shared/lib/geo/selenographic";

import { offsetFromVector, polarViewAngles, stepFlight, stepGlide, vectorFromOffset, type Flight, type PolarAngles } from "./glide";
import { wrapPi } from "./motion";

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Same camera position the globe used before the glide: latitude -80, on the site meridian. */
function positionFromAngles({ theta, phi }: PolarAngles, distance: number) {
  const s = Math.sin(phi) * distance;
  return [s * Math.sin(theta), Math.cos(phi) * distance, s * Math.cos(theta)];
}

describe("polarViewAngles", () => {
  it("reproduces the camera position of the old rig", () => {
    for (const lon of [0, 90, 222.51, 359.764]) {
      const want = selenographicToScene(-80, lon, 2.2);
      const got = positionFromAngles(polarViewAngles(lon), 2.2);
      expect(got[0]).toBeCloseTo(want[0], 10);
      expect(got[1]).toBeCloseTo(want[1], 10);
      expect(got[2]).toBeCloseTo(want[2], 10);
    }
  });

  it("looks down on the south pole (phi near 180 degrees)", () => {
    expect(polarViewAngles(120).phi).toBeCloseTo(rad(170), 6);
  });
});

/** Frames of a glide until it is done, at a frame rate. */
function runGlide(from: PolarAngles, goal: PolarAngles, hz: number) {
  let cur: PolarAngles = from;
  const path: number[] = [];
  for (let frame = 1; frame < 20 * hz; frame += 1) {
    const step = stepGlide(cur, goal, 1 / hz);
    cur = { theta: step.theta, phi: step.phi };
    path.push(cur.theta);
    if (step.done) return { seconds: frame / hz, path, last: cur };
  }
  throw new Error("glide never finished");
}

describe("stepGlide (Connecting ridge to Malapert massif, 222.510 to 359.764 degrees E)", () => {
  const from = polarViewAngles(222.51);
  const goal = polarViewAngles(359.764);

  it("goes the short way round and never past the goal", () => {
    const { path } = runGlide(from, goal, 60);
    const total = Math.abs(wrapPi(goal.theta - from.theta));
    expect(total).toBeCloseTo(rad(137.254), 2);
    let previous = from.theta;
    for (const theta of path) {
      expect(Math.abs(wrapPi(theta - previous))).toBeLessThan(total);
      // Every frame stays on the short side of the goal.
      expect(Math.abs(wrapPi(goal.theta - theta))).toBeLessThanOrEqual(total + 1e-9);
      previous = theta;
    }
  });

  it("finishes in about one and a half seconds, the same at 30, 60 and 120 Hz", () => {
    const seconds = [30, 60, 120].map((hz) => runGlide(from, goal, hz).seconds);
    for (const s of seconds) {
      expect(s).toBeGreaterThan(1.2);
      expect(s).toBeLessThan(1.9);
    }
    expect(Math.max(...seconds) - Math.min(...seconds)).toBeLessThan(0.1);
  });

  it("covers about 95 % of the arc after 0.75 s", () => {
    let cur: PolarAngles = from;
    for (let i = 0; i < 45; i += 1) cur = stepGlide(cur, goal, 1 / 60);
    const left = Math.abs(wrapPi(goal.theta - cur.theta));
    const total = Math.abs(wrapPi(goal.theta - from.theta));
    expect(left / total).toBeGreaterThan(0.03);
    expect(left / total).toBeLessThan(0.07);
  });

  it("ends exactly on the goal", () => {
    const { last } = runGlide(from, goal, 60);
    expect(last.theta).toBe(goal.theta);
    expect(last.phi).toBe(goal.phi);
  });

  it("can be retargeted mid-flight without a jump", () => {
    let cur: PolarAngles = from;
    for (let i = 0; i < 20; i += 1) cur = stepGlide(cur, goal, 1 / 60);
    const before = cur.theta;
    const other = polarViewAngles(30);
    const next = stepGlide(cur, other, 1 / 60);
    // One frame moves at most a fraction of the remaining arc.
    expect(Math.abs(wrapPi(next.theta - before))).toBeLessThan(0.1);
  });
});

describe("offsets", () => {
  it("round-trips a vector", () => {
    const [x, y, z] = vectorFromOffset(offsetFromVector(55, 60, 85));
    expect(x).toBeCloseTo(55, 9);
    expect(y).toBeCloseTo(60, 9);
    expect(z).toBeCloseTo(85, 9);
  });
});

describe("stepFlight (terrain)", () => {
  const start: Flight = { target: [0, 0, 0], offset: offsetFromVector(55, 60, 85) };
  const goal: Flight = { target: [40, 3, -20], offset: offsetFromVector(-80, 60, -40) };

  it("arrives, with theta along the short arc", () => {
    let cur: Flight = start;
    let frames = 0;
    for (; frames < 1200; frames += 1) {
      const step = stepFlight(cur, goal, 1 / 60);
      cur = { target: step.target, offset: step.offset };
      if (step.done) break;
    }
    expect(frames).toBeLessThan(400);
    expect(cur.target).toEqual(goal.target);
    expect(cur.offset.theta).toBe(goal.offset.theta);
  });
});
