"use client";

import { memo, useEffect, useMemo, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import type { Evidence } from "@/shared/api/client";
import { formatSpellRange, formatStamp, type PeriodInfo } from "@/shared/lib/answers";
import { clamp, HOUR_MS } from "@/shared/lib/time/time";
import { useElementWidth } from "@/shared/lib/use-element-width";
import { useTime } from "@/shared/state/time";
import { EvidenceBadge } from "@/shared/ui/evidence";
import { cssColor } from "@/shared/ui/tokens";

import {
  axisTicks,
  compassWord,
  longestRun,
  rhythm,
  stairPoints,
  type Calendar,
  type Run,
} from "./calendar";
import { runSpell, shortSpan, thousands } from "./insight";
import { nextEpoch } from "./keyboard";

/** Width of one character of the 12 px mono face (0.6 em), so a label can be measured exactly. */
const CH = 7.2;
/** A run of at least this many hours carries its length on the chart. */
const LABEL_MIN_HOURS = 120;
const days1 = (hours: number) => (hours / 24).toFixed(1);
const words = (hours: number) => (hours >= 48 ? `${days1(hours)} days` : `${Math.round(hours)} hours`);

interface Metrics {
  compact: boolean;
  x0: number;
  xr: number;
  pw: number;
  /** Pixels per UTC hour in a grid, and the height of the hours-per-day strips. */
  rh: number;
  strip: number;
}

function metrics(width: number): Metrics {
  const compact = width < 640;
  const x0 = compact ? 46 : 58;
  const xr = 14;
  return { compact, x0, xr, pw: Math.max(40, width - x0 - xr), rh: compact ? 3 : 4, strip: compact ? 28 : 32 };
}

// ── the heat grid: one column a day, one row an hour ───────────────────────────────────

/** Opacity of the body's hue over the dark plate for a visible share: 24 % at a sliver, 88 % at all. */
const shade = (share: number) => 0.24 + 0.64 * Math.pow(share, 0.9);

const HeatGrid = memo(function HeatGrid({
  values,
  days,
  width,
  height,
  token,
  blockedBy,
}: {
  values: readonly number[];
  days: number;
  width: number;
  height: number;
  token: "--sun" | "--earth";
  /** Hours the body is out of view only because terrain is in the way: drawn hatched. */
  blockedBy?: readonly string[] | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    g.clearRect(0, 0, canvas.width, canvas.height);
    const cw = canvas.width / days;
    const rh = canvas.height / 24;
    // Whole-pixel edges that share a boundary, so translucent cells never overlap and band.
    const cell = (d: number, h: number): [number, number, number, number] => {
      const x = Math.round(d * cw);
      const y = Math.round(h * rh);
      return [x, y, Math.max(1, Math.round((d + 1) * cw) - x), Math.max(1, Math.round((h + 1) * rh) - y)];
    };
    g.fillStyle = cssColor(token);
    for (let d = 0; d < days; d += 1) {
      for (let h = 0; h < 24; h += 1) {
        const v = values[d * 24 + h] ?? 0;
        if (v > 0) {
          g.globalAlpha = shade(v);
          g.fillRect(...cell(d, h));
        }
      }
    }
    if (blockedBy) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = Math.round(8 * dpr);
      const t = tile.getContext("2d");
      if (t) {
        t.strokeStyle = cssColor("--horizon");
        t.lineWidth = 1.6 * dpr;
        t.beginPath();
        t.moveTo(0, tile.height);
        t.lineTo(tile.width, 0);
        t.moveTo(-tile.width / 2, tile.height / 2);
        t.lineTo(tile.width / 2, -tile.height / 2);
        t.moveTo(tile.width / 2, tile.height * 1.5);
        t.lineTo(tile.width * 1.5, tile.height / 2);
        t.stroke();
        g.globalAlpha = 0.85;
        g.fillStyle = g.createPattern(tile, "repeat") ?? "transparent";
        for (let d = 0; d < days; d += 1) {
          for (let h = 0; h < 24; h += 1) {
            const i = d * 24 + h;
            if (!((values[i] ?? 0) > 0) && blockedBy[i] === "terrain_obstructed") g.fillRect(...cell(d, h));
          }
        }
      }
    }
    g.globalAlpha = 1;
  }, [values, days, width, height, token, blockedBy]);
  return <canvas ref={ref} className="cal-canvas" style={{ width, height }} aria-hidden="true" />;
});

// ── marks drawn over the grid and the strips ───────────────────────────────────────────

function Outline({ points, sx, sy }: { points: Array<[number, number]>; sx: number; sy: number }) {
  const d = `M${points.map(([x, y]) => `${(x * sx).toFixed(1)},${(y * sy).toFixed(1)}`).join("L")}Z`;
  return (
    <>
      <path d={d} className="cal-halo" />
      <path d={d} className="cal-outline" />
    </>
  );
}

/** A length in days inside a bar or a gap: horizontal if it fits, turned up if the span is narrow,
 *  left out if it does not fit either way. */
function SpanLabel({ x0, x1, h, text, className }: { x0: number; x1: number; h: number; text: string; className: string }) {
  const w = x1 - x0;
  const tw = text.length * CH;
  const cx = (x0 + x1) / 2;
  if (w - 4 >= tw) return <text x={cx} y={h / 2 + 4} textAnchor="middle" className={`cal-num ${className}`}>{text}</text>;
  if (w >= 14 && h - 2 >= tw) {
    return <text transform={`translate(${cx + 4} ${h / 2}) rotate(-90)`} textAnchor="middle" className={`cal-num ${className}`}>{text}</text>;
  }
  return null;
}

/** An open arrowhead outside the plot: the run goes on past the edge of the window. */
const Chevron = ({ x, y, dir, className }: { x: number; y: number; dir: 1 | -1; className: string }) => (
  <path d={`M${x - dir * 3},${y - 5}L${x + dir * 3},${y}L${x - dir * 3},${y + 5}`} className={`cal-chevron ${className}`} />
);

/** Hours lit (or in view) per day as bars, with the length of each long run written on it. */
const Strip = memo(function Strip({
  cal,
  pw,
  h,
  dayHours,
  on,
  off,
  tone,
  darkWord,
}: {
  cal: Calendar;
  pw: number;
  h: number;
  dayHours: readonly number[];
  on: readonly Run[];
  off: readonly Run[];
  tone: "sun" | "earth";
  /** The word under a long gap's number ("dark"), for the Sun. */
  darkWord?: string;
}) {
  const span = cal.cells * HOUR_MS;
  const x = (ms: number) => ((ms - cal.startMs) / span) * pw;
  const dw = pw / cal.days;
  const bars = dayHours
    .map((hours, d) => (hours > 0 ? `M${(d * dw).toFixed(1)},${h}h${(dw + 0.15).toFixed(2)}v${(-(hours / 24) * h).toFixed(1)}h${(-(dw + 0.15)).toFixed(2)}z` : ""))
    .join("");
  const longestOff = longestRun(off);
  const major = longestOff ? 0.5 * longestOff.hours : Infinity;
  return (
    <svg width={pw} height={h} className={`cal-svg ${tone}`} aria-hidden="true">
      <path d={bars} className={`cal-bars ${tone}`} />
      <line x1={0} x2={pw} y1={h - 0.5} y2={h - 0.5} className="cal-rule" />
      {longestOff ? (
        <rect x={x(longestOff.startMs)} y={1} width={Math.max(2, x(longestOff.endMs) - x(longestOff.startMs))} height={h - 2} className="cal-halo" />
      ) : null}
      {longestOff ? (
        <rect x={x(longestOff.startMs)} y={1} width={Math.max(2, x(longestOff.endMs) - x(longestOff.startMs))} height={h - 2} className="cal-outline" />
      ) : null}
      {on.map((r) =>
        r.hours >= LABEL_MIN_HOURS ? <SpanLabel key={`on${r.i0}`} x0={x(r.startMs)} x1={x(r.endMs)} h={h} text={days1(r.hours)} className="on-bar" /> : null,
      )}
      {off.map((r) => {
        if (r.hours < LABEL_MIN_HOURS) return null;
        const x0 = x(r.startMs);
        const x1 = x(r.endMs);
        if (darkWord && r.hours >= major && x1 - x0 >= 44) {
          const cx = (x0 + x1) / 2;
          const hot = r === longestOff;
          return (
            <g key={`off${r.i0}`}>
              <text x={cx} y={h / 2 - 1.5} textAnchor="middle" className={`cal-num ${hot ? "hot" : "soft"}`}>{`${days1(r.hours)} d`}</text>
              <text x={cx} y={h / 2 + 12} textAnchor="middle" className="cal-word">{darkWord}</text>
            </g>
          );
        }
        return <SpanLabel key={`off${r.i0}`} x0={x0} x1={x1} h={h} text={days1(r.hours)} className={r === longestOff ? "hot" : "soft"} />;
      })}
      {on[0]?.cutStart ? <Chevron x={-5} y={h / 2} dir={-1} className={tone} /> : null}
      {on.length > 0 && on[on.length - 1]!.cutEnd ? <Chevron x={pw + 6} y={h / 2} dir={1} className={tone} /> : null}
    </svg>
  );
});

// ── callouts above a strip ─────────────────────────────────────────────────────────────

interface Callout {
  key: string;
  text: string;
  /** "mark" is the white outline of the longest outage; the others take the body's hue. */
  tone: "mark" | "sun" | "earth";
  /** The middle of the stretch it points at, in ms. Without one the label sits at the right. */
  atMs?: number;
}

/** Width of a pill: the mono text, 10 px of padding and a 1 px border each side. */
const width = (text: string) => Math.ceil(text.length * CH) + 22;

function Callouts({ items, cal, pw }: { items: Callout[]; cal: Calendar; pw: number }) {
  const total = items.reduce((sum, c) => sum + width(c.text), 0) + 8 * (items.length - 1);
  if (total > pw) {
    return (
      <div className="cal-chips">
        {items.map((c) => (
          <span key={c.key} className={`cal-chip ${c.tone}`}>
            {c.text}
          </span>
        ))}
      </div>
    );
  }
  const span = cal.cells * HOUR_MS;
  const rightWidth = items.filter((c) => c.atMs === undefined).reduce((sum, c) => sum + width(c.text) + 8, 0);
  return (
    <div className="cal-callouts" aria-hidden="true">
      {items.map((c) => {
        const w = width(c.text);
        if (c.atMs === undefined) return <span key={c.key} className={`cal-pill right ${c.tone}`}>{c.text}</span>;
        const cx = ((c.atMs - cal.startMs) / span) * pw;
        const left = clamp(cx - w / 2, 0, Math.max(0, pw - rightWidth - w));
        return (
          <span key={c.key} className={`cal-pill ${c.tone}`} style={{ left, "--tip": `${clamp(cx - left, 10, w - 10)}px` } as CSSProperties}>
            {c.text}
          </span>
        );
      })}
    </div>
  );
}

// ── the cursor ─────────────────────────────────────────────────────────────────────────

const useEpoch = (fallback: number) => useTime((s) => s.epochMs) ?? fallback;
/** The hourly sample the cursor reads (the nearest hour), as the read-out below does. */
const cellOf = (cal: Calendar, epoch: number) => clamp(Math.round((epoch - cal.startMs) / HOUR_MS), 0, cal.cells - 1);

/** One outlined cell on a grid: the hour the cursor is in. */
function CursorCell({ cal, epoch, pw, rh }: { cal: Calendar; epoch: number; pw: number; rh: number }) {
  const i = cellOf(cal, epoch);
  const dw = pw / cal.days;
  const w = Math.max(dw, 6);
  return <span className="cal-cell" style={{ left: (Math.floor(i / 24) + 0.5) * dw - w / 2, top: (i % 24) * rh - 1, width: w, height: rh + 2 }} />;
}

function CursorLine({ cal, epoch, pw, x0 }: { cal: Calendar; epoch: number; pw: number; x0: number }) {
  const f = clamp((epoch - cal.startMs) / (cal.cells * HOUR_MS), 0, 1);
  return <div className="cal-cursor" style={{ left: x0 + f * pw }} />;
}

/** The thumb under the chart: the date flag rides the cursor. */
function ScrubRow({ cal, epoch, pw, x0, compact }: { cal: Calendar; epoch: number; pw: number; x0: number; compact: boolean }) {
  const f = clamp((epoch - cal.startMs) / (cal.cells * HOUR_MS), 0, 1);
  const label = `${formatStamp(cal.startMs + cellOf(cal, epoch) * HOUR_MS)} UTC`;
  const w = label.length * CH + 24;
  const left = clamp(f * pw - w / 2, 0, pw - w);
  // The hint sits at the right end; it steps aside when the thumb comes near.
  const hint = !compact && left + w < pw - 220;
  return (
    <div className="cal-scrub" style={{ marginInline: `${x0}px 14px` }}>
      <div className="cal-scrub-track" />
      <span className="cal-thumb" style={{ left, width: w }}>{label}</span>
      {hint ? <span className="cal-scrub-hint">drag the thumb or click any bar</span> : null}
    </div>
  );
}

// ── the chart ──────────────────────────────────────────────────────────────────────────

const Months = memo(function Months({ cal, pw, className, compact }: { cal: Calendar; pw: number; className: string; compact: boolean }) {
  const all = useMemo(() => axisTicks(cal.startMs, cal.endMs), [cal.startMs, cal.endMs]);
  // On a phone twelve names do not fit side by side: name every second one.
  const ticks = compact && all.length > 8 ? all.filter((_, i) => i % 2 === 0) : all;
  return (
    <div className={`cal-months ${className}`} aria-hidden="true" style={{ width: pw }}>
      {ticks.map((t) => (
        <span key={`${t.label}-${t.position}`} style={{ left: t.position * pw }}>
          {t.label}
        </span>
      ))}
    </div>
  );
});

/** Month lines and hour lines over a grid. */
function GridLines({ cal, pw, rh }: { cal: Calendar; pw: number; rh: number }) {
  const ticks = axisTicks(cal.startMs, cal.endMs);
  return (
    <>
      {ticks.map((t) => (t.position > 0 ? <line key={t.position} x1={t.position * pw} x2={t.position * pw} y1={0} y2={rh * 24} className="cal-gridline" /> : null))}
      {[6, 12, 18].map((h) => (
        <line key={h} x1={0} x2={pw} y1={h * rh} y2={h * rh} className="cal-gridline" />
      ))}
    </>
  );
}

const Legend = ({ tone }: { tone: "sun" | "earth" }) => (
  <span className="cal-legend">
    hidden
    <i className="cal-swatch off" />
    <i className={`cal-ramp ${tone}`} />
    {tone === "sun" ? "fully visible" : "fully in view"}
  </span>
);

export interface ChartProps {
  cal: Calendar;
  period: PeriodInfo;
  sunEvidence: Evidence | null;
  earthEvidence: Evidence | null;
  /** The service's own longest flat-Moon dark spell, in hours: the box on the grid takes its length from it. */
  flatDarkHours: number | null;
  azimuthRange: { min: number; max: number } | null;
  /** The sample step, for the arrow keys. */
  stepMs: number;
}

/**
 * The calendar: for the Sun and for the Earth, the hours lit per day above a day-by-hour grid;
 * then the hours when both are up and when neither is. One cursor runs through all of it, and
 * the whole chart is the timeline's slider (pointer and keys).
 */
export function CalendarChart({ cal, period, sunEvidence, earthEvidence, flatDarkHours, azimuthRange, stepMs }: ChartProps) {
  const [rootRef, w] = useElementWidth<HTMLDivElement>(1100);
  const m = metrics(w);
  const { pw, rh, strip, x0, compact } = m;
  const span = cal.cells * HOUR_MS;
  const epoch = useEpoch(cal.startMs);
  const plotRef = useRef<HTMLDivElement>(null);
  const touch = useRef({ down: false, moved: false });

  const scrub = (clientX: number) => {
    const box = plotRef.current?.getBoundingClientRect();
    if (!box) return;
    const hours = Math.round(clamp((clientX - box.left) / box.width, 0, 1) * cal.cells);
    useTime.getState().setEpoch(cal.startMs + hours * HOUR_MS);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const state = useTime.getState();
    const next = nextEpoch(event.key, state.epochMs ?? cal.startMs, cal.startMs, cal.endMs, stepMs, event.shiftKey);
    if (next === null) return;
    event.preventDefault();
    state.setPlaying(false);
    state.setEpoch(next);
  };
  // A finger that starts a scroll must not move the cursor: a touch only scrubs once it moves
  // sideways (the browser keeps vertical pans), or when it is a tap.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    useTime.getState().setPlaying(false);
    if (event.pointerType === "touch") {
      touch.current = { down: true, moved: false };
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    scrub(event.clientX);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons !== 1) return;
    touch.current.moved = true;
    scrub(event.clientX);
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" && touch.current.down && !touch.current.moved) scrub(event.clientX);
    touch.current.down = false;
  };

  const runs = cal.runs;
  const darkest = longestRun(runs.sunDark);
  const brightest = longestRun(runs.sunLit);
  const flatDark = longestRun(runs.sunFlatDark);
  const gap = longestRun(runs.earthOut);
  const pass = longestRun(runs.earthIn);
  const neither = longestRun(runs.neither);
  const both = longestRun(runs.both);
  const sunRhythm = rhythm(runs.sunDark);
  const earthRhythm = rhythm(runs.earthIn);
  const range = (r: Run) => formatSpellRange(runSpell(r), period);
  const flatHours = flatDarkHours ?? flatDark?.hours ?? 0;
  const sunLabel = cal.sunHasTerrain ? "terrain skyline" : "flat horizon";
  const sunCallouts: Callout[] = [];
  if (darkest) sunCallouts.push({ key: "dark", tone: "mark", atMs: (darkest.startMs + darkest.endMs) / 2, text: `Longest dark spell: ${words(darkest.hours)} · ${range(darkest)}` });
  if (brightest) sunCallouts.push({ key: "bright", tone: "sun", text: `Longest bright spell: ${brightText(brightest, period)}` });
  const earthCallouts: Callout[] = [];
  if (gap) earthCallouts.push({ key: "gap", tone: "mark", atMs: (gap.startMs + gap.endMs) / 2, text: `Longest gap: ${words(gap.hours)} · ${range(gap)}` });
  if (pass) earthCallouts.push({ key: "pass", tone: "earth", text: `Longest in view: ${pass.cutEnd || pass.cutStart ? "at least " : ""}${words(pass.hours)} · ${range(pass)}` });

  const rootStyle = { "--x0": `${x0}px`, "--xr": `${m.xr}px`, "--rh": `${rh}px`, "--strip": `${strip}px` } as CSSProperties;
  const gutterHours = [0, 6, 12, 18, 24];
  const gutter = (kind: string) => (
    <>
      {gutterHours.map((h) => (
        <span key={h} className="cal-hour" style={{ top: h * rh }}>
          {String(h).padStart(2, "0")}
        </span>
      ))}
      <span className="cal-axis-name">{kind}</span>
    </>
  );
  const stripGutter = (
    <>
      <span className="cal-hour" style={{ top: 9 }}>24</span>
      <span className="cal-axis-name">h/day</span>
    </>
  );

  const heads: Record<"sun" | "earth", ReactNode> = {
    sun: (
      <div className="cal-head">
        <b className="cal-name sun-text"><i className="cal-key sun" />SUN</b>
        <EvidenceBadge title="Sun above the skyline, by hour" evidence={sunEvidence} />
        <span className="cal-cap">
          share of the Sun&rsquo;s disc above the {sunLabel}, by hour
          {sunRhythm ? ` · ${sunRhythm.count} dark spells of ${days1(sunRhythm.minHours)}–${days1(sunRhythm.maxHours)} d, one per lunar day (every ${sunRhythm.everyDays.toFixed(1)} d)` : ""}
        </span>
        <Legend tone="sun" />
      </div>
    ),
    earth: (
      <div className="cal-head">
        <b className="cal-name earth-text"><i className="cal-key earth" />EARTH</b>
        <EvidenceBadge title="Earth in line of sight, by hour" evidence={earthEvidence} />
        <span className="cal-cap">
          share of the Earth&rsquo;s disc in line of sight
          {azimuthRange ? ` · always at azimuth ${Math.round(azimuthRange.min)}–${Math.round(azimuthRange.max)}° (${compassWord((azimuthRange.min + azimuthRange.max) / 2)})` : ""}
          {earthRhythm ? ` · ${runs.earthIn.length} passes, one every ${earthRhythm.everyDays.toFixed(1)} d` : ""}
        </span>
        <span className="cal-legend">
          <i className="cal-swatch earth" />in line of sight
          <i className="cal-swatch off" />below the horizon{cal.los ? ` ${thousands(cal.los.belowHorizon)} h` : ""}
          {cal.los ? (
            <>
              <i className="cal-swatch blocked" />blocked by terrain {thousands(cal.los.blocked)} h
            </>
          ) : null}
        </span>
      </div>
    ),
  };

  return (
    <div
      className={compact ? "cal compact" : "cal"}
      ref={rootRef}
      style={rootStyle}
      role="slider"
      tabIndex={0}
      aria-label="Timeline position"
      aria-describedby="timeline-help"
      aria-orientation="horizontal"
      aria-valuemin={cal.startMs}
      aria-valuemax={cal.endMs}
      aria-valuenow={Math.round(epoch)}
      aria-valuetext={`${formatStamp(cal.startMs + cellOf(cal, epoch) * HOUR_MS)} UTC`}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <span id="timeline-help" className="sr-only">
        Left and right arrows move one sample, Shift with an arrow, Page Up and Page Down move one day, Home and End jump to the ends of the window.
      </span>
      <div className="cal-plot-ref" ref={plotRef} style={{ width: pw }} />
      <Months cal={cal} pw={pw} className="top" compact={compact} />
      <div className="cal-lanes">
        {(["sun", "earth"] as const).map((body) => {
          const isSun = body === "sun";
          const callouts = isSun ? sunCallouts : earthCallouts;
          return (
            <section key={body} className={`cal-lane ${body}`} aria-label={isSun ? "Sun" : "Earth"}>
              {heads[body]}
              {callouts.length > 0 ? <Callouts items={callouts} cal={cal} pw={pw} /> : null}
              <div className="cal-row" style={{ height: strip, width: pw }}>
                <div className="cal-gutter">{stripGutter}</div>
                <Strip
                  cal={cal}
                  pw={pw}
                  h={strip}
                  dayHours={isSun ? cal.sunDayHours : cal.earthDayHours}
                  on={isSun ? runs.sunLit : runs.earthIn}
                  off={isSun ? runs.sunDark : runs.earthOut}
                  tone={body}
                  darkWord={isSun ? "dark" : undefined}
                />
              </div>
              {isSun && cal.sunHasTerrain && flatDark && flatHours > 0 ? (
                <div className="cal-row cal-flatrow" style={{ width: pw }} aria-hidden="true">
                  <FlatMoon cal={cal} pw={pw} run={flatDark} hours={flatHours} period={period} />
                </div>
              ) : null}
              <div className="cal-row cal-gridrow" style={{ height: rh * 24, width: pw }}>
                <div className="cal-gutter">{gutter("UTC hour")}</div>
                <HeatGrid
                  values={isSun ? cal.sun : cal.earth}
                  days={cal.days}
                  width={pw}
                  height={rh * 24}
                  token={isSun ? "--sun" : "--earth"}
                  blockedBy={isSun ? null : cal.earthLos}
                />
                <svg width={pw} height={rh * 24} className="cal-svg cal-over" aria-hidden="true">
                  <GridLines cal={cal} pw={pw} rh={rh} />
                  {(isSun ? darkest : gap) ? (
                    <Outline points={stairPoints((isSun ? darkest : gap)!.i0, (isSun ? darkest : gap)!.i1)} sx={pw / cal.days} sy={rh} />
                  ) : null}
                </svg>
                <CursorCell cal={cal} epoch={epoch} pw={pw} rh={rh} />
              </div>
            </section>
          );
        })}

        <section className="cal-lane both" aria-label="Sun and Earth together">
          <div className="cal-head">
            <b className="cal-name"><i className="cal-key both" />BOTH AVAILABLE</b>
            <span className="cal-cap">
              Sun and Earth together {((cal.hours.both / cal.cells) * 100).toFixed(1)}&nbsp;% of hours
              {both ? ` · longest ${shortSpan(both.hours)} (${range(both)})` : ""} · from the two series
            </span>
            <span className="cal-cap right">
              NEITHER {((cal.hours.neither / cal.cells) * 100).toFixed(1)}&nbsp;%{neither ? ` · longest ${shortSpan(neither.hours)} (${range(neither)})` : ""}
            </span>
          </div>
          <div className="cal-row" style={{ height: 44, width: pw }}>
            <div className="cal-gutter">
              <span className="cal-hour" style={{ top: 10 }}>both</span>
              <span className="cal-hour" style={{ top: 34 }}>neither</span>
            </div>
            <BothRows cal={cal} pw={pw} neither={neither} />
          </div>
        </section>
        <CursorLine cal={cal} epoch={epoch} pw={pw} x0={x0} />
      </div>
      <Months cal={cal} pw={pw} className="bottom" compact={compact} />
      <ScrubRow cal={cal} epoch={epoch} pw={pw} x0={x0} compact={compact} />
    </div>
  );
}

/** `154.5 d from 30 Jul 12:00, still lit at end of 2027 ▸`: an open arrow when the window cuts the stretch off. */
function brightText(run: Run, period: PeriodInfo): string {
  if (run.cutEnd && !run.cutStart) return `${days1(run.hours)} d from ${formatStamp(run.startMs)}, still lit at ${period.endShort} ▸`;
  const cut = run.cutStart || run.cutEnd;
  return `${cut ? "at least " : ""}${days1(run.hours)} d · ${formatSpellRange(runSpell(run), period)}`;
}

/** The dotted box: how long the dark spell would be on a flat Moon, with no terrain. */
function FlatMoon({ cal, pw, run, hours, period }: { cal: Calendar; pw: number; run: Run; hours: number; period: PeriodInfo }) {
  const span = cal.cells * HOUR_MS;
  const x0 = ((run.startMs - cal.startMs) / span) * pw;
  const x1 = ((run.endMs - cal.startMs) / span) * pw;
  // Longest wording that fits the plot, so it never runs past the edge on a phone.
  const tries = [
    `flat Moon, no terrain: dark ${words(hours)} · ${formatSpellRange(runSpell(run), period).replace(" UTC", "")}`,
    `flat Moon, no terrain: dark ${words(hours)}`,
    `flat Moon: dark ${words(hours)}`,
    `flat Moon: ${days1(hours)} d`,
  ];
  const text = tries.find((t) => t.length * CH + 18 <= pw) ?? tries[tries.length - 1];
  const tw = text.length * CH + 18;
  const left = clamp((x0 + x1) / 2 - tw / 2, 0, Math.max(0, pw - tw));
  return (
    <>
      <span className="cal-flatbox" style={{ left: x0, width: Math.max(4, x1 - x0) }} />
      <span className="cal-flatlabel" style={{ left }}>{text}</span>
    </>
  );
}

/** Two thin rows: when both bodies are up (neutral grey bars) and when neither is (outlined). */
const BothRows = memo(function BothRows({ cal, pw, neither }: { cal: Calendar; pw: number; neither: Run | null }) {
  const span = cal.cells * HOUR_MS;
  const x = (ms: number) => ((ms - cal.startMs) / span) * pw;
  const H = 20;
  return (
    <svg width={pw} height={44} className="cal-svg" aria-hidden="true">
      {cal.runs.both.map((r) => (
        <g key={`b${r.i0}`}>
          <rect x={x(r.startMs)} y={1} width={Math.max(1.5, x(r.endMs) - x(r.startMs))} height={H - 2} className="cal-both" />
          {r.hours >= LABEL_MIN_HOURS ? <SpanLabel x0={x(r.startMs)} x1={x(r.endMs)} h={H} text={days1(r.hours)} className="on-bar" /> : null}
        </g>
      ))}
      <g transform="translate(0 24)">
        {cal.runs.neither.map((r) => (
          <g key={`n${r.i0}`}>
            <rect x={x(r.startMs) + 0.5} y={1.5} width={Math.max(1.5, x(r.endMs) - x(r.startMs) - 1)} height={H - 3} className={r === neither ? "cal-neither hot" : "cal-neither"} />
            {r.hours >= LABEL_MIN_HOURS ? <SpanLabel x0={x(r.startMs)} x1={x(r.endMs)} h={H} text={days1(r.hours)} className={r === neither ? "hot" : "soft"} /> : null}
          </g>
        ))}
      </g>
    </svg>
  );
});
