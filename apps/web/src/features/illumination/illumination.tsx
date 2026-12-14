"use client";

import { useMemo } from "react";

import { keys, type BodySeries, type Evidence, type HorizonSummary, type SiteTimeline } from "@/shared/api/client";
import { TimeControls } from "@/features/time/controls";
import { useSelectedSite, useTimeline } from "@/shared/api/queries";
import {
  basisLine,
  dayHour,
  formatEdgeStamp,
  hiddenSpells,
  illuminationAnswer,
  longestSpell,
  periodInfo,
  visibleSpells,
  type PeriodInfo,
  type Spell,
} from "@/shared/lib/answers";
import { bound, duration, pct, withUnit } from "@/shared/lib/format";
import { formatLatitude, formatLongitude } from "@/shared/lib/geo/selenographic";
import { clamp, formatUtc } from "@/shared/lib/time/time";
import { useTime } from "@/shared/state/time";
import { useMissionUrl } from "@/shared/state/url";
import { AnswerStrip } from "@/shared/ui/answer-strip";
import { EvidenceBadge, EvidenceValue } from "@/shared/ui/evidence";
import { Icon } from "@/shared/ui/icons";
import { LoadState } from "@/shared/ui/load-state";

import { SkyChart } from "./sky-chart";
import "./spans.css";

const MAX_WINDOWS_SHOWN = 40;

interface Row {
  label: string;
  value: (s: HorizonSummary) => string;
}

function rows(names: { visible: string; hidden: string; any: string }): Row[] {
  return [
    { label: "Mean visible disc", value: (s) => (s.any_truncated ? bound("≤", pct(s.mean_visible_disk_fraction)) : pct(s.mean_visible_disk_fraction)) },
    { label: names.any, value: (s) => (s.any_truncated ? bound("≤", pct(s.visible_time_fraction)) : pct(s.visible_time_fraction)) },
    { label: "Time with the whole disc visible", value: (s) => pct(s.fully_visible_time_fraction) },
    { label: names.visible, value: (s) => duration(s.longest_visible_s, s.longest_visible_censored) },
    { label: names.hidden, value: (s) => duration(s.longest_hidden_s, s.longest_hidden_censored) },
  ];
}

function SummaryTable({ title, body, list }: { title: string; body: BodySeries; list: Row[] }) {
  return (
    <div className="card">
      <h2>
        {title} <EvidenceBadge title={title} evidence={body.evidence} />
      </h2>
      <table className="data">
        <thead>
          <tr>
            <th scope="col">Measure</th>
            <th scope="col" className="num">
              Terrain horizon
            </th>
            <th scope="col" className="num">
              No hills (0°)
            </th>
          </tr>
        </thead>
        <tbody>
          {list.map((row) => {
            const terrain = body.terrain ? row.value(body.terrain) : null;
            return (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td className="num">
                  {terrain === null ? (
                    <span className="dim">not computed</span>
                  ) : (
                    <EvidenceValue
                      title={`${title}: ${row.label} (terrain horizon)`}
                      evidence={body.evidence}
                      value={terrain}
                    />
                  )}
                </td>
                <td className="num">
                  <EvidenceValue
                    title={`${title}: ${row.label} (astronomical horizon)`}
                    evidence={body.evidence}
                    value={row.value(body.astronomical)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** One row per stretch: when it starts, when it ends, how long. Times are UTC; a stretch cut
 *  off at the edge of the period names the edge and its length is a lower bound (≥). */
function SpanTable({
  title,
  spans,
  period,
  evidence,
  summaryText,
  note,
  markLongest = false,
}: {
  title: string;
  spans: Spell[];
  period: PeriodInfo;
  evidence: Evidence;
  summaryText: string;
  note?: string;
  markLongest?: boolean;
}) {
  const shown = spans.slice(0, MAX_WINDOWS_SHOWN);
  const longest = markLongest ? longestSpell(spans) : null;
  return (
    <div className="card">
      <div className="panel-head">
        <h2>
          {title} <EvidenceBadge title={title} evidence={evidence} />
        </h2>
        <span className="dim small">{summaryText}</span>
      </div>
      {spans.length === 0 ? (
        <p className="dim">None in this period.</p>
      ) : (
        <div className="table-scroll">
          <table className="data mono">
            <thead>
              <tr>
                <th scope="col">Starts (UTC)</th>
                <th scope="col">Ends (UTC)</th>
                <th scope="col" className="num">
                  Lasts
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((w) => (
                <tr key={w.startMs} className={w === longest ? "longest-row" : undefined}>
                  <td>
                    {formatEdgeStamp(w.startMs, w.cutAtStart, "start", period)}
                    {w === longest ? <span className="tag longest-tag">longest</span> : null}
                  </td>
                  <td>{formatEdgeStamp(w.endMs, w.cutAtEnd, "end", period)}</td>
                  <td className="num">
                    {w.cutAtStart || w.cutAtEnd ? `≥\u00A0` : ""}
                    {dayHour(w.durationS / 3600)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {spans.length > shown.length ? (
        <p className="dim small">
          Showing the first {shown.length} of {spans.length}. Shorten the period to see the rest.
        </p>
      ) : null}
      {note ? <p className="dim small">{note}</p> : null}
    </div>
  );
}

const CUT_NOTE =
  "“≥” marks a stretch that touches the edge of the period: it started before it or goes on after it, so its length is a lower bound.";

function WindowTable({ title, body, evidence, period, timeline }: { title: string; body: BodySeries; evidence: Evidence; period: PeriodInfo; timeline: SiteTimeline }) {
  const summary = body.terrain ?? body.astronomical;
  const spans = useMemo(
    () => visibleSpells(summary.visible_windows, timeline.start_utc, timeline.end_utc),
    [summary, timeline.start_utc, timeline.end_utc],
  );
  return (
    <SpanTable
      title={title}
      spans={spans}
      period={period}
      evidence={evidence}
      summaryText={`${spans.length} windows · ${summary.horizon} horizon · edges ± ${duration(summary.resolution_s)}`}
      note={CUT_NOTE}
    />
  );
}

/** The gaps between the windows: when the Sun is out of sight (dark spells) or Earth is (outages). */
function GapTable({ title, body, evidence, period, timeline, what }: { title: string; body: BodySeries; evidence: Evidence; period: PeriodInfo; timeline: SiteTimeline; what: string }) {
  const summary = body.terrain ?? body.astronomical;
  const spans = useMemo(
    () => hiddenSpells(summary.visible_windows, timeline.start_utc, timeline.end_utc),
    [summary, timeline.start_utc, timeline.end_utc],
  );
  const longest = longestSpell(spans);
  return (
    <SpanTable
      title={title}
      spans={spans}
      period={period}
      evidence={evidence}
      markLongest
      summaryText={`${spans.length} ${spans.length === 1 ? "spell" : "spells"}${longest ? ` · longest ${dayHour(longest.durationS / 3600)}` : ""}`}
      note={`Found from the gaps between the windows beside it: the time ${what}. ${CUT_NOTE}`}
    />
  );
}

function Loaded({ timeline }: { timeline: SiteTimeline }) {
  const { window } = useMissionUrl();
  const epochMs = useTime((s) => s.epochMs) ?? window.startMs;
  const index = clamp(
    Math.round((epochMs - window.startMs) / (timeline.step_s * 1000)),
    0,
    timeline.sample_count - 1,
  );
  const { horizon, sun, earth } = timeline;
  const period = periodInfo(timeline.start_utc, timeline.end_utc);
  return (
    <>
      <div className="card">
        <div className="panel-head">
          <h2>
            Sky from the site{" "}
            <EvidenceBadge title="Terrain skyline" evidence={horizon.evidence} />
          </h2>
          <span className="dim small">
            dots: positions at {formatUtc(Date.parse(timeline.epochs_utc[index]!), false)} UTC
          </span>
        </div>
        {horizon.available ? (
          <>
            <SkyChart horizon={horizon} sun={sun} earth={earth} index={index} />
            <ul className="legend">
              <li>
                <span className="swatch swatch-horizon" />
                Terrain skyline (LOLA 240&nbsp;m, {horizon.azimuth_deg!.length} azimuths,{" "}
                {withUnit(horizon.max_range_m! / 1000, "km")})
              </li>
              <li>
                <span className="swatch swatch-sun" />
                Sun, bar = disc height{" "}
                <EvidenceBadge title="Sun azimuth and elevation" evidence={sun.geometry_evidence} />
              </li>
              <li>
                <span className="swatch swatch-earth" />
                Earth, bar = disc height{" "}
                <EvidenceBadge title="Earth azimuth and elevation" evidence={earth.geometry_evidence} />
              </li>
              <li>
                {horizon.truncated_count ? (
                  <>
                    <Icon name="lower-bound" size={12} className="caution-text" />
                    {horizon.truncated_count} azimuths where the ray left DEM coverage: the skyline there is a
                    lower bound
                  </>
                ) : (
                  "No truncated azimuths: every ray stayed inside DEM coverage"
                )}
              </li>
            </ul>
            <p className="dim small">
              Azimuth runs clockwise from local north. The two axes have different scales, so a
              disc appears as a bar. Where a bar dips under the skyline, that part of the disc
              is hidden by terrain.
            </p>
          </>
        ) : (
          <p className="dim">
            N/C · terrain skyline not computed: {horizon.unavailable_reason}. The tables below
            report the astronomical horizon only.
          </p>
        )}
        <TimeControls />
      </div>

      <div className="cols">
        <SummaryTable
          title="Sunlight"
          body={sun}
          list={rows({ any: "Time with direct sunlight", visible: "Longest sunlit run", hidden: "Longest darkness" })}
        />
        <SummaryTable
          title="Earth line of sight"
          body={earth}
          list={rows({ any: "Time with Earth in view", visible: "Longest Earth pass", hidden: "Longest Earth outage" })}
        />
      </div>
      <p className="dim small">
        Period {timeline.start_utc.slice(0, 10)} → {timeline.end_utc.slice(0, 10)}, every{" "}
        {withUnit(timeline.step_s / 3600, "h")} ({timeline.sample_count} samples). Published illumination
        values use other periods and DEMs, so they are not directly comparable. Earth
        visibility is geometric line of sight only and does not imply a radio link.
      </p>

      <div className="cols">
        <div>
          <WindowTable title="Sunlit windows" body={sun} evidence={sun.evidence} period={period} timeline={timeline} />
          <GapTable
            title="Dark spells"
            body={sun}
            evidence={sun.evidence}
            period={period}
            timeline={timeline}
            what="the whole Sun is below the skyline"
          />
        </div>
        <div>
          <WindowTable title="Earth-visible windows" body={earth} evidence={earth.evidence} period={period} timeline={timeline} />
          <GapTable
            title="Earth outages"
            body={earth}
            evidence={earth.evidence}
            period={period}
            timeline={timeline}
            what="Earth is out of view"
          />
        </div>
      </div>
    </>
  );
}

export function Illumination() {
  const { window } = useMissionUrl();
  const { sites, siteId, site } = useSelectedSite();
  const timeline = useTimeline(siteId, window);
  const answer = useMemo(() => (timeline.data ? illuminationAnswer(timeline.data) : null), [timeline.data]);
  return (
    <>
      <AnswerStrip
        eyebrow={`Illumination & Earth${site ? ` · ${site.name}` : ""}`}
        meta={
          site ? (
            <>
              <span className="mono">
                {formatLatitude(site.latitude_deg)} · {formatLongitude(site.longitude_deg)}
              </span>
              {timeline.data
                ? ` · ${basisLine(timeline.data, timeline.data.horizon.available, timeline.data.horizon.observer_height_m ?? null)}`
                : null}
            </>
          ) : null
        }
        answer={answer}
        evidence={{ sun: timeline.data?.sun.evidence, earth: timeline.data?.earth.evidence }}
        status={
          siteId === null ? (
            sites.isError ? (
              <LoadState query={sites} queryKey={keys.sites} what="the list of sites" />
            ) : (
              <p className="dim">Loading the list of sites…</p>
            )
          ) : (
            <LoadState
              query={timeline}
              queryKey={keys.timeline(siteId, window)}
              what={`${site?.name ?? "the site"}'s sky and timelines`}
              wait="The first request for a site also builds its skyline, about 2 seconds."
            />
          )
        }
      />
      <div className="page">{timeline.data ? <Loaded timeline={timeline.data} /> : null}</div>
    </>
  );
}
