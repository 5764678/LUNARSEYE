"use client";

import { useEffect, useMemo, useRef } from "react";

import { latLonToMap } from "@/shared/lib/terrain/polar";
import { useElementWidth } from "@/shared/lib/use-element-width";
import { cssColor } from "@/shared/ui/tokens";

import { LIT, SHADOW } from "./lit";
import type { MeshGrid } from "./lit";
import {
  boxesOverlap,
  edgeLabelSpots,
  labelStride,
  lineLengthInView,
  placeLabels,
  segmentBoxes,
  tickDistances,
  toPixel,
  type Box,
  type MapView,
  type PlacedSite,
} from "./map-geometry";
import { contourSegments } from "./relief";

/** One contour level, with its segments in mesh units (column, row). */
export interface ContourSet {
  level: number;
  strong: boolean;
  segments: Float32Array;
}

/** Contours every `minorM`, the multiples of `majorM` drawn stronger. Computed once per mesh. */
export function buildContours(grid: MeshGrid, levels: readonly number[], majorM: number): ContourSet[] {
  return levels.map((level) => ({ level, strong: level % majorM === 0, segments: contourSegments(grid, level) }));
}

/** The Sun's line from a site: where it starts on the map and which way it points (unit, map x / y). */
export interface SunLine {
  from: readonly [number, number];
  dx: number;
  dy: number;
}

export interface ReliefViewProps {
  /** The composed relief picture, one pixel per mesh point (row 0 on top), or null while it is made. */
  raster: HTMLCanvasElement | null;
  grid: MeshGrid;
  view: MapView;
  contours: readonly ContourSet[];
  sites: readonly PlacedSite[];
  selectedId: string | null;
  /** LIT / SHADOW for a site, or null when the Sun's reach is not known yet. */
  litFor: (site: PlacedSite) => number | null;
  onSelect: (id: string) => void;
  sunLine: SunLine | null;
  /** Draw a tick on the Sun line every this many metres (inset only). */
  tickEveryM?: number;
  /** The inset's window, drawn as a dashed frame on the overview. */
  frame?: MapView | null;
  frameLabel?: string;
  /** The overview carries edge labels and the shading note; the inset stays plain. */
  overview?: boolean;
  label: string;
}

const LAT_RINGS = [-89, -88, -87, -86];
const SCALE_CHOICES_KM = [1, 2, 5, 10, 20, 25, 50, 100];
const LABEL_CHAR_PX = 6.6;
const PIN_RADIUS = 5.5;
const km = (m: number) => `${Math.round(m / 1000)} km`;

/** The longest round distance that fits in about a third of the map's width. */
const barLengthKm = (widthM: number) =>
  [...SCALE_CHOICES_KM].reverse().find((k) => k <= (widthM / 1000) * 0.34) ?? SCALE_CHOICES_KM[0]!;

/**
 * The flat relief map: the picture drawn on a canvas (height tint, hillshade, the ground the Sun
 * reaches, contours) with the pins, latitude rings, Sun line and scale drawn over it as SVG.
 * One component for the whole ±125 km square and for the zoom inset.
 */
export function ReliefView({
  raster,
  grid,
  view,
  contours,
  sites,
  selectedId,
  litFor,
  onSelect,
  sunLine,
  tickEveryM,
  frame,
  frameLabel,
  overview = false,
  label,
}: ReliefViewProps) {
  const [wrap, width] = useElementWidth<HTMLDivElement>(320);
  const size = Math.max(1, width);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const half = grid.halfExtentM;
  const spacing = (2 * half) / (grid.gridSize - 1);
  const scale = size / view.widthM;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.max(1, Math.round(size * dpr));
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = cssColor("--relief-nodata");
    ctx.fillRect(0, 0, px, px);
    if (!raster) return;
    // Mesh point (col, row) sits at the centre of raster pixel (col, row).
    const sx = (view.cx - view.widthM / 2 + half) / spacing + 0.5;
    const sy = (half - (view.cy + view.widthM / 2)) / spacing + 0.5;
    const sw = view.widthM / spacing;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(raster, sx, sy, sw, sw, 0, 0, px, px);
    // Contour lines: thin and faint every level, firmer on the main ones.
    ctx.strokeStyle = cssColor("--relief-contour");
    const toX = (col: number) => ((-half + col * spacing - (view.cx - view.widthM / 2)) / view.widthM) * px;
    const toY = (row: number) => (((view.cy + view.widthM / 2) - (half - row * spacing)) / view.widthM) * px;
    for (const set of contours) {
      ctx.globalAlpha = set.strong ? 0.32 : 0.12;
      ctx.lineWidth = (set.strong ? 1 : 0.6) * dpr;
      ctx.beginPath();
      const s = set.segments;
      for (let k = 0; k < s.length; k += 4) {
        const x0 = toX(s[k]!);
        const y0 = toY(s[k + 1]!);
        const x1 = toX(s[k + 2]!);
        const y1 = toY(s[k + 3]!);
        if ((x0 < 0 && x1 < 0) || (y0 < 0 && y1 < 0) || (x0 > px && x1 > px) || (y0 > px && y1 > px)) continue;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, [raster, contours, view, size, half, spacing]);

  const visible = useMemo(
    () =>
      sites.filter((p) => {
        const [x, y] = toPixel(view, size, p.mapX, p.mapY);
        return p.inside && x >= 0 && y >= 0 && x <= size && y <= size;
      }),
    [sites, view, size],
  );
  const pole = useMemo(() => toPixel(view, size, 0, 0), [view, size]);
  const poleVisible = pole[0] > 0 && pole[1] > 0 && pole[0] < size && pole[1] < size;
  const barKm = barLengthKm(view.widthM);
  const barPx = barKm * 1000 * scale;
  // The illustration badge, shortened on a narrow map so it stays clear of the bottom edge label.
  const badgeText = size >= 520 ? "SHADING = ILLUSTRATION" : "ILLUSTRATION";
  const badgeW = Math.round(badgeText.length * 8.5) + 2;

  // Sun line and its ticks.
  const line = useMemo(() => {
    if (!sunLine) return null;
    const length = lineLengthInView(view, sunLine.from, sunLine.dx, sunLine.dy);
    if (length <= 0) return null;
    const point = (d: number) => toPixel(view, size, sunLine.from[0] + sunLine.dx * d, sunLine.from[1] + sunLine.dy * d);
    const [x0, y0] = point(0);
    const [x1, y1] = point(length);
    // The line's direction on screen, and the way a tick label steps off it.
    const ux = (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1);
    const uy = (y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1);
    const stride = tickEveryM ? labelStride(tickEveryM * (size / view.widthM), 46) : 1;
    const ticks = tickEveryM
      ? tickDistances(length, tickEveryM).map((d, i) => {
          const [tx, ty] = point(d);
          const lx = tx - uy * 9;
          const ly = ty + ux * 9;
          // A label is drawn only when all of it fits inside the picture.
          const fits = lx > 22 && lx < size - 22 && ly > 12 && ly < size - 8;
          return { d, tx, ty, nx: -uy, ny: ux, lx, ly, labelled: (i + 1) % stride === 0 && fits };
        })
      : [];
    return { x0, y0, x1, y1, ticks };
  }, [sunLine, view, size, tickEveryM]);

  // The scale bar and the badge are drawn last; nothing else is placed under them.
  const cornerBoxes = useMemo<Box[]>(() => {
    const out: Box[] = [{ x0: 6, y0: size - 32, x1: 12 + barPx + 6 + 7 * LABEL_CHAR_PX + 4, y1: size - 12 }];
    if (overview && size > 300) out.push({ x0: size - 10 - badgeW, y0: size - 32, x1: size - 10, y1: size - 10 });
    return out;
  }, [barPx, overview, size, badgeW]);

  const ringLabels = useMemo(() => {
    const out: Array<{ lat: number; x: number; y: number; box: Box }> = [];
    for (const lat of LAT_RINGS) {
      const rho = Math.abs(latLonToMap(lat, 0)[1]);
      const lon = (160 * Math.PI) / 180;
      const [lx, ly] = toPixel(view, size, rho * Math.sin(lon), rho * Math.cos(lon));
      const box = { x0: lx + 2, y0: ly - 7, x1: lx + 5 + 4 * LABEL_CHAR_PX, y1: ly + 7 };
      if (lx > 14 && ly > 14 && lx < size - 40 && ly < size - 8 && !cornerBoxes.some((c) => boxesOverlap(c, box))) {
        out.push({ lat, x: lx + 3, y: ly + 4, box });
      }
    }
    return out;
  }, [view, size, cornerBoxes]);

  const frameBox = useMemo(() => {
    if (!frame) return null;
    const [x0, y0] = toPixel(view, size, frame.cx - frame.widthM / 2, frame.cy + frame.widthM / 2);
    const [x1, y1] = toPixel(view, size, frame.cx + frame.widthM / 2, frame.cy - frame.widthM / 2);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }, [frame, view, size]);

  const dots = useMemo(() => visible.map((p) => ({ x: toPixel(view, size, p.mapX, p.mapY)[0], y: toPixel(view, size, p.mapX, p.mapY)[1] })), [visible, view, size]);
  const edgeLabels = useMemo(
    () => (overview ? edgeLabelSpots(size, dots, { charWidth: LABEL_CHAR_PX, dotRadius: PIN_RADIUS, avoid: cornerBoxes }) : []),
    [overview, size, dots, cornerBoxes],
  );

  // Everything that is not a pin label and that a pin label must stay clear of: the scale bar, the
  // edge labels, the badge, the ring labels, the zoom frame's name and the Sun line with its ticks.
  const obstacles = useMemo<Box[]>(() => {
    const out: Box[] = [];
    out.push(...cornerBoxes);
    for (const e of edgeLabels) out.push(e.box);
    for (const r of ringLabels) out.push(r.box);
    if (frameBox && frameLabel) {
      const base = Math.max(12, frameBox.y - 6);
      out.push({ x0: frameBox.x, y0: base - 11, x1: frameBox.x + frameLabel.length * 7, y1: base + 3 });
    }
    if (line) {
      out.push(...segmentBoxes(line.x0, line.y0, line.x1, line.y1));
      for (const t of line.ticks) {
        if (!t.labelled) continue;
        const w = `${Math.round(t.d / 1000)} km`.length * LABEL_CHAR_PX;
        out.push({ x0: t.lx - w / 2 - 1, y0: t.ly + 4 - 11, x1: t.lx + w / 2 + 1, y1: t.ly + 4 + 3 });
      }
    }
    return out;
  }, [cornerBoxes, edgeLabels, ringLabels, frameBox, frameLabel, line]);

  const labels = useMemo(() => {
    const items = visible.map((p, i) => {
      const [x, y] = toPixel(view, size, p.mapX, p.mapY);
      const priority = p.site.id === selectedId ? 0 : p.site.catalog?.demo_trio ? 1 : 2 + i;
      return { id: p.site.id, x, y, text: p.site.name, priority };
    });
    if (poleVisible && overview) {
      items.push({ id: "pole", x: pole[0], y: pole[1], text: "South pole", priority: 1.5 });
    }
    return new Map(
      placeLabels(items, { width: size, height: size }, { charWidth: LABEL_CHAR_PX, lineHeight: 14, dotRadius: PIN_RADIUS + 1, obstacles }).map(
        (p) => [p.id, p],
      ),
    );
  }, [visible, view, size, selectedId, poleVisible, overview, obstacles, pole]);

  return (
    <div className="relief-frame" ref={wrap} role="group" aria-label={label}>
      <canvas ref={canvasRef} aria-hidden="true" />
      {raster ? null : <div className="relief-pending">Drawing the map…</div>}
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {LAT_RINGS.map((lat) => (
          <circle key={lat} className="relief-ring" cx={pole[0]} cy={pole[1]} r={Math.abs(latLonToMap(lat, 0)[1]) * scale} />
        ))}
        {ringLabels.map((r) => (
          <text key={r.lat} className="relief-text mono quiet" x={r.x} y={r.y}>
            {Math.abs(r.lat)}°S
          </text>
        ))}

        {frameBox ? (
          <g>
            <rect className="relief-frame-box" x={frameBox.x} y={frameBox.y} width={frameBox.w} height={frameBox.h} />
            {frameLabel ? (
              <text className="relief-text strong" x={frameBox.x} y={Math.max(12, frameBox.y - 6)}>
                {frameLabel}
              </text>
            ) : null}
          </g>
        ) : null}

        {line ? (
          <g>
            <line className="relief-sunline-halo" x1={line.x0} y1={line.y0} x2={line.x1} y2={line.y1} />
            <line className="relief-sunline" x1={line.x0} y1={line.y0} x2={line.x1} y2={line.y1} />
            {line.ticks.map((t) => (
              <g key={t.d}>
                <line className="relief-tick" x1={t.tx - t.nx * 4} y1={t.ty - t.ny * 4} x2={t.tx + t.nx * 4} y2={t.ty + t.ny * 4} />
                {t.labelled ? (
                  <text className="relief-text sun" x={t.tx + t.nx * 9} y={t.ty + t.ny * 9 + 4} textAnchor="middle">
                    {km(t.d)}
                  </text>
                ) : null}
              </g>
            ))}
          </g>
        ) : null}

        {poleVisible ? (
          <g>
            <line className="relief-scale" x1={pole[0] - 5} y1={pole[1]} x2={pole[0] + 5} y2={pole[1]} />
            <line className="relief-scale" x1={pole[0]} y1={pole[1] - 5} x2={pole[0]} y2={pole[1] + 5} />
          </g>
        ) : null}

        {visible.map((p) => {
          const [x, y] = toPixel(view, size, p.mapX, p.mapY);
          const state = litFor(p);
          const selected = p.site.id === selectedId;
          const kind = state === LIT ? "lit" : state === SHADOW ? "shadow" : "unknown";
          const lightText = state === LIT ? "in sunlight on this map" : state === SHADOW ? "in shadow on this map" : "";
          return (
            <g className="pin" key={p.site.id} onClick={() => onSelect(p.site.id)}>
              <title>{`${p.site.name}${lightText ? `, ${lightText}` : ""}. Click to select.`}</title>
              <circle cx={x} cy={y} r={PIN_RADIUS + 5} fill="transparent" />
              {selected ? <circle className="relief-pin-ring" cx={x} cy={y} r={PIN_RADIUS + 4} /> : null}
              <circle className={`relief-pin ${kind}`} cx={x} cy={y} r={selected ? PIN_RADIUS + 0.5 : PIN_RADIUS - 1} />
            </g>
          );
        })}

        {[...labels.values()].map((p) => {
          const site = p.id === "pole" ? null : visible.find((v) => v.site.id === p.id);
          if (p.id !== "pole" && !site) return null;
          const selected = p.id === selectedId;
          return (
            <text
              key={p.id}
              className={`relief-text${selected || p.id === "pole" ? " strong" : ""}`}
              x={p.x}
              y={p.y}
              textAnchor={p.anchor}
            >
              {p.text}
            </text>
          );
        })}

        {edgeLabels.length > 0 ? (
          <g className="relief-edges">
            {edgeLabels.map((e) => (
              <text key={e.text} className="relief-text mono quiet" x={e.x} y={e.y} textAnchor={e.anchor}>
                {e.text}
              </text>
            ))}
          </g>
        ) : null}

        <g>
          <line className="relief-scale" x1={12} y1={size - 22} x2={12 + barPx} y2={size - 22} />
          <line className="relief-scale" x1={12} y1={size - 27} x2={12} y2={size - 17} />
          <line className="relief-scale" x1={12 + barPx} y1={size - 27} x2={12 + barPx} y2={size - 17} />
          <text className="relief-text mono" x={12 + barPx + 6} y={size - 18}>
            {barKm} km
          </text>
        </g>

        {overview && size > 300 ? (
          <g>
            <rect className="relief-badge" x={size - 10 - badgeW} y={size - 32} width={badgeW} height={22} rx={3} />
            <text className="relief-badge-text" x={size - 10 - badgeW / 2} y={size - 17} textAnchor="middle">
              {badgeText}
            </text>
          </g>
        ) : null}
      </svg>
    </div>
  );
}
