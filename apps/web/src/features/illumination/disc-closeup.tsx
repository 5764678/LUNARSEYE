"use client";

import { useId, useMemo } from "react";

import { skylineAboveTop, type DiscView } from "./disc-model";
import s from "./sky.module.css";

const SIZE = 168;

export interface CloseupBody {
  azimuth_deg: readonly number[];
  elevation_deg: readonly number[];
  radius_deg: readonly number[];
  vis: readonly number[];
}

/**
 * One disc at its TRUE angular size against the skyline around its azimuth: same degrees per pixel
 * both ways. The solid part is what shows above the ground; the hatched part is hidden behind it.
 * Dashed outlines are where the disc was and will be (ghosts), spaced about one disc-width apart,
 * so the direction of travel reads; time runs to the left, because azimuth falls with time.
 * A drawing of the computed geometry: the percentage beside it is the computed value.
 */
export function DiscCloseup({
  tone,
  horizonEl,
  body,
  index,
  view,
  skylineEl,
  label,
}: {
  tone: "sun" | "earth";
  horizonEl: readonly number[];
  body: CloseupBody;
  index: number;
  view: DiscView;
  /** The skyline at the disc's azimuth (the service's own value). */
  skylineEl: number;
  label: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const az = body.azimuth_deg[index]!;
  const el = body.elevation_deg[index]!;
  const r = body.radius_deg[index]!;
  const vis = body.vis[index]!;
  const cosEl = Math.cos((el * Math.PI) / 180);

  const scale = SIZE / (2 * view.half);
  const X = (dx: number) => SIZE / 2 + dx * scale;
  const Y = (dyDeg: number) => SIZE / 2 - dyDeg * scale;

  const ground = useMemo(() => {
    const m = horizonEl.length;
    const step = 360 / m;
    const span = view.half / Math.max(0.2, cosEl);
    const first = Math.floor((az - span) / step);
    const last = Math.ceil((az + span) / step);
    const pts: string[] = [];
    for (let k = first; k <= last; k += 1) {
      const e = horizonEl[((k % m) + m) % m]!;
      pts.push(`${(SIZE / 2 + (k * step - az) * cosEl * scale).toFixed(1)},${(SIZE / 2 - (e - el) * scale).toFixed(1)}`);
    }
    return `M${pts.join("L")}L${SIZE + 2},${SIZE + 2}L-2,${SIZE + 2}Z`;
  }, [horizonEl, az, el, cosEl, scale, view.half]);

  const color = tone === "sun" ? "var(--sun)" : "var(--earth)";
  const hatchId = `hc${uid}`;
  const clipId = `gc${uid}`;
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const rp = r * scale;
  const zeroY = Y(0 - el);
  const gap = skylineAboveTop({ el, radius: r, skylineEl });
  const hidden = vis < 0.004;
  const barDeg = view.half >= 2 ? 1 : 0.5;
  // Keep the gap arrow and its number inside the picture even when the gap is taller than the view.
  const gapTop = Math.max(26, cy - rp - gap * scale);

  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className={s.dclose} role="img" aria-label={label}>
      <defs>
        <pattern id={hatchId} width="5.5" height="5.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5.5" style={{ stroke: color }} strokeWidth="1.5" opacity="0.9" />
        </pattern>
        <clipPath id={clipId}>
          <path d={ground} />
        </clipPath>
      </defs>
      {zeroY > 0 && zeroY < SIZE ? (
        <>
          <line x1={0} x2={SIZE} y1={zeroY} y2={zeroY} className={s.zero} />
          <text x={SIZE - 4} y={zeroY - 5} textAnchor="end" className={`${s.tick} ${s.halo}`}>
            0° level
          </text>
        </>
      ) : null}
      {view.ghosts.map((g) => (
        <g key={g.i}>
          <circle cx={X(g.dx)} cy={Y(g.dy)} r={rp} className={s.ghost} style={{ stroke: color }} />
        </g>
      ))}
      <circle cx={cx} cy={cy} r={rp} style={{ fill: color }} />
      <path d={ground} className={s.closeGround} />
      <circle cx={cx} cy={cy} r={Math.max(0, rp - 0.5)} fill={`url(#${hatchId})`} clipPath={`url(#${clipId})`} />
      <circle cx={cx} cy={cy} r={rp} className={s.discOutline} style={{ stroke: color }} strokeDasharray={hidden ? "4 3" : undefined} />
      <path d={ground} className={s.closeEdge} />
      {view.ghosts.map((g) => (
        <text key={`t${g.i}`} x={X(g.dx)} y={SIZE - 38} textAnchor="middle" className={`${s.tick} ${s.haloGround}`}>
          {g.text}
        </text>
      ))}
      {hidden && gap > 0 && gap * scale > 14 ? (
        <g>
          <line x1={cx + rp + 6} x2={cx + rp + 6} y1={cy - rp} y2={gapTop} className={s.gapLine} />
          <text x={cx + rp + 11} y={(cy - rp + gapTop) / 2 + 4} className={`${s.tick} ${s.halo}`}>
            {gap.toFixed(2)}°
          </text>
        </g>
      ) : null}
      {view.ghosts.length > 0 ? (
        <text x={6} y={16} className={`${s.tick} ${s.halo}`}>
          ← later
        </text>
      ) : null}
      <text x={cx} y={cy - rp - 7} textAnchor="middle" className={`${s.tick} ${s.halo}`} style={{ fill: color }}>
        now
      </text>
      <path d={`M${8},${SIZE - 12}h${barDeg * scale}`} className={s.scaleBar} />
      <text x={8} y={SIZE - 17} className={`${s.tick} ${s.haloGround}`}>
        {barDeg}° true scale
      </text>
      <text x={SIZE - 6} y={SIZE - 6} textAnchor="end" className={`${s.tick} ${s.haloGround}`} style={{ fill: "var(--horizon)" }}>
        ground
      </text>
    </svg>
  );
}
