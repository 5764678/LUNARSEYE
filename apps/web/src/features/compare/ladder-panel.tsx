"use client";

import type { CSSProperties } from "react";

import type { Evidence } from "@/shared/api/client";
import { pct, tightenUnits } from "@/shared/lib/format";
import { useElementWidth } from "@/shared/lib/use-element-width";
import { EvidenceBadge } from "@/shared/ui/evidence";

import { Ahead, Behind } from "./glyphs";
import { type Ladder, type LadderSite, type NeedId, pts, signedPts } from "./ladder";
import { type SiteStrip, StripAxis, StripPair, StripSkeleton } from "./year-strips";

/** Width of the name column in the two-column layout, and the gap before the bars (px). */
const ID_COL = 264;
const COL_GAP = 16;
/** The bars sit in two columns from this card width up (px). */
const WIDE_FROM = 720;
/** A measure's name is written above its block only if the block is at least this wide (px). */
const LABEL_MIN = 56;
const SEG_GAP = 3;

/** One block of a bar: a measure (or, when the split is missing, a need). */
interface Seg {
  key: string;
  need: NeedId;
  /** Share of the 100 points it can earn, 0 to 1. */
  share: number;
  /** How much of it the site earned, 0 to 1. */
  fill: number;
  label: string;
  earned: number;
}

const needClass = (need: NeedId) => `need-${need}`;

function segmentsOf(ladder: Ladder, site: LadderSite, byMeasure: boolean): Seg[] {
  if (byMeasure && site.blocks) {
    const label = new Map(ladder.measures.map((m) => [m.key, m.label] as const));
    return site.blocks.map((b) => ({
      key: b.key,
      need: b.need,
      share: b.share,
      fill: b.fill,
      label: label.get(b.key) ?? b.key,
      earned: b.earned,
    }));
  }
  return ladder.needs.map((n) => ({
    key: n.need,
    need: n.need,
    share: n.share,
    fill: site.needScore[n.need] / 100,
    label: n.label,
    earned: site.needPoints[n.need],
  }));
}

/** Neighbouring blocks of the same need, counted: how many columns each need spans. */
function needSpans(segs: ReadonlyArray<{ need: NeedId }>): Array<{ need: NeedId; count: number }> {
  const spans: Array<{ need: NeedId; count: number }> = [];
  for (const seg of segs) {
    const last = spans.at(-1);
    if (last && last.need === seg.need) last.count += 1;
    else spans.push({ need: seg.need, count: 1 });
  }
  return spans;
}

const columns = (segs: readonly Seg[]) =>
  ({ gridTemplateColumns: segs.map((s) => `minmax(0, ${(s.share * 100).toFixed(3)}fr)`).join(" ") }) satisfies CSSProperties;

function Bar({ site, segs }: { site: LadderSite; segs: Seg[] }) {
  const summary = segs.map((s) => `${s.label} ${pts(s.earned)} of ${pts(s.share * 100)}`).join("; ");
  return (
    <div className="ladder-bar" style={columns(segs)} role="img" aria-label={`${site.name}: ${pts(site.points)} of 100 points. ${summary}.`}>
      {segs.map((seg) => (
        <span key={seg.key} className={`seg ${needClass(seg.need)}`} title={`${seg.label}: ${pts(seg.earned)} of ${pts(seg.share * 100)} points`}>
          <i style={{ width: `${seg.fill * 100}%` }} />
        </span>
      ))}
    </div>
  );
}

function SiteRow({
  ladder,
  site,
  segs,
  strip,
}: {
  ladder: Ladder;
  site: LadderSite;
  segs: Seg[];
  strip: SiteStrip | undefined;
}) {
  const leader = ladder.sites[0]!;
  const next = ladder.sites[1];
  const isLeader = site.siteId === leader.siteId;
  return (
    <li className={isLeader ? "ladder-row pick" : "ladder-row"}>
      <div className="ladder-id">
        <span className="rank-disc" aria-label={`Rank ${site.rank}`}>
          {site.rank}
        </span>
        <div className="ladder-name">
          <b className="ladder-site">{site.name}</b>
          <span className="ladder-score">
            <span className="num">{pts(site.points)}</span>
            <span className="dim small"> / 100</span>
          </span>
          {isLeader && next ? (
            <span className="ladder-gap">
              <Ahead /> {signedPts(site.points - next.points)} on #{next.rank}
            </span>
          ) : !isLeader ? (
            <span className="ladder-gap">
              <Behind /> {signedPts(site.points - leader.points)} to #{leader.rank}
            </span>
          ) : null}
          <span className="ladder-needs">
            {ladder.needs.map((n) => (
              <span key={n.need} className={`need-chip ${needClass(n.need)}`} title={`${n.label}: ${pts(site.needScore[n.need])} out of 100`}>
                <i aria-hidden="true" />
                <span className="num">{pts(site.needScore[n.need])}</span>
                <span className="sr-only"> {n.label}, out of 100</span>
              </span>
            ))}
          </span>
        </div>
      </div>
      <div className="ladder-main">
        <Bar site={site} segs={segs} />
        <div className="seg-nums" style={columns(segs)} aria-hidden="true">
          {segs.map((seg, i) => (
            <span key={seg.key}>{i + 1}</span>
          ))}
        </div>
        {strip?.state === "ready" && strip.facts ? (
          <StripPair siteName={site.name} facts={strip.facts} />
        ) : strip?.state === "loading" ? (
          <StripSkeleton note="Reading the year of Sun and Earth…" />
        ) : strip?.state === "error" ? (
          <p className="strip-notes dim small">The year strips could not be read for this site.</p>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The mission-fit ladder: one bar per site, each bar 100 points wide. A block is a measure; the
 * coloured part is the points it earned and the empty part the points it missed (gold: sunlight
 * and power, blue: Earth comms, grey: landing safety). Under each bar are two year strips (Sun,
 * Earth) with the longest dark spell and the longest Earth gap boxed and dated.
 */
export function LadderPanel({
  ladder,
  strips,
  evidence,
  confidence,
  confidenceLabel,
}: {
  ladder: Ladder;
  strips: SiteStrip[];
  /** The evidence of the mission-fit score (an assumption: weights and scales are ours). */
  evidence: Evidence;
  /** How clear the lead is, as the service words it ("clear", "narrow" ...) and in plain words. */
  confidence: string;
  confidenceLabel: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(1000);
  const byMeasure = ladder.sites.every((s) => s.blocks !== null);
  const segs = segmentsOf(ladder, ladder.sites[0]!, byMeasure);
  const wide = width >= WIDE_FROM;
  const mainWidth = wide ? width - ID_COL - COL_GAP : width;
  const minShare = Math.min(...segs.map((s) => s.share));
  const aligned = wide && mainWidth * minShare - SEG_GAP >= LABEL_MIN;
  const stripOf = (i: number) => strips[i];
  const readyStrip = strips.find((s) => s.state === "ready");
  const spans = needSpans(segs);
  const needLabel = new Map(ladder.needs.map((n) => [n.need, n] as const));
  // What the blocks are, for a card too narrow to write a name over each one: the need, then
  // its measures, numbered the way the numbers under the bars are.
  let at = 0;
  const legend = spans.flatMap((span) => {
    const need = needLabel.get(span.need);
    const first = at;
    at += span.count;
    const head = (
      <li key={`need-${span.need}-${first}`} className={`legend-need ${needClass(span.need)}`}>
        <i aria-hidden="true" />
        <b>{need?.label}</b> <span className="num dim">{need ? pct(need.share, 0) : ""} of the score</span>
      </li>
    );
    const items = byMeasure
      ? ladder.measures.slice(first, at).map((m, k) => (
          <li key={m.key} className={`legend-measure ${needClass(m.need)}`}>
            <span className="num legend-n">{first + k + 1}</span> {m.label} <span className="num dim">{pct(m.share, 1)}</span>
          </li>
        ))
      : [];
    return [head, ...items];
  });

  return (
    <div className={`card ladder-card conf-${confidence}`}>
      <div className="panel-head">
        <h2>Mission fit, ranked</h2>
        <span className="conf-chip">{confidenceLabel}</span>
        <span className="dim small">
          what every point is made of: {segs.length} weighted {byMeasure ? "measures" : "needs"}
        </span>
        <span className="ladder-tag">
          <EvidenceBadge title="Mission-fit score" evidence={evidence} />
          <span className="dim small">weights and scales are assumptions</span>
        </span>
      </div>

      <div className="ladder" ref={ref} data-wide={wide} data-aligned={aligned}>
        {aligned ? (
          <div className="ladder-head" aria-hidden="true">
            <div className="ladder-head-main">
              <div className="head-needs" style={columns(segs)}>
                {spans.map((span, i) => {
                  const need = needLabel.get(span.need);
                  return (
                    <span key={`${span.need}-${i}`} className={`head-need ${needClass(span.need)}`} style={{ gridColumn: `span ${span.count}` }}>
                      <b>{need?.label}</b> <span className="num">{need ? pct(need.share, 0) : ""}</span>
                    </span>
                  );
                })}
              </div>
              {byMeasure ? (
                <div className="head-measures" style={columns(segs)}>
                  {ladder.measures.map((m) => (
                    <span key={m.key}>
                      <span>{m.label}</span>
                      <span className="num dim">{pct(m.share, 1)}</span>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <ul className="ladder-legend" aria-label="What the blocks are">
            {legend}
          </ul>
        )}

        <ol className="ladder-rows">
          {ladder.sites.map((site, i) => (
            <SiteRow key={site.siteId} ladder={ladder} site={site} segs={segmentsOf(ladder, site, byMeasure)} strip={stripOf(i)} />
          ))}
          {readyStrip?.facts ? (
            <li className="ladder-row axis-row" aria-hidden="true">
              <div className="ladder-id" />
              <div className="ladder-main">
                <StripAxis ticks={readyStrip.facts.ticks} />
              </div>
            </li>
          ) : null}
        </ol>
      </div>

      {ladder.skipped.length > 0 ? (
        <p className="dim small ladder-skipped">
          Not scored:{" "}
          {ladder.skipped.map((s, i) => (
            <span key={s.siteId}>
              {i > 0 ? " · " : ""}
              <b>{s.name}</b>
              {s.reason ? ` (${tightenUnits(s.reason)})` : ""}
            </span>
          ))}
        </p>
      ) : null}

      <p className="dim small ladder-note">
        <b>How to read:</b> each bar is 100 points. A coloured block is points earned; an empty block is points missed.
        {readyStrip ? (
          <>
            {" "}
            Strips: one cell is one UTC day, brighter when more of that day is in view; the white box is the longest run.{" "}
            <span className="sun-text">SUN</span> <EvidenceBadge title="Sunlight at the site" evidence={readyStrip.evidence?.sun} /> is the Sun above the
            terrain horizon. <span className="earth-text">EARTH</span>{" "}
            <EvidenceBadge title="Earth line of sight" evidence={readyStrip.evidence?.earth} /> is Earth in direct line of sight (geometric only, not a
            radio link).
          </>
        ) : null}
      </p>
    </div>
  );
}
