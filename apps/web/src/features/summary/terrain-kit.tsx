"use client";

import type { ReactNode } from "react";

import { RADIUS_DEFAULT_M } from "@/features/terrain/thresholds";
import type { Evidence, SiteTerrain } from "@/shared/api/client";
import { NBSP, quantity, tightenUnits, withUnit } from "@/shared/lib/format";
import { EvidenceBadge, EvidenceValue } from "@/shared/ui/evidence";
import { Stat } from "@/shared/ui/stat";

import { DotStrip, DotStripPlaceholder, type StripTick } from "./dot-strip";
import { beyondAxis, heightAxisM, othersBelow, risePer100m, slopeAxisMax } from "./kit";
import { RangeBar } from "./range-bar";
import { RankPill } from "./rank-pill";
import type { MetricRank } from "./rank";
import { rankEvidence, useRanking, type RankingState } from "./use-ranking";

import "./summary.css";

const SLOPE_AXIS_DEG = 10;
const ROUGHNESS_AXIS_M = 1;
const km = (m: number) => `${m < 0 ? "−" : m > 0 ? "+" : ""}${Math.abs(m / 1000)}${NBSP}km`;

/** One 27-site strip with its key line, or a same-size note while the other sites load. */
function KitStrip({
  rank,
  state,
  names,
  siteId,
  min,
  max,
  ticks,
  format,
  what,
}: {
  rank: MetricRank | null;
  state: RankingState;
  names: ReadonlyMap<string, string>;
  siteId: string;
  min: number;
  max: number;
  ticks: readonly StripTick[];
  format: (v: number) => string;
  what: string;
}): ReactNode {
  if (!rank || rank.own === null) {
    return <DotStripPlaceholder text={state === "failed" ? "The other sites did not load." : "Placing this site among the other 26…"} />;
  }
  const where = rank.place ? `${rank.place.rank} of ${rank.place.of}` : "unranked";
  return (
    <DotStrip
      items={rank.items}
      names={names}
      selectedId={siteId}
      median={rank.median}
      min={min}
      max={max}
      ticks={ticks}
      tone="ground"
      format={format}
      description={`${what} for the ${rank.items.length} catalogue sites. This site: ${format(rank.own)}, ${where}. Median: ${rank.median === null ? "none" : format(rank.median)}.`}
    />
  );
}

/**
 * The ground at a site in plain words: slope as rise per 100 m, the footprint's mean, 95th
 * percentile and max slope on one bar, bumpiness and height, and where this site falls among the
 * 27 on each (dot strips and ranks from the same comparison the site list reads). Replaces the
 * old table; every number it had is still here, each opening its evidence.
 *
 * Skipped on purpose: a map of the footprint's 16 cells. The 20 m terrain map is read by the
 * service, which sends only the totals above, so there are no cells to draw.
 */
export function TerrainKit({ data }: { data: SiteTerrain }) {
  const siteId = data.site.id;
  const ranking = useRanking(siteId, true);
  const e: Evidence = data.evidence;
  const fp = data.footprint;
  const slopeDeg = data.slope_at_site.slope_deg;
  const slopeRank = ranking.rank("slopeDeg", "low");
  const roughRank = ranking.rank("roughnessM", "low");
  const heightRank = ranking.rank("heightM", "high");
  const n = ranking.total;
  const others = Math.max(n - 1, 26);

  const slopeValues = slopeRank?.items.map((i) => i.value) ?? [];
  const roughValues = roughRank?.items.map((i) => i.value) ?? [];
  const heightValues = heightRank?.items.map((i) => i.value) ?? [];
  const heightAxis = heightAxisM(heightValues);
  const steeperBeyond = beyondAxis(slopeValues, SLOPE_AXIS_DEG);
  const roughBeyond = beyondAxis(roughValues, ROUGHNESS_AXIS_M);

  const meanDeg = fp.slope_mean_deg;
  const p95Deg = fp.slope_p95_deg;
  const maxDeg = fp.slope_max_deg;
  const slopeTicks =
    meanDeg !== null && p95Deg !== null && maxDeg !== null
      ? [
          { value: meanDeg, label: `mean ${meanDeg.toFixed(1)}°`, lane: "up" as const },
          { value: p95Deg, label: `95% ${p95Deg.toFixed(1)}°`, lane: "down" as const },
          { value: maxDeg, label: `max ${maxDeg.toFixed(1)}°`, lane: "up" as const },
        ]
      : null;

  const ev = (what: string, end: string, base: Evidence | null | undefined) => rankEvidence(what, end, base);
  const heightText = Math.round(data.height_m).toLocaleString("en-US");
  const ownHeight = heightRank?.own ?? null;

  return (
    <div className="kit">
      <div className="kit-cards">
        <section className="kit-card" aria-label="Slope at the site">
          <div className="kit-head">
            <h3>Slope at the site</h3>
            <span className="spacer" />
            <RankPill state={ranking.state} place={slopeRank?.place ?? null} title="Slope at the site" suffix="gentlest" evidence={ev("slope at the site", "1st = gentlest", ranking.evidence.slope)} />
          </div>
          {slopeDeg === null ? (
            <p className="dim">not computed</p>
          ) : (
            <Stat
              value={slopeDeg.toFixed(1)}
              unit="°"
              label={`= ${risePer100m(slopeDeg).toFixed(1)}${NBSP}m of rise per 100${NBSP}m`}
              tag={<EvidenceBadge title="Slope at the site" evidence={e} value={`${slopeDeg.toFixed(2)}°`} />}
              hint={`${slopeDeg.toFixed(2)}° exactly, over a ${withUnit(data.slope_at_site.baseline_m.toFixed(0), "m")} baseline`}
            />
          )}
          {slopeRank?.own != null ? (
            <p>
              Steeper than {othersBelow(slopeRank.own, slopeValues)} of the other {others} sites (median of all {n}:{" "}
              {slopeRank.median === null ? "none" : `${slopeRank.median.toFixed(1)}°`}).
            </p>
          ) : null}
          <KitStrip
            rank={slopeRank}
            state={ranking.state}
            names={ranking.names}
            siteId={siteId}
            min={0}
            max={SLOPE_AXIS_DEG}
            ticks={[
              { value: 0, label: "0°" },
              { value: 5, label: "5°" },
              { value: SLOPE_AXIS_DEG, label: "10°+" },
            ]}
            format={(v) => `${v.toFixed(1)}°`}
            what="Slope at the site"
          />
          {steeperBeyond > 0 ? <p className="kit-note">{steeperBeyond} sites are steeper than {SLOPE_AXIS_DEG}° (hollow dots on the end).</p> : null}
          {slopeTicks ? (
            <>
              <RangeBar
                axisMax={slopeAxisMax(maxDeg ?? 0)}
                axisUnit="°"
                ticks={slopeTicks}
                description={`Slope inside the ${fp.radius_m} metre ring: mean ${meanDeg?.toFixed(1)} degrees, 95th percentile ${p95Deg?.toFixed(1)}, max ${maxDeg?.toFixed(1)}.`}
              />
              <p className="kit-note">
                Inside the {withUnit(fp.radius_m, "m")} ring ({fp.cell_count} cells of {withUnit(data.dem.resolution_m, "m")}), 95{NBSP}% of the ground is no steeper than{" "}
                <EvidenceValue title="Footprint slope, 95th percentile" evidence={e} value={`${p95Deg!.toFixed(2)}°`} />.
              </p>
            </>
          ) : null}
        </section>

        <section className="kit-card" aria-label="Bumpiness">
          <div className="kit-head">
            <h3>Bumpiness</h3>
            <span className="spacer" />
            <RankPill state={ranking.state} place={roughRank?.place ?? null} title="Bumpiness" suffix="smoothest" evidence={ev("bumpiness", "1st = smoothest", ranking.evidence.roughness)} />
          </div>
          {fp.roughness_rms_m === null ? (
            <p className="dim">not computed</p>
          ) : (
            <Stat
              value={fp.roughness_rms_m.toFixed(2)}
              unit="m"
              label="after removing the tilt"
              tag={<EvidenceBadge title="Bumpiness (RMS)" evidence={e} value={quantity(fp.roughness_rms_m, 2, "m") ?? undefined} />}
              hint={`RMS over a ${withUnit(fp.roughness_baseline_m.toFixed(0), "m")} circle`}
            />
          )}
          {roughRank?.own != null ? (
            <p>
              Bumpier than {othersBelow(roughRank.own, roughValues)} of the other {others} sites.
            </p>
          ) : null}
          <KitStrip
            rank={roughRank}
            state={ranking.state}
            names={ranking.names}
            siteId={siteId}
            min={0}
            max={ROUGHNESS_AXIS_M}
            ticks={[
              { value: 0, label: "0" },
              { value: 0.5, label: "0.5 m" },
              { value: ROUGHNESS_AXIS_M, label: "1.0 m+" },
            ]}
            format={(v) => `${v.toFixed(2)}${NBSP}m`}
            what="Bumpiness"
          />
          {roughBeyond > 0 ? <p className="kit-note">{roughBeyond} sites are bumpier than {ROUGHNESS_AXIS_M} m (hollow dots on the end).</p> : null}
        </section>

        <section className="kit-card" aria-label="Height">
          <div className="kit-head">
            <h3>Height</h3>
            <span className="spacer" />
            <RankPill state={ranking.state} place={heightRank?.place ?? null} title="Height" suffix="highest" evidence={ev("height above the reference sphere", "1st = highest", ranking.evidence.height)} />
          </div>
          <Stat
            value={heightText}
            unit="m"
            label="above the reference sphere"
            tag={<EvidenceBadge title="Height at the site" evidence={e} value={withUnit(heightText, "m")} />}
            hint={`1737.4${NBSP}km sphere, ${withUnit(data.dem.resolution_m, "m")} terrain map, bilinear`}
          />
          {heightRank?.own != null ? (
            <p>
              Higher than {othersBelow(heightRank.own, heightValues)} of the other {others} sites.
            </p>
          ) : null}
          <KitStrip
            rank={heightRank}
            state={ranking.state}
            names={ranking.names}
            siteId={siteId}
            min={-heightAxis}
            max={heightAxis}
            ticks={[
              { value: -heightAxis, label: km(-heightAxis) },
              { value: 0, label: "0" },
              { value: heightAxis, label: km(heightAxis) },
            ]}
            format={(v) => withUnit(Math.round(v).toLocaleString("en-US"), "m")}
            what="Height above the reference sphere"
          />
          {ownHeight !== null ? (
            <p className="kit-note">
              The strip and rank use the 240{NBSP}m terrain map ({withUnit(Math.round(ownHeight).toLocaleString("en-US"), "m")} here); the number above is from the 20{NBSP}m map.
            </p>
          ) : null}
        </section>
      </div>

      <p className="kit-note">
        Each dot is one of the {n || 27} catalogue sites; the white-ringed dot is this site and the dashed line is the median. The strips and ranks use the default{" "}
        {withUnit(RADIUS_DEFAULT_M, "m")} footprint
        {fp.radius_m === RADIUS_DEFAULT_M ? "." : `, not the ${withUnit(fp.radius_m, "m")} one set below.`}
      </p>

      <dl className="facts">
        <div>
          <dt>
            Footprint height range
            <span className="row-note">
              {fp.cell_count} cells, {fp.missing_cell_count} missing
            </span>
          </dt>
          <dd className="mono">
            <EvidenceValue title="Footprint height range" evidence={e} value={`${fp.height_min_m.toFixed(1)} … ${withUnit(fp.height_max_m.toFixed(1), "m")}`} />
          </dd>
        </div>
      </dl>
      <p className="kit-note">
        DEM window: {tightenUnits(data.dem.title)}, {withUnit(data.dem.resolution_m, "m")}, {data.dem.window_col_row_width_height[2]}×{data.dem.window_col_row_width_height[3]} px,{" "}
        {data.dem.served_from_cache ? "served from the local window cache" : `${(data.dem.bytes_requested / 1e6).toFixed(1)} MB requested over HTTP ranges`}. ETag {data.dem.etag ?? "none"}.
        Coordinates are terrain-map tile centres, not landing points.
      </p>
    </div>
  );
}
