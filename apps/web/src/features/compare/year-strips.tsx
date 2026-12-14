"use client";

import { useMemo } from "react";

import { buildCalendar } from "@/features/timeline/calendar";
import type { AnalysisWindow, Evidence, SiteTimeline } from "@/shared/api/client";
import { useTimeline } from "@/shared/api/queries";

import { type LevelRun, type Spell, stripFacts, type StripFacts } from "./year-strip";

/** Strips are drawn for the best sites only: each one is a year of hourly Sun and Earth, a
 *  request of its own (the same one the Illumination page makes, so it is often already cached). */
export const STRIP_SITES = 3;

export interface SiteStrip {
  state: "off" | "loading" | "error" | "ready";
  facts: StripFacts | null;
  /** The evidence of the Sun and Earth series the strip was drawn from. */
  evidence: { sun: Evidence; earth: Evidence } | null;
}

function factsOf(timeline: SiteTimeline | undefined): StripFacts | null {
  const cal = timeline ? buildCalendar(timeline) : null;
  return cal ? stripFacts(cal) : null;
}

/** The year strips for the first three site ids (the best three, in rank order). */
export function useSiteStrips(ids: readonly string[], window: AnalysisWindow): SiteStrip[] {
  const q0 = useTimeline(ids[0] ?? null, window);
  const q1 = useTimeline(ids[1] ?? null, window);
  const q2 = useTimeline(ids[2] ?? null, window);
  const f0 = useMemo(() => factsOf(q0.data), [q0.data]);
  const f1 = useMemo(() => factsOf(q1.data), [q1.data]);
  const f2 = useMemo(() => factsOf(q2.data), [q2.data]);
  const queries = [q0, q1, q2];
  const facts = [f0, f1, f2];
  return queries.map((query, i): SiteStrip => {
    if (ids[i] === undefined) return { state: "off", facts: null, evidence: null };
    const ready = facts[i] ?? null;
    if (ready && query.data) {
      return { state: "ready", facts: ready, evidence: { sun: query.data.sun.evidence, earth: query.data.earth.evidence } };
    }
    return { state: query.isPending ? "loading" : "error", facts: null, evidence: null };
  });
}

const STRIP_H = 12;

/** One strip: a cell per day, brighter for more hours of that day in view, with the longest
 *  stretch without the body boxed. Drawn on a day grid and stretched to the width. */
function Strip({
  kind,
  levels,
  days,
  box,
}: {
  kind: "sun" | "earth";
  levels: LevelRun[];
  days: number;
  box: Spell | null;
}) {
  return (
    <svg
      className={`strip strip-${kind}`}
      viewBox={`0 0 ${days} ${STRIP_H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="strip-bg" x={0} y={0} width={days} height={STRIP_H} />
      {levels.map((run) => (
        <rect key={run.from} className={`lv${run.level}`} x={run.from} y={0} width={run.to - run.from} height={STRIP_H} />
      ))}
      {box ? (
        <rect
          className="strip-box"
          x={box.run.i0 / 24}
          y={0}
          width={Math.max(box.run.hours / 24, 0.6)}
          height={STRIP_H}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </svg>
  );
}

/** The Sun strip and the Earth strip of one site, with the longest dark spell and the longest
 *  Earth gap written out under them. */
export function StripPair({ siteName, facts }: { siteName: string; facts: StripFacts }) {
  const dark = facts.darkest;
  const gap = facts.earthGap;
  return (
    <div className="strips" role="group" aria-label={`${siteName}: sunlight and Earth in view, day by day`}>
      <div className="strip-row">
        <span className="strip-name sun-text">Sun</span>
        <Strip kind="sun" levels={facts.sunLevels} days={facts.days} box={dark} />
      </div>
      <div className="strip-row">
        <span className="strip-name earth-text">Earth</span>
        <Strip kind="earth" levels={facts.earthLevels} days={facts.days} box={gap} />
      </div>
      <p className="strip-notes">
        <span>
          {dark ? (
            <>
              longest dark spell <b>{dark.length}</b> <span className="nowrap">({dark.dates})</span>
            </>
          ) : (
            "the Sun is never hidden"
          )}
        </span>
        <span>
          {gap ? (
            <>
              longest Earth gap <b>{gap.length}</b> <span className="nowrap">({gap.dates})</span>
            </>
          ) : (
            "Earth is never hidden"
          )}
        </span>
      </p>
    </div>
  );
}

/** Grey rows that hold the strips' space while the year is read. */
export function StripSkeleton({ note }: { note: string }) {
  return (
    <div className="strips pending" aria-hidden="true">
      <div className="strip-row">
        <span className="strip-name sun-text">Sun</span>
        <span className="strip-ghost" />
      </div>
      <div className="strip-row">
        <span className="strip-name earth-text">Earth</span>
        <span className="strip-ghost" />
      </div>
      <p className="strip-notes">
        <span>{note}</span>
      </p>
    </div>
  );
}

/** Month names under the last strip, lined up with the strips. */
export function StripAxis({ ticks }: { ticks: StripFacts["ticks"] }) {
  return (
    <div className="strip-axis" aria-hidden="true">
      {ticks.map((t, i) => (
        <span key={`${t.label}-${i}`} className={i % 2 === 1 ? "alt" : undefined} style={{ left: `${t.position * 100}%` }}>
          {t.label}
        </span>
      ))}
    </div>
  );
}
