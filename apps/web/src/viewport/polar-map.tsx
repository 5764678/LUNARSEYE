"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { Evidence, SiteOut } from "@/shared/api/client";
import type { Vec3 } from "@/shared/lib/geo/selenographic";
import {
  polarStereographicKm,
  RING_LATITUDES_DEG,
  terminatorMapRuns,
} from "@/shared/lib/globe/polar";

import { anchorSpecs } from "./globe-anchors";
import { GlobeFrame, GlobeOverlay } from "./globe-overlay";
import type { Projection, ScreenPoint } from "./globe-projection";
import styles from "./polar-map.module.css";
import { usePinFills } from "./use-pin-fills";

/** Map radius shown at zoom 1: the 80 degree S ring (304 km on the map) with a small margin. */
const VIEW_KM = 330;
const ZOOMS = [1, 2, 4] as const;
/** Pin head radius on the flat map, px. */
const PIN_PX = 6;
/** How far the Sun marker sits inside the map edge, px. */
const SUN_INSET = 22;
const RAD = Math.PI / 180;

/** Width and height of an element, kept current. */
function useSize(ref: React.RefObject<HTMLElement | null>): { w: number; h: number } {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * The same picture as the 3D globe on a flat map that needs no WebGL: the cap south of 80 degrees S,
 * 0 degrees E up and 90 degrees E right (as seen from above the pole), rings at 80, 85 and 89 degrees S,
 * the 27 pins coloured by sunlit share, the selected site always named, the day/night line and the Sun's
 * direction. True scale at the pole. No terrain is drawn: the shading of the 3D view is a smooth sphere
 * and this map has none at all. Zoom 1, 2 or 4 times to pull the crowded centre apart.
 */
export default function PolarSiteMap({
  sites,
  selectedId,
  onSelect,
  sunBodyFixed,
  subsolarLonDeg,
  sunlit,
  sunlitEvidence,
  sharesSettled,
  tools,
}: {
  sites: SiteOut[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** MOON_ME unit vector toward the Sun; null while it is being computed. */
  sunBodyFixed: Vec3 | null;
  /** East longitude of the sub-solar point (the Sun is that way from the pole); null when unknown. */
  subsolarLonDeg: number | null;
  sunlit: ReadonlyMap<string, number | null>;
  sunlitEvidence: Evidence | null;
  sharesSettled: boolean;
  tools?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { w, h } = useSize(box);
  const [zoomIndex, setZoomIndex] = useState(0);
  const zoom = ZOOMS[zoomIndex]!;
  const fills = usePinFills(sites, sunlit);
  const selected = sites.find((s) => s.id === selectedId) ?? null;

  const cx = w / 2;
  const cy = h / 2;
  const pxPerKm = (Math.min(w, h) / 2 / VIEW_KM) * zoom;
  const toScreen = (latDeg: number, lonDeg: number): ScreenPoint => {
    const p = polarStereographicKm(latDeg, lonDeg);
    return { x: cx + p.x * pxPerKm, y: cy - p.y * pxPerKm, visible: true };
  };

  const projection = useMemo<Projection | null>(() => {
    if (w === 0 || h === 0) return null;
    const points: Record<string, ScreenPoint> = {};
    for (const a of anchorSpecs(
      sites.map((s) => ({ id: s.id, latitude_deg: s.latitude_deg, longitude_deg: s.longitude_deg })),
      sunBodyFixed,
    )) {
      const p = polarStereographicKm(a.latDeg, a.lonDeg);
      points[a.id] = { x: w / 2 + p.x * pxPerKm, y: h / 2 - p.y * pxPerKm, visible: true };
    }
    return { width: w, height: h, pxPerKm, pinPx: PIN_PX, points };
  }, [w, h, pxPerKm, sites, sunBodyFixed]);

  const rings = RING_LATITUDES_DEG.map((lat) => {
    const p = polarStereographicKm(lat, 0);
    return { lat, r: Math.hypot(p.x, p.y) * pxPerKm };
  });
  const edge = rings[0]!.r; // the 80 degree S ring is the edge of the map
  const lineRuns = useMemo(() => (sunBodyFixed ? terminatorMapRuns(sunBodyFixed, VIEW_KM * 1.1) : []), [sunBodyFixed]);
  const lineD = lineRuns
    .map((run) => run.map((p, i) => `${i === 0 ? "M" : "L"}${(cx + p.x * pxPerKm).toFixed(1)} ${(cy - p.y * pxPerKm).toFixed(1)}`).join(""))
    .join("");

  // The Sun: a gold marker inside the map edge toward the sub-solar longitude, and a short arrow inward.
  const sun = useMemo(() => {
    if (subsolarLonDeg === null || w === 0) return null;
    const a = subsolarLonDeg * RAD;
    const room = Math.min(edge, Math.min(w, h) / 2) - SUN_INSET;
    return { dx: Math.sin(a), dy: -Math.cos(a), r: Math.max(40, room) };
  }, [subsolarLonDeg, edge, w, h]);

  // The Sun marker and its label are kept clear of by the name flags.
  const sunBox = useMemo(
    () =>
      sun
        ? [
            {
              x0: Math.min(cx + sun.dx * (sun.r + 30), cx + sun.dx * (sun.r - 52)) - 12,
              y0: Math.min(cy + sun.dy * (sun.r + 30), cy + sun.dy * (sun.r - 52)) - 12,
              x1: Math.max(cx + sun.dx * (sun.r + 30), cx + sun.dx * (sun.r - 52)) + 12,
              y1: Math.max(cy + sun.dy * (sun.r + 30), cy + sun.dy * (sun.r - 52)) + 12,
            },
          ]
        : [],
    [sun, cx, cy],
  );

  const label =
    `Map of the south pole seen from above, 0 degrees east at the top, with rings at 80, 85 and 89 degrees south. ` +
    `${sites.length} candidate sites are marked, coloured by their share of 2027 in sunlight${selected ? `; ${selected.name} is selected` : ""}. Choose a site from the list.`;

  const zoomTools = (
    <>
      <span className="segmented" role="group" aria-label="Map zoom">
        <button type="button" aria-label="Zoom out" disabled={zoomIndex === 0} onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}>
          −
        </button>
        <button type="button" aria-label="Zoom in" disabled={zoomIndex === ZOOMS.length - 1} onClick={() => setZoomIndex((i) => Math.min(ZOOMS.length - 1, i + 1))}>
          +
        </button>
      </span>
      {tools}
    </>
  );

  // The selected pin is drawn last, so nothing covers it.
  const ordered = useMemo(() => [...sites].sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId)), [sites, selectedId]);

  return (
    <GlobeFrame>
      <div ref={box} className={styles.map}>
        {w > 0 ? (
          <svg className={styles.svg} width={w} height={h} role="img" aria-label={label}>
            <circle className={styles.disc} cx={cx} cy={cy} r={edge} />
            {rings.slice(1).map((r) => (
              <circle key={r.lat} className={styles.ring} cx={cx} cy={cy} r={r.r} />
            ))}
            {Array.from({ length: 12 }, (_, i) => i * 30).map((lon) => {
              const a = lon * RAD;
              const inner = rings[2]!.r;
              return (
                <line
                  key={lon}
                  className={lon % 90 === 0 ? styles.spokeMain : styles.spoke}
                  x1={cx + Math.sin(a) * inner}
                  y1={cy - Math.cos(a) * inner}
                  x2={cx + Math.sin(a) * edge}
                  y2={cy - Math.cos(a) * edge}
                />
              );
            })}
            <path className={styles.pole} d={`M${cx - 5} ${cy}H${cx + 5}M${cx} ${cy - 5}V${cy + 5}`} />
            {lineD ? <path className={styles.terminator} d={lineD} /> : null}
            {sun ? (
              <g>
                <line
                  className={styles.sunLine}
                  x1={cx + sun.dx * (sun.r - 12)}
                  y1={cy + sun.dy * (sun.r - 12)}
                  x2={cx + sun.dx * (sun.r - 44)}
                  y2={cy + sun.dy * (sun.r - 44)}
                />
                <polygon
                  className={styles.sunHead}
                  points={[
                    [sun.r - 52, 0],
                    [sun.r - 42, -5],
                    [sun.r - 42, 5],
                  ]
                    .map(([d, side]) => `${cx + sun.dx * d! - sun.dy * side!},${cy + sun.dy * d! + sun.dx * side!}`)
                    .join(" ")}
                />
                <circle className={styles.sunGlyph} cx={cx + sun.dx * sun.r} cy={cy + sun.dy * sun.r} r={8}>
                  <title>The Sun is toward {Math.round(subsolarLonDeg ?? 0)}° E (sub-solar longitude, MODEL)</title>
                </circle>
                <text className={styles.sunText} x={cx + sun.dx * (sun.r + 22)} y={cy + sun.dy * (sun.r + 22) + 4}>
                  Sun
                </text>
              </g>
            ) : null}
            {ordered.map((s) => {
              const p = toScreen(s.latitude_deg, s.longitude_deg);
              const isSelected = s.id === selectedId;
              const r = isSelected ? PIN_PX * 1.4 : PIN_PX;
              return (
                <g key={s.id} className={styles.pin} aria-hidden="true" onClick={() => onSelect(s.id)}>
                  <title>{s.name}</title>
                  <circle className={styles.hit} cx={p.x} cy={p.y} r={Math.max(r + 6, 14)} />
                  <circle className={styles.halo} cx={p.x} cy={p.y} r={r + 3.5} />
                  <circle className={styles.rim} cx={p.x} cy={p.y} r={r + 1.6} />
                  <circle cx={p.x} cy={p.y} r={r} fill={fills.get(s.id) ?? "var(--site-marker)"} />
                  {isSelected ? <circle className={styles.selectedRing} cx={p.x} cy={p.y} r={r + 8} /> : null}
                </g>
              );
            })}
          </svg>
        ) : null}
      </div>
      <GlobeOverlay
        projection={projection}
        sites={sites}
        sunlit={sunlit}
        selectedId={selectedId}
        evidence={sunlitEvidence}
        sharesSettled={sharesSettled}
        tools={zoomTools}
        extraReserved={sunBox}
      />
    </GlobeFrame>
  );
}
