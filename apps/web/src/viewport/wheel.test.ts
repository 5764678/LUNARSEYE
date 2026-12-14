import { describe, expect, it } from "vitest";

import { hintText, isMacPlatform, isZoomWheel, wheelPixels, zoomedDistance } from "./wheel";

describe("isZoomWheel", () => {
  it("zooms only with Ctrl or Cmd (a trackpad pinch is a Ctrl wheel)", () => {
    expect(isZoomWheel({ ctrlKey: false, metaKey: false })).toBe(false);
    expect(isZoomWheel({ ctrlKey: true, metaKey: false })).toBe(true);
    expect(isZoomWheel({ ctrlKey: false, metaKey: true })).toBe(true);
  });
});

describe("zoomedDistance", () => {
  it("scrolling up zooms in and scrolling down zooms out", () => {
    expect(zoomedDistance(2.2, -100, 1.12, 6)).toBeLessThan(2.2);
    expect(zoomedDistance(2.2, 100, 1.12, 6)).toBeGreaterThan(2.2);
  });

  it("a notch is about 13 % and a big event is capped", () => {
    expect(zoomedDistance(2, 100, 0, 99) / 2).toBeCloseTo(1.127, 2);
    expect(zoomedDistance(2, 5000, 0, 99) / 2).toBeCloseTo(zoomedDistance(2, 280, 0, 99) / 2, 12);
  });

  it("stays inside the distance range", () => {
    expect(zoomedDistance(1.13, -280, 1.12, 6)).toBe(1.12);
    expect(zoomedDistance(5.9, 280, 1.12, 6)).toBe(6);
  });

  it("a trackpad pinch (small deltas) zooms smoothly in many small steps", () => {
    let d = 2.2;
    for (let i = 0; i < 20; i += 1) d = zoomedDistance(d, -10, 1.12, 6);
    expect(d).toBeLessThan(2.2);
    expect(d).toBeGreaterThan(1.7);
  });
});

describe("wheelPixels", () => {
  it("converts lines and pages to pixels", () => {
    expect(wheelPixels(3, 0)).toBe(3);
    expect(wheelPixels(3, 1)).toBe(48);
    expect(wheelPixels(1, 2)).toBe(120);
  });
});

describe("hints", () => {
  it("names the right key", () => {
    expect(hintText("zoom", false)).toBe("Ctrl + scroll to zoom");
    expect(hintText("zoom", true)).toBe("⌘ + scroll to zoom");
    expect(hintText("touch", false)).toBe("Use two fingers to rotate or zoom");
  });

  it("detects Apple platforms", () => {
    expect(isMacPlatform({ platform: "MacIntel" })).toBe(true);
    expect(isMacPlatform({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)" })).toBe(true);
    expect(isMacPlatform({ platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0)" })).toBe(false);
    expect(isMacPlatform(undefined)).toBe(false);
  });
});
