"use client";

import { useCallback, useMemo, type ReactNode } from "react";

import type { Evidence, SiteTimeline } from "@/shared/api/client";
import { TimeControls } from "@/features/time/controls";
import { formatStamp, periodInfo } from "@/shared/lib/answers";
import { formatLatitude, formatLongitude } from "@/shared/lib/geo/selenographic";
import { clamp, DAY_MS } from "@/shared/lib/time/time";
import { useTime } from "@/shared/state/time";
import { EvidenceBadge } from "@/shared/ui/evidence";
import { Stat } from "@/shared/ui/stat";

import { azimuthRange, buildCalendar, nextStart, type Calendar, type Run } from "./calendar";
import { CalendarChart } from "./calendar-chart";
import { calendarFacts, CALC_EVIDENCE, type Tile } from "./insight";
import { CursorReadout } from "./readout";
import "./timeline.css";

const toneClass = (tone: Tile["tone"]) => (tone === "sun" ? "sun-text" : tone === "earth" ? "earth-text" : undefined);

function JumpChip({ label, run, onJump }: { label: string; run: Run | null; onJump: (ms: number) => void }) {
  if (!run) {
    return (
      <button type="button" className="btn small cal-jump" disabled>
        {label} <span className="dim">none left</span>
      </button>
    );
  }
  return (
    <button type="button" className="btn small cal-jump" onClick={() => onJump(run.startMs)}>
      {label} ▸ <span className="mono dim">{formatStamp(run.startMs)}</span>
    </button>
  );
}

/**
 * The Sun and Earth calendar: a plain headline, four answer tiles, a year strip of hours lit
 * per day above a day-by-hour grid for each body, jumps for the cursor, and the cursor read-out.
 * Everything is worked out from the hourly timeline the page already fetched.
 */
export function TimelinePanel({
  timeline,
  startMs,
  endMs,
  status,
}: {
  timeline: SiteTimeline | null;
  startMs: number;
  endMs: number;
  /** Shown where the calendar will be until the timeline arrives (a <LoadState>). */
  status?: ReactNode;
}) {
  const epochMs = useTime((s) => s.epochMs) ?? startMs;
  const setEpoch = useTime((s) => s.setEpoch);
  const setPlaying = useTime((s) => s.setPlaying);
  const cal = useMemo<Calendar | null>(() => (timeline ? buildCalendar(timeline) : null), [timeline]);
  const period = useMemo(() => (timeline ? periodInfo(timeline.start_utc, timeline.end_utc) : null), [timeline]);
  const facts = useMemo(() => (timeline && cal ? calendarFacts(timeline, cal) : null), [timeline, cal]);
  const azimuth = useMemo(() => (timeline && cal ? azimuthRange(timeline.earth.azimuth_deg, cal.cells) : null), [timeline, cal]);
  const jump = useCallback(
    (ms: number) => {
      setPlaying(false);
      setEpoch(clamp(ms, startMs, endMs));
    },
    [setEpoch, setPlaying, startMs, endMs],
  );

  const evidenceFor = (tile: Tile): Evidence | null =>
    !timeline ? null : tile.source === "sun" ? timeline.sun.evidence : tile.source === "earth" ? timeline.earth.evidence : CALC_EVIDENCE;

  const count = timeline?.sample_count ?? 0;
  const index = timeline && count ? clamp(Math.round((epochMs - startMs) / (timeline.step_s * 1000)), 0, count - 1) : 0;
  const site = timeline?.site;

  return (
    <section className="timeline cal-panel" aria-label="Sun and Earth calendar">
      <header className="cal-title">
        <h2 className="t-title">Sun &amp; Earth calendar</h2>
        {site ? (
          <span className="cal-site">
            <b>{site.name}</b>
            <span className="mono dim">
              {" "}
              · {formatLatitude(site.latitude_deg)} · {formatLongitude(site.longitude_deg)} · hours in UTC
            </span>
          </span>
        ) : null}
      </header>
      <TimeControls />

      {timeline && cal && facts && period ? (
        <>
          <p className="cal-headline t-title">
            {facts.headline.map((part, i) => (
              <span key={i} className={toneClass(part.tone)}>
                {part.text}
              </span>
            ))}{" "}
            <span className="cal-headline-tags">
              <span className="cal-tag">
                <span className="sun-text">Sun</span>
                <EvidenceBadge title="Sun: share above the skyline" evidence={timeline.sun.evidence} />
              </span>
              <span className="cal-tag">
                <span className="earth-text">Earth</span>
                <EvidenceBadge title="Earth: share in line of sight" evidence={timeline.earth.evidence} />
              </span>
            </span>
          </p>

          <div className="cal-tiles">
            {facts.tiles.map((tile) => (
              <div className={`cal-tile ${tile.id}`} key={tile.id}>
                <Stat
                  value={tile.value}
                  {...(tile.unit ? { unit: tile.unit } : {})}
                  label={<span className={toneClass(tile.tone)}>{tile.label}</span>}
                  tag={<EvidenceBadge title={tile.label} evidence={evidenceFor(tile)} value={`${tile.value} ${tile.unit}`.trim()} />}
                  hint={tile.hint.map((line) => (
                    <span key={line} className="cal-hint">
                      {line}
                    </span>
                  ))}
                />
                <div className="cal-bar" aria-hidden="true">
                  <span className="cal-track">
                    <i className={tile.id} style={{ width: `${Math.max(tile.share > 0 ? 1 : 0, tile.share * 100)}%` }} />
                  </span>
                  {tile.shareFlat !== undefined ? (
                    <span className="cal-track">
                      <i className="flat" style={{ width: `${Math.max(tile.shareFlat > 0 ? 1 : 0, tile.shareFlat * 100)}%` }} />
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          <CalendarChart
            cal={cal}
            period={period}
            sunEvidence={timeline.sun.evidence}
            earthEvidence={timeline.earth.evidence}
            flatDarkHours={timeline.sun.astronomical.longest_hidden_s / 3600}
            azimuthRange={azimuth}
            stepMs={timeline.step_s * 1000}
          />

          <div className="cal-jumps" role="group" aria-label="Move the cursor">
            <span className="cal-jumps-label">Jump to</span>
            <button type="button" className="btn small cal-jump" onClick={() => jump(epochMs - DAY_MS)}>
              −1 d
            </button>
            <button type="button" className="btn small cal-jump" onClick={() => jump(epochMs + DAY_MS)}>
              +1 d
            </button>
            <JumpChip label="Next Sun window" run={nextStart(cal.runs.sunLit, epochMs)} onJump={jump} />
            <JumpChip label="Next dark spell" run={nextStart(cal.runs.sunDark, epochMs)} onJump={jump} />
            <JumpChip label="Next Earth rise" run={nextStart(cal.runs.earthIn, epochMs)} onJump={jump} />
          </div>

          <CursorReadout timeline={timeline} cal={cal} index={index} period={period} onJump={jump} />

          <div className="cal-notes">
            <div className="cal-key-box">
              <b>How to read this.</b> One column is one day and one row is one UTC hour. Bright means above the terrain
              skyline; dark means hidden. A number is a length in days. An open arrow &#9656; means the stretch goes on past
              the edge of the window. A white outline marks the longest outage. Near the pole the bands are vertical,
              because a lunar day lasts about a month.
            </div>
            <p className="cal-honest">
              <b>Honest by design.</b> Earth in view is geometric line of sight only, not a radio link. The skyline is the
              terrain horizon from the 240&nbsp;m LOLA map; smaller features are not resolved. Coordinates are the centre of
              a map tile, not a landing point. &ldquo;Together&rdquo; and &ldquo;neither&rdquo; are arithmetic on the two
              series, not a separate result.
            </p>
          </div>
        </>
      ) : timeline ? (
        <p className="cal-placeholder dim">The calendar needs one Sun and Earth reading an hour; this timeline does not have them.</p>
      ) : (
        <div className="cal-placeholder">{status ?? <p className="dim">The calendar appears here when the numbers are ready.</p>}</div>
      )}
    </section>
  );
}
