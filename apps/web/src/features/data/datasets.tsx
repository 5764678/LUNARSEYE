"use client";

import { useMemo } from "react";

import { keys, type Evidence } from "@/shared/api/client";
import { useDatasets, useSelectedSite, useTimeline } from "@/shared/api/queries";
import { dataAnswer, periodInfo } from "@/shared/lib/answers";
import { NBSP } from "@/shared/lib/format";
import { useMissionUrl } from "@/shared/state/url";
import { AnswerStrip } from "@/shared/ui/answer-strip";
import { EvidenceValue } from "@/shared/ui/evidence";
import { LoadState } from "@/shared/ui/load-state";

import { CoverageMap } from "./coverage-map";
import "./data.css";
import { FileList } from "./files";
import { EvidenceLadder } from "./ladder";
import { catalogueFacts } from "./lineage";
import { Lineage, type LineageEvidence } from "./lineage-diagram";
import { evidenceTally, followNumber, mapRings, mapSites, sourceFacts, type FollowNumber } from "./provenance";
import { VerifyStrip } from "./verify";

/** The counts in the answer are taken from the registry shown below, so they are a calculation. */
const COUNT_EVIDENCE: Evidence = {
  kind: "calculation",
  statement: "Counts of the datasets, files and SHA-256 hashes listed on this page.",
  method: "Counted from the dataset registry the service returns. No other source is used.",
  sources: [],
  assumptions: [],
  limitations: [
    "A hash proves a stored file is unchanged since it was acquired. It does not prove the source data is correct.",
  ],
};

const count = (n: number) => n.toLocaleString("en-US");

/** The worked example: the sunlit share of the year, counted back to the hourly readings. */
function FollowLine({ follow, period, sunEvidence }: { follow: FollowNumber; period: string; sunEvidence: Evidence }) {
  const share = `${(follow.share * 100).toFixed(1)}${NBSP}%`;
  return (
    <p className="follow-line">
      <span className="follow-chip">Follow one number</span>
      Sunlit{" "}
      <EvidenceValue title="Sunlit share" evidence={sunEvidence} value={share}>
        <b className="num sun-text">{share}</b>
      </EvidenceValue>{" "}
      {period} at {follow.siteName} ={" "}
      <EvidenceValue
        title="Hours with any Sun above the skyline"
        evidence={sunEvidence}
        value={`${count(follow.lit)} of ${count(follow.readings)}`}
      >
        <b className="num sun-text">{count(follow.lit)}</b>
      </EvidenceValue>{" "}
      of {count(follow.readings)} {follow.unit} with any Sun above the {follow.skyline ? "skyline" : "flat horizon"}.{" "}
      <span className="dim">
        {follow.countAgrees
          ? "Counted from the hourly readings; the service's own figure agrees. "
          : "The service's own figure is shown; the hourly count did not match it. "}
        It needs two inputs: the <b>horizon mask</b> (from the LOLA heights) and the <b>Sun direction</b> (from SPICE).
      </span>
    </p>
  );
}

/** Where every number comes from: raw NASA files, what LUNARSEYE makes, the pages that show it. */
export function Datasets() {
  const registry = useDatasets();
  const { sites, siteId } = useSelectedSite();
  const { window } = useMissionUrl();
  const timeline = useTimeline(siteId, window);

  const datasets = registry.data?.datasets;
  const facts = useMemo(() => (datasets ?? []).map(sourceFacts), [datasets]);
  const answer = useMemo(() => (datasets ? dataAnswer(datasets) : null), [datasets]);
  const follow = useMemo(() => (timeline.data ? followNumber(timeline.data) : null), [timeline.data]);
  const catalogue = useMemo(() => (sites.data ? catalogueFacts(sites.data) : null), [sites.data]);
  const tally = useMemo(
    () => evidenceTally({ datasets, sites: sites.data, timeline: timeline.data }),
    [datasets, sites.data, timeline.data],
  );
  const rings = useMemo(() => mapRings(facts), [facts]);
  const points = useMemo(() => mapSites(sites.data?.sites ?? []), [sites.data]);

  const t = timeline.data;
  const lineEvidence: LineageEvidence = {
    horizon: t?.horizon.evidence,
    sunDirection: t?.sun.geometry_evidence,
    sunVisibility: t?.sun.evidence,
    positions: sites.data?.coordinate_evidence,
    sun: t?.sun.evidence,
    earth: t?.earth.evidence,
  };

  return (
    <div className="page data-page">
      <AnswerStrip
        eyebrow="Data sources"
        meta="Where each number comes from, and how far to trust it."
        answer={answer}
        evidence={{ registry: COUNT_EVIDENCE }}
        status={<LoadState query={registry} queryKey={keys.datasets} what="the list of datasets" />}
      />

      {datasets ? (
        <>
          <section className="card lineage-card" aria-labelledby="lineage-title">
            <h2 id="lineage-title">From raw data to the numbers you see</h2>
            {follow && t ? (
              <FollowLine follow={follow} period={periodInfo(t.start_utc, t.end_utc).of} sunEvidence={t.sun.evidence} />
            ) : siteId !== null ? (
              <div className="follow-line">
                <LoadState
                  query={timeline}
                  queryKey={keys.timeline(siteId, window)}
                  what="the Sun and Earth readings for the worked example"
                  wait="The diagram is ready; only the worked example waits for this."
                />
              </div>
            ) : null}
            <p className="how-to">
              <b>How to read this</b> Left to right: NASA files, what LUNARSEYE makes from them, and the pages that show it. A
              label on a line says what was done. The tag says how far to trust it. The gold line is the path of the number
              above.
            </p>
            <Lineage sources={facts} catalogue={catalogue} follow={follow} evidence={lineEvidence} />
          </section>

          <div className="data-band">
            <section className="card ladder-card" aria-labelledby="ladder-title">
              <h2 id="ladder-title">How far to trust a number</h2>
              <p className="dim">
                Every value carries one tag, with the most trusted at the top. Tap a tag anywhere to see its source and method.
              </p>
              <EvidenceLadder tally={tally} />
            </section>
            <section className="card cover-card" aria-labelledby="cover-title">
              <h2 id="cover-title">What each file covers</h2>
              <p className="dim">The pole seen from above, 0°E at the top. Rings and dots are drawn to scale.</p>
              {points.length > 0 ? (
                <CoverageMap sites={points} rings={rings} selectedId={siteId} />
              ) : (
                <LoadState query={sites} queryKey={keys.sites} what="the site list" />
              )}
            </section>
          </div>

          <VerifyStrip facts={facts} />
          <FileList facts={facts} />
        </>
      ) : null}
    </div>
  );
}
