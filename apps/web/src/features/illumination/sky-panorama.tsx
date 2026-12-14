"use client";

import { useEffect, useId, useMemo, useRef, type ReactNode } from "react";

import type { BodySeries, SiteTimeline } from "@/shared/api/client";
import { describeSeconds, formatStamp } from "@/shared/lib/answers";
import { useElementWidth } from "@/shared/lib/use-element-width";

import {
  candidatesAround,
  layoutLabels,
  nearestOnBox,
  overlaps,
  segmentHitsBox,
  squareAt,
  type Box,
  type LabelSpec,
  type Placed,
  type Tone,
} from "./label-layout";
import { compass16, shortDate, signedDeg, type SkyFacts } from "./sky-facts";
import {
  azimuthRange,
  azimuthRatePerDay,
  chordForVisible,
  dayIndices,
  extremes,
  makeFrame,
  pieces,
  runsWhere,
  skylineStats,
  splitPasses,
  spreadAlong,
  thinEvenly,
  type Frame,
  type Run,
} from "./sky-model";
import s from "./sky.module.css";

/** Narrower than this the chart keeps its width and scrolls sideways, so its text never shrinks. */
const MIN_WIDTH = 780;
/** Labels at or below this priority number always stay; the rest give way to the callouts at the cursor. */
const KEEP_PRIO = 2;
/** Vertical gap between the dates of the Sun passes at the right edge, and the least that 12 px type can take. */
const PASS_GAP = 17;
const PASS_GAP_MIN = 14;
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "N"];
const TONE_FILL: Record<Tone, string> = {
  sun: "var(--sun)",
  earth: "var(--earth)",
  ground: "var(--horizon)",
  fg: "var(--fg)",
  muted: "var(--fg-press)",
};

const visOf = (b: BodySeries): readonly number[] => b.terrain_visible_fraction ?? b.astronomical_visible_fraction;
const path = (az: readonly number[], el: readonly number[], idx: readonly number[], f: Frame): string =>
  idx.map((i, k) => `${k ? "L" : "M"}${f.x(az[i]!).toFixed(1)},${f.y(el[i]!).toFixed(1)}`).join("");

// ── pieces ─────────────────────────────────────────────────────────────────────────────

/** One day's disc: filled where the skyline lets it show, hatched where it does not. Always a 6 px marker, never the true size. */
function DayDot({ cx, cy, vis, tone, r, hatch }: { cx: number; cy: number; vis: number; tone: "sun" | "earth"; r: number; hatch: string }) {
  const color = TONE_FILL[tone];
  const hidden = vis < 0.004;
  const whole = vis >= 0.995;
  const chord = chordForVisible(vis);
  const w = r * Math.sqrt(Math.max(0, 1 - chord * chord));
  return (
    <g transform={`translate(${cx.toFixed(1)},${cy.toFixed(1)})`}>
      <circle r={r + 1.6} className={s.dotHalo} />
      <circle r={r} className={s.dotBase} />
      {hidden ? <circle r={r - 0.6} fill={`url(#${hatch})`} /> : null}
      {whole ? <circle r={r} style={{ fill: color }} /> : null}
      {!whole && !hidden ? (
        <path d={`M${(-w).toFixed(2)},${(-chord * r).toFixed(2)}A${r},${r} 0 ${chord < 0 ? 1 : 0} 1 ${w.toFixed(2)},${(-chord * r).toFixed(2)}Z`} style={{ fill: color }} />
      ) : null}
      <circle r={r} className={s.dotRing} style={{ stroke: color }} strokeDasharray={hidden ? "2.4 2" : undefined} />
    </g>
  );
}

function LabelText({ p }: { p: Placed }) {
  const { spec, cand, baselines } = p;
  return (
    <>
      {spec.lines.map((line, k) => (
        <text
          key={k}
          x={cand.x + (spec.pad ?? 0) * (cand.anchor === "start" ? 1 : cand.anchor === "end" ? -1 : 0)}
          y={baselines[k]}
          textAnchor={cand.anchor}
          className={`${line.kind === "strong" ? s.tStrong : line.kind === "mono" ? s.tMono : s.tCap} ${s.halo}`}
          style={{ fill: TONE_FILL[line.tone ?? spec.tone ?? "fg"] }}
        >
          {line.text}
        </text>
      ))}
    </>
  );
}

const fmtRel = (ms: number): string => describeSeconds(Math.max(0, ms) / 1000);

// ── the part that does not change while the cursor plays ──────────────────────────────

interface StaticLayer {
  node: ReactNode;
  /** Low-priority labels (skyline extremes, dates, the 0° line): drawn with the cursor layer, which drops any the callouts need the room of. */
  soft: Placed[];
  /** Where each skyline-extreme label's dot sits, by label id. */
  anchors: Record<string, [number, number]>;
  /** Everything a callout must not cover: tracks, dots, lines, the labels already placed. */
  obstacles: Box[];
  sunDark: Run[];
}

interface StaticInput {
  tl: SiteTimeline;
  epochs: readonly number[];
  f: Frame;
  trail: Run;
  facts: SkyFacts;
  cursorPass: number;
  ids: { hs: string; he: string; clip: string; sky: string; gnd: string };
}

function buildStatic({ tl, epochs, f, trail, facts, cursorPass, ids }: StaticInput): StaticLayer {
  const { x, y } = f;
  const n = epochs.length;
  const stepMs = tl.step_s * 1000;
  const { sun, earth, horizon } = tl;
  const hAz = horizon.azimuth_deg!;
  const hEl = horizon.elevation_deg!;
  const sunVis = visOf(sun);
  const earthVis = visOf(earth);
  const { a: ta, b: tb } = trail;
  const xR = f.padL + f.plotW;
  const yB = f.padT + f.plotH;
  const pxY = f.plotH / (f.elHi - f.elLo);
  const sky = skylineStats(hEl);

  // Skyline: the filled ground and its edge.
  const edge = hAz.map((a, i) => `${x(a).toFixed(1)},${y(hEl[i]!).toFixed(1)}`);
  edge.push(`${x(360).toFixed(1)},${y(hEl[0]!).toFixed(1)}`);
  const groundPath = `M${x(0)},${y(f.elLo)}L${edge.join("L")}L${x(360)},${y(f.elLo)}Z`;
  const edgePath = `M${edge.join("L")}`;

  // Every Sun pass of the window, faint: solid while any of the disc shows, dashed while none does.
  let faintSolid = "";
  let faintHidden = "";
  for (const p of pieces(sun.azimuth_deg, 0, n - 1, (i) => (sunVis[i]! > 0 ? 1 : 0))) {
    if (p.idx.length < 2) continue;
    if (p.k) faintSolid += path(sun.azimuth_deg, sun.elevation_deg, p.idx, f);
    else faintHidden += path(sun.azimuth_deg, sun.elevation_deg, p.idx, f);
  }

  // The Earth's whole-window range, as a dashed box (not drawn if the Earth crosses north).
  const eRange = azimuthRange(earth.azimuth_deg, 0, n - 1);
  const eAll = extremes(earth.elevation_deg, 0, n - 1);
  const eBox: Box | null = eRange.wraps
    ? null
    : { x0: x(eRange.min) - 6, x1: x(eRange.max) + 6, y0: y(eAll.max) - 5, y1: y(eAll.min) + 5 };

  // The bold 30 days.
  const sunR = sun.angular_radius_deg[ta]!;
  const ribbonW = Math.max(10, sunR * pxY * 2 + 4);
  const trailLayer = (body: BodySeries, vis: readonly number[], tone: "sun" | "earth", hatch: string, ribbon: number) => {
    let solid = "";
    let hidden = "";
    for (const p of pieces(body.azimuth_deg, ta, tb, (i) => (vis[i]! > 0 ? 1 : 0))) {
      if (p.idx.length < 2) continue;
      if (p.k) solid += path(body.azimuth_deg, body.elevation_deg, p.idx, f);
      else hidden += path(body.azimuth_deg, body.elevation_deg, p.idx, f);
    }
    const color = TONE_FILL[tone];
    return (
      <g>
        <path d={hidden} className={s.ribbon} stroke={`url(#${hatch})`} strokeWidth={ribbon} />
        <path d={hidden} className={s.hiddenLine} style={{ stroke: color }} />
        <path d={solid} className={s.trailHalo} />
        <path d={solid} className={s.trail} style={{ stroke: color }} />
      </g>
    );
  };

  // Obstacles for the label placer, and the area a label may sit in.
  const bounds: Box = { x0: f.padL + 3, x1: xR - 3, y0: f.padT + 2, y1: yB - 2 };
  const obstacles: Box[] = [];
  for (let i = ta; i <= tb; i += 2) {
    obstacles.push(squareAt(x(sun.azimuth_deg[i]!), y(sun.elevation_deg[i]!), 7 + (sunVis[i]! > 0 ? 0 : ribbonW / 2 - 4)));
    obstacles.push(squareAt(x(earth.azimuth_deg[i]!), y(earth.elevation_deg[i]!), 8));
  }
  if (eBox) {
    const t = 4;
    obstacles.push(
      { x0: eBox.x0 - t, x1: eBox.x1 + t, y0: eBox.y0 - t, y1: eBox.y0 + t },
      { x0: eBox.x0 - t, x1: eBox.x1 + t, y0: eBox.y1 - t, y1: eBox.y1 + t },
      { x0: eBox.x0 - t, x1: eBox.x0 + t, y0: eBox.y0, y1: eBox.y1 },
      { x0: eBox.x1 - t, x1: eBox.x1 + t, y0: eBox.y0, y1: eBox.y1 },
    );
  }
  for (let k = 0; k < hAz.length; k += 8) obstacles.push({ x0: x(hAz[k]!) - 4, x1: x(hAz[k]!) + 4, y0: y(hEl[k]!) - 2, y1: y(hEl[k]!) + 2 });
  obstacles.push({ x0: f.padL, x1: xR, y0: y(0) - 2, y1: y(0) + 2 });

  // One dot per day.
  const dayIdx = dayIndices(epochs, ta, tb);
  for (const i of dayIdx) obstacles.push(squareAt(x(sun.azimuth_deg[i]!), y(sun.elevation_deg[i]!), 9), squareAt(x(earth.azimuth_deg[i]!), y(earth.elevation_deg[i]!), 8));

  // Arrows on the Sun's trail: time runs right to left.
  const chevrons: ReactNode[] = [];
  for (const days of [3.5, 12.5, 21.5]) {
    const i = ta + Math.round((days * 86_400_000) / stepMs);
    const k = Math.max(1, Math.round(21_600_000 / stepMs));
    if (i + k > tb || i - k < ta) continue;
    if (Math.abs(sun.azimuth_deg[i + k]! - sun.azimuth_deg[i - k]!) > 180) continue;
    const dx = x(sun.azimuth_deg[i + k]!) - x(sun.azimuth_deg[i - k]!);
    const dy = y(sun.elevation_deg[i + k]!) - y(sun.elevation_deg[i - k]!);
    const hid = !(sunVis[i]! > 0);
    const cx = x(sun.azimuth_deg[i]!);
    const cy = y(sun.elevation_deg[i]!);
    chevrons.push(
      <path
        key={i}
        d="M-5,-4.4L4,0L-5,4.4Z"
        transform={`translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)})`}
        className={hid ? s.chevronHidden : s.chevron}
      />,
    );
    obstacles.push(squareAt(cx, cy, 8));
  }

  // The longest dark spell: a bracket under the panorama over the compass directions the Sun crosses while hidden.
  const sunDark = runsWhere(0, n - 1, (i) => !(sunVis[i]! > 0));
  const longest = sunDark.reduce<Run | null>((best, r) => (best === null || r.b - r.a > best.b - best.a ? r : best), null);
  let bracket: ReactNode = null;
  const specs: LabelSpec[] = [];
  if (longest && longest.b - longest.a + 1 >= 24) {
    const wrapAt = (() => {
      for (let i = longest.a + 1; i <= longest.b; i += 1) if (Math.abs(sun.azimuth_deg[i]! - sun.azimuth_deg[i - 1]!) > 180) return i;
      return -1;
    })();
    const span = (a: number, b: number) => {
      let low = -1e9;
      for (let i = a; i <= b; i += 1) low = Math.max(low, y(sun.elevation_deg[i]!));
      const r = azimuthRange(sun.azimuth_deg, a, b);
      return { low, min: r.min, max: r.max };
    };
    const p1 = wrapAt < 0 ? span(longest.a, longest.b) : span(longest.a, wrapAt - 1);
    const p2 = wrapAt < 0 ? null : span(wrapAt, longest.b);
    const yb = Math.min(yB - 24, Math.max(p1.low, p2 ? p2.low : -1e9) + ribbonW / 2 + 28);
    const tick = 6;
    const d1 = p2
      ? `M${x(p1.max)},${yb - tick}V${yb}H${x(0) + 8}`
      : `M${x(p1.max)},${yb - tick}V${yb}H${x(p1.min)}V${yb - tick}`;
    bracket = (
      <g className={s.bracket}>
        <path d={d1} />
        {p2 ? <path d={`M${x(p2.min)},${yb - tick}V${yb}H${x(360) - 8}`} /> : null}
        {p2 ? <path d={`M${x(0) + 8},${yb - 4.5}l-7,4.5l7,4.5z`} className={s.arrow} /> : null}
        {p2 ? <path d={`M${x(360) - 8},${yb - 4.5}l7,4.5l-7,4.5z`} className={s.arrow} /> : null}
      </g>
    );
    obstacles.push({ x0: x(0), x1: x(p1.max), y0: yb - 8, y1: yb + 3 });
    if (p2) obstacles.push({ x0: x(p2.min), x1: x(360), y0: yb - 8, y1: yb + 3 });
    const hours = (longest.b - longest.a + 1) * stepMs / 1000;
    const from = longest.a === 0 ? facts.period.startName : formatStamp(epochs[longest.a]!);
    const to = longest.b === n - 1 ? facts.period.endName : formatStamp(epochs[longest.b]! + stepMs);
    specs.push({
      id: "bracket",
      prio: 1,
      tone: "sun",
      lines: [
        { text: `Hidden by the skyline for ${describeSeconds(hours)}`, kind: "strong" },
        { text: `${from} → ${to}${longest.b === n - 1 ? "" : " UTC"}${p2 ? " · passes north" : ""}`, kind: "mono", tone: "muted" },
      ],
      cands: [
        { x: f.padL + 8, y: yb + 19, anchor: "start" },
        { x: x(p1.max) - 8, y: yb + 19, anchor: "end" },
        { x: (eBox?.x1 ?? f.padL) + 14, y: yb + 19, anchor: "start" },
      ],
      fallback: { region: bounds, toward: [f.padL + 8, yb + 19] },
    });
  }

  // Skyline extremes, with a dot on the line.
  const ext = (id: string, at: { az: number; el: number }, word: string, cands: LabelSpec["cands"]) => {
    specs.push({ id, prio: 3, tone: "ground", fallback: { region: bounds, toward: [x(at.az), y(at.el)] }, lines: [{ text: `${word} skyline point ${signedDeg(at.el, 2)}`, kind: "strong" }, { text: `az ${at.az.toFixed(0)}° · ${compass16(at.az)}`, kind: "mono" }], cands });
  };
  const hi = sky.high;
  const lo = sky.low;
  ext("sky-high", hi, "Highest", [
    { x: x(hi.az) + 8, y: y(hi.el) - 30, anchor: "start" },
    { x: x(hi.az) + 8, y: y(hi.el) - 52, anchor: "start" },
    { x: x(hi.az) + 40, y: y(hi.el) - 30, anchor: "start" },
    { x: x(hi.az) - 8, y: y(hi.el) - 30, anchor: "end" },
  ]);
  ext("sky-low", lo, "Lowest", [
    { x: x(lo.az) - 8, y: y(lo.el) + 36, anchor: "end" },
    { x: x(lo.az) - 8, y: y(lo.el) + 58, anchor: "end" },
    { x: x(lo.az) + 8, y: y(lo.el) + 36, anchor: "start" },
    { x: x(lo.az) + 8, y: y(lo.el) + 58, anchor: "start" },
  ]);

  // The two bodies, named on their trails.
  const trailDays = Math.round(((tb - ta) * stepMs) / 86_400_000);
  const rate = Math.abs(azimuthRatePerDay(sun.azimuth_deg, ta, tb, stepMs));
  specs.push({
    id: "sun",
    prio: 2,
    tone: "sun",
    lines: [
      { text: `Sun · bright trail ${shortDate(epochs[ta]!)} → ${shortDate(epochs[tb]!)}`, kind: "strong" },
      { text: `one dot per day · right → left, ${rate.toFixed(1)}° a day`, kind: "mono" },
    ],
    cands: [17, 40, 63, 86, 109].map((dy) => ({ x: xR - 8, y: f.padT + dy, anchor: "end" as const })),
    fallback: { region: bounds, toward: [xR - 150, f.padT + 30] },
  });
  const eTrail = azimuthRange(earth.azimuth_deg, ta, tb);
  const eTop = extremes(earth.elevation_deg, ta, tb);
  const wholeWindow = ta === 0 && tb === n - 1;
  const eLines: LabelSpec["lines"] = [
    { text: `Earth · its own ${trailDays}-day loop`, kind: "strong" },
    { text: `this loop: ${signedDeg(eTop.max)} … ${signedDeg(eTop.min)}`, kind: "mono" },
  ];
  if (!wholeWindow && !eRange.wraps) eLines.push({ text: `dashed box: ${facts.period.all}, ${signedDeg(eAll.max)} … ${signedDeg(eAll.min)}`, kind: "mono", tone: "muted" });
  const eLeft = (eBox ?? { x0: x(eTrail.min) - 8, x1: x(eTrail.max) + 8 }).x0;
  const eRight = (eBox ?? { x0: x(eTrail.min) - 8, x1: x(eTrail.max) + 8 }).x1;
  specs.push({
    id: "earth",
    prio: 2,
    tone: "earth",
    lines: eLines,
    cands: [17, 40, 63, 86, 109, 132].flatMap((dy) => [
      { x: eLeft - 8, y: f.padT + dy, anchor: "end" as const },
      { x: eRight + 10, y: f.padT + dy, anchor: "start" as const },
    ]),
    fallback: { region: bounds, toward: [eLeft - 8, f.padT + 17] },
  });
  for (const [id, i] of [["earth-top", eTop.maxAt], ["earth-bottom", eTop.minAt]] as const) {
    const ax = x(earth.azimuth_deg[i]!);
    const ay = y(earth.elevation_deg[i]!);
    specs.push({
      id,
      prio: 6,
      tone: "earth",
      lines: [{ text: `${shortDate(epochs[i]!)} · ${signedDeg(earth.elevation_deg[i]!)}`, kind: "mono" }],
      cands: [
        { x: ax + 12, y: ay + 4, anchor: "start" },
        { x: ax + 36, y: ay + 4, anchor: "start" },
        { x: ax - 12, y: ay + 4, anchor: "end" },
      ],
    });
  }
  const zeroY = y(0);
  specs.push({
    id: "zero",
    prio: 5,
    tone: "muted",
    lines: [{ text: "0° · level horizon (a flat Moon)", kind: "caption" }],
    cands: [xR - 8, ...Array.from({ length: 24 }, (_, k) => xR - 120 - k * 36)].flatMap((cx, k) => [
      { x: cx, y: zeroY - 9, anchor: k === 0 ? ("end" as const) : ("middle" as const) },
      { x: cx, y: zeroY + 20, anchor: k === 0 ? ("end" as const) : ("middle" as const) },
    ]),
    fallback: { region: { x0: bounds.x0, x1: bounds.x1, y0: zeroY - 40, y1: zeroY + 48 }, toward: [xR - 140, zeroY] },
  });

  // Dates on the Sun's trail: the 1st and every 5th day of the month. A label with no free spot is left out.
  for (const i of dayIdx) {
    const dom = new Date(epochs[i]!).getUTCDate();
    if (!(dom === 1 || dom % 5 === 0)) continue;
    const px = x(sun.azimuth_deg[i]!);
    const py = y(sun.elevation_deg[i]!);
    const off = sunVis[i]! > 0 ? 23 : ribbonW / 2 + 17;
    const id = `d${i}`;
    specs.push({
      id,
      prio: 7,
      tone: "sun",
      lines: [{ text: shortDate(epochs[i]!), kind: "mono" }],
      cands: [0, -off * 2 - 4, 15, -off * 2 - 19, 30, -off * 2 - 34, 46].map((dy) => ({ x: px, y: py + off + dy + (dy < 0 ? 8 : 0), anchor: "middle" as const })),
    });
  }

  const { placed } = layoutLabels(specs, obstacles, bounds);
  const keep = placed.filter((p) => p.spec.prio <= KEEP_PRIO);
  const soft = placed.filter((p) => p.spec.prio > KEEP_PRIO);
  for (const p of keep) obstacles.push(p.box);
  const anchors: Record<string, [number, number]> = { "sky-high": [x(hi.az), y(hi.el)], "sky-low": [x(lo.az), y(lo.el)] };

  // Pass starts at the right edge: each lap of the Sun begins where it crosses north. Listed by height, not by date.
  const passes = splitPasses(sun.azimuth_deg, 0, n - 1).filter((p) => sun.azimuth_deg[p.a]! > 340);
  const allEnds = passes.map((p) => ({ p, ey: y(sun.elevation_deg[p.a]!), ex: x(sun.azimuth_deg[p.a]!) }));
  const listTop = f.padT + 46;
  // A short chart (a laptop, a phone in landscape) has no room for every pass at 17 px apart: the stack
  // would run up into the "Sun pass starts" heading. Keep as many dates as fit at 14 px (12 px type) and say so.
  const room = yB - 6 - listTop;
  const fit = Math.max(1, Math.floor(room / PASS_GAP_MIN) + 1);
  const ends = thinEvenly(allEnds, fit, allEnds.findIndex((e) => e.p.a === cursorPass));
  const passGap = ends.length > 1 ? Math.min(PASS_GAP, room / (ends.length - 1)) : PASS_GAP;
  const spread = spreadAlong(ends.map((e) => e.ey), passGap, listTop, yB - 6);
  const passList = ends.map((e, k) => {
    const mine = cursorPass === e.p.a;
    return (
      <g key={e.p.a}>
        <path d={`M${e.ex.toFixed(1)},${e.ey.toFixed(1)}L${xR + 3},${e.ey.toFixed(1)}L${xR + 6},${spread[k]! - 4}`} className={s.passLeader} />
        <text x={xR + 9} y={spread[k]!} className={`${mine ? s.passNow : s.passStart}`}>
          {shortDate(epochs[e.p.a]!)}
        </text>
      </g>
    );
  });
  const heading = ends.length > 0;

  // Axes.
  const pxPerDeg = f.plotH / (f.elHi - f.elLo);
  const stepEl = [1, 2, 5, 10].find((v) => v * pxPerDeg >= 26) ?? 10;
  const elTicks: number[] = [];
  for (let e = Math.ceil(f.elLo / stepEl) * stepEl; e <= f.elHi; e += stepEl) elTicks.push(e);

  const node = (
    <>
      <defs>
        <pattern id={ids.hs} width="5.5" height="5.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5.5" className={s.hatchSun} />
        </pattern>
        <pattern id={ids.he} width="5.5" height="5.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5.5" className={s.hatchEarth} />
        </pattern>
        <linearGradient id={ids.sky} gradientUnits="userSpaceOnUse" x1="0" y1={f.padT} x2="0" y2={y(0)}>
          <stop offset="0" className={s.skyTop} />
          <stop offset="1" className={s.skyHorizon} />
        </linearGradient>
        <linearGradient id={ids.gnd} gradientUnits="userSpaceOnUse" x1="0" y1={y(hi.el)} x2="0" y2={y(f.elLo)}>
          <stop offset="0" className={s.groundTop} />
          <stop offset="1" className={s.groundBottom} />
        </linearGradient>
        <clipPath id={ids.clip}>
          <rect x={f.padL} y={f.padT} width={f.plotW} height={f.plotH} />
        </clipPath>
      </defs>
      <rect x={f.padL} y={f.padT} width={f.plotW} height={f.plotH} fill={`url(#${ids.sky})`} />
      {elTicks.map((e) => (
        <g key={e}>
          <text x={f.padL - 8} y={y(e) + 4} textAnchor="end" className={s.tick}>
            {e === 0 ? "0°" : signedDeg(e, 0)}
          </text>
        </g>
      ))}
      {Array.from({ length: f.elHi - f.elLo + 1 }, (_, k) => f.elLo + k).map((e) => (
        <line key={e} x1={f.padL} x2={xR} y1={y(e)} y2={y(e)} className={e % 2 === 0 ? s.gridMajor : s.grid} />
      ))}
      {Array.from({ length: 25 }, (_, k) => k * 15).map((a) => (
        <line key={a} x1={x(a)} x2={x(a)} y1={f.padT} y2={yB} className={a % 45 === 0 ? s.gridMajor : s.grid} />
      ))}
      <path d={groundPath} fill={`url(#${ids.gnd})`} />
      <line x1={f.padL} x2={xR} y1={y(0)} y2={y(0)} className={s.zero} />
      <g clipPath={`url(#${ids.clip})`}>
        <path d={faintSolid} className={s.faint} />
        <path d={faintHidden} className={s.faintHidden} />
      </g>
      {eBox ? <rect x={eBox.x0} y={eBox.y0} width={eBox.x1 - eBox.x0} height={eBox.y1 - eBox.y0} rx={6} className={s.earthBox} /> : null}
      <path d={edgePath} className={s.skyline} />
      {horizon.truncated?.map((flag, i) =>
        flag && i % Math.max(1, Math.round(2 / (360 / hAz.length))) === 0 ? (
          <path key={i} d={`M${x(hAz[i]!) - 4},${y(hEl[i]!) - 2}L${x(hAz[i]!) + 4},${y(hEl[i]!) - 2}L${x(hAz[i]!)},${y(hEl[i]!) - 9}Z`} className={s.truncated} />
        ) : null,
      )}
      {trailLayer(earth, earthVis, "earth", ids.he, 11)}
      {trailLayer(sun, sunVis, "sun", ids.hs, ribbonW)}
      {dayIdx.map((i) => (
        <DayDot key={`e${i}`} cx={x(earth.azimuth_deg[i]!)} cy={y(earth.elevation_deg[i]!)} vis={earthVis[i]!} tone="earth" r={5} hatch={ids.he} />
      ))}
      {dayIdx.map((i) => (
        <DayDot key={`s${i}`} cx={x(sun.azimuth_deg[i]!)} cy={y(sun.elevation_deg[i]!)} vis={sunVis[i]!} tone="sun" r={5.6} hatch={ids.hs} />
      ))}
      {chevrons}
      {bracket}
      {keep.map((p) => (
        <LabelText key={p.spec.id} p={p} />
      ))}
      {heading ? (
        <>
          <text x={xR + 9} y={f.padT + 14} className={s.passHead}>
            Sun pass
          </text>
          <text x={xR + 9} y={f.padT + 30} className={s.passHead}>
            starts
          </text>
        </>
      ) : null}
      {passList}
      <text transform={`translate(15,${f.padT + f.plotH / 2}) rotate(-90)`} textAnchor="middle" className={s.axisTitle}>
        {`elevation · stretched ×${f.stretch.toFixed(1)}`}
      </text>
      {COMPASS.map((name, k) => (
        <g key={k}>
          <line x1={x(k * 45)} x2={x(k * 45)} y1={yB} y2={yB + 5} className={s.gridMajor} />
          <text x={x(k * 45)} y={yB + 20} textAnchor={k === 0 ? "start" : k === 8 ? "end" : "middle"} className={s.compass}>
            {name}
          </text>
          <text x={x(k * 45)} y={yB + 36} textAnchor={k === 0 ? "start" : k === 8 ? "end" : "middle"} className={s.tick}>
            {`${k * 45}°`}
          </text>
        </g>
      ))}
      <text x={f.padL + f.plotW / 2} y={f.height - 5} textAnchor="middle" className={s.axisTitle}>
        azimuth — compass direction, clockwise from north
      </text>
    </>
  );
  return { node, obstacles, soft, anchors, sunDark };
}

// ── the part that follows the cursor ───────────────────────────────────────────────────

function CursorLayer({
  tl,
  epochs,
  f,
  ci,
  facts,
  layer,
}: {
  tl: SiteTimeline;
  epochs: readonly number[];
  f: Frame;
  ci: number;
  facts: SkyFacts;
  layer: StaticLayer;
}) {
  const { sun, earth } = tl;
  const sv = visOf(sun)[ci]!;
  const ev = visOf(earth)[ci]!;
  const sx = f.x(sun.azimuth_deg[ci]!);
  const sy = f.y(sun.elevation_deg[ci]!);
  const ex = f.x(earth.azimuth_deg[ci]!);
  const ey = f.y(earth.elevation_deg[ci]!);
  const body = useMemo(() => {
    const dark = layer.sunDark.find((r) => r.a <= ci && ci <= r.b);
    const pct = (v: number) => Math.round(v * 100);
    const sunTitle = sv >= 0.995 ? "Sun fully above the skyline" : sv > 0.004 ? `Sun clipped by the skyline: ${pct(1 - sv)} % hidden` : "Sun below the skyline: 0 % visible";
    const since = dark ? (dark.a === 0 ? facts.period.startName : formatStamp(epochs[dark.a]!)) : null;
    const sunSub = `${formatStamp(epochs[ci]!)} UTC${since ? ` · hidden since ${since}` : ""}`;
    const los = earth.line_of_sight?.[ci];
    const earthTitle = ev >= 0.995 ? "Earth now: fully in view" : ev > 0.004 ? `Earth now: ${pct(ev)} % visible` : "Earth now: hidden";
    const earthSub =
      ev >= 0.995
        ? "all of the disc is above the skyline"
        : ev > 0.004
          ? `${pct(1 - ev)} % cut off by the skyline`
          : los === "terrain_obstructed"
            ? "blocked by terrain"
            : `${Math.abs(earth.elevation_deg[ci]!).toFixed(1)}° below the level horizon`;
    const bounds: Box = { x0: f.padL + 3, x1: f.padL + f.plotW - 3, y0: f.padT + 2, y1: f.padT + f.plotH - 2 };
    const callout: LabelSpec = {
      id: "sun-now",
      prio: 0,
      pad: 7,
      tone: "sun",
      fallback: { region: bounds, toward: [sx, sy] },
      lines: [
        { text: sunTitle, kind: "strong" },
        { text: sunSub, kind: "mono", tone: "muted" },
      ],
      cands: [],
    };
    callout.cands = candidatesAround(callout, sx, sy, [26, 52, 84, 120]);
    const nowE: LabelSpec = {
      id: "earth-now",
      prio: 1,
      tone: "earth",
      fallback: { region: bounds, toward: [ex, ey] },
      lines: [
        { text: earthTitle, kind: "strong" },
        { text: earthSub, kind: "mono" },
      ],
      cands: [],
    };
    nowE.cands = candidatesAround(nowE, ex, ey, [18, 44, 76, 110]);
    const rings = [squareAt(sx, sy, 15), squareAt(ex, ey, 14)];
    const { placed } = layoutLabels([callout, nowE], [...layer.obstacles, ...rings], bounds);
    // The callout leaders are lines, not boxes: a soft label that one of them would cross is dropped too.
    const leaders = placed.map((p) => {
      const [ax, ay] = p.spec.id === "sun-now" ? [sx, sy] : [ex, ey];
      const [lx, ly] = nearestOnBox(p.box, ax, ay);
      return [lx, ly, ax, ay] as const;
    });
    const soft = layer.soft.filter(
      (p) =>
        !placed.some((q) => overlaps(p.box, q.box, 2)) &&
        !rings.some((r) => overlaps(p.box, r, 2)) &&
        !leaders.some(([x1, y1, x2, y2]) => segmentHitsBox(p.box, x1, y1, x2, y2, 3)),
    );
    return { placed, soft };
  }, [ci, epochs, f, facts.period.startName, layer, earth.elevation_deg, earth.line_of_sight, ev, ex, ey, sv, sx, sy]);
  return (
    <g>
      {body.soft.map((p) => {
        const at = layer.anchors[p.spec.id];
        if (!at) return <LabelText key={p.spec.id} p={p} />;
        const [lx, ly] = nearestOnBox({ x0: p.box.x0 - 2, x1: p.box.x1 + 2, y0: p.box.y0 - 1, y1: p.box.y1 + 2 }, at[0], at[1]);
        return (
          <g key={p.spec.id}>
            <line x1={lx} y1={ly} x2={at[0]} y2={at[1]} className={s.leaderGround} />
            <circle cx={at[0]} cy={at[1]} r={3.4} className={s.anchorDot} />
            <LabelText p={p} />
          </g>
        );
      })}
      {body.placed.map((p) => {
        const framed = p.spec.id === "sun-now";
        const [ax, ay] = framed ? [sx, sy] : [ex, ey];
        const [lx, ly] = nearestOnBox(p.box, ax, ay);
        const rr = framed ? 11.5 : 10.5;
        const d = Math.hypot(ax - lx, ay - ly) || 1;
        return (
          <g key={p.spec.id}>
            <line x1={lx} y1={ly} x2={ax + ((lx - ax) / d) * rr} y2={ay + ((ly - ay) / d) * rr} className={framed ? s.leaderHot : s.leaderEarth} />
            {framed ? <rect x={p.box.x0} y={p.box.y0} width={p.box.x1 - p.box.x0} height={p.box.y1 - p.box.y0} rx={5} className={s.callout} /> : null}
            <LabelText p={p} />
          </g>
        );
      })}
      <circle cx={sx} cy={sy} r={11.5} className={s.ring} />
      <circle cx={ex} cy={ey} r={10.5} className={s.ring} />
    </g>
  );
}

// ── the chart ──────────────────────────────────────────────────────────────────────────

/**
 * The sky from the site as a full 360° panorama: the real skyline filled in as ground, the Sun's
 * laps and the Earth's loop over it, one dot per day. The vertical stretch is computed from the
 * layout and printed on the axis. Click a track to move the time cursor there.
 */
export function SkyPanorama({
  tl,
  epochs,
  index,
  facts,
  trail,
  onFrame,
  onPick,
}: {
  tl: SiteTimeline;
  epochs: readonly number[];
  index: number;
  facts: SkyFacts;
  /** The 30 days drawn bold. */
  trail: Run;
  /** Told the frame whenever it changes, so the page can print the stretch it really drew. */
  onFrame?: (frame: Frame) => void;
  onPick: (epochMs: number) => void;
}) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>(1000);
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const W = Math.max(width, MIN_WIDTH);
  const ids = useMemo(() => ({ hs: `hs${uid}`, he: `he${uid}`, clip: `cl${uid}`, sky: `sk${uid}`, gnd: `gd${uid}` }), [uid]);
  const { sun, earth, horizon } = tl;
  const f = useMemo(() => {
    const series = [horizon.elevation_deg!, sun.elevation_deg, earth.elevation_deg];
    const lo = Math.min(...series.map((v) => extremes(v, 0, v.length - 1).min));
    const hi = Math.max(...series.map((v) => extremes(v, 0, v.length - 1).max));
    return makeFrame(W, lo, hi);
  }, [W, horizon, sun, earth]);
  useEffect(() => onFrame?.(f), [onFrame, f]);
  // Only one label needs to know which Sun lap the cursor is in, so only that lap's first index is passed down.
  const lapOfCursor = useMemo(
    () => splitPasses(sun.azimuth_deg, 0, epochs.length - 1).find((p) => p.a <= index && index <= p.b)?.a ?? -1,
    [sun.azimuth_deg, epochs.length, index],
  );
  const layer = useMemo(
    () => buildStatic({ tl, epochs, f, trail, facts, cursorPass: lapOfCursor, ids }),
    [tl, epochs, f, trail, facts, lapOfCursor, ids],
  );

  // On a narrow screen start with the Sun in the middle of what is visible.
  const first = useRef(true);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !first.current || width >= MIN_WIDTH) return;
    first.current = false;
    el.scrollLeft = Math.max(0, f.x(sun.azimuth_deg[index]!) - width / 2);
  }, [wrapRef, width, f, sun.azimuth_deg, index]);

  const pick = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return;
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    let best = -1;
    let bestD = 22;
    for (let i = trail.a; i <= trail.b; i += 1) {
      for (const body of [sun, earth]) {
        const d = Math.hypot(f.x(body.azimuth_deg[i]!) - px, f.y(body.elevation_deg[i]!) - py);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    if (best >= 0) onPick(epochs[best]!);
  };

  return (
    <>
      <div ref={wrapRef} className={s.pano} role="group" aria-label="Sky panorama, scrolls sideways on a narrow screen" tabIndex={width < MIN_WIDTH ? 0 : undefined}>
        <svg
          ref={svgRef}
          width={W}
          height={f.height}
          viewBox={`0 0 ${W} ${f.height}`}
          className={s.svg}
          role="img"
          aria-label={`Sky panorama from ${facts.site}: the terrain skyline all the way round, the Sun's path and the Earth's path. The Sun never climbs above ${facts.sunMaxEl.toFixed(2)} degrees. The vertical scale is stretched ${f.stretch.toFixed(1)} times.`}
          onClick={pick}
        >
          {layer.node}
          <CursorLayer tl={tl} epochs={epochs} f={f} ci={index} facts={facts} layer={layer} />
        </svg>
      </div>
      {width < MIN_WIDTH ? <p className={s.swipe}>All 360° will not fit on this screen: swipe the chart sideways.</p> : null}
    </>
  );
}

