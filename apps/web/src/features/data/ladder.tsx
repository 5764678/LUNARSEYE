import { TAG_LEGEND } from "@/shared/copy/glossary";

import type { Kind, Tally } from "./provenance";

/** What the evidence code demands of a value with this tag (packages/science provenance rules). */
const REQUIRES: Record<Kind, string> = {
  observation: "cites at least one source",
  derived_product: "cites at least one source",
  model: "cites at least one source",
  calculation: "names its method",
  assumption: "states the assumption",
  placeholder: "never used for a mission decision",
};

/** Where a tag with no count here still turns up, so a zero is not read as "never". */
const ELSEWHERE: Partial<Record<Kind, string>> = {
  assumption: "Compare's fit scores carry it. That page's data is not loaded here.",
  placeholder: "Shown only if the Moon picture is missing.",
};

const LEGEND = new Map<string, string>(TAG_LEGEND.map((row) => [row.kind, row.meaning]));
const TAG = new Map<string, string>(TAG_LEGEND.map((row) => [row.kind, row.tag]));

/**
 * The six evidence tags, most trusted at the top, each with the product's own plain definition, what
 * the code requires of it, and how many tagged items the page has loaded with it. A count of zero is
 * said plainly; what was counted is listed under the rows.
 */
export function EvidenceLadder({ tally }: { tally: Tally }) {
  const nc = LEGEND.get("none");
  return (
    <>
      <ol className="ladder-list">
        <li className="ladder-row ladder-head" aria-hidden="true">
          <span>Tag</span>
          <span>What it means</span>
          <span>The code requires</span>
          <span className="ladder-count">On this page</span>
        </li>
        {tally.rows.map((row) => (
          <li className="ladder-row" key={row.kind}>
            <span className="ladder-tag">
              <span className={`ev ev-${row.kind}`}>{TAG.get(row.kind)}</span>
            </span>
            <span className="ladder-means">{LEGEND.get(row.kind)}</span>
            <span className="ladder-needs">
              <span className="ladder-needs-label">Code requires </span>
              {REQUIRES[row.kind]}
            </span>
            <span className="ladder-count">
              <b className="num t-lead">{row.count}</b>
              {row.parts.length > 0 ? (
                <span className="ladder-parts">
                  {row.parts.map((p) => (
                    <span key={p.text} title={p.detail}>
                      {p.count} {p.text}
                      {p.detail ? <span className="ladder-detail">{p.detail}</span> : null}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="ladder-parts">
                  <span>none loaded here</span>
                  {ELSEWHERE[row.kind] ? <span className="ladder-detail">{ELSEWHERE[row.kind]}</span> : null}
                </span>
              )}
            </span>
          </li>
        ))}
        <li className="ladder-row">
          <span className="ladder-tag">
            <span className="nc">N/C</span>
          </span>
          <span className="ladder-means">{nc}</span>
          <span className="ladder-needs">
            <span className="ladder-needs-label">Code requires </span>plain text, never a chip
          </span>
          <span className="ladder-count">
            <b className="num t-lead">—</b>
            <span className="ladder-parts">
              <span>shown wherever a value is missing</span>
            </span>
          </span>
        </li>
      </ol>
      <p className="ladder-scope dim small">
        Counted from what this page loaded: {tally.scope.length > 0 ? tally.scope.join(", ") : "nothing yet"}. Numbers on the
        other pages are not counted here.
      </p>
    </>
  );
}
