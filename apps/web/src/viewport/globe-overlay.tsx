"use client";

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { Evidence } from "@/shared/api/client";
import { pct } from "@/shared/lib/format";
import type { Box } from "@/shared/lib/globe/labels";
import { distanceFromPoleKm, shareRange, sunlitRanks } from "@/shared/lib/globe/polar";
import { EvidenceBadge } from "@/shared/ui/evidence";

import styles from "./globe-overlay.module.css";
import { layoutOverlay, type FlagSpec, type OverlayLayout } from "./globe-layout";
import type { Projection } from "./globe-projection";

export interface OverlaySite {
  id: string;
  name: string;
  latitude_deg: number;
}

/** An element with this attribute (`data-globe-reserve`) is a box the labels must stay clear of:
 *  the HUD card, the key, the controls. */
const RESERVE_SELECTOR = "[data-globe-reserve]";

/** Measures the reserved boxes (px, relative to `root`) and keeps them current as the layout changes. */
function useReservedBoxes(root: React.RefObject<HTMLElement | null>): Box[] {
  const [boxes, setBoxes] = useState<Box[]>([]);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const host = el.closest(".globe") ?? el.parentElement ?? el;
    const measure = () => {
      const base = el.getBoundingClientRect();
      const next = [...host.querySelectorAll<HTMLElement>(RESERVE_SELECTOR)].map((node) => {
        const r = node.getBoundingClientRect();
        return { x0: r.left - base.left, y0: r.top - base.top, x1: r.right - base.left, y1: r.bottom - base.top };
      });
      setBoxes((prev) =>
        prev.length === next.length && prev.every((b, i) => ["x0", "y0", "x1", "y1"].every((k) => Math.abs(b[k as keyof Box] - next[i]![k as keyof Box]) < 0.5))
          ? prev
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    host.querySelectorAll(RESERVE_SELECTOR).forEach((n) => observer.observe(n));
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [root]);
  return boxes;
}

const NAME_PX = 8; // 14 px semibold Plex Sans, average advance
const SUB_PX = 7.3; // 12 px Plex Mono (0.6 em) plus a hair of slack
const SELECTED_TAG_PX = 84; // the SELECTED tag and its gap

/** Text and box size of one name flag. */
function flagFor(
  site: OverlaySite,
  rank: number | null,
  share: number | null | undefined,
  selected: boolean,
  compact: boolean,
): { spec: FlagSpec; title: string; sub: string } {
  const title = rank ? `#${rank} ${site.name}` : site.name;
  // A small picture (a phone) has no room for the second line: the name flag is one line.
  if (compact) return { spec: { id: site.id, w: Math.ceil(title.length * NAME_PX) + 18, h: 26, must: selected }, title, sub: "" };
  const km = `${Math.round(distanceFromPoleKm(site.latitude_deg))} km from pole`;
  const sub = typeof share === "number" ? `${pct(share)} · ${km}` : km;
  const w = Math.ceil(Math.max(title.length * NAME_PX + (selected ? SELECTED_TAG_PX : 0), sub.length * SUB_PX)) + 18;
  return { spec: { id: site.id, w, h: 46, must: selected }, title, sub };
}

/** The flags worth drawing: the selected site, the sunniest and the darkest. Most important first. */
export function flagSites(
  sites: readonly OverlaySite[],
  ranks: ReadonlyMap<string, number>,
  selectedId: string | null,
): string[] {
  const ids: string[] = [];
  if (selectedId && sites.some((s) => s.id === selectedId)) ids.push(selectedId);
  const byRank = [...ranks.entries()].sort((a, b) => a[1] - b[1]);
  const first = byRank[0]?.[0];
  const last = byRank[byRank.length - 1]?.[0];
  for (const id of [first, last]) if (id && !ids.includes(id)) ids.push(id);
  return ids;
}

const NO_BOXES: readonly Box[] = [];
/** Below this picture width the name flags drop their second line and the SELECTED tag. */
const COMPACT_BELOW_PX = 520;
const ARROW = 22; // compass arrow length, px

/** Holds the globe and its overlay in one box. */
export function GlobeFrame({ children }: { children: ReactNode }) {
  return <div className={styles.wrap}>{children}</div>;
}

export function GlobeOverlay({
  projection,
  sites,
  sunlit,
  selectedId,
  evidence,
  sharesSettled,
  onResetView,
  tools,
  extraReserved = NO_BOXES,
}: {
  projection: Projection | null;
  sites: readonly OverlaySite[];
  /** Sunlit share of 2027 per site id (the service's own number); a missing site has none. */
  sunlit: ReadonlyMap<string, number | null>;
  selectedId: string | null;
  evidence: Evidence | null;
  /** True once the shares have either arrived or failed, so "N/C" is honest. */
  sharesSettled: boolean;
  /** Shown as a "Reset view" button when given (the 3D view). */
  onResetView?: () => void;
  tools?: ReactNode;
  /** More boxes to keep clear of, in canvas px (the 2D map's Sun marker). */
  extraReserved?: readonly Box[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const reserved = useReservedBoxes(root);
  const ranks = useMemo(() => sunlitRanks(sites, sunlit), [sites, sunlit]);
  const range = useMemo(() => shareRange(sites.map((s) => sunlit.get(s.id))), [sites, sunlit]);

  const flagIds = useMemo(() => flagSites(sites, ranks, selectedId), [sites, ranks, selectedId]);
  const compact = (projection?.width ?? Infinity) < COMPACT_BELOW_PX;
  const infos = useMemo(() => {
    const out = new Map<string, ReturnType<typeof flagFor>>();
    for (const id of flagIds) {
      const site = sites.find((s) => s.id === id);
      if (site) out.set(id, flagFor(site, ranks.get(id) ?? null, sunlit.get(id), id === selectedId, compact));
    }
    return out;
  }, [flagIds, sites, ranks, sunlit, selectedId, compact]);

  /** What a pin occupies on screen (the head and its halo), px; a flag keeps clear of it. */
  const pinPx = projection ? Math.max(7, projection.pinPx * 1.9) : 0;
  const layout: OverlayLayout | null = useMemo(() => {
    if (!projection) return null;
    return layoutOverlay({
      projection,
      siteIds: sites.map((s) => s.id),
      flags: [...infos.values()].map((i) => i.spec),
      reserved: extraReserved.length ? [...reserved, ...extraReserved] : reserved,
      pinRadius: pinPx,
      headRadius: projection.pinPx * 1.15,
    });
  }, [projection, sites, infos, reserved, extraReserved, pinPx]);

  return (
    <div className={styles.overlay} ref={root}>
      {projection && layout ? (
        <>
          <svg className={styles.svg} width={projection.width} height={projection.height} aria-hidden="true">
            {layout.flags.map((f) => {
              const p = projection.points[`site:${f.id}`];
              if (!p) return null;
              const dx = f.nx - p.x;
              const dy = f.ny - p.y;
              const len = Math.hypot(dx, dy) || 1;
              const start = Math.min(pinPx * 0.8, len);
              return (
                <line
                  key={f.id}
                  className={styles.leader}
                  x1={p.x + (dx / len) * start}
                  y1={p.y + (dy / len) * start}
                  x2={f.nx}
                  y2={f.ny}
                />
              );
            })}
          </svg>
          <div aria-hidden="true">
            {layout.meridians.map((m) => (
              <span key={m.lonDeg} className={`${styles.chip} ${styles.meridianTag}`} style={{ left: m.x, top: m.y }}>
                {m.lonDeg}°E
              </span>
            ))}
            {layout.rings.map((r) => (
              <span key={r.latDeg} className={`${styles.chip} ${styles.ringTag}`} style={{ left: r.x, top: r.y }}>
                {Math.abs(r.latDeg)}°S
              </span>
            ))}
            {layout.dayNight ? (
              <>
                <span className={`${styles.chip} ${styles.dayTag}`} style={{ left: layout.dayNight.day.x, top: layout.dayNight.day.y }}>
                  DAY
                </span>
                <span className={`${styles.chip} ${styles.nightTag}`} style={{ left: layout.dayNight.night.x, top: layout.dayNight.night.y }}>
                  NIGHT
                </span>
              </>
            ) : null}
            {layout.flags.map((f) => {
              const info = infos.get(f.id);
              if (!info) return null;
              const selected = f.id === selectedId;
              return (
                <div
                  key={f.id}
                  className={`${styles.flag} ${selected ? styles.flagSelected : ""}`}
                  style={{ left: f.box.x0, top: f.box.y0, minWidth: f.box.x1 - f.box.x0, height: f.box.y1 - f.box.y0 }}
                >
                  <div className={styles.flagName}>
                    <span>{info.title}</span>
                    {selected && !compact ? <span className="tag">SELECTED</span> : null}
                  </div>
                  {info.sub ? <div className={styles.flagSub}>{info.sub}</div> : null}
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      {layout?.compass ? (
        <svg className={styles.compass} viewBox="0 0 96 80" aria-hidden="true" data-globe-reserve="">
          {[
            { a: layout.compass.east0, label: "0°E" },
            { a: layout.compass.east90, label: "90°E" },
          ].map(({ a, label }) => {
            const cx = 48;
            const cy = 40;
            const x = cx + Math.cos(a) * ARROW;
            const y = cy + Math.sin(a) * ARROW;
            const head = (da: number) => `${x - Math.cos(a + da) * 6},${y - Math.sin(a + da) * 6}`;
            return (
              <g key={label}>
                <line className={styles.compassArrow} x1={cx} y1={cy} x2={x} y2={y} />
                <polygon className={styles.compassHead} points={`${x},${y} ${head(0.45)} ${head(-0.45)}`} />
                <text className={styles.compassText} x={cx + Math.cos(a) * (ARROW + 15)} y={cy + Math.sin(a) * (ARROW + 15)}>
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      ) : null}

      <div className={styles.key} data-globe-reserve="">
        <div className={styles.keyTitle}>
          <span>Pin colour: share of 2027 in sunlight</span>
          {range ? <EvidenceBadge title="Sunlit share of 2027, all sites" evidence={evidence} /> : null}
        </div>
        {range ? (
          <>
            <div className={styles.ramp} />
            <div className={styles.rampEnds}>
              <span>{pct(range.min)}</span>
              <span>{pct(range.max)}</span>
            </div>
          </>
        ) : (
          <div>
            {sharesSettled ? (
              <abbr className="nc" title="Not computed">
                N/C
              </abbr>
            ) : (
              "Pin colours appear when the shares have loaded."
            )}
          </div>
        )}
        {layout?.scale ? (
          <div className={styles.scale} title="True scale at the pole; it stretches a little farther out.">
            <span className={styles.scaleBar} style={{ width: layout.scale.px }} />
            <span className={styles.scaleText}>{layout.scale.km}&nbsp;km</span>
          </div>
        ) : null}
      </div>

      <div className={styles.tools} data-globe-reserve="">
        {tools}
        {onResetView ? (
          <button type="button" className="btn small" onClick={onResetView}>
            Reset view
          </button>
        ) : null}
      </div>
    </div>
  );
}
