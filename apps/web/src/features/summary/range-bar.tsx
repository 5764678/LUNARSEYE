"use client";

import { useElementWidth } from "@/shared/lib/use-element-width";

export interface RangeTick {
  value: number;
  label: string;
  /** Above or below the axis, so neighbouring labels do not run into each other. */
  lane: "up" | "down";
}

const PAD_X = 8;
const LANE = 16;

/**
 * One axis with a few labelled ticks (the footprint's mean, 95th percentile and max slope) and
 * the stretch from the first to the last shaded. Drawn at its real pixel width.
 */
export function RangeBar({
  axisMax,
  axisUnit,
  ticks,
  description,
}: {
  axisMax: number;
  axisUnit: string;
  ticks: readonly RangeTick[];
  description: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(240);
  const plot = Math.max(40, width - 2 * PAD_X);
  const x = (v: number) => Math.min(1, Math.max(0, v / axisMax)) * plot;
  const hasUp = ticks.some((t) => t.lane === "up");
  const hasDown = ticks.some((t) => t.lane === "down");
  const top = hasUp ? LANE : 4;
  const axisY = top + 8;
  const height = axisY + 8 + (hasDown ? LANE : 0) + LANE; // axis end labels sit under the axis
  const first = ticks.reduce((m, t) => Math.min(m, t.value), Infinity);
  const last = ticks.reduce((m, t) => Math.max(m, t.value), -Infinity);
  const anchor = (px: number) => (px < 28 ? "start" : px > plot - 28 ? "end" : "middle");
  return (
    <div ref={ref} className="range">
      <svg width={width} height={height} role="img" aria-label={description}>
        <g transform={`translate(${PAD_X} 0)`}>
          <line className="range-axis" x1={0} x2={plot} y1={axisY} y2={axisY} />
          {ticks.length > 1 ? <rect className="range-band" x={x(first)} y={axisY - 4} width={Math.max(2, x(last) - x(first))} height={8} /> : null}
          {ticks.map((t) => (
            <g key={t.label}>
              <line className="range-tick" x1={x(t.value)} x2={x(t.value)} y1={axisY - 7} y2={axisY + 7} />
              <text
                className="range-label"
                x={x(t.value)}
                y={t.lane === "up" ? axisY - 11 : axisY + 7 + 13}
                textAnchor={anchor(x(t.value))}
              >
                {t.label}
              </text>
            </g>
          ))}
          <text className="range-label dim-label" x={0} y={height - 3} textAnchor="start">
            0
          </text>
          <text className="range-label dim-label" x={plot} y={height - 3} textAnchor="end">
            {`${axisMax}${axisUnit}`}
          </text>
        </g>
      </svg>
    </div>
  );
}
