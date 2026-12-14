"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { preload } from "react-dom";
import { useMemo, useState } from "react";

import { useSiteShares } from "@/features/sites/use-site-shares";
import { SiteSummary } from "@/features/timeline/summary";
import { TimelinePanel } from "@/features/timeline/timeline-panel";
import { errorReason, keys, type Evidence } from "@/shared/api/client";
import { useSelectedSite, useSun, useTimeline } from "@/shared/api/queries";
import { basisLine, overviewAnswer } from "@/shared/lib/answers";
import { bodyFixedToScene, formatLatitude, formatLongitude } from "@/shared/lib/geo/selenographic";
import { globeSunAt, type GlobeSunSeries } from "@/shared/lib/globe/sun";
import { useTime } from "@/shared/state/time";
import { useMissionUrl } from "@/shared/state/url";
import { AnswerStrip } from "@/shared/ui/answer-strip";
import { EvidenceBadge } from "@/shared/ui/evidence";
import { HudNote } from "@/shared/ui/hud-note";
import { Icon } from "@/shared/ui/icons";
import { LoadState } from "@/shared/ui/load-state";

import { GlobeViewToggle, type GlobeView } from "./globe-view-toggle";

const MoonGlobe = dynamic(() => import("@/viewport/moon-globe"), {
  ssr: false,
  loading: () => <div className="globe-loading">Loading the globe…</div>,
});
const PolarSiteMap = dynamic(() => import("@/viewport/polar-map"), {
  ssr: false,
  loading: () => <div className="globe-loading">Loading the map…</div>,
});

interface TextureManifest {
  file: string;
  credit: string;
  usage: string;
  assumptions: string[];
  source: { dataset_id: string; dataset_title: string; source_url: string; sha256: string };
}

/** Quiet links to the other pages, kept on the Overview. The answer above is the loudest thing. */
function NextPages() {
  const { href } = useMissionUrl();
  return (
    <>
      <Link className="btn" href={href("/illumination")}>
        Sky and horizon at this site
      </Link>
      <Link className="btn" href={href("/terrain")}>
        Terrain at this site
      </Link>
      <Link className="btn" href={href("/compare")}>
        Compare 3 demo sites
      </Link>
    </>
  );
}

/** The one Moon picture the globe draws. `build-web-texture` writes this file name. */
const MOON_TEXTURE = "/textures/moon/moon-color.jpg";

export function Overview() {
  // Start the 1.7 MB texture with the document, not after the canvas mounts, so the Moon is the
  // first thing drawn. It is called here, in the page that draws the globe, so the other four
  // pages never fetch it. `crossOrigin` matches the texture loader's, so the browser reuses it.
  preload(MOON_TEXTURE, { as: "image", fetchPriority: "high", crossOrigin: "anonymous" });
  const { window, setParams } = useMissionUrl();
  const { sites, siteId, site } = useSelectedSite();
  const timeline = useTimeline(siteId, window);
  const sun = useSun(window);
  const texture = useQuery({
    queryKey: ["texture-manifest"],
    queryFn: async () => {
      const response = await fetch("/textures/moon/manifest.json");
      if (!response.ok) return null;
      return (await response.json()) as TextureManifest;
    },
  });
  // The service's own sunlit share of 2027 for every site (the same cached reads as the site list).
  const stats = useSiteShares(sites.data?.sites);
  const sunlit = useMemo(() => new Map([...stats.shares].map(([id, v]) => [id, v.sunlit] as const)), [stats.shares]);
  const [view, setView] = useState<GlobeView>("3d");
  const epochMs = useTime((s) => s.epochMs);
  const answer = useMemo(() => (timeline.data ? overviewAnswer(timeline.data) : null), [timeline.data]);

  const sunSeries = useMemo((): GlobeSunSeries | null => {
    if (!sun.data) return null;
    return {
      directions: {
        epochsMs: sun.data.epochs_utc.map((t) => Date.parse(t)),
        directions: sun.data.direction_moon_me as unknown as Array<readonly [number, number, number]>,
        elevationDeg: [],
        azimuthDeg: [],
      },
      subsolarLatDeg: sun.data.subsolar_latitude_deg,
      subsolarLonDeg: sun.data.subsolar_longitude_deg,
    };
  }, [sun.data]);
  const sunNow = useMemo(
    () => (sunSeries && epochMs !== null ? globeSunAt(sunSeries, epochMs) : null),
    [sunSeries, epochMs],
  );
  const sunScene = useMemo(() => (sunNow ? bodyFixedToScene(sunNow.direction) : null), [sunNow]);

  const textureEvidence = useMemo((): Evidence | null => {
    const m = texture.data;
    if (!m) return null;
    return {
      kind: "derived_product",
      statement: `${m.source.dataset_title}. ${m.usage}`,
      sources: [
        {
          source_id: m.source.dataset_id,
          title: m.credit,
          url: m.source.source_url,
          sha256: m.source.sha256,
        },
      ],
      method: "Resampled to a web texture by lunaris-data build-web-texture.",
      assumptions: m.assumptions,
      limitations: ["The colour map is a picture of the surface, never an analysis input."],
    };
  }, [texture.data]);

  return (
    <>
      <AnswerStrip
        eyebrow={`Overview${site ? ` · ${site.name}` : ""}`}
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
              what={`${site?.name ?? "the site"}'s sunlight and Earth view`}
              wait="The first request for a site also builds its skyline, about 2 seconds."
            />
          )
        }
        intro="Pick a site, press Play, or open another page to go deeper."
        actions={<NextPages />}
      />
      <div className="top-row">
        <div className="globe">
          <div className="viz-fill">
            {view === "3d" ? (
              <MoonGlobe
                sites={sites.data?.sites ?? []}
                selectedId={siteId}
                onSelect={(id) => setParams({ site: id })}
                sunScene={sunScene}
                textureUrl={texture.data ? `/textures/moon/${texture.data.file}` : null}
                sunlit={sunlit}
                sunlitEvidence={stats.evidence.sunlit}
                sharesSettled={!stats.pending}
                tools={<GlobeViewToggle view={view} onChange={setView} />}
              />
            ) : (
              <PolarSiteMap
                sites={sites.data?.sites ?? []}
                selectedId={siteId}
                onSelect={(id) => setParams({ site: id })}
                sunBodyFixed={sunNow ? sunNow.direction : null}
                subsolarLonDeg={sunNow ? sunNow.subsolarLonDeg : null}
                sunlit={sunlit}
                sunlitEvidence={stats.evidence.sunlit}
                sharesSettled={!stats.pending}
                tools={<GlobeViewToggle view={view} onChange={setView} />}
              />
            )}
          </div>
          <div className="hud" data-globe-reserve="">
            {site ? (
              <div>
                <b>
                  <Icon name="site" /> {site.name}
                </b>{" "}
                <span className="mono dim">
                  {formatLatitude(site.latitude_deg)} · {formatLongitude(site.longitude_deg)}
                </span>
              </div>
            ) : null}
            <div>
              <b>Sun</b>{" "}
              {sunNow ? (
                <>
                  sub-solar point {formatLatitude(sunNow.subsolarLatDeg, 2)} ·{" "}
                  {formatLongitude(sunNow.subsolarLonDeg, 2)}{" "}
                  <EvidenceBadge title="Sun direction lighting the globe" evidence={sun.data?.evidence} />
                </>
              ) : sun.isError ? (
                <>
                  <span className="error">
                    Sun direction unavailable: {errorReason(sun.error)}. The globe is drawn without the
                    Sun.
                  </span>{" "}
                  <button type="button" className="btn small" onClick={() => void sun.refetch()}>
                    Retry
                  </button>
                </>
              ) : (
                "computing the SPICE Sun direction…"
              )}
            </div>
            <div>
              <b>Surface</b>{" "}
              {view === "2d" ? (
                <>flat map, no terrain drawn</>
              ) : texture.data ? (
                <>
                  NASA SVS colour map (visualization only){" "}
                  <EvidenceBadge title="Globe colour map" evidence={textureEvidence} />
                </>
              ) : (
                <>
                  procedural placeholder, not lunar data <span className="ev ev-placeholder">PLACEHOLDER</span>
                </>
              )}
            </div>
            <HudNote summary={view === "2d" ? "Flat map, scale true at the pole" : "Lit sphere, no terrain shadows"}>
              {view === "2d" ? (
                <>
                  <p>
                    South pole seen from above: 0°E is at the top and 90°E on the right. The rings are 80°, 85° and 89°S.
                    The dashed line is where the Sun is on the horizon of a smooth sphere. The gold Sun marker sits
                    toward the Sun, and its arrow shows which way the light travels. No terrain is drawn.
                  </p>
                  <p>Pin colour is each site&rsquo;s share of 2027 in sunlight, not the light now. Click a pin to pick a site; zoom to pull the crowded centre apart.</p>
                </>
              ) : (
                <>
                  <p>
                    Smooth sphere lit from the computed Sun direction: terrain shadows are not drawn, and the night side
                    is lifted for visibility. The rings are 80°, 85° and 89°S. The dashed line is where the Sun is on the
                    horizon of a smooth sphere. Sunlight numbers come from the timeline.
                  </p>
                  <p>Pin colour is each site&rsquo;s share of 2027 in sunlight, not the light now.</p>
                  <p>
                    Drag to rotate; Reset view returns to the pole. Hold Ctrl (⌘ on a Mac) and scroll to zoom, or pinch
                    with two fingers. Click a pin to pick a site.
                  </p>
                </>
              )}
            </HudNote>
          </div>
        </div>

        <div className="side">
          {timeline.data && sites.data ? (
            <SiteSummary timeline={timeline.data} coordinateEvidence={sites.data.coordinate_evidence} />
          ) : (
            <p className="dim pad">
              {site ? "The numbers for this site appear here when they are ready." : "Pick a site to see its sunlight and Earth view."}
            </p>
          )}
        </div>
      </div>

      <TimelinePanel
        timeline={timeline.data ?? null}
        startMs={window.startMs}
        endMs={window.endMs}
        status={
          siteId === null ? null : (
            <LoadState
              query={timeline}
              queryKey={keys.timeline(siteId, window)}
              what="the timeline"
              wait="The first request for a site also builds its skyline from the 240 m terrain map, about 2 seconds."
            />
          )
        }
      />
    </>
  );
}
