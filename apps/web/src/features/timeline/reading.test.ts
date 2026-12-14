import { describe, expect, it } from "vitest";

import type { PeriodInfo } from "@/shared/lib/answers";
import { HOUR_MS } from "@/shared/lib/time/time";

import { bigLine, nextLine, reading, stateChip, type Reading } from "./reading";

const period = { endName: "the end of 2027" } as PeriodInfo;
const base: Reading = {
  azimuthDeg: 40,
  elevationDeg: 1.2,
  radiusDeg: 0.27,
  skylineDeg: 0.4,
  clearanceDeg: 0.8,
  visible: 1,
  flat: 1,
  truncated: false,
  los: null,
};

describe("reading", () => {
  const body = {
    azimuth_deg: [10, 20],
    elevation_deg: [1.5, -2],
    angular_radius_deg: [0.27, 0.27],
    astronomical_visible_fraction: [1, 0],
    terrain_visible_fraction: [0.5, 0],
    terrain_horizon_elevation_deg: [0.5, 0.25],
    terrain_truncated: [false, true],
    line_of_sight: ["clear", "below_horizon"],
  };

  it("reads one hour and gives clearance as centre minus skyline", () => {
    const r = reading(body, 0);
    expect(r.azimuthDeg).toBe(10);
    expect(r.clearanceDeg).toBeCloseTo(1, 6);
    expect(r.visible).toBe(0.5);
    expect(r.flat).toBe(1);
    expect(reading(body, 1).truncated).toBe(true);
    expect(reading(body, 1).los).toBe("below_horizon");
  });

  it("falls back to the flat horizon when no terrain was computed", () => {
    const r = reading({ ...body, terrain_visible_fraction: null, terrain_horizon_elevation_deg: null, terrain_truncated: null, line_of_sight: null }, 0);
    expect(r.skylineDeg).toBeNull();
    expect(r.clearanceDeg).toBe(1.5);
    expect(r.visible).toBe(1);
    expect(r.los).toBeNull();
  });
});

describe("stateChip", () => {
  it("pairs a glyph with a word for the Sun", () => {
    expect(stateChip("Sun", base).text).toBe("● Fully in view");
    expect(stateChip("Sun", { ...base, visible: 0.4 }).text).toBe("◐ Partly in view");
    expect(stateChip("Sun", { ...base, visible: 0 }).text).toBe("○ Hidden below the skyline");
  });
  it("says why the Earth is out of sight", () => {
    expect(stateChip("Earth", { ...base, visible: 0, los: "terrain_obstructed" }).text).toBe("○ Blocked by terrain");
    expect(stateChip("Earth", { ...base, visible: 0, los: "below_horizon" }).text).toBe("○ Below the horizon");
    expect(stateChip("Earth", { ...base, visible: 0.9 }).state).toBe("part");
  });
});

describe("bigLine", () => {
  it("names the skyline or the flat horizon", () => {
    expect(bigLine(base)).toBe("0.8° above the skyline");
    expect(bigLine({ ...base, skylineDeg: null, clearanceDeg: 1.5 })).toBe("1.5° above the horizon");
    expect(bigLine({ ...base, visible: 0, clearanceDeg: -1.9 })).toBe("1.9° below the skyline");
  });
  it("gives the share when part of the disc shows", () => {
    expect(bigLine({ ...base, visible: 0.903 })).toBe("90\u00a0% of the disc in view");
  });
  it("does not claim a depth when the body is hidden but above the skyline", () => {
    expect(bigLine({ ...base, visible: 0, clearanceDeg: 0.2 })).toBe("Hidden behind terrain");
  });
});

describe("nextLine", () => {
  const t0 = Date.UTC(2027, 0, 1);
  const series = [0, 0, 0, 0.5, 1, 1, 0];

  it("names the next change and when", () => {
    const first = nextLine("Sun", series, 0, series.length, t0, period);
    expect(first.label).toBe("first light");
    expect(first.ms).toBe(t0 + 3 * HOUR_MS);
    expect(first.in).toBe("in 3\u00a0h");
    expect(nextLine("Earth", series, 0, series.length, t0, period).label).toBe("Earth rises");
    expect(nextLine("Sun", series, 3, series.length, t0, period).label).toBe("fully in view from");
    expect(nextLine("Sun", series, 4, series.length, t0, period).label).toBe("out of view from");
  });

  it("says so when nothing changes before the end", () => {
    const r = nextLine("Sun", [1, 1, 1], 0, 3, t0, period);
    expect(r.ms).toBeNull();
    expect(r.label).toBe("no change before the end of 2027");
  });
});
