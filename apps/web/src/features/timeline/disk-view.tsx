"use client";

import { useId } from "react";

import type { HorizonMaskOut } from "@/shared/api/client";

import { discCentre, findSpot, maskElevation, type Box } from "./disc";
import { bodyState } from "./calendar";
import type { Name, Reading } from "./reading";

const SIZE = 148;
/** One character of the 12 px mono face. */
const CH = 7.2;
const f1 = (v: number) => v.toFixed(1);

/**
 * The body against the terrain skyline as seen from the site, to scale: the same degrees per
 * pixel up and across, and (through `span`) the same for the Sun and the Earth. When the body
 * is below the skyline its hidden part is hatched and an arrow says how many degrees below,
 * so this is never an empty box. It illustrates the computed geometry; the numbers beside it
 * are the computed values, not measurements of this drawing.
 */
export function DiskView({
  mask,
  name,
  reading,
  span,
}: {
  mask: Pick<HorizonMaskOut, "azimuth_deg" | "elevation_deg"> | null;
  name: Name;
  reading: Reading;
  /** Height of the picture in degrees; shared by both bodies. */
  span: number;
}) {
  const id = useId();
  const { azimuthDeg, elevationDeg, radiusDeg, skylineDeg, visible } = reading;
  const k = SIZE / span;
  const yc = discCentre({ elevationDeg, radiusDeg, skylineDeg }, span);
  const Y = (el: number) => SIZE / 2 - (el - yc) * k;
  const cx = SIZE / 2;
  const cy = Y(elevationDeg);
  const rp = radiusDeg * k;

  const hasMask = mask?.azimuth_deg && mask.elevation_deg && mask.elevation_deg.length > 0;
  const points: Array<[number, number]> = [];
  if (hasMask) {
    for (let s = 0; s <= 60; s += 1) {
      const dz = -span / 2 + (span * s) / 60;
      points.push([SIZE / 2 + dz * k, Y(maskElevation(mask!.azimuth_deg!, mask!.elevation_deg!, azimuthDeg + dz))]);
    }
  }
  const line = points.length ? `M${points.map(([x, y]) => `${f1(x)},${f1(y)}`).join("L")}` : "";
  const ground = line ? `${line}L${SIZE},${SIZE + 2}L0,${SIZE + 2}Z` : "";

  // Faint degree lines, and the 0° flat-horizon line, which is labelled.
  const step = span <= 3.5 ? 0.5 : span <= 8.5 ? 1 : 2;
  const lo = yc - span / 2;
  const hi = yc + span / 2;
  const rules: number[] = [];
  let zeroY: number | null = null;
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) {
    const y = Y(v);
    if (y < 11 || y > SIZE - 14) continue;
    if (Math.abs(v) < 1e-9) zeroY = y;
    else rules.push(y);
  }

  // Labels go to the free spot nearest where they belong: never on the disc, the arrow or each other.
  const scaleBar: Box = { x0: SIZE - 10 - k, y0: SIZE - 26, x1: SIZE - 5, y1: SIZE - 3 };
  const taken: Box[] = [scaleBar];
  const onDisc = { cx, cy, r: rp };
  let arrow: { x: number; yEnd: number; yStart: number; label: string; lx: number; ly: number; anchor: "start" | "end"; chip: Box | null } | null = null;
  if (skylineDeg !== null && Math.abs(reading.clearanceDeg) >= 0.08 && Math.abs(cy - Y(skylineDeg)) > 10) {
    const yS = Y(skylineDeg);
    const label = `${Math.abs(reading.clearanceDeg).toFixed(1)}°`;
    const lw = label.length * 8.4;
    const ly = (cy + yS) / 2 + 5;
    // The arrow stands beside the disc on the side with room for its label. With no such room
    // (a big disc) it stands at the edge and the label sits on a dark chip over the disc.
    const rightX = cx + rp + 14;
    const leftX = cx - rp - 14;
    let x = rightX;
    let anchor: "start" | "end" = "start";
    let chip: Box | null = null;
    if (rightX + 7 + lw > SIZE - 4) {
      if (leftX - 7 - lw >= 4) {
        x = leftX;
        anchor = "end";
      } else {
        x = 8;
        chip = { x0: x + 5, y0: ly - 14, x1: x + 5 + lw + 4, y1: ly + 4 };
      }
    }
    const lx = chip ? x + 7 : anchor === "start" ? x + 7 : x - 7;
    arrow = { x, yEnd: cy, yStart: yS, label, lx, ly, anchor, chip };
    taken.push(chip ?? { x0: anchor === "start" ? lx : lx - lw, y0: ly - 14, x1: anchor === "start" ? lx + lw : lx, y1: ly + 3 }, { x0: x - 6, y0: Math.min(cy, yS) - 1, x1: x + 6, y1: Math.max(cy, yS) + 1 });
  }
  const labels: Array<{ text: string; x: number; y: number; className: string }> = [];
  const put = (text: string, wantX: number, wantY: number, reach: number, className: string, disc = true) => {
    const spot = findSpot(taken, SIZE, text.length * CH, 13, wantX, wantY, reach, disc ? onDisc : undefined);
    if (!spot) return false;
    taken.push(spot);
    labels.push({ text, x: spot.x0, y: spot.y1 - 2, className });
    return true;
  };
  if (zeroY !== null) {
    if (!put("0° flat horizon", 4, zeroY - 15, 14, "flat")) put("flat 0°", 4, zeroY - 15, 34, "flat");
  }
  const state = bodyState(visible);
  if (state === "part") put(`${Math.round(visible * 100)} % in view`, cx + rp + 6, cy - 7, 80, "state");
  else if (state === "hidden") put("hidden", cx + rp + 6, cy - 7, 60, "state");
  if (points.length) {
    const yEnd = points[points.length - 1]![1];
    const w = "terrain skyline".length * CH;
    if (!put("terrain skyline", SIZE - 5 - w, yEnd - 16, 46, "skyline")) put("skyline", SIZE - 5 - "skyline".length * CH, yEnd - 16, 46, "skyline");
  }

  const tip = (y: number, dir: number, x: number) => `M${f1(x - 3.5)},${f1(y - dir * 6)}L${f1(x)},${f1(y)}L${f1(x + 3.5)},${f1(y - dir * 6)}`;
  const hue = name === "Sun" ? "sun" : "earth";
  return (
    <figure className="cal-disc">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} role="img" aria-label={`${name} disc against the terrain skyline, to scale`}>
        <defs>
          <clipPath id={`${id}-box`}>
            <rect width={SIZE} height={SIZE} rx={4} />
          </clipPath>
          {ground ? (
            <clipPath id={`${id}-ground`}>
              <path d={ground} />
            </clipPath>
          ) : null}
          <pattern id={`${id}-hatch`} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1={0} y1={0} x2={0} y2={5} className="hatch" />
          </pattern>
        </defs>
        <g clipPath={`url(#${id}-box)`}>
          <rect width={SIZE} height={SIZE} className="plate" />
          {rules.map((y) => (
            <line key={y} x1={0} x2={SIZE} y1={f1(y)} y2={f1(y)} className="rule" />
          ))}
          <circle cx={f1(cx)} cy={f1(cy)} r={f1(rp)} className={`body ${hue}`} />
          {ground ? <path d={ground} className="ground" /> : null}
          {zeroY !== null ? <line x1={0} x2={SIZE} y1={f1(zeroY)} y2={f1(zeroY)} className="zero" /> : null}
          <circle cx={f1(cx)} cy={f1(cy)} r={f1(rp)} className={`body dim ${hue}`} />
          {ground ? (
            <g clipPath={`url(#${id}-ground)`}>
              <circle cx={f1(cx)} cy={f1(cy)} r={f1(rp)} fill={`url(#${id}-hatch)`} />
            </g>
          ) : null}
          {line ? <path d={line} className="skyline" /> : null}
          <circle cx={f1(cx)} cy={f1(cy)} r={f1(rp)} className="outline" />
          {arrow ? (
            <g className="dim-arrow">
              <line x1={f1(cx)} x2={f1(arrow.x + 4)} y1={f1(cy)} y2={f1(cy)} className="lead" />
              <line x1={f1(arrow.x)} x2={f1(arrow.x)} y1={f1(arrow.yStart)} y2={f1(arrow.yEnd)} />
              <path d={tip(arrow.yEnd, Math.sign(arrow.yEnd - arrow.yStart), arrow.x)} />
              <path d={tip(arrow.yStart, -Math.sign(arrow.yEnd - arrow.yStart), arrow.x)} />
              {arrow.chip ? <rect x={f1(arrow.chip.x0)} y={f1(arrow.chip.y0)} width={f1(arrow.chip.x1 - arrow.chip.x0)} height={f1(arrow.chip.y1 - arrow.chip.y0)} rx={3} className="chip" /> : null}
              <text x={f1(arrow.lx)} y={f1(arrow.ly)} textAnchor={arrow.anchor} className="big">{arrow.label}</text>
            </g>
          ) : null}
          {labels.map((l) => (
            <text key={l.text} x={f1(l.x)} y={f1(l.y)} className={`label ${l.className}`}>
              {l.text}
            </text>
          ))}
          <g className="dim-arrow">
            <path d={`M${f1(SIZE - 8 - k)},${SIZE - 9}V${SIZE - 5}H${f1(SIZE - 8)}V${SIZE - 9}`} />
            <text x={f1(SIZE - 8 - k / 2)} y={SIZE - 12} textAnchor="middle" className="label">1°</text>
          </g>
        </g>
        <rect x={0.5} y={0.5} width={SIZE - 1} height={SIZE - 1} rx={4} className="frame" />
      </svg>
    </figure>
  );
}
