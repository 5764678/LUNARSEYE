import type { ReactNode } from "react";

import { splitDecimalPoint } from "@/shared/lib/format";

const SIZE = 96;
const STROKE = 10;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const MID = SIZE / 2;

/** A point on the ring `fraction` of the way round, clockwise from the top. */
const onRing = (fraction: number, radius: number) => {
  const angle = fraction * 2 * Math.PI - Math.PI / 2;
  return { x: MID + radius * Math.cos(angle), y: MID + radius * Math.sin(angle) };
};

/**
 * A ring gauge for one share of the period. The arc is this site's number; the white tick is the
 * Flat Moon's number on the same ring, so "better or worse than a smooth Moon" is a distance
 * you can see. The number sits inside, in the neutral ink (colour is for the ring only).
 */
export function RingGauge({
  fraction,
  flat,
  value,
  tone,
  description,
}: {
  /** 0 to 1. */
  fraction: number;
  /** The Flat Moon's share (0 to 1), or null for no tick. */
  flat: number | null;
  /** The number as text ("73.5"); the unit is drawn small beside it. */
  value: string;
  tone: "sun" | "earth";
  description: string;
}) {
  const share = Math.min(1, Math.max(0, fraction));
  const [whole, part] = splitDecimalPoint(value);
  const tick = flat === null ? null : { a: onRing(flat, R - STROKE / 2 - 3), b: onRing(flat, R + STROKE / 2 + 3) };
  return (
    <div className={`gauge gauge-${tone}`}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={description}>
        <circle className="gauge-track" cx={MID} cy={MID} r={R} strokeWidth={STROKE} fill="none" />
        <circle
          className="gauge-arc"
          cx={MID}
          cy={MID}
          r={R}
          strokeWidth={STROKE}
          fill="none"
          strokeDasharray={`${share * C} ${C}`}
          transform={`rotate(-90 ${MID} ${MID})`}
        />
        {tick ? <line className="gauge-tick" x1={tick.a.x} y1={tick.a.y} x2={tick.b.x} y2={tick.b.y} /> : null}
      </svg>
      <div className="gauge-num" aria-hidden="true">
        <span>
          {part === null ? (
            whole
          ) : (
            <>
              {whole}
              <span className="dp">.</span>
              {part}
            </>
          )}
        </span>
        <span className="gauge-unit">%</span>
      </div>
    </div>
  );
}

/**
 * One hero row: the ring on the left; the name, the rank and the change, and the Flat Moon's
 * number on the right; then the 27-dot strip across the full width (more room for the dots).
 */
export function HeroRow({
  tone,
  title,
  badge,
  ring,
  chips,
  flatLine,
  strip,
  note,
}: {
  tone: "sun" | "earth";
  title: string;
  badge: ReactNode;
  ring: ReactNode;
  chips: ReactNode;
  flatLine: ReactNode;
  strip: ReactNode;
  note: ReactNode;
}) {
  return (
    <section className={`hero-row hero-${tone}`} aria-label={title}>
      <div className="hero-ring">{ring}</div>
      <div className="hero-main">
        <div className="hero-title">
          <h3 className={tone === "sun" ? "sun-text" : "earth-text"}>{title}</h3>
          {badge}
        </div>
        <div className="hero-chips">{chips}</div>
        <div className="hero-flat">{flatLine}</div>
        <p className="hero-note">{note}</p>
      </div>
      {strip ? <div className="hero-strip">{strip}</div> : null}
    </section>
  );
}
