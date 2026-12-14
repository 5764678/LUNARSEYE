"use client";

import { useEffect, useState } from "react";

import type { Vec3 } from "@/shared/lib/geo/selenographic";
import { cssColor } from "@/shared/ui/tokens";

import { computeLit, type LitResult, type MeshGrid } from "./lit";
import { composeRelief, hillshade, parseHex, smoothLit, type ReliefColors } from "./relief";

/** How long the picture waits for the time to stop moving: short when paused, long while playing. */
export const SETTLE_IDLE_MS = 120;
export const SETTLE_PLAYING_MS = 1000;

/**
 * A value that follows `value` but not on every change: after the delay it takes the latest one.
 * The Sun's reach is a few dozen milliseconds of work per time, so while the timeline plays
 * the map follows about once a second instead of once a frame.
 */
export function useSettled<T>(value: T, playing: boolean): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), playing ? SETTLE_PLAYING_MS : SETTLE_IDLE_MS);
    return () => clearTimeout(timer);
  }, [value, playing]);
  return settled;
}

/** The ground the Sun reaches at a Sun direction, worked out after paint so the page never waits for it. */
export function useLitMask(grid: MeshGrid | null, sun: Vec3 | null): LitResult | null {
  const [result, setResult] = useState<{ grid: MeshGrid; sun: Vec3; lit: LitResult } | null>(null);
  useEffect(() => {
    if (!grid || !sun) return;
    const timer = setTimeout(() => setResult({ grid, sun, lit: computeLit(grid, sun) }), 0);
    return () => clearTimeout(timer);
  }, [grid, sun]);
  // A result for another mesh is never shown for this one.
  return result && result.grid === grid ? result.lit : null;
}

const HILLSHADE_ALT_DEG = 38;
const HILLSHADE_EXAGGERATION = 3;

function readColors(): ReliefColors {
  return {
    ramp: ["--relief-0", "--relief-1", "--relief-2", "--relief-3", "--relief-4"].map((token) =>
      parseHex(cssColor(token as `--${string}`)),
    ),
    sun: parseHex(cssColor("--sun")),
    shadow: parseHex(cssColor("--relief-shadow")),
    noData: parseHex(cssColor("--relief-nodata")),
  };
}

/**
 * The relief picture on an offscreen canvas, one pixel per mesh point, redrawn when the Sun's
 * reach or its direction changes. The map and its zoom inset both draw from it.
 * `light` is the direction the Sun shines from, in map x / y; only the hillshade uses it.
 */
export function useReliefRaster(
  grid: MeshGrid | null,
  heightRange: readonly [number, number] | null,
  lit: LitResult | null,
  light: readonly [number, number] | null,
): HTMLCanvasElement | null {
  const [raster, setRaster] = useState<HTMLCanvasElement | null>(null);
  const hMin = heightRange?.[0];
  const hMax = heightRange?.[1];
  const lx = light?.[0] ?? 0;
  const ly = light?.[1] ?? 1;
  useEffect(() => {
    if (!grid || hMin === undefined || hMax === undefined) return;
    const n = grid.gridSize;
    const shade = hillshade(grid, lx, ly, HILLSHADE_ALT_DEG, HILLSHADE_EXAGGERATION);
    const pixels = composeRelief({
      grid,
      hMin,
      hMax,
      shade,
      lit: lit ? smoothLit(lit.mask, n) : null,
      colors: readColors(),
    });
    const canvas = document.createElement("canvas");
    canvas.width = n;
    canvas.height = n;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.putImageData(new ImageData(pixels, n, n), 0, 0);
    setRaster(canvas);
  }, [grid, hMin, hMax, lit, lx, ly]);
  return raster;
}
