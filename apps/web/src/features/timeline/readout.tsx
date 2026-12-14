"use client";

import type { BodySeries, SiteTimeline } from "@/shared/api/client";
import { formatStamp, type PeriodInfo } from "@/shared/lib/answers";
import { bound, deg, pct } from "@/shared/lib/format";
import { DAY_MS, HOUR_MS } from "@/shared/lib/time/time";
import { EvidenceBadge, EvidenceValue } from "@/shared/ui/evidence";

import { compassWord, longestRun, runAt, type Calendar } from "./calendar";
import { discSpan } from "./disc";
import { DiskView } from "./disk-view";
import { bigLine, nextLine, reading, stateChip, type Name, type Reading } from "./reading";

function BodyBlock({
  name,
  body,
  r,
  series,
  index,
  cal,
  period,
  timeline,
  span,
  onJump,
}: {
  name: Name;
  body: BodySeries;
  r: Reading;
  series: readonly number[];
  index: number;
  cal: Calendar;
  period: PeriodInfo;
  timeline: SiteTimeline;
  span: number;
  onJump: (ms: number) => void;
}) {
  const chip = stateChip(name, r);
  const next = nextLine(name, series, index, cal.cells, cal.startMs, period);
  const tone = name === "Sun" ? "sun-text" : "earth-text";
  const direction = `${r.azimuthDeg.toFixed(1)}° ${compassWord(r.azimuthDeg)}, elevation ${deg(r.elevationDeg)}`;
  const visibleText = r.truncated ? bound("≤", pct(r.visible)) : pct(r.visible);
  return (
    <div className="cal-body">
      <DiskView mask={timeline.horizon.available ? timeline.horizon : null} name={name} reading={r} span={span} />
      <div className="cal-body-text">
        <h3 className="cal-body-title">
          <span className={tone}>{name}</span>
          <EvidenceBadge title={`${name} geometry and visibility`} evidence={body.evidence} />
          <span className={`cal-state ${chip.state}`}>{chip.text}</span>
        </h3>
        <p className="cal-big">{bigLine(r)}</p>
        <dl className="readout">
          <dt>Direction</dt>
          <dd>
            <EvidenceValue title={`${name} azimuth and elevation`} evidence={body.geometry_evidence} value={direction} />
          </dd>
          <dt>Clearance</dt>
          <dd>
            <EvidenceValue
              title={`${name}: centre of the disc minus the skyline`}
              evidence={r.skylineDeg === null ? null : body.evidence}
              value={r.skylineDeg === null ? "not computed" : `${r.clearanceDeg >= 0 ? "+" : "−"}${Math.abs(r.clearanceDeg).toFixed(2)}°`}
            />
            <span className="dim">{r.skylineDeg === null ? "no terrain skyline" : `centre minus skyline (${deg(r.skylineDeg)} there)`}</span>
          </dd>
          <dt>Disc in view</dt>
          <dd>
            <EvidenceValue title={`Visible ${name} disc`} evidence={body.evidence} value={visibleText} />
            <span className="dim">flat horizon: {pct(r.flat)}</span>
          </dd>
        </dl>
        <p className="cal-next">
          <b>Next:</b>{" "}
          {next.ms === null ? (
            next.label
          ) : (
            <>
              {next.label}{" "}
              <button type="button" className="cal-when" onClick={() => onJump(next.ms!)} title="Move the cursor there">
                {formatStamp(next.ms)} UTC
              </button>{" "}
              <span className="dim">· {next.in}</span>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

/**
 * The cursor in plain words: one card for the Sun and one for the Earth. A body below the
 * skyline gets a side-view picture with the degrees below; both pictures share one scale.
 */
export function CursorReadout({
  timeline,
  cal,
  index,
  period,
  onJump,
}: {
  timeline: SiteTimeline;
  cal: Calendar;
  index: number;
  period: PeriodInfo;
  onJump: (ms: number) => void;
}) {
  const ms = cal.startMs + index * HOUR_MS;
  const sun = reading(timeline.sun, index);
  const earth = reading(timeline.earth, index);
  const span = discSpan([
    { elevationDeg: sun.elevationDeg, radiusDeg: sun.radiusDeg, skylineDeg: sun.skylineDeg },
    { elevationDeg: earth.elevationDeg, radiusDeg: earth.radiusDeg, skylineDeg: earth.skylineDeg },
  ]);
  const darkest = longestRun(cal.runs.sunDark);
  const inside = darkest && runAt([darkest], ms) ? "inside the longest dark spell" : null;
  return (
    <section className="cal-readout" aria-label="Sun and Earth at the cursor">
      <div className="cal-readout-head">
        <b>At {formatStamp(ms)} UTC</b>
        <span className="dim small">
          {inside ? `${inside} · ` : ""}hourly sample, not interpolated · day {Math.floor((ms - cal.startMs) / DAY_MS) + 1} of {cal.days} ·{" "}
          {timeline.horizon.available ? "drawn against the real skyline" : "drawn against a flat horizon"}, same scale for both
        </span>
      </div>
      <div className="cal-readout-body">
        <BodyBlock name="Sun" body={timeline.sun} r={sun} series={cal.sun} index={index} cal={cal} period={period} timeline={timeline} span={span} onJump={onJump} />
        <BodyBlock name="Earth" body={timeline.earth} r={earth} series={cal.earth} index={index} cal={cal} period={period} timeline={timeline} span={span} onJump={onJump} />
      </div>
    </section>
  );
}
