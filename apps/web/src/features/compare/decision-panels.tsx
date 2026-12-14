"use client";

import type { Evidence, SiteComparison } from "@/shared/api/client";
import { tightenUnits } from "@/shared/lib/format";
import { EvidenceBadge } from "@/shared/ui/evidence";
import { Icon } from "@/shared/ui/icons";

import { formatCell } from "./cells";
import { Ahead, Behind } from "./glyphs";
import { gapByNeed, gapSteps, type Ladder, measureLabel, type NeedId, pts, signedPts, waterfall } from "./ladder";

type Rec = SiteComparison["summary"]["recommendation"];

const needClass = (need: NeedId) => `need-${need}`;

/**
 * Why the leader beats the runner-up: one row per measure, the points it gains or loses, drawn
 * as a waterfall from the runner-up's score to the leader's. The axis starts near the scores,
 * not at 0, and says so.
 */
export function GapPanel({ data, ladder, evidence }: { data: SiteComparison; ladder: Ladder; evidence: Evidence }) {
  const [first, second] = ladder.sites;
  if (!first || !second) return null;
  const steps = gapSteps(first, second);
  if (!steps) return null;
  const fall = waterfall(second.points, steps);
  const cellsOf = (id: string) => data.rows.find((r) => r.site_id === id)?.cells ?? {};
  const a = cellsOf(first.siteId);
  const b = cellsOf(second.siteId);
  const label = new Map(ladder.measures.map((m) => [m.key, m.label] as const));
  const scaleLabel = new Map(data.summary.recommendation.scales.map((s) => [s.key, s.label] as const));
  const byNeed = gapByNeed(first, second);
  const gap = first.points - second.points;
  const needParts = ladder.needs.map((n) => `${n.label} ${signedPts(byNeed[n.need])}`).join(", ");
  const at = (p: number) => ({ left: `${p * 100}%` });

  return (
    <div className="card gap-card">
      <div className="panel-head">
        <h2>
          Why {first.name} beats {second.name}
        </h2>
        <span className="ladder-tag">
          <EvidenceBadge title="Mission-fit score" evidence={evidence} />
          <span className="dim small">weights and scales are assumptions</span>
        </span>
      </div>
      <p className="gap-lead">
        The gap is <b className="num">{pts(gap)}</b> points: {needParts}. Each row is one measure.
      </p>

      <div className="gap">
        <div className="gap-head" aria-hidden="true">
          <span className="gap-h-label dim small">Measure</span>
          <span className="gap-h-values dim small">
            values: #{first.rank} vs #{second.rank}
          </span>
          <span className="gap-h-delta dim small">points</span>
          <span className="gap-h-track">
            <span className="gap-flag start" style={at(fall.startAt)}>
              #{second.rank} {second.name} <span className="num">{pts(second.points)}</span>
            </span>
            <span className="gap-flag end" style={at(fall.endAt)}>
              #{first.rank} {first.name} <span className="num">{pts(first.points)}</span>
            </span>
          </span>
        </div>
        <ol className="gap-rows">
          {steps.map((step, i) => {
            const bar = fall.bars[i]!;
            const name = label.get(step.key) ?? measureLabel(step.key, scaleLabel.get(step.key) ?? step.key);
            const cellA = a[step.key];
            const cellB = b[step.key];
            const va = cellA ? formatCell(step.key, cellA) : null;
            const vb = cellB ? formatCell(step.key, cellB) : null;
            const sign = Math.abs(step.delta) < 0.05 ? 0 : step.delta > 0 ? 1 : -1;
            return (
              <li key={step.key} className={`gap-row ${needClass(step.need)}`}>
                <span className="gap-label">{name}</span>
                <span className="gap-values num">
                  {va ?? "n/c"} <span className="dim">vs</span> {vb ?? "n/c"}
                </span>
                <span className="gap-delta num">
                  {sign > 0 ? <Ahead /> : sign < 0 ? <Behind /> : <span className="glyph-space" />}
                  <span className="sr-only">{sign > 0 ? "ahead by" : sign < 0 ? "behind by" : "level, "}</span>
                  {signedPts(step.delta)}
                </span>
                <span className="gap-track" aria-hidden="true">
                  <i className="gap-line" style={at(fall.startAt)} />
                  <i className="gap-line" style={at(fall.endAt)} />
                  <i
                    className={sign < 0 ? "gap-bar neg" : "gap-bar"}
                    style={{ left: `${bar.left * 100}%`, width: `max(${bar.width * 100}%, 2px)` }}
                  />
                </span>
              </li>
            );
          })}
        </ol>
        <div className="gap-axis" aria-hidden="true">
          {fall.ticks.map((t) => (
            <span key={t} className="num" style={at((t - fall.lo) / (fall.hi - fall.lo))}>
              {t}
            </span>
          ))}
        </div>
      </div>
      <p className="dim small gap-key">
        <span>
          Mission-fit points. The axis starts at {fall.lo} (zoomed on the gap), not at 0.
        </span>
        <span className="gap-key-glyphs">
          <span>
            <Ahead /> ahead of {second.name}
          </span>
          <span>
            <Behind /> behind it
          </span>
          <span>Gold: sunlight and power · blue: Earth comms · grey: landing safety</span>
        </span>
      </p>
    </div>
  );
}

/** One priority moved one step is one test; a box per test, filled when the pick held. */
function HoldBoxes({ held, tested }: { held: number; tested: number }) {
  return (
    <ul className="hold-boxes" aria-hidden="true">
      {Array.from({ length: tested }, (_, i) => (
        <li key={i} className={i < held ? "held" : "flipped"}>
          {i < held ? <Icon name="check" size={14} /> : <Icon name="info" size={14} />}
        </li>
      ))}
    </ul>
  );
}

/** Does the pick hold when the priorities move a step, and what the pick gives up. */
export function HoldPanel({ rec, pickName }: { rec: Rec; pickName: string }) {
  const robust = rec.robustness;
  return (
    <div className="card hold-card">
      <div className="hold-cols">
        <section aria-labelledby="hold-h">
          <div className="panel-head">
            <h2 id="hold-h">Does the pick hold?</h2>
            <span className="dim small">each priority moved one step</span>
          </div>
          {robust ? (
            <>
              <div className="hold-main">
                <span className="hold-count num" aria-hidden="true">
                  {robust.held}/{robust.tested}
                </span>
                <p className="hold-statement">{tightenUnits(robust.statement)}</p>
              </div>
              <HoldBoxes held={robust.held} tested={robust.tested} />
              {robust.flips.length > 0 ? (
                <ul className="hold-flips">
                  {robust.flips.map((flip) => (
                    <li key={`${flip.change}-${flip.site_id}`}>
                      <Icon name="info" size={14} />
                      <span>
                        {tightenUnits(flip.change)}: <b>{flip.name}</b> would win instead.
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="dim small">
                Each box is one test: a priority moved one step up or down, then the sites ranked again. The priorities are assumptions, so a pick that
                holds here may not hold for a different mission.
              </p>
            </>
          ) : (
            <p className="dim">Not tested: a pick needs at least two scored sites.</p>
          )}
        </section>

        <section aria-labelledby="gives-h">
          <div className="panel-head">
            <h2 id="gives-h">What {pickName} gives up</h2>
          </div>
          {rec.tradeoffs.length > 0 ? (
            <ul className="gives-up">
              {rec.tradeoffs.map((t) => (
                <li key={t}>
                  <Behind size={14} />
                  <span>{tightenUnits(t)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dim">
              {rec.confidence === "only_option"
                ? "No other site is scored, so there is nothing to compare it with."
                : "Nothing among the needs this mission weights."}
            </p>
          )}
          {rec.caveats.map((caveat) => (
            <p key={caveat} className="caveat">
              {tightenUnits(caveat)}
            </p>
          ))}
        </section>
      </div>
    </div>
  );
}
