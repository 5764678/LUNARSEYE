"use client";

import { useMemo, useState, type ReactNode } from "react";

import { signedDeg } from "@/features/illumination/sky-facts";
import { skylineStats } from "@/features/illumination/sky-model";
import { DotStrip, DotStripPlaceholder } from "@/features/summary/dot-strip";
import { bodyRows, cellText, shareDelta, type DumbbellRow } from "@/features/summary/dumbbell";
import { DumbbellHead, DumbbellRowView } from "@/features/summary/dumbbell-view";
import { HeroRow, RingGauge } from "@/features/summary/hero-gauge";
import { RANK_RULE, type MetricRank } from "@/features/summary/rank";
import { RankPill } from "@/features/summary/rank-pill";
import { earthFlags, litSplit, periodSamples, shares100, together, visibleFlags } from "@/features/summary/series";
import { SplitBar, type SplitPart } from "@/features/summary/split-bar";
import { rankEvidence, useRanking, type RankingState } from "@/features/summary/use-ranking";
import { terrainSentence, verdictPieces, type Piece } from "@/features/summary/verdict";
import { YearBarcode } from "@/features/summary/year-barcode";
import { resolveWindow } from "@/features/time/windows";
import type { Evidence, HorizonSummary, SiteTimeline } from "@/shared/api/client";
import { describeSeconds, longestHidden, periodInfo, type PeriodInfo } from "@/shared/lib/answers";
import { duration, NBSP, pct, withUnit } from "@/shared/lib/format";
import { formatLatitude, formatLongitude } from "@/shared/lib/geo/selenographic";
import { EvidenceBadge, EvidenceValue } from "@/shared/ui/evidence";

import "@/features/summary/summary.css";

const YEAR = resolveWindow("2027");
const PERCENT_TICKS = [
  { value: 0, label: "0%" },
  { value: 0.5, label: "50%" },
  { value: 1, label: "100%" },
];

/** The verdict: pieces of a sentence, the numbers in it opening their evidence. */
function Verdict({
  pieces,
  evidence,
}: {
  pieces: readonly Piece[];
  evidence: Record<"sun" | "earth" | "slope", Evidence | null>;
}) {
  return (
    <p className="sum-verdict">
      {pieces.map((piece, i) => {
        if (piece.source) {
          return (
            <EvidenceValue key={i} title="In the summary sentence" evidence={evidence[piece.source]} value={piece.text}>
              <b className="num">{piece.text}</b>
            </EvidenceValue>
          );
        }
        if (piece.tone) {
          return (
            <span key={i} className={piece.tone === "sun" ? "sun-text" : "earth-text"}>
              {piece.text}
            </span>
          );
        }
        return <span key={i}>{piece.text}</span>;
      })}
    </p>
  );
}

/** What a ring's white tick means: the Flat Moon's number. */
function FlatLine({ flat, period, evidence, title }: { flat: number | null; period: PeriodInfo; evidence: Evidence | null; title: string }) {
  if (flat === null) return <span>{period.of}. No skyline for this site: flat Moon only.</span>;
  return (
    <>
      <span>{period.of}</span>
      <span className="flat-key" aria-hidden="true" />
      <span>
        flat Moon{" "}
        <EvidenceValue title={`${title} (flat horizon)`} evidence={evidence} value={pct(flat)}>
          <b className="num">{pct(flat)}</b>
        </EvidenceValue>
      </span>
    </>
  );
}

/** The change from the Flat Moon to this site, from the unrounded numbers. */
function ChangeChip({ text }: { text: string | null }) {
  return text ? (
    <span className="chip-note" title="This site minus a flat Moon, from the unrounded numbers">
      {text}
    </span>
  ) : null;
}

/** The 27-site strip under a ring, or a same-size note while the other sites load. */
function ShareStrip({
  rank,
  state,
  total,
  names,
  siteId,
  tone,
  title,
}: {
  rank: MetricRank | null;
  state: RankingState;
  total: number;
  names: ReadonlyMap<string, string>;
  siteId: string;
  tone: "sun" | "earth";
  title: string;
}): ReactNode {
  if (state === "off") return null;
  if (!rank || rank.own === null) {
    return (
      <DotStripPlaceholder
        text={state === "failed" ? "The other sites did not load." : `Placing this site among the other ${Math.max(total - 1, 26)}…`}
      />
    );
  }
  const where = rank.place ? `${rank.place.rank} of ${rank.place.of}` : "unranked";
  return (
    <DotStrip
      items={rank.items}
      names={names}
      selectedId={siteId}
      median={rank.median}
      min={0}
      max={1}
      ticks={PERCENT_TICKS}
      tone={tone}
      format={pct}
      description={`${title} for the ${rank.items.length} catalogue sites, 0 to 100 percent. This site: ${pct(rank.own)}, ${where}. Median: ${rank.median === null ? "none" : pct(rank.median)}.`}
    />
  );
}

export function SiteSummary({ timeline, coordinateEvidence }: { timeline: SiteTimeline; coordinateEvidence: Evidence }) {
  const { site, horizon, sun, earth } = timeline;
  const period = useMemo(() => periodInfo(timeline.start_utc, timeline.end_utc), [timeline.start_utc, timeline.end_utc]);
  const startMs = Date.parse(timeline.start_utc);
  const endMs = Date.parse(timeline.end_utc);
  const periodS = (endMs - startMs) / 1000;
  const ranking = useRanking(site.id, timeline.start_utc === YEAR.startUtc && timeline.end_utc === YEAR.endUtc);

  // The hours, recounted from the two hourly series the response carries.
  const hours = useMemo(() => {
    const n = periodSamples(
      timeline.epochs_utc.map((t) => Date.parse(t)),
      endMs,
    );
    const sunFlags = visibleFlags(sun.terrain_visible_fraction ?? sun.astronomical_visible_fraction, n);
    const earthUp = earthFlags(earth.line_of_sight, earth.terrain_visible_fraction ?? earth.astronomical_visible_fraction, n);
    return { sunFlags, earthUp, both: together(sunFlags, earthUp) };
  }, [timeline.epochs_utc, endMs, sun, earth]);

  // With no skyline the panel shows the flat-Moon numbers alone and says so.
  const sunNow: HorizonSummary = sun.terrain ?? sun.astronomical;
  const earthNow: HorizonSummary = earth.terrain ?? earth.astronomical;
  const hasSkyline = sun.terrain !== null && earth.terrain !== null;
  const sunFlat = hasSkyline ? sun.astronomical.visible_time_fraction : null;
  const earthFlat = hasSkyline ? earth.astronomical.visible_time_fraction : null;
  const dark = useMemo(
    () => longestHidden(sunNow, timeline.start_utc, timeline.end_utc, period),
    [sunNow, timeline.start_utc, timeline.end_utc, period],
  );
  const outage = useMemo(
    () => longestHidden(earthNow, timeline.start_utc, timeline.end_utc, period),
    [earthNow, timeline.start_utc, timeline.end_utc, period],
  );

  const sunRank = ranking.rank("sunlit", "high");
  const earthRank = ranking.rank("earth", "high");
  const darkRank = ranking.rank("darkS", "low");
  const outageRank = ranking.rank("outageS", "low");
  const slopeRank = ranking.rank("slopeDeg", "low");

  const pieces = verdictPieces({
    period,
    sunShare: sunNow.visible_time_fraction,
    sunFlat,
    darkS: sunNow.longest_hidden_s,
    darkCut: sunNow.longest_hidden_censored,
    earthShare: earthNow.visible_time_fraction,
    sunPlace: sunRank?.place ?? null,
    earthPlace: earthRank?.place ?? null,
    slopePlace: slopeRank?.place ?? null,
    slopeDeg: slopeRank?.own ?? null,
  });

  const skyline = horizon.available && horizon.elevation_deg ? skylineStats(horizon.elevation_deg) : null;

  // Open on a wide screen (the panel scrolls); closed on a phone (the page does).
  const [open, setOpen] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 1101px)").matches);

  const sunRows = bodyRows("sun", { terrain: sun.terrain, flat: sun.astronomical }, periodS);
  const earthRows = bodyRows("earth", { terrain: earth.terrain, flat: earth.astronomical }, periodS);
  const rankFor = (row: DumbbellRow): ReactNode => {
    if (row.rankKey === null || row.best === null) return null;
    const r = { sunlit: sunRank, earth: earthRank, darkS: darkRank, outageS: outageRank }[row.rankKey];
    const span = row.kind === "span";
    return (
      <RankPill
        state={ranking.state}
        place={r?.place ?? null}
        title={row.label}
        suffix={span ? "shortest" : undefined}
        evidence={rankEvidence(row.label, span ? "1st = shortest" : "1st = highest", row.body === "sun" ? ranking.evidence.sunlit : ranking.evidence.earth)}
      />
    );
  };
  const cell = (row: DumbbellRow, side: "terrain" | "flat"): ReactNode => {
    const text = cellText(row, side);
    if (side === "terrain" && row.terrain === null) return <span className="dim">{text}</span>;
    return (
      <EvidenceValue
        title={`${row.label} (${side === "terrain" ? "terrain skyline" : "flat horizon"})`}
        evidence={(row.body === "sun" ? sun : earth).evidence}
        value={text}
      />
    );
  };

  const litParts = (s: HorizonSummary): SplitPart[] => {
    const l = litSplit(s.fully_visible_time_fraction, s.visible_time_fraction);
    const [full, partly, dim] = shares100([l.full, l.partly, l.dark]);
    return [
      { kind: "full", label: "fully lit", percent: full! },
      { kind: "partly", label: "partly lit", percent: partly! },
      { kind: "dark", label: "dark", percent: dim! },
    ];
  };
  const t = hours.both;
  const [both, sunOnly, earthOnly, neither] = shares100([t.both, t.sunOnly, t.earthOnly, t.neither]);
  const togetherParts: SplitPart[] = [
    { kind: "both", label: "both up", percent: both! },
    { kind: "sun", label: "Sun only", percent: sunOnly! },
    { kind: "earth", label: "Earth only", percent: earthOnly! },
    { kind: "none", label: "neither", percent: neither! },
  ];

  const stripFor = (rank: MetricRank | null, tone: "sun" | "earth", title: string) => (
    <ShareStrip rank={rank} state={ranking.state} total={ranking.total} names={ranking.names} siteId={site.id} tone={tone} title={title} />
  );

  return (
    <div className="summary" role="region" aria-label={`${site.name}: summary`} tabIndex={0}>
      <div className="summary-head">
        <h2>{site.name}</h2>
        <span className="mono dim">
          {formatLatitude(site.latitude_deg)} · {formatLongitude(site.longitude_deg)}{" "}
          <EvidenceBadge title={`${site.name}: coordinates`} evidence={site.origin === "catalog" ? coordinateEvidence : null} />
        </span>
      </div>
      <p className="summary-caption">
        {timeline.start_utc.slice(0, 10)} to {timeline.end_utc.slice(0, 10)} · every {timeline.step_s / 3600}
        {NBSP}h · {timeline.sample_count.toLocaleString("en-US")} samples. Run lengths are ±{NBSP}
        {duration(timeline.step_s)}.
        {timeline.terrain_horizon_available ? "" : ` Terrain horizon not available: ${horizon.unavailable_reason ?? "unknown reason"}`}
      </p>

      <Verdict pieces={pieces} evidence={{ sun: sun.evidence, earth: earth.evidence, slope: ranking.evidence.slope ?? null }} />
      {ranking.state === "off" ? (
        <p className="sum-note dim">Ranks compare all of 2027, so they are not shown for this shorter period.</p>
      ) : ranking.state === "failed" ? (
        <p className="sum-note dim">
          The other sites did not all load, so no rank is shown.{" "}
          <button type="button" className="btn small" onClick={() => void ranking.retry()}>
            Retry
          </button>
        </p>
      ) : null}

      <HeroRow
        tone="sun"
        title="Sunlit time"
        badge={<EvidenceBadge title="Sunlit time" evidence={sun.evidence} value={pct(sunNow.visible_time_fraction)} />}
        ring={
          <RingGauge
            tone="sun"
            fraction={sunNow.visible_time_fraction}
            flat={sunFlat}
            value={(sunNow.visible_time_fraction * 100).toFixed(1)}
            description={`Sunlit time ${pct(sunNow.visible_time_fraction)} ${period.of}${sunFlat === null ? "" : `; a flat Moon would give ${pct(sunFlat)}`}.`}
          />
        }
        chips={
          <>
            <RankPill state={ranking.state} place={sunRank?.place ?? null} title="Sunlit time" evidence={rankEvidence("sunlit time", "1st = most sunlight", ranking.evidence.sunlit)} />
            <ChangeChip text={sunFlat === null ? null : shareDelta(sunNow.visible_time_fraction, sunFlat)} />
          </>
        }
        flatLine={<FlatLine flat={sunFlat} period={period} evidence={sun.evidence} title="Sunlit time" />}
        strip={stripFor(sunRank, "sun", "Sunlit time")}
        note="Any hour with part of the Sun’s disc up counts as sunlit."
      />
      <HeroRow
        tone="earth"
        title="Earth in view"
        badge={<EvidenceBadge title="Earth in view" evidence={earth.evidence} value={pct(earthNow.visible_time_fraction)} />}
        ring={
          <RingGauge
            tone="earth"
            fraction={earthNow.visible_time_fraction}
            flat={earthFlat}
            value={(earthNow.visible_time_fraction * 100).toFixed(1)}
            description={`Earth in view ${pct(earthNow.visible_time_fraction)} ${period.of}${earthFlat === null ? "" : `; a flat Moon would give ${pct(earthFlat)}`}.`}
          />
        }
        chips={
          <>
            <RankPill state={ranking.state} place={earthRank?.place ?? null} title="Earth in view" evidence={rankEvidence("Earth in view", "1st = most Earth view", ranking.evidence.earth)} />
            <ChangeChip text={earthFlat === null ? null : shareDelta(earthNow.visible_time_fraction, earthFlat)} />
          </>
        }
        flatLine={<FlatLine flat={earthFlat} period={period} evidence={earth.evidence} title="Earth in view" />}
        strip={stripFor(earthRank, "earth", "Earth in view")}
        note="Geometric line of sight only, not a radio link."
      />
      {ranking.state === "off" ? null : (
        <p className="sum-note dim sum-keyline">
          Each dot is one of the 27 sites. The ringed dot is this site and the dashed line is the median. A white tick on a ring is a flat Moon.
        </p>
      )}

      <section className="bc" aria-label={`Every hour ${period.of}`}>
        <h3 className="sum-sub">
          Every hour {period.of} <EvidenceBadge title="Hour-by-hour bars" evidence={sun.evidence} />
        </h3>
        <div className="bc-row">
          <div className="bc-head">
            <span className="sun-text">Sun</span>
            <span className="dim">gold = above the skyline</span>
          </div>
          <YearBarcode
            flags={hours.sunFlags}
            startMs={startMs}
            endMs={endMs}
            tone="sun"
            spell={dark.spell}
            description={`The Sun hour by hour ${period.of}: above the skyline ${pct(sunNow.visible_time_fraction)} of the time.${dark.range ? ` Longest dark spell ${describeSeconds(dark.durationS)}, ${dark.range}.` : ""}`}
          />
          <p className="bc-cap">
            {sunNow.longest_hidden_s > 0 ? (
              <>
                Longest dark spell{" "}
                <EvidenceValue
                  title="Longest dark spell"
                  evidence={sun.evidence}
                  value={`${dark.censored ? "at least " : ""}${describeSeconds(dark.durationS)}`}
                >
                  <b className="num">
                    {dark.censored ? "at least " : ""}
                    {describeSeconds(dark.durationS)}
                  </b>
                </EvidenceValue>
                {dark.range ? <span className="dim"> · {dark.range}</span> : null}{" "}
                <RankPill state={ranking.state} place={darkRank?.place ?? null} title="Longest dark spell" suffix="shortest" evidence={rankEvidence("longest dark spell", "1st = shortest", ranking.evidence.sunlit)} />
              </>
            ) : (
              "The Sun is never fully hidden."
            )}
          </p>
        </div>
        <div className="bc-row">
          <div className="bc-head">
            <span className="earth-text">Earth</span>
            <span className="dim">blue = in view</span>
          </div>
          <YearBarcode
            flags={hours.earthUp}
            startMs={startMs}
            endMs={endMs}
            tone="earth"
            spell={outage.spell}
            withAxis
            description={`Earth hour by hour ${period.of}: in view ${pct(earthNow.visible_time_fraction)} of the time.${outage.range ? ` Longest gap without Earth ${describeSeconds(outage.durationS)}, ${outage.range}.` : ""}`}
          />
          <p className="bc-cap">
            {earthNow.longest_hidden_s > 0 ? (
              <>
                Longest gap without Earth{" "}
                <EvidenceValue
                  title="Longest gap without Earth"
                  evidence={earth.evidence}
                  value={`${outage.censored ? "at least " : ""}${describeSeconds(outage.durationS)}`}
                >
                  <b className="num">
                    {outage.censored ? "at least " : ""}
                    {describeSeconds(outage.durationS)}
                  </b>
                </EvidenceValue>
                {outage.range ? <span className="dim"> · {outage.range}</span> : null}{" "}
                <RankPill state={ranking.state} place={outageRank?.place ?? null} title="Longest gap without Earth" suffix="shortest" evidence={rankEvidence("longest gap without Earth", "1st = shortest", ranking.evidence.earth)} />
              </>
            ) : (
              "Earth is always in view."
            )}
          </p>
        </div>
      </section>

      <section className="together" aria-label="Sun and Earth together">
        <h3 className="sum-sub">
          Sun and Earth together <span className="dim">from the two hourly series</span>{" "}
          <EvidenceBadge title="Sun and Earth together" evidence={sun.evidence} />
        </h3>
        <SplitBar parts={togetherParts} />
      </section>

      <details className="sum-sect" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>
          <span>What the terrain changes</span>
          <span className="dim">Terrain against Flat Moon</span>
        </summary>
        <div className="sect-body">
          <dl className="defs">
              <div>
                <dt>
                  <svg width="12" height="12" aria-hidden="true">
                    <circle className="db-terrain-key" cx="6" cy="6" r="5" />
                  </svg>{" "}
                  Terrain
                </dt>
                <dd>
                  the real skyline seen from the site
                  {horizon.available && horizon.max_range_m ? ` (LOLA 240${NBSP}m terrain map, out to ${withUnit(horizon.max_range_m / 1000, "km")})` : ""}
                </dd>
              </div>
              <div>
                <dt>
                  <svg width="12" height="12" aria-hidden="true">
                    <circle className="db-flat-key" cx="6" cy="6" r="4.5" />
                  </svg>{" "}
                  Flat Moon
                </dt>
                <dd>a smooth Moon: the horizon sits at 0° in every direction</dd>
              </div>
          </dl>
          {hasSkyline ? (
            <p className="sum-reason">
              {terrainSentence({
                sunTerrain: sun.terrain!.visible_time_fraction,
                sunFlat: sun.astronomical.visible_time_fraction,
                belowLevelShare: skyline?.belowLevelShare ?? null,
                skylineMinDeg: horizon.min_elevation_deg,
                skylineMaxDeg: horizon.max_elevation_deg,
                surfaceHeightM: horizon.surface_height_m,
              })}
            </p>
          ) : null}

          <h3 className="sum-sub">
            <span className="sun-text">Sunlight</span> <EvidenceBadge title="Sunlight, terrain against flat horizon" evidence={sun.evidence} />
          </h3>
          {hasSkyline ? (
            <div className="lit-pair">
              <SplitBar title="Terrain" parts={litParts(sun.terrain!)} />
              <SplitBar title="Flat Moon" parts={litParts(sun.astronomical)} />
            </div>
          ) : null}
          <DumbbellHead />
          {sunRows.map((row) => (
            <DumbbellRowView key={row.id} row={row} rank={rankFor(row)} value={cell} />
          ))}

          <h3 className="sum-sub">
            <span className="earth-text">Earth line of sight</span>{" "}
            <EvidenceBadge title="Earth line of sight, terrain against flat horizon" evidence={earth.evidence} />
          </h3>
          <DumbbellHead />
          {earthRows.map((row) => (
            <DumbbellRowView key={row.id} row={row} rank={rankFor(row)} value={cell} />
          ))}
          <p className="sum-note dim">Geometric line of sight only. It does not imply a radio link.</p>

          <h3 className="sum-sub">
            Skyline and height <EvidenceBadge title="Terrain horizon" evidence={horizon.evidence} />
          </h3>
          <dl className="facts">
            <div>
              <dt>
                Skyline, lowest to highest
                <span className="row-note">
                  {horizon.available
                    ? `${horizon.azimuth_deg!.length} directions, ${withUnit(horizon.max_range_m! / 1000, "km")}; ${horizon.truncated_count} cut short`
                    : horizon.unavailable_reason}
                </span>
              </dt>
              <dd className="mono">
                {horizon.available ? (
                  <EvidenceValue title="Skyline, lowest to highest" evidence={horizon.evidence} value={`${signedDeg(horizon.min_elevation_deg!, 2)} … ${signedDeg(horizon.max_elevation_deg!, 2)}`} />
                ) : (
                  <span className="dim">not computed</span>
                )}
              </dd>
            </div>
            <div>
              <dt>
                Surface height at the site
                <span className="row-note">
                  {horizon.available
                    ? `above the 1737.4${NBSP}km sphere; eye ${withUnit(horizon.observer_height_m ?? "", "m")} above it`
                    : "site placed on the reference sphere"}
                </span>
              </dt>
              <dd className="mono">
                {horizon.available ? (
                  <EvidenceValue title="Surface height at the site" evidence={horizon.evidence} value={withUnit(horizon.surface_height_m!.toFixed(0), "m")} />
                ) : (
                  <span className="dim">not sampled</span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </details>

      <div className="sum-foot">
        <p>
          <b>How to read this.</b> {RANK_RULE}
        </p>
        <p>
          Earth in view is geometric line of sight only, not a radio link. Coordinates are terrain-map tile centres, not landing points. The skyline comes from a 240{NBSP}m terrain map.
        </p>
        <p className="sum-key">
          <span className="ev ev-calculation">CALC</span> computed here <span className="ev ev-derived_product">DERIVED</span> a published data product{" "}
          <span className="ev ev-assumption">ASSUMED</span> an adjustable input
        </p>
      </div>
    </div>
  );
}
