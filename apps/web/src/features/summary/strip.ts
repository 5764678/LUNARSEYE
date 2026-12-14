/**
 * Layout for a dot strip: one dot per site on a single axis, the selected site marked, the
 * median dashed. Pure. Dots that would touch stack upward in levels, so no dot hides another and
 * every one of the 27 stays countable.
 */

export interface StripInput {
  id: string;
  value: number;
}

export interface StripOptions {
  selectedId: string;
  /** The axis ends. A value beyond them is drawn at the end as a hollow dot (`beyond`). */
  min: number;
  max: number;
  /** Plot width in px (the axis, not the whole chart). */
  width: number;
  /** Dot radius in px. */
  radius: number;
  scale?: "linear" | "log";
}

export interface StripDot {
  id: string;
  /** Pixel position along the axis, 0 to `width`. */
  x: number;
  /** 0 sits on the axis; each level is one dot higher. */
  level: number;
  selected: boolean;
  /** The value lies outside the axis, so the dot sits on its end. */
  beyond: boolean;
}

export interface StripLayout {
  dots: StripDot[];
  levels: number;
  /** Where the median falls, or null with no values. */
  medianX: number | null;
}

/** 0 to 1 along the axis (not clamped). Log scale needs `min > 0`. */
export function axisFraction(value: number, min: number, max: number, scale: "linear" | "log" = "linear"): number {
  if (scale === "log") {
    const floor = Math.max(value, min);
    return Math.log(floor / min) / Math.log(max / min);
  }
  return (value - min) / (max - min);
}

export function layoutStrip(items: readonly StripInput[], median: number | null, opts: StripOptions): StripLayout {
  const { min, max, width, radius, scale = "linear" } = opts;
  const place = (v: number) => Math.min(1, Math.max(0, axisFraction(v, min, max, scale))) * width;
  const gap = radius * 2 + 1;

  // The selected site goes first so it always sits on the axis; the rest stack around it.
  const ordered = [...items].sort((a, b) => {
    if (a.id === opts.selectedId) return -1;
    if (b.id === opts.selectedId) return 1;
    return a.value - b.value;
  });
  const placed: StripDot[] = [];
  for (const item of ordered) {
    const x = place(item.value);
    let level = 0;
    while (placed.some((d) => d.level === level && Math.abs(d.x - x) < gap)) level += 1;
    placed.push({
      id: item.id,
      x,
      level,
      selected: item.id === opts.selectedId,
      beyond: item.value > max || (scale === "linear" && item.value < min),
    });
  }
  return {
    dots: placed,
    levels: placed.reduce((m, d) => Math.max(m, d.level + 1), 0),
    medianX: median === null ? null : place(median),
  };
}
