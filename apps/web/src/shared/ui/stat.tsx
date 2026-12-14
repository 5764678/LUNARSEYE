import type { ReactNode } from "react";

import { splitDecimalPoint } from "@/shared/lib/format";

/**
 * A keynote number: the value set large, its unit small beside it, then what it is and the
 * kind of evidence behind it.
 *
 *   <Stat value="73.5" unit="%" label="Time with direct sunlight"
 *         tag={<EvidenceBadge title="Time with direct sunlight" evidence={e} value="73.5 %" />} />
 *
 * `tag` is required on purpose: a number without its evidence tag does not type-check. Pass
 * an <EvidenceBadge> (it draws a plain "N/C" when there is no evidence). Use size "hero" for
 * at most one number per screen; "stat" for the rest. Colour is for data hues only, so the
 * number itself stays in the neutral ink.
 */
export function Stat({
  value,
  unit,
  label,
  tag,
  size = "stat",
  hint,
}: {
  /** The number as text, already formatted ("73.5", "19.7", "−0.85"). Unit goes in `unit`. */
  value: string;
  unit?: string;
  label: ReactNode;
  tag: ReactNode;
  size?: "hero" | "stat";
  /** One short line under the label: the range, the caveat, the baseline. */
  hint?: ReactNode;
}) {
  const [whole, fraction] = splitDecimalPoint(value);
  return (
    <div className={`stat stat-${size}`}>
      <div className={`stat-value ${size === "hero" ? "t-hero" : "t-stat"}`}>
        <span>
          {fraction === null ? (
            whole
          ) : (
            <>
              {whole}
              <span className="dp">.</span>
              {fraction}
            </>
          )}
        </span>
        {unit ? <span className="t-unit">{unit}</span> : null}
      </div>
      <div className="stat-label">
        <span>{label}</span>
        {tag}
      </div>
      {hint ? <div className="stat-hint">{hint}</div> : null}
    </div>
  );
}

/**
 * The one sentence that answers the page's question, set large. One idea, one sentence: the
 * words do the work, so it stays plain (about grade 7). Numbers inside it must be
 * <EvidenceValue>s, or pass an <EvidenceBadge> as `tag`, so the sentence never states a
 * number without its evidence. "display" (56/32 px) is for a page that opens with its answer;
 * "title" (24/20 px) is the compact form for a card.
 */
export function AnswerLine({
  children,
  tag,
  size = "display",
}: {
  children: ReactNode;
  tag?: ReactNode;
  size?: "display" | "title";
}) {
  return (
    <p className={`answer-line ${size === "display" ? "t-display" : "t-title"}`}>
      {children}
      {tag ? <> {tag}</> : null}
    </p>
  );
}
