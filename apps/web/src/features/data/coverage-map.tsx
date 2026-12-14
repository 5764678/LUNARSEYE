"use client";

import { useMemo } from "react";

import { NBSP } from "@/shared/lib/format";
import { useElementWidth } from "@/shared/lib/use-element-width";

import { coverageSummary, type MapRing, type MapSite } from "./provenance";

const VIEW = 440;
const C = VIEW / 2;
const R = 166;

/**
 * The polar cap with the edge of each height map drawn as a ring, and the sites as dots (0°E at the
 * top, 90°E on the right, true to the pole). Everything is drawn from the registry's titles and the
 * site list: no picture of the Moon is underneath, because none is loaded here. Text is set at its
 * real pixel size, so it stays 12 px when the map shrinks on a phone.
 */
export function CoverageMap({ sites, rings, selectedId }: { sites: MapSite[]; rings: MapRing[]; selectedId: string | null }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(VIEW);
  const k = Math.min(1, width / VIEW) || 1; // pixels per drawing unit
  const fs = 12 / k;
  const summary = useMemo(() => coverageSummary(sites, rings), [sites, rings]);
  const outer = rings[0]?.radiusKm ?? Math.max(1, summary.farthestKm * 1.2);
  const scale = R / outer;
  const at = (xKm: number, yKm: number): [number, number] => [C + xKm * scale, C - yKm * scale];
  const selected = sites.find((s) => s.id === selectedId) ?? null;
  const sel = selected ? at(selected.xKm, selected.yKm) : null;
  const scaleBar = 100 * scale;
  const inner = rings.length > 0 ? rings[rings.length - 1]! : null;
  const label: React.CSSProperties = { fontSize: fs };

  return (
    <div className="cover-map" ref={ref}>
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} role="img" aria-label={`Polar map of the south pole with ${sites.length} sites inside the map edges`}>
        {rings.map((ring, i) => {
          const r = ring.radiusKm * scale;
          return (
            <g key={ring.datasetId}>
              <circle cx={C} cy={C} r={r} className={`cover-disc d${i}`} />
              <text x={C} y={C - r + 10 + fs} textAnchor="middle" className="cover-label" style={label}>
                {ring.latDeg}°S · {ring.resolutionM}
                {NBSP}m
              </text>
            </g>
          );
        })}
        {[
          { t: "0°E", x: C, y: C - R - 8, a: "middle" },
          { t: "90°E", x: C + R + 8, y: C + fs / 3, a: "start" },
          { t: "180°E", x: C, y: C + R + 8 + fs, a: "middle" },
          { t: "270°E", x: C - R - 8, y: C + fs / 3, a: "end" },
        ].map((c) => (
          <text key={c.t} x={c.x} y={c.y} textAnchor={c.a as "middle" | "start" | "end"} className="cover-compass" style={label}>
            {c.t}
          </text>
        ))}
        {sites
          .filter((s) => s.id !== selectedId)
          .map((s) => {
            const [x, y] = at(s.xKm, s.yKm);
            return <circle key={s.id} cx={x} cy={y} r={3} className="cover-site" />;
          })}
        {sel && selected ? (
          <g>
            <line x1={sel[0]} y1={sel[1]} x2={sel[0] - 34} y2={sel[1] + 62} className="cover-leader" />
            <circle cx={sel[0]} cy={sel[1]} r={9} className="cover-ring" />
            <circle cx={sel[0]} cy={sel[1]} r={4} className="cover-site on" />
            <text x={sel[0] - 36} y={sel[1] + 62 + fs} textAnchor="middle" className="cover-name" style={label}>
              {selected.name}
            </text>
          </g>
        ) : null}
        <g>
          <line x1={20} y1={VIEW - 22} x2={20 + scaleBar} y2={VIEW - 22} className="cover-scale" />
          <text x={20} y={VIEW - 28} className="cover-compass" style={label}>
            100{NBSP}km
          </text>
        </g>
      </svg>
      <p className="cover-caption">
        <b>{summary.total}</b> of {summary.total} sites lie within <b>{Math.round(summary.farthestKm)}
        {NBSP}km</b> of the pole
        {inner ? (
          <>
            , {summary.insideInner === summary.total ? "all" : summary.insideInner} of them inside the {inner.latDeg}°S ring, where the {inner.resolutionM}
            {NBSP}m map reaches
          </>
        ) : null}
        . Rings are the edge of each height map.
      </p>
    </div>
  );
}
