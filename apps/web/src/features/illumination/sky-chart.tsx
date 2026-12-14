"use client";

import { memo, useMemo } from "react";

import type { BodySeries, HorizonMaskOut } from "@/shared/api/client";
import { deg } from "@/shared/lib/format";
import { clamp } from "@/shared/lib/time/time";
import { useElementWidth } from "@/shared/lib/use-element-width";

const PAD = { left: 44, right: 10, top: 10, bottom: 26 };

interface Frame {
  width: number;
  height: number;
  range: [number, number];
}

const xOf = (f: Frame) => (az: number) => PAD.left + (az / 360) * (f.width - PAD.left - PAD.right);
const yOf = (f: Frame) => (el: number) =>
  PAD.top + (1 - (el - f.range[0]) / (f.range[1] - f.range[0])) * (f.height - PAD.top - PAD.bottom);

/** Vertical bars, one per sample: centre ± disc radius at the body's azimuth. */
function trackPath(body: BodySeries, x: (az: number) => number, y: (el: number) => number): string {
  const parts: string[] = [];
  const n = body.azimuth_deg.length;
  for (let i = 0; i < n; i += 1) {
    const cx = x(body.azimuth_deg[i]!).toFixed(1);
    const r = body.angular_radius_deg[i]!;
    const el = body.elevation_deg[i]!;
    parts.push(`M${cx},${y(el + r).toFixed(1)}V${y(el - r).toFixed(1)}`);
  }
  return parts.join("");
}

const Static = memo(function Static({
  horizon,
  sun,
  earth,
  width,
  height,
  range,
}: {
  horizon: HorizonMaskOut;
  sun: BodySeries;
  earth: BodySeries;
  width: number;
  height: number;
  range: [number, number];
}) {
  const frame = useMemo<Frame>(() => ({ width, height, range }), [width, height, range]);
  const x = useMemo(() => xOf(frame), [frame]);
  const y = useMemo(() => yOf(frame), [frame]);
  const skyline = useMemo(() => {
    const az = horizon.azimuth_deg;
    const el = horizon.elevation_deg;
    if (!az || !el) return null;
    const points = az.map((a, i) => `${x(a).toFixed(1)},${y(el[i]!).toFixed(1)}`);
    points.push(`${x(360).toFixed(1)},${y(el[0]!).toFixed(1)}`);
    const base = y(range[0]);
    return `M${x(0)},${base}L${points.join("L")}L${x(360)},${base}Z`;
  }, [horizon, range, x, y]);
  const truncated = useMemo(() => {
    const flags = horizon.truncated ?? [];
    // One marker per 2° of azimuth keeps a long truncated arc readable.
    const stride = Math.max(1, Math.round(2 / (360 / Math.max(1, flags.length))));
    const out: Array<{ az: number; el: number }> = [];
    flags.forEach((flag, i) => {
      if (flag && i % stride === 0) out.push({ az: horizon.azimuth_deg![i]!, el: horizon.elevation_deg![i]! });
    });
    return out;
  }, [horizon]);
  const sunPath = useMemo(() => trackPath(sun, x, y), [sun, x, y]);
  const earthPath = useMemo(() => trackPath(earth, x, y), [earth, x, y]);

  // Tick spacing follows the pixels available, so a short chart does not stack its labels.
  const pxPerDeg = (height - PAD.top - PAD.bottom) / (range[1] - range[0]);
  const stepEl = [1, 2, 5, 10, 20].find((s) => s * pxPerDeg >= 26) ?? 20;
  const elTicks: number[] = [];
  for (let e = Math.ceil(range[0] / stepEl) * stepEl; e <= range[1]; e += stepEl) elTicks.push(e);
  // Compass labels every 45° when there is room, every 90° on a phone.
  const azStep = width < 560 ? 90 : 45;
  const azTicks = Array.from({ length: 360 / azStep + 1 }, (_, i) => i * azStep);

  return (
    <>
      {elTicks.map((e) => (
        <g key={e}>
          <line x1={PAD.left} x2={width - PAD.right} y1={y(e)} y2={y(e)} className={e === 0 ? "sky-zero" : "sky-grid"} />
          <text x={PAD.left - 6} y={y(e) + 3.5} textAnchor="end" className="sky-tick">
            {deg(e, 0)}
          </text>
        </g>
      ))}
      {azTicks.map((a) => (
        <g key={a}>
          <line x1={x(a)} x2={x(a)} y1={PAD.top} y2={height - PAD.bottom} className="sky-grid" />
          <text x={x(a)} y={height - 9} textAnchor="middle" className="sky-tick">
            {a === 0 || a === 360 ? "N" : a === 90 ? "E" : a === 180 ? "S" : a === 270 ? "W" : `${a}°`}
          </text>
        </g>
      ))}
      {/* Sun first, Earth on top: where the tracks cross, the Earth stays visible. */}
      <path d={sunPath} className="sky-track sun" />
      <path d={earthPath} className="sky-track earth" />
      {skyline ? <path d={skyline} className="sky-terrain" /> : null}
      {truncated.map((t) => (
        <path
          key={t.az}
          d={`M${x(t.az) - 4},${y(t.el) - 2}L${x(t.az) + 4},${y(t.el) - 2}L${x(t.az)},${y(t.el) - 9}Z`}
          className="sky-lower-bound"
        />
      ))}
    </>
  );
});

/**
 * The site's sky as azimuth × elevation: terrain skyline, and every sampled position of
 * the Sun and the Earth drawn as a bar of the disc's height. The axes have different
 * scales (360° across, a few degrees up), so discs are bars, not circles.
 *
 * The chart is drawn at its real pixel width, not scaled from a fixed viewBox, so its
 * labels stay 11 px on a phone instead of shrinking with the drawing.
 */
export function SkyChart({
  horizon,
  sun,
  earth,
  index,
}: {
  horizon: HorizonMaskOut;
  sun: BodySeries;
  earth: BodySeries;
  index: number;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(1000);
  const height = clamp(Math.round(width * 0.3), 220, 360);
  const range = useMemo((): [number, number] => {
    let lo = 0;
    let hi = 0;
    for (const series of [horizon.elevation_deg ?? [], sun.elevation_deg, earth.elevation_deg]) {
      for (const v of series) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    return [Math.floor(lo - 1.5), Math.ceil(hi + 1.5)];
  }, [horizon, sun, earth]);
  const frame: Frame = { width, height, range };
  const x = xOf(frame);
  const y = yOf(frame);
  return (
    <div ref={ref} className="sky-chart-wrap">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="sky-chart"
        role="img"
        aria-label="Sky chart: terrain skyline with Sun and Earth tracks"
      >
        <Static horizon={horizon} sun={sun} earth={earth} width={width} height={height} range={range} />
        <circle cx={x(earth.azimuth_deg[index]!)} cy={y(earth.elevation_deg[index]!)} r={5} className="sky-now earth" />
        <circle cx={x(sun.azimuth_deg[index]!)} cy={y(sun.elevation_deg[index]!)} r={5} className="sky-now sun" />
      </svg>
    </div>
  );
}
