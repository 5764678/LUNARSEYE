"use client";

import type { Evidence } from "@/shared/api/client";
import { NBSP } from "@/shared/lib/format";
import { EvidenceBadge } from "@/shared/ui/evidence";

const thousands = (v: number) => `${v < 0 ? "−" : v > 0 ? "+" : ""}${Math.abs(Math.round(v)).toLocaleString("en-US").replace(/,/g, " ")}`;

export interface ReliefKeyProps {
  hMin: number;
  hMax: number;
  /** The evidence of the terrain mesh (heights, contours). */
  meshEvidence: Evidence | undefined;
  /** The evidence of the Sun's-reach calculation. */
  litEvidence: Evidence;
  /** Share of the mesh in sunlight (0..1), or null while it is worked out. */
  litShare: number | null;
  /** Sites on the map in light and in shadow, or null while it is worked out. */
  pins: { lit: number; shadow: number } | null;
  /** Whether the Sun line is drawn (the timeline for the site has arrived). */
  hasSunLine: boolean;
}

/**
 * What the colours and marks on the relief map mean: the height scale, the lit and shadow
 * ground, the site pins and the Sun line. Height is brown, the Sun is gold, and the two are
 * never the same colour, so high ground is not read as sunlight.
 */
export function ReliefKey({ hMin, hMax, meshEvidence, litEvidence, litShare, pins, hasSunLine }: ReliefKeyProps) {
  const zeroAt = ((0 - hMin) / (hMax - hMin)) * 100;
  const sharePct = litShare === null ? null : (litShare * 100).toFixed(1);
  return (
    <div className="relief-key">
      <div>
        <h3>Height</h3>
        <div
          className="relief-ramp"
          role="img"
          aria-label={`Colour scale: darkest brown is the lowest ground at ${Math.round(hMin)} metres, lightest is the highest at ${Math.round(hMax)} metres.`}
        />
        <div className="relief-ramp-labels">
          <span>{thousands(hMin)}</span>
          <span className="zero" style={{ left: `${zeroAt}%` }}>
            0
          </span>
          <span>{thousands(hMax)}</span>
        </div>
        <p className="relief-key-note">
          <EvidenceBadge title="Height of the terrain mesh" evidence={meshEvidence} /> Metres above the 1{NBSP}737{NBSP}km
          reference sphere. Contour lines every 500{NBSP}m, bolder every 1{NBSP}000{NBSP}m.
        </p>
      </div>
      <div>
        <h3>Light</h3>
        <ul>
          <li>
            <span className="key-swatch lit" aria-hidden="true" />
            <span className="key-text">
              in sunlight now <b>{sharePct === null ? "…" : `${sharePct}${NBSP}%`}</b> (gold, with a gold edge){" "}
              <EvidenceBadge title="Share of the map in sunlight" evidence={litEvidence} value={sharePct === null ? undefined : `${sharePct} %`} />
            </span>
          </li>
          <li>
            <span className="key-swatch shadow" aria-hidden="true" />
            <span className="key-text">
              in shadow <b>{sharePct === null ? "…" : `${(100 - Number(sharePct)).toFixed(1)}${NBSP}%`}</b> (darker)
            </span>
          </li>
          <li>
            <span className="key-dot lit" aria-hidden="true" />
            <span>site in sunlight{pins ? ` (${pins.lit})` : ""}</span>
            <span className="key-dot shadow" aria-hidden="true" />
            <span>in shadow{pins ? ` (${pins.shadow})` : ""}</span>
          </li>
          <li>
            <span className="key-dot selected lit" aria-hidden="true" />
            <span>this site</span>
            {hasSunLine ? (
              <>
                <span className="key-line" aria-hidden="true" />
                <span>toward the Sun</span>
              </>
            ) : null}
            <span className="key-dash" aria-hidden="true" />
            <span>latitude ring</span>
          </li>
        </ul>
        <p className="relief-key-note">
          Worked out here from the 653{NBSP}m mesh, with the Sun as a point. Shading is an illustration, not a measurement.
        </p>
      </div>
    </div>
  );
}
