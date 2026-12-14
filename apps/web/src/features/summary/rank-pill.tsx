"use client";

import type { Evidence } from "@/shared/api/client";
import { useEvidence } from "@/shared/state/evidence";

import type { Placement } from "./rank";
import { rankText } from "./verdict";
import type { RankingState } from "./use-ranking";

/**
 * "3rd of 27": where this site falls among the catalogue on one number. A button, so the rank
 * opens the rule behind it. While the other sites load it says so; if some did not load it says
 * that instead of showing a rank among fewer.
 */
export function RankPill({
  state,
  place,
  title,
  suffix,
  evidence,
}: {
  state: RankingState;
  place: Placement | null;
  /** What is ranked, for the evidence drawer and a screen reader ("Sunlit time"). */
  title: string;
  /** The word between the rank and "of 27" when the end that is rank 1 needs saying: "shortest". */
  suffix?: string;
  evidence: Evidence;
}) {
  const show = useEvidence((s) => s.show);
  if (state === "off") return null;
  if (state === "pending") return <span className="rank-pill wait">ranking…</span>;
  if (state === "failed" || !place) return <span className="rank-pill wait">no rank</span>;
  const text = rankText(place, suffix);
  return (
    <button
      type="button"
      className="rank-pill"
      aria-label={`${title}: ${text}. Show the rule behind this rank.`}
      onClick={(event) => {
        event.stopPropagation();
        show(`${title}: rank`, evidence, text);
      }}
    >
      {text}
    </button>
  );
}
