import type { ReactNode } from "react";

import { NBSP } from "@/shared/lib/format";

export type SplitKind = "both" | "sun" | "earth" | "none" | "full" | "partly" | "dark";

export interface SplitPart {
  kind: SplitKind;
  label: string;
  /** Percent of the whole; the parts add up to exactly 100 (see `shares100`). */
  percent: number;
}

const text = (percent: number) => `${percent.toFixed(1)}${NBSP}%`;

/**
 * One bar that is 100 % of the period, cut into parts. The numbers are printed in a key below it
 * (never on the bar, where a hatched fill would hide them). The bar itself is decoration: the key
 * says the same in words, so it is hidden from a screen reader.
 */
export function SplitBar({ parts, title, aside }: { parts: readonly SplitPart[]; title?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="split">
      {title ? <div className="split-title">{title}</div> : null}
      <div className="split-bar" aria-hidden="true">
        {parts.map((p) =>
          p.percent > 0 ? <span key={p.kind} className={`split-seg split-${p.kind}`} style={{ flex: `${p.percent} 1 0` }} /> : null,
        )}
      </div>
      <ul className="split-key">
        {parts.map((p) => (
          <li key={p.kind}>
            <span className={`split-swatch split-${p.kind}`} aria-hidden="true" />
            <span>{p.label}</span> <b className="mono">{text(p.percent)}</b>
          </li>
        ))}
      </ul>
      {aside}
    </div>
  );
}
