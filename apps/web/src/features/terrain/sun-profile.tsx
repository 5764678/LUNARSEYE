"use client";

import { useMemo } from "react";

import { deg, NBSP } from "@/shared/lib/format";
import { REFERENCE_RADIUS_M } from "@/shared/lib/terrain/polar";
import { useElementWidth } from "@/shared/lib/use-element-width";

import { rayHeightAt, type SunProfile } from "./profile";

const PAD = { left: 52, right: 14, top: 24, bottom: 42 };

const niceCeil = (v: number, step: number) => Math.ceil(v / step) * step;
const niceFloor = (v: number, step: number) => Math.floor(v / step) * step;
const thousands = (v: number) => Math.round(v).toLocaleString("en-US").replace(/,/g, " ");

export interface ProfileChartProps {
  profile: SunProfile;
  /** The Sun's centre above the flat horizon (degrees; negative when below it) and its disc radius. */
  sunElevationDeg: number;
  sunRadiusDeg: number;
  /** The service's skyline in the Sun's direction (240 m terrain map), or null when it has none. */
  skylineDeg: number | null;
}

/**
 * The ground along the Sun's bearing, with the Sun's ray over it. Heights are above the reference
 * sphere, as on the 3D scene, so the Moon's curvature bends the ray up away from a straight
 * line. The vertical scale is stretched (and says by how much), because 50 km of ground
 * against a couple of kilometres of height would otherwise be a flat line.
 */
export function SunProfileChart({ profile, sunElevationDeg, sunRadiusDeg, skylineDeg }: ProfileChartProps) {
  const [wrap, width] = useElementWidth<HTMLDivElement>(560);
  const height = Math.max(220, Math.min(300, Math.round(width * 0.4)));
  const geometry = useMemo(() => {
    const pts = profile.points;
    const grounds = pts.map((p) => p.ground);
    const yMin = niceFloor(Math.min(...grounds) - 150, 500);
    const yMax = niceCeil(Math.max(...grounds, profile.originM) + 150, 500);
    const xMax = profile.endsAtM;
    const plotW = Math.max(1, width - PAD.left - PAD.right);
    const plotH = height - PAD.top - PAD.bottom;
    const x = (s: number) => PAD.left + (s / xMax) * plotW;
    const y = (h: number) => PAD.top + (1 - (h - yMin) / (yMax - yMin)) * plotH;
    // How much taller one metre of height is drawn than one metre of distance.
    const stretch = plotH / (yMax - yMin) / (plotW / xMax);
    return { yMin, yMax, xMax, plotW, plotH, x, y, stretch };
  }, [profile, width, height]);
  const { x, y, yMin, yMax, xMax, plotW, plotH, stretch } = geometry;

  const groundPath = useMemo(() => {
    const line = profile.points.map((p) => `${x(p.s).toFixed(1)},${y(p.ground).toFixed(1)}`).join("L");
    const base = y(yMin);
    return `M${x(0).toFixed(1)},${base}L${line}L${x(xMax).toFixed(1)},${base}Z`;
  }, [profile, x, y, yMin, xMax]);

  // The ray at a given elevation from the same origin, as a path (heights above the sphere).
  const origin = REFERENCE_RADIUS_M + profile.originM;
  const pathAt = (elevationDeg: number) =>
    profile.points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.s).toFixed(1)},${y(rayHeightAt(origin, elevationDeg, p.s)).toFixed(1)}`).join("");
  const band = useMemo(() => {
    const up = profile.points.map((p) => `${x(p.s).toFixed(1)},${y(rayHeightAt(origin, sunElevationDeg + sunRadiusDeg, p.s)).toFixed(1)}`);
    const down = [...profile.points].reverse().map((p) => `${x(p.s).toFixed(1)},${y(rayHeightAt(origin, sunElevationDeg - sunRadiusDeg, p.s)).toFixed(1)}`);
    return `M${up.join("L")}L${down.join("L")}Z`;
  }, [profile, x, y, origin, sunElevationDeg, sunRadiusDeg]);

  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax; v += 500) yTicks.push(v);
  const xStep = xMax > 30_000 ? 10_000 : 5_000;
  const xTicks: number[] = [];
  for (let s = 0; s <= xMax + 1; s += xStep) xTicks.push(s);

  const blocked = profile.blockedAtM !== null && profile.blockedGroundM !== null ? { s: profile.blockedAtM, h: profile.blockedGroundM } : null;
  const crest = profile.crestAtM !== null && profile.crestGroundM !== null ? { s: profile.crestAtM, h: profile.crestGroundM } : null;
  const clipId = "profile-clip";
  // The letter badges sit just above the ground, kept inside the drawing near the top edge.
  const markY = (h: number) => Math.max(PAD.top + 10, y(h) - 20);

  return (
    <div className="profile-wrap" ref={wrap}>
      <svg
        className="sky-chart"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Cross-section of the ground along the Sun's bearing, ${Math.round(xMax / 1000)} kilometres long, with the Sun's ray ${deg(sunElevationDeg)} from the site's flat horizon.`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} />
          </clipPath>
        </defs>
        {yTicks.map((v) => (
          <g key={v}>
            <line className="sky-grid" x1={PAD.left} x2={PAD.left + plotW} y1={y(v)} y2={y(v)} />
            <text className="sky-tick" x={PAD.left - 6} y={y(v) + 4} textAnchor="end">
              {thousands(v)}
            </text>
          </g>
        ))}
        <text className="sky-tick" x={4} y={12} textAnchor="start">
          Height above the sphere, in metres
        </text>
        {xTicks.map((s) => (
          <text key={s} className="sky-tick" x={x(s)} y={height - 24} textAnchor="middle">
            {s / 1000}
          </text>
        ))}
        <text className="sky-tick" x={PAD.left + plotW} y={height - 6} textAnchor="end">
          km from the site along the Sun&apos;s bearing
        </text>

        <g clipPath={`url(#${clipId})`}>
          <path className="sky-terrain" d={groundPath} />
          <path className="profile-band" d={band} />
          {skylineDeg !== null ? <path className="profile-skyline" d={pathAt(skylineDeg)} /> : null}
          <path className="profile-ray" d={pathAt(sunElevationDeg)} />
        </g>

        {blocked ? (
          <g>
            <line className="profile-x" x1={x(blocked.s) - 5} y1={y(blocked.h) - 5} x2={x(blocked.s) + 5} y2={y(blocked.h) + 5} />
            <line className="profile-x" x1={x(blocked.s) - 5} y1={y(blocked.h) + 5} x2={x(blocked.s) + 5} y2={y(blocked.h) - 5} />
            <circle className="profile-mark" cx={x(blocked.s)} cy={markY(blocked.h)} r={9} />
            <text className="profile-mark-text" x={x(blocked.s)} y={markY(blocked.h)}>
              B
            </text>
          </g>
        ) : null}
        {crest && (!blocked || Math.abs(crest.s - blocked.s) > 2_500) ? (
          <g>
            <circle className="profile-mark" cx={x(crest.s)} cy={markY(crest.h)} r={9} />
            <text className="profile-mark-text" x={x(crest.s)} y={markY(crest.h)}>
              C
            </text>
          </g>
        ) : null}
        {crest && blocked && Math.abs(crest.s - blocked.s) <= 2_500 ? (
          <g>
            <circle className="profile-mark" cx={x(crest.s) + 22} cy={markY(crest.h)} r={9} />
            <text className="profile-mark-text" x={x(crest.s) + 22} y={markY(crest.h)}>
              C
            </text>
          </g>
        ) : null}
        <circle className="profile-mark" cx={x(0)} cy={y(profile.originM)} r={3.5} />
      </svg>
      <p className="profile-note">
        Height is stretched ×{stretch.toFixed(1)}
        {NBSP}against distance. The ray bends up away from a straight line because the Moon curves.
      </p>
    </div>
  );
}
