"use client";

import { useMemo } from "react";

import { timeTicks } from "@/features/illumination/sky-model";
import { useElementWidth } from "@/shared/lib/use-element-width";

import { along, columnShares } from "./series";

const BAR_H = 16;
const OUTLINE = 3; // the box around a spell reaches this far above and below the bar
const LEVELS = [0.3, 0.5, 0.75, 1] as const;

const levelOf = (share: number): number => (share <= 0 ? 0 : Math.min(LEVELS.length, Math.ceil(share * LEVELS.length)));

/** The runs of equal level, as one path per level (4 paths, however long the year is). */
function barPaths(shares: readonly number[]): string[] {
  const paths = LEVELS.map(() => "");
  let i = 0;
  while (i < shares.length) {
    const level = levelOf(shares[i]!);
    let j = i + 1;
    while (j < shares.length && levelOf(shares[j]!) === level) j += 1;
    if (level > 0) paths[level - 1] += `M${i} 0h${j - i}v${BAR_H}h${-(j - i)}z`;
    i = j;
  }
  return paths;
}

export interface BarcodeSpell {
  startMs: number;
  endMs: number;
}

/**
 * Every hour of the period as one line: the body's colour where it is up, dark where it is not
 * (a column that is up part of the time is dimmer). The longest spell with the body out of view
 * is boxed. Drawn at its real pixel width; the words say the same thing for a screen reader.
 */
export function YearBarcode({
  flags,
  startMs,
  endMs,
  spell,
  tone,
  withAxis = false,
  description,
}: {
  flags: Uint8Array;
  startMs: number;
  endMs: number;
  spell: BarcodeSpell | null;
  tone: "sun" | "earth";
  withAxis?: boolean;
  description: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(320);
  const columns = Math.max(40, Math.floor(width));
  const paths = useMemo(() => barPaths(columnShares(flags, columns)), [flags, columns]);
  const ticks = useMemo(() => timeTicks(startMs, endMs, Math.max(3, Math.floor(width / 52))), [startMs, endMs, width]);
  const scaleX = width / columns;
  const box = spell
    ? (() => {
        const x0 = along(spell.startMs, startMs, endMs) * width;
        const x1 = along(spell.endMs, startMs, endMs) * width;
        return { x: Math.max(0, x0 - 1), w: Math.max(4, x1 - x0 + 2) };
      })()
    : null;
  const top = OUTLINE;
  const height = BAR_H + 2 * OUTLINE + (withAxis ? 16 : 0);
  return (
    <div ref={ref} className={`barcode barcode-${tone}`}>
      <svg width={width} height={height} role="img" aria-label={description}>
        <rect className="barcode-track" x={0} y={top} width={width} height={BAR_H} />
        <g transform={`translate(0 ${top}) scale(${scaleX} 1)`}>
          {paths.map((d, i) => (d ? <path key={i} className="barcode-on" d={d} fillOpacity={LEVELS[i]} /> : null))}
        </g>
        {box ? <rect className="barcode-box" x={box.x} y={top - OUTLINE + 1} width={box.w} height={BAR_H + 2 * OUTLINE - 2} /> : null}
        {withAxis
          ? ticks.map((t, i) => {
              const x = along(t.ms, startMs, endMs) * width;
              return (
                <g key={t.ms}>
                  <line className="barcode-tick" x1={x} x2={x} y1={top + BAR_H} y2={top + BAR_H + 4} />
                  <text
                    className="barcode-label"
                    x={x}
                    y={top + BAR_H + 15}
                    textAnchor={i === 0 && x < 14 ? "start" : x > width - 14 ? "end" : "middle"}
                  >
                    {t.label}
                  </text>
                </g>
              );
            })
          : null}
      </svg>
    </div>
  );
}
