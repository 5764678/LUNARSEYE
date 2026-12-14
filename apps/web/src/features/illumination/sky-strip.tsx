"use client";

import { useId, useMemo } from "react";

import type { SiteTimeline } from "@/shared/api/client";
import { describeSeconds, hiddenSpells, longestSpell, type Spell } from "@/shared/lib/answers";
import { useElementWidth } from "@/shared/lib/use-element-width";

import { layoutLabels, type Box, type LabelSpec } from "./label-layout";
import { shortDate } from "./sky-facts";
import { timeTicks, type Run } from "./sky-model";
import s from "./sky.module.css";

const PAD_L = 50;
const PAD_R = 10;
const SUN_Y = 34;
const EARTH_Y = 82;
const ROW_H = 22;
const HEIGHT = 164;

/**
 * When: the whole period on one axis. Gold bars are the stretches when some of the Sun shows
 * above the skyline, blue bars when the Earth is in line of sight; hatching is the time between.
 * The longest dark spell and the longest Earth outage are named, the time cursor is the triangle,
 * and the dashed box is the 30 days drawn bold in the panorama above.
 */
export function SkyStrip({
  tl,
  epochs,
  index,
  trail,
}: {
  tl: SiteTimeline;
  epochs: readonly number[];
  index: number;
  trail: Run;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(900);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const t0 = Date.parse(tl.start_utc);
  const t1 = Date.parse(tl.end_utc);
  const plotW = Math.max(100, width - PAD_L - PAD_R);
  const x = (ms: number) => PAD_L + ((ms - t0) / (t1 - t0)) * plotW;
  const { sun, earth } = tl;
  const sunSum = sun.terrain ?? sun.astronomical;
  const earthSum = earth.terrain ?? earth.astronomical;

  const parts = useMemo(() => {
    const dark = longestSpell(hiddenSpells(sunSum.visible_windows, tl.start_utc, tl.end_utc));
    const outage = longestSpell(hiddenSpells(earthSum.visible_windows, tl.start_utc, tl.end_utc));
    return { dark, outage };
  }, [sunSum, earthSum, tl.start_utc, tl.end_utc]);

  const ticks = useMemo(() => timeTicks(t0, t1, Math.max(4, Math.floor(plotW / 70))), [t0, t1, plotW]);
  const wx0 = x(epochs[trail.a]!);
  const wx1 = x(epochs[trail.b]!);
  const cx = x(epochs[index]!);

  const labels = useMemo(() => {
    const specs: LabelSpec[] = [];
    const around = (id: string, text: string, tone: "sun" | "earth", y: number, from: number, to: number, spec?: Partial<LabelSpec>) => {
      specs.push({
        id,
        prio: 1,
        tone,
        lines: [{ text, kind: "mono" }],
        cands: [
          { x: from, y, anchor: "start" },
          { x: to, y, anchor: "end" },
          { x: PAD_L, y, anchor: "start" },
          { x: PAD_L + plotW, y, anchor: "end" },
        ],
        ...spec,
      });
    };
    const spellText = (what: string, sp: Spell) =>
      `${what} ${sp.cutAtStart || sp.cutAtEnd ? "at least " : ""}${describeSeconds(sp.durationS)} · ${sp.cutAtStart ? "from the start" : shortDate(sp.startMs)} → ${sp.cutAtEnd ? "the end" : shortDate(sp.endMs)}`;
    if (parts.dark) around("dark", spellText("Longest dark spell", parts.dark), "sun", 14, x(parts.dark.startMs), x(parts.dark.endMs));
    if (parts.outage) around("outage", spellText("Longest Earth outage", parts.outage), "earth", EARTH_Y + ROW_H + 26, x(parts.outage.startMs), x(parts.outage.endMs));
    const text = `bold window ${shortDate(epochs[trail.a]!)} → ${shortDate(epochs[trail.b]!)}`;
    specs.push({
      id: "window",
      prio: 2,
      tone: "fg",
      lines: [{ text, kind: "mono" }],
      cands: [
        { x: wx1 + 8, y: (SUN_Y + ROW_H + EARTH_Y) / 2 + 4, anchor: "start" },
        { x: wx0 - 8, y: (SUN_Y + ROW_H + EARTH_Y) / 2 + 4, anchor: "end" },
      ],
    });
    const obstacles: Box[] = [
      { x0: cx - 6, x1: cx + 6, y0: 0, y1: SUN_Y }, // the cursor triangle
      { x0: wx0 - 2, x1: wx0 + 2, y0: SUN_Y - 4, y1: EARTH_Y + ROW_H + 4 }, // the dashed box's sides
      { x0: wx1 - 2, x1: wx1 + 2, y0: SUN_Y - 4, y1: EARTH_Y + ROW_H + 4 },
    ];
    return layoutLabels(specs, obstacles, { x0: 0, y0: 0, x1: PAD_L + plotW + PAD_R, y1: HEIGHT }).placed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts, plotW, wx0, wx1, cx, trail.a, trail.b, epochs]);

  const row = (y: number, windows: ReadonlyArray<{ start_utc: string; end_utc: string }>, tone: "sun" | "earth", hatch: string) => (
    <g>
      <rect x={PAD_L} y={y} width={plotW} height={ROW_H} fill={`url(#${hatch})`} className={s.stripBase} />
      {windows.map((w) => {
        const a = x(Date.parse(w.start_utc));
        const b = x(Date.parse(w.end_utc));
        return <rect key={w.start_utc} x={a} y={y} width={Math.max(1.5, b - a)} height={ROW_H} className={`${s.stripOn} ${tone === "sun" ? s.rectSun : s.rectEarth}`} />;
      })}
    </g>
  );
  const hs = `hs${uid}`;
  const he = `he${uid}`;
  const bracket = (sp: Spell | null, y: number, up: boolean, tone: "sun" | "earth") =>
    sp ? (
      <path
        d={`M${x(sp.startMs)},${y}V${up ? y - 5 : y + 5}H${x(sp.endMs)}V${y}`}
        className={s.stripBracket}
        style={{ stroke: tone === "sun" ? "var(--sun)" : "var(--earth)" }}
      />
    ) : null;

  return (
    <div ref={ref}>
      <svg width={PAD_L + plotW + PAD_R} height={HEIGHT} viewBox={`0 0 ${PAD_L + plotW + PAD_R} ${HEIGHT}`} className={s.stripSvg} role="img" aria-label="When the Sun is above the skyline and when the Earth is in view, over the whole period">
        <defs>
          <pattern id={hs} width="5.5" height="5.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5.5" className={s.hatchSun} style={{ opacity: 0.55 }} />
          </pattern>
          <pattern id={he} width="5.5" height="5.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5.5" className={s.hatchEarth} style={{ opacity: 0.55 }} />
          </pattern>
        </defs>
        <text x={4} y={SUN_Y + ROW_H / 2 + 5} className={s.stripRow} style={{ fill: "var(--sun)" }}>
          Sun
        </text>
        <text x={4} y={EARTH_Y + ROW_H / 2 + 5} className={s.stripRow} style={{ fill: "var(--earth)" }}>
          Earth
        </text>
        {row(SUN_Y, sunSum.visible_windows, "sun", hs)}
        {row(EARTH_Y, earthSum.visible_windows, "earth", he)}
        {bracket(parts.dark, SUN_Y - 4, true, "sun")}
        {bracket(parts.outage, EARTH_Y + ROW_H + 4, false, "earth")}
        <rect x={wx0} y={SUN_Y - 4} width={Math.max(2, wx1 - wx0)} height={EARTH_Y + ROW_H - SUN_Y + 8} className={s.windowBox} />
        <line x1={cx} x2={cx} y1={SUN_Y - 4} y2={EARTH_Y + ROW_H + 4} className={s.cursorLine} />
        <path d={`M${cx - 6},${SUN_Y - 14}h12l-6,9z`} className={s.cursorTri} />
        {labels.map((p) => (
          <text key={p.spec.id} x={p.cand.x} y={p.baselines[0]} textAnchor={p.cand.anchor} className={s.stripText} style={{ fill: p.spec.tone === "fg" ? "var(--fg-press)" : p.spec.tone === "sun" ? "var(--sun)" : "var(--earth)" }}>
            {p.spec.lines[0]!.text}
          </text>
        ))}
        {ticks.map((t) => (
          <g key={t.ms}>
            <line x1={x(t.ms)} x2={x(t.ms)} y1={HEIGHT - 24} y2={HEIGHT - 19} className={s.gridMajor} />
            <text x={x(t.ms)} y={HEIGHT - 6} textAnchor={x(t.ms) > PAD_L + plotW - 24 ? "end" : "middle"} className={s.stripTick}>
              {t.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
