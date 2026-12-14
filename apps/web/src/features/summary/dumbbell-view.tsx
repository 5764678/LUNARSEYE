"use client";

import type { ReactNode } from "react";

import { useElementWidth } from "@/shared/lib/use-element-width";

import { cellText, changeText, type DumbbellRow } from "./dumbbell";

const PAD = 7;
const TRACK_Y = 9;
const SVG_H = 30;

const axisText = (row: DumbbellRow): string =>
  row.kind === "share" ? "100 %" : `${Math.round(row.axisMax / 86_400)} d`;

/** The two markers on one axis: filled dot = Terrain, hollow ring = Flat Moon, a line between. */
function Axis({ row }: { row: DumbbellRow }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(160);
  const plot = Math.max(20, width - 2 * PAD);
  const at = (v: number) => PAD + Math.min(1, Math.max(0, v / row.axisMax)) * plot;
  const xt = row.terrain === null ? null : at(row.terrain);
  const xf = at(row.flat);
  const gist =
    row.terrain === null
      ? `${row.label}: flat Moon ${cellText(row, "flat")}; no skyline.`
      : `${row.label}: terrain ${cellText(row, "terrain")}, flat Moon ${cellText(row, "flat")}.`;
  return (
    <div ref={ref} className={`db-axis db-${row.body}`}>
      <svg width={width} height={SVG_H} role="img" aria-label={gist}>
        <line className="db-track" x1={PAD} x2={PAD + plot} y1={TRACK_Y} y2={TRACK_Y} />
        {xt !== null ? <line className="db-link" x1={xt} x2={xf} y1={TRACK_Y} y2={TRACK_Y} /> : null}
        {row.terrainCut && xt !== null ? <line className="db-more" x1={xt + 6} x2={Math.min(PAD + plot, xt + 14)} y1={TRACK_Y} y2={TRACK_Y} /> : null}
        <circle className="db-flat" cx={xf} cy={TRACK_Y} r={4.5} />
        {xt !== null ? <circle className="db-terrain" cx={xt} cy={TRACK_Y} r={5} /> : null}
        <text className="db-end" x={PAD} y={SVG_H - 4} textAnchor="start">
          0
        </text>
        <text className="db-end" x={PAD + plot} y={SVG_H - 4} textAnchor="end">
          {axisText(row)}
        </text>
      </svg>
    </div>
  );
}

/**
 * One Terrain / Flat Moon pair: the label, a change chip and (where the 27-site comparison has
 * it) a rank on top; the axis with its two markers and the two numbers below; one line saying
 * what the number counts. The numbers open their evidence (`value` renders them).
 */
export function DumbbellRowView({
  row,
  rank,
  value,
}: {
  row: DumbbellRow;
  rank: ReactNode;
  value: (row: DumbbellRow, side: "terrain" | "flat") => ReactNode;
}) {
  const change = changeText(row);
  return (
    <div className="db-row">
      <div className="db-head">
        <span className="db-label">{row.label}</span>
        <span className="spacer" />
        {change ? (
          <span className={change.cut ? "chip-note cut" : "chip-note"} title="Terrain minus Flat Moon, from the unrounded numbers">
            {change.text}
          </span>
        ) : null}
        {rank}
      </div>
      <div className="db-body">
        <Axis row={row} />
        <span className="db-val db-val-terrain mono">{value(row, "terrain")}</span>
        <span className="db-val db-val-flat mono dim">{value(row, "flat")}</span>
      </div>
      <p className="db-hint">{row.hint}</p>
    </div>
  );
}

/** The two column heads for a group of rows, which are also the key to the two markers. */
export function DumbbellHead() {
  return (
    <div className="db-cols" aria-hidden="true">
      <span className="db-col-key">
        <svg width="12" height="12" aria-hidden="true">
          <circle className="db-terrain-key" cx="6" cy="6" r="5" />
        </svg>
        Terrain
      </span>
      <span className="db-col-key dim">
        <svg width="12" height="12" aria-hidden="true">
          <circle className="db-flat-key" cx="6" cy="6" r="4.5" />
        </svg>
        Flat Moon
      </span>
    </div>
  );
}
