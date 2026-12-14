"use client";

import { useMemo } from "react";

import { useElementWidth } from "@/shared/lib/use-element-width";

import { layoutStrip, axisFraction, type StripInput } from "./strip";

export interface StripTick {
  value: number;
  label: string;
}

const RADIUS = 3.5;
const PAD_X = 8;
const AXIS_GAP = 6;
const LABEL_H = 16;

/**
 * Every catalogue site as one dot on one axis: this site is the white-ringed dot, the median is
 * dashed, a dot beyond the axis sits on its end and is hollow. It draws at its real pixel width
 * (so its labels stay 12 px) and describes itself in words for a screen reader. Dots that would
 * touch stack upward; none hides another.
 */
export function DotStrip({
  items,
  names,
  selectedId,
  median,
  min,
  max,
  ticks,
  scale = "linear",
  tone,
  format,
  description,
}: {
  items: readonly StripInput[];
  names: ReadonlyMap<string, string>;
  selectedId: string;
  median: number | null;
  min: number;
  max: number;
  ticks: readonly StripTick[];
  scale?: "linear" | "log";
  tone: "sun" | "earth" | "ground";
  /** The value as text, for the tooltip of each dot. */
  format: (value: number) => string;
  /** Said to a screen reader in place of the picture. */
  description: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(240);
  const plot = Math.max(40, width - 2 * PAD_X);
  const layout = useMemo(
    () => layoutStrip(items, median, { selectedId, min, max, width: plot, radius: RADIUS, scale }),
    [items, median, selectedId, min, max, plot, scale],
  );
  const step = RADIUS * 2 + 1;
  const stackH = Math.max(1, layout.levels) * step + 3;
  const axisY = stackH + AXIS_GAP;
  const height = axisY + LABEL_H + 2;
  const nameOf = (id: string) => names.get(id) ?? "site";

  return (
    <div ref={ref} className={`strip strip-${tone}`}>
      <svg width={width} height={height} role="img" aria-label={description}>
        <g transform={`translate(${PAD_X} 0)`}>
          {layout.medianX !== null ? (
            <line className="strip-median" x1={layout.medianX} x2={layout.medianX} y1={0} y2={axisY} />
          ) : null}
          <line className="strip-axis" x1={0} x2={plot} y1={axisY} y2={axisY} />
          {ticks.map((t) => {
            const x = Math.min(1, Math.max(0, axisFraction(t.value, min, max, scale))) * plot;
            return (
              <g key={t.label}>
                <line className="strip-tick" x1={x} x2={x} y1={axisY} y2={axisY + 3} />
                <text className="strip-label" x={x} y={axisY + 14} textAnchor={x < 12 ? "start" : x > plot - 12 ? "end" : "middle"}>
                  {t.label}
                </text>
              </g>
            );
          })}
          {layout.dots
            .filter((d) => !d.selected)
            .map((d) => {
              const cy = axisY - 2 - RADIUS - d.level * step;
              return (
                <circle key={d.id} className={d.beyond ? "strip-dot beyond" : "strip-dot"} cx={d.x} cy={cy} r={RADIUS}>
                  <title>{`${nameOf(d.id)}: ${format(items.find((i) => i.id === d.id)!.value)}`}</title>
                </circle>
              );
            })}
          {layout.dots
            .filter((d) => d.selected)
            .map((d) => (
              <circle key={d.id} className="strip-dot self" cx={d.x} cy={axisY - 2 - RADIUS - d.level * step} r={RADIUS + 1.5}>
                <title>{`${nameOf(d.id)} (this site): ${format(items.find((i) => i.id === d.id)!.value)}`}</title>
              </circle>
            ))}
        </g>
      </svg>
    </div>
  );
}

/** The same box while the other 26 sites are still loading, so nothing jumps when they arrive. */
export function DotStripPlaceholder({ text }: { text: string }) {
  return (
    <div className="strip strip-wait" role="status">
      <span className="dim small">{text}</span>
    </div>
  );
}
