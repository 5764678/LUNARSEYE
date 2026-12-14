"use client";

import { useMemo } from "react";

import type { Evidence, SiteOut, SiteTimeline, TerrainScene } from "@/shared/api/client";
import { deg, NBSP } from "@/shared/lib/format";
import { globeSunAt, type GlobeSunSeries } from "@/shared/lib/globe/sun";
import type { Vec3 } from "@/shared/lib/geo/selenographic";
import { latLonToMap } from "@/shared/lib/terrain/polar";
import { clamp, formatUtc } from "@/shared/lib/time/time";
import { EvidenceBadge } from "@/shared/ui/evidence";

import type { Insight } from "./insight";
import { LIT, litAt, SHADOW, type MeshGrid } from "./lit";
import { bearingToMapDirection, insetView, mapLongitudeOf, placeSites, fullView, type PlacedSite } from "./map-geometry";
import { sunProfile, type SunProfile } from "./profile";
import { contourLevels } from "./relief";
import { ReliefKey } from "./relief-key";
import { buildContours, ReliefView, type SunLine } from "./relief-view";
import { SunProfileChart } from "./sun-profile";
import { useLitMask, useReliefRaster, useSettled } from "./use-relief";

import "./terrain.css";

const INSET_WIDTH_M = 60_000;
const PROFILE_MAX_M = 50_000;
const REFERENCE_RADIUS_KM = "1 737";

/** What the "in sunlight" share and the lit pins are, for the evidence drawer. */
export const LIT_EVIDENCE: Evidence = {
  kind: "calculation",
  statement:
    "The share of the ±125 km terrain mesh that the centre of the Sun can see at the shown time, and which site pins stand in light.",
  method:
    "From every mesh point a ray is followed toward the Sun in 3D over the 1 737.4 km reference sphere. A point is in sunlight if the ray stays above the mesh ground all the way. The Sun direction is the service's SPICE series for the shown time.",
  sources: [],
  assumptions: [
    "The Sun is one point at the centre of its disc (radius about 0.27°), so the thin edge where only part of the disc shows is not drawn.",
    "Ground beyond the ±125 km edge is not known. A ray that leaves the square counts as reaching the ground.",
  ],
  limitations: [
    "The mesh is 653 m apart (the 240 m LOLA map thinned for display). Ridges narrower than that are smoothed, which moves shadow edges and the share.",
    "For one site, the service's own horizon calculation (240 m terrain map, whole Sun disc) is the number to trust. The two can disagree.",
  ],
};

/** The cross-section toward the Sun, for the evidence drawer. */
export const PROFILE_EVIDENCE: Evidence = {
  kind: "calculation",
  statement: "The ground along the Sun's compass bearing from the site, and the Sun's straight ray over it.",
  method:
    "Ground heights are read from the 653 m terrain mesh along the great circle in the Sun's bearing, every 0.33 km. The ray starts at the mesh height at the site plus the eye height and rises at the Sun's elevation, over the curved reference sphere. Bearing, elevation and the skyline come from the service's timeline for the shown time.",
  sources: [],
  assumptions: ["The ray is straight (no refraction on the airless Moon). It follows the centre of the Sun's disc."],
  limitations: [
    "The mesh smooths ridges narrower than about 650 m, so a near ridge that sets the service's skyline can be missing from the drawing.",
    "The skyline line comes from the service (240 m terrain map), not from this mesh.",
  ],
};

const fmtM = (m: number) => Math.round(m).toLocaleString("en-US").replace(/,/g, " ");
const km1 = (m: number) => (m / 1000).toFixed(1);

export interface ReliefSectionProps {
  grid: MeshGrid;
  scene: TerrainScene;
  sites: readonly SiteOut[];
  siteId: string | null;
  site: SiteOut | null;
  onSelect: (id: string) => void;
  sunSeries: GlobeSunSeries | null;
  timeline: SiteTimeline | undefined;
  timelineFailed: boolean;
  windowStartMs: number;
  epochMs: number;
  playing: boolean;
  insight: Insight | null;
  onShowSpell: () => void;
}

/**
 * The flat relief map with the ground the Sun reaches, a zoom inset tied to it by a dashed frame,
 * a key, and the cross-section toward the Sun. Everything is worked out in the browser from the
 * terrain mesh and the Sun series the page already has, plus the site timeline: no extra request.
 */
export function ReliefSection({
  grid,
  scene,
  sites,
  siteId,
  site,
  onSelect,
  sunSeries,
  timeline,
  timelineFailed,
  windowStartMs,
  epochMs,
  playing,
  insight,
  onShowSpell,
}: ReliefSectionProps) {
  // The map follows the timeline, but not frame by frame: see `useSettled`.
  const shownMs = useSettled(epochMs, playing);
  const sunNow = useMemo(() => (sunSeries ? globeSunAt(sunSeries, shownMs) : null), [sunSeries, shownMs]);
  const sunMe = useMemo<Vec3 | null>(() => (sunNow ? [sunNow.direction[0], sunNow.direction[1], sunNow.direction[2]] : null), [sunNow]);
  const lit = useLitMask(grid, sunMe);
  const light = sunMe ? ([sunMe[1], sunMe[0]] as const) : null; // map x runs toward 90°E (MOON_ME y), map y toward 0°E (MOON_ME x)
  const range = useMemo(() => [scene.height_min_m, scene.height_max_m] as const, [scene.height_min_m, scene.height_max_m]);
  const raster = useReliefRaster(grid, range, lit, light);
  const contours = useMemo(
    () => buildContours(grid, contourLevels(scene.height_min_m, scene.height_max_m, 500), 1000),
    [grid, scene.height_min_m, scene.height_max_m],
  );
  const placed = useMemo(() => placeSites(sites, grid.halfExtentM), [sites, grid.halfExtentM]);
  const litFor = (p: PlacedSite): number | null => {
    const state = lit ? litAt(lit, grid, p.mapX, p.mapY) : null;
    return state === LIT || state === SHADOW ? state : null;
  };
  const inside = placed.filter((p) => p.inside);
  const outside = placed.filter((p) => !p.inside).sort((a, b) => a.site.name.localeCompare(b.site.name));
  const pins = lit
    ? { lit: inside.filter((p) => litFor(p) === LIT).length, shadow: inside.filter((p) => litFor(p) === SHADOW).length }
    : null;

  // The Sun at the site, from the service's timeline, at the instant the map shows.
  const index = timeline ? clamp(Math.round((shownMs - windowStartMs) / (timeline.step_s * 1000)), 0, timeline.sample_count - 1) : 0;
  const sun = timeline
    ? {
        azimuth: timeline.sun.azimuth_deg[index]!,
        elevation: timeline.sun.elevation_deg[index]!,
        radius: timeline.sun.angular_radius_deg[index]!,
        skyline: timeline.sun.terrain_horizon_elevation_deg?.[index] ?? null,
        visible: timeline.sun.terrain_visible_fraction?.[index] ?? null,
      }
    : null;
  const here = placed.find((p) => p.site.id === siteId) ?? null;
  const onMap = here !== null && here.inside;
  const sunAz = sun?.azimuth ?? null;
  const sunEl = sun?.elevation ?? null;
  const eyeHeightM = timeline?.observer.observer_height_m ?? 0;
  const sunLine = useMemo<SunLine | null>(() => {
    if (!site || sunAz === null || !onMap) return null;
    const [dx, dy] = bearingToMapDirection(site.longitude_deg, sunAz);
    return { from: latLonToMap(site.latitude_deg, site.longitude_deg), dx, dy };
  }, [site, sunAz, onMap]);
  const mapBearing = sunLine ? mapLongitudeOf(sunLine.dx, sunLine.dy) : null;

  const overview = useMemo(() => fullView(grid.halfExtentM), [grid.halfExtentM]);
  const inset = useMemo(
    () => (here && onMap ? insetView([here.mapX, here.mapY], INSET_WIDTH_M, grid.halfExtentM) : null),
    [here, onMap, grid.halfExtentM],
  );
  const zoom = (2 * grid.halfExtentM) / INSET_WIDTH_M;

  const profile = useMemo(
    () =>
      site && sunAz !== null && sunEl !== null && onMap
        ? sunProfile({
            grid,
            latDeg: site.latitude_deg,
            lonDeg: site.longitude_deg,
            bearingDeg: sunAz,
            sunElevationDeg: sunEl,
            observerHeightM: eyeHeightM,
            maxM: PROFILE_MAX_M,
          })
        : null,
    [grid, site, sunAz, sunEl, eyeHeightM, onMap],
  );

  const sharePct = lit?.share == null ? null : (lit.share * 100).toFixed(1);
  const gap = sun && sun.skyline !== null ? sun.skyline - sun.elevation : null;
  const inSpell = insight?.spell ? shownMs >= insight.spell.startMs && shownMs < insight.spell.endMs : false;

  return (
    <>
      <section className="card" aria-labelledby="relief-title">
        <div className="relief-head">
          <h2 id="relief-title">
            Where the Sun reaches the ground <EvidenceBadge title="Ground the Sun reaches" evidence={LIT_EVIDENCE} />
          </h2>
          {insight?.midMs ? (
            <button type="button" className="btn small" onClick={onShowSpell} disabled={inSpell && Math.abs(shownMs - insight.midMs) < 3_600_000}>
              Show the middle of the dark spell
            </button>
          ) : null}
        </div>
        <p className="relief-sub">
          Shown: <b>{formatUtc(shownMs, false)} UTC</b>
          {playing ? " (the map updates about once a second while the time plays)" : ""}
          {sun && site ? (
            <>
              {" · "}the Sun is <b>{deg(Math.abs(sun.elevation), 1)}</b> {sun.elevation < 0 ? "below" : "above"} the flat horizon at {site.name}
              {gap !== null ? (
                <>
                  , <b>{deg(Math.abs(gap), 1)}</b> {gap > 0 ? "below" : "above"} the skyline
                </>
              ) : null}
            </>
          ) : null}
          {sharePct !== null ? (
            <>
              {" · "}
              <b>{sharePct}
                {NBSP}%
              </b>{" "}
              of this ±{Math.round(grid.halfExtentM / 1000)}
              {NBSP}km square is in sunlight
            </>
          ) : null}
          .
        </p>

        <div className="relief-grid">
          <div className="relief-pane">
            <h3 className="relief-pane-title">
              Relief map <span className="dim">±{Math.round(grid.halfExtentM / 1000)}{NBSP}km around the south pole</span>
            </h3>
            <ReliefView
              raster={raster}
              grid={grid}
              view={overview}
              contours={contours}
              sites={placed}
              selectedId={siteId}
              litFor={litFor}
              onSelect={onSelect}
              sunLine={sunLine}
              frame={inset}
              frameLabel={`zoom ×${zoom.toFixed(1)}`}
              overview
              label={`Relief map of the south pole, ${Math.round((2 * grid.halfExtentM) / 1000)} km across. Brown is height; gold is ground the Sun reaches at the shown time.`}
            />
          </div>
          <div className="relief-pane">
            <h3 className="relief-pane-title">
              Zoom ×{zoom.toFixed(1)} <span className="dim">{INSET_WIDTH_M / 1000}{NBSP}km wide</span>
            </h3>
            {inset ? (
              <ReliefView
                raster={raster}
                grid={grid}
                view={inset}
                contours={contours}
                sites={placed}
                selectedId={siteId}
                litFor={litFor}
                onSelect={onSelect}
                sunLine={sunLine}
                tickEveryM={5_000}
                label={`Zoom on ${site?.name ?? "the site"}, ${INSET_WIDTH_M / 1000} km wide, with the line toward the Sun.`}
              />
            ) : (
              <p className="dim">
                {site && !onMap
                  ? `${site.name} lies outside the ±${Math.round(grid.halfExtentM / 1000)} km map, so there is nothing to zoom on.`
                  : "Choose a site to zoom on."}
              </p>
            )}
            {sunLine && sun && mapBearing !== null ? (
              <p className="relief-caption">
                <span className="sun-text">Gold line:</span> toward the Sun, compass bearing <b>{sun.azimuth.toFixed(1)}°</b> (that is{" "}
                <b>{mapBearing.toFixed(1)}°E</b> on this map), ticks every 5{NBSP}km. The dashed box on the big map is this view.
              </p>
            ) : site && timelineFailed ? (
              <p className="relief-caption">The Sun&apos;s direction at {site.name} did not load, so no line is drawn.</p>
            ) : site && onMap ? (
              <p className="relief-caption">Working out the Sun&apos;s direction at {site.name}…</p>
            ) : null}
          </div>
        </div>

        <ReliefKey
          hMin={scene.height_min_m}
          hMax={scene.height_max_m}
          meshEvidence={scene.evidence}
          litEvidence={LIT_EVIDENCE}
          litShare={lit?.share ?? null}
          pins={pins}
          hasSunLine={sunLine !== null}
        />

        {outside.length > 0 ? (
          <p className="relief-outside">
            <b>
              {outside.length} more of the {placed.length} sites lie outside this ±{Math.round(grid.halfExtentM / 1000)}
              {NBSP}km square
            </b>{" "}
            (distance from the pole): {outside.map((p) => `${p.site.name} ${Math.round(p.poleKm)}${NBSP}km`).join(" · ")}.
          </p>
        ) : null}
        <p className="relief-caption relief-howto">
          <b>How to read this</b> Brown is height: dark is low, light is high. Gold ground, with a gold edge, is reached by the Sun at the
          shown time; the rest is in shadow. Degrees E on the edge are map longitudes. A bearing from 0 to 360° is a compass direction
          seen from the site. Where names would overlap, a pin goes without one: hover over it, or select it, to see its name.
        </p>
      </section>

      <section className="card" aria-labelledby="profile-title">
        <div className="panel-head">
          <h2 id="profile-title">
            Cross-section toward the Sun <EvidenceBadge title="Cross-section toward the Sun" evidence={PROFILE_EVIDENCE} />
          </h2>
          {sun && site ? (
            <span className="mono dim">
              bearing {sun.azimuth.toFixed(1)}° · Sun {deg(sun.elevation)}
            </span>
          ) : null}
        </div>
        {profile && sun ? (
          <Section profile={profile} sun={sun} />
        ) : (
          <p className="dim">
            {!site
              ? "Choose a site."
              : !onMap
                ? `${site.name} lies outside the map, so no cross-section is drawn for it.`
                : timelineFailed
                  ? "The Sun's direction did not load, so no cross-section is drawn."
                  : "Working out the cross-section…"}
          </p>
        )}
      </section>
    </>
  );
}

interface SunNow {
  azimuth: number;
  elevation: number;
  radius: number;
  skyline: number | null;
  visible: number | null;
}

/** The chart and the words under it: what the ray meets, and where the service's skyline stands. */
function Section({ profile, sun }: { profile: SunProfile; sun: SunNow }) {
  const ladder = [
    { name: "Sun", value: sun.elevation },
    ...(profile.crestDeg !== null ? [{ name: "highest crest on this map", value: profile.crestDeg }] : []),
    ...(sun.skyline !== null ? [{ name: "skyline from the service", value: sun.skyline }] : []),
  ].sort((a, b) => a.value - b.value);
  const skylineDiffers = sun.skyline !== null && profile.crestDeg !== null && Math.abs(sun.skyline - profile.crestDeg) > 0.3;
  const verdict =
    sun.skyline === null
      ? null
      : sun.skyline - sun.elevation > sun.radius
        ? `The skyline is ${(sun.skyline - sun.elevation).toFixed(2)}° above the Sun's centre, which is more than the Sun's own radius (${sun.radius.toFixed(2)}°): the whole Sun is hidden.`
        : sun.skyline - sun.elevation < -sun.radius
          ? `The Sun's centre is ${(sun.elevation - sun.skyline).toFixed(2)}° above the skyline: the Sun is in view.`
          : `The skyline cuts through the Sun's disc: part of the Sun shows.`;
  return (
    <>
      <p className="profile-numbers">
        <span>
          Angles from the site, low to high:{" "}
          {ladder.map((item, i) => (
            <span key={item.name}>
              {i > 0 ? " < " : ""}
              {item.name} <b className="mono">{deg(item.value)}</b>
            </span>
          ))}
        </span>
      </p>
      {verdict ? <p className="profile-note">{verdict}</p> : null}
      <SunProfileChart profile={profile} sunElevationDeg={sun.elevation} sunRadiusDeg={sun.radius} skylineDeg={sun.skyline} />
      <p className="profile-legend">
        <span>
          <span className="key-line" aria-hidden="true" /> the Sun&apos;s centre
        </span>
        <span>
          <span className="key-band" aria-hidden="true" /> the Sun&apos;s disc
        </span>
        {sun.skyline !== null ? (
          <span>
            <span className="key-dash horizon" aria-hidden="true" /> the service&apos;s skyline
          </span>
        ) : null}
      </p>
      <ul className="profile-list">
        <li>
          <span className="profile-letter" aria-hidden="true">
            B
          </span>
          <span>
            {profile.blockedAtM !== null && profile.blockedGroundM !== null && profile.blockedClearanceM !== null ? (
              <>
                <b>The ray meets the ground</b> {km1(profile.blockedAtM)}
                {NBSP}km away, where the ground is {fmtM(profile.blockedGroundM)}
                {NBSP}m high and {Math.round(profile.blockedClearanceM)}
                {NBSP}m above the ray.
              </>
            ) : (
              <>
                <b>The ray does not meet the ground</b> within {Math.round(profile.endsAtM / 1000)}
                {NBSP}km on this map.
              </>
            )}
          </span>
        </li>
        {profile.crestDeg !== null && profile.crestAtM !== null && profile.crestGroundM !== null ? (
          <li>
            <span className="profile-letter" aria-hidden="true">
              C
            </span>
            <span>
              <b>Highest crest on this map</b> {km1(profile.crestAtM)}
              {NBSP}km away, {fmtM(profile.crestGroundM)}
              {NBSP}m high, seen at {deg(profile.crestDeg)} from the site.
            </span>
          </li>
        ) : null}
      </ul>
      <p className="profile-note">
        Ground from the 653{NBSP}m map (features smaller than that are smoothed away); the ray and angles are worked out here from the
        Sun&apos;s bearing and elevation at the site. Heights are above the {REFERENCE_RADIUS_KM}
        {NBSP}km reference sphere.
        {skylineDiffers
          ? ` The service's skyline (${deg(sun.skyline!)}) and the highest crest on this map (${deg(profile.crestDeg!)}) differ by more than 0.3°. The map's points are 653 m apart and the service's are 240 m, so a ridge that is narrow or very near can show in one and not the other.`
          : ""}
      </p>
    </>
  );
}
