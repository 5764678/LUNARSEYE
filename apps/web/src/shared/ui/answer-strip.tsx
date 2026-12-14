import type { ReactNode } from "react";

import type { Evidence } from "@/shared/api/client";
import { NBSP } from "@/shared/lib/format";
import type { Answer, EvidenceSource, StatFact } from "@/shared/lib/answers";

import "./answers.css";
import { EvidenceBadge } from "./evidence";
import { AnswerLine, Stat } from "./stat";
import { Terms } from "./terms";

/** What each evidence source is called in the evidence drawer. */
const SOURCE_TITLE: Record<EvidenceSource, string> = {
  sun: "Sunlight at the site",
  earth: "Earth line of sight",
  terrain: "Terrain at the site",
  mission: "Mission-fit score",
  registry: "Dataset counts",
};

/** The word shown beside a tag when the headline rests on more than one source. */
const SOURCE_NAME: Partial<Record<EvidenceSource, string>> = { sun: "Sun", earth: "Earth" };

export type EvidenceBySource = Partial<Record<EvidenceSource, Evidence | null | undefined>>;

const toneClass = (tone: StatFact["tone"]) => (tone === "sun" ? "sun-text" : tone === "earth" ? "earth-text" : undefined);

/**
 * The answer first. At the top of every page: where this is (the h1), then ONE generated
 * sentence, one supporting sentence, three keynote numbers, and the Terms glossary.
 *
 * Every number carries the tag of the evidence it comes from (`evidence`, by source); a
 * number with no evidence object shows a plain "N/C". While the answer is not ready, `status`
 * (a <LoadState>) takes its place and three empty cards hold the space, so the page below
 * does not jump when the numbers arrive.
 */
export function AnswerStrip({
  eyebrow,
  meta,
  answer,
  evidence,
  status,
  idle = false,
  intro,
  actions,
}: {
  /** The page title and the site: "Overview · Connecting ridge". It is the page's <h1>. */
  eyebrow: string;
  /** Coordinates and the basis of the numbers ("all of 2027 · one reading an hour · …"). */
  meta?: ReactNode;
  answer: Answer | null;
  evidence: EvidenceBySource;
  /** Shown instead of the answer while it is not ready. */
  status?: ReactNode;
  /** True when nothing is loading and there is no answer (for example, no site is chosen):
   *  the empty placeholder cards would only look like a stalled load. */
  idle?: boolean;
  /** One sentence that says what the page is, where the answer needs no explaining. */
  intro?: ReactNode;
  /** Quiet links to the next page. Never a filled button: the answer is the loudest thing here. */
  actions?: ReactNode;
}) {
  const sources = answer ? (answer.sources ?? [...new Set(answer.stats.map((s) => s.source))]) : [];
  const named = sources.length > 1;
  return (
    <section className="answer" aria-label="The answer">
      <header className="answer-head">
        <h1 className="answer-eyebrow">{eyebrow}</h1>
        {meta ? <div className="answer-meta">{meta}</div> : null}
      </header>

      {answer ? (
        <>
          <AnswerLine
            tag={
              <span className="answer-tags">
                {(sources.length > 0 ? sources : (["mission"] as EvidenceSource[])).map((source) => (
                  <span className="answer-tag" key={source}>
                    {named && SOURCE_NAME[source] ? (
                      <span className={`answer-tag-name ${source === "sun" ? "sun-text" : "earth-text"}`}>
                        {SOURCE_NAME[source]}
                      </span>
                    ) : null}
                    <EvidenceBadge title={SOURCE_TITLE[source]} evidence={evidence[source]} />
                  </span>
                ))}
              </span>
            }
          >
            {answer.headline}
          </AnswerLine>
          {answer.detail ? <p className="answer-detail t-lead">{answer.detail}</p> : null}
          {answer.stats.length > 0 ? (
            <div className="answer-stats">
              {answer.stats.map((stat) => (
                <div className="stat-card" key={stat.id}>
                  <Stat
                    value={stat.value}
                    unit={stat.unit}
                    label={<span className={toneClass(stat.tone)}>{stat.label}</span>}
                    tag={
                      <EvidenceBadge
                        title={stat.label}
                        evidence={evidence[stat.source]}
                        value={`${stat.value}${stat.unit ? `${NBSP}${stat.unit}` : ""}`}
                      />
                    }
                    hint={
                      stat.hint.length > 0
                        ? stat.hint.map((line) => (
                            <span key={line} className="stat-hint-line">
                              {line}
                            </span>
                          ))
                        : undefined
                    }
                  />
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className={idle ? "answer-pending idle" : "answer-pending"}>{status}</div>
          {idle ? null : (
            <div className="answer-stats" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div className="stat-card ghost" key={i} />
              ))}
            </div>
          )}
        </>
      )}

      {intro || actions ? (
        <div className="answer-foot">
          {intro ? <p className="answer-intro dim">{intro}</p> : null}
          {actions ? <div className="answer-actions">{actions}</div> : null}
        </div>
      ) : null}
      <Terms />
    </section>
  );
}
