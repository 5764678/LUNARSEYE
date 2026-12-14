import type { ReactNode } from "react";

import s from "./sky.module.css";

export interface ShareSegment {
  key: string;
  label: string;
  /** 0..1 */
  frac: number;
  /** A class from sky.module.css: the fill and the hatch say which kind this is, not colour alone. */
  fill: string;
  text: string;
}

/**
 * A stacked bar of shares that add up to 1, with a legend that prints each number. A hatched fill
 * means "partly" and a plain dark fill means "none", so the kinds differ by pattern as well as hue.
 */
export function ShareBar({ title, badge, segments }: { title: string; badge?: ReactNode; segments: readonly ShareSegment[] }) {
  return (
    <div className={s.share}>
      <h4 className={s.shareHead}>
        {title} {badge}
      </h4>
      <div className={s.bar} role="img" aria-label={segments.map((g) => `${g.label} ${g.text}`).join(", ")}>
        {segments.map((g) => (
          <i key={g.key} className={g.fill} style={{ width: `${g.frac * 100}%` }} />
        ))}
      </div>
      <ul className={s.leg}>
        {segments.map((g) => (
          <li key={g.key}>
            <span className={`${s.swatch} ${g.fill}`} />
            {g.label} <em>{g.text}</em>
          </li>
        ))}
      </ul>
    </div>
  );
}
