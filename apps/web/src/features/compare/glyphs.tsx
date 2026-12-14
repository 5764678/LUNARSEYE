/**
 * Small neutral glyphs for a direction. They are grey (the text colour), never red or green:
 * ahead or behind, higher or lower, is a rank and a direction, not a pass or a fail.
 * Filled triangle up = ahead; outlined triangle down = behind (the same pair the Measures
 * table uses for best and worst); a thin arrow = which way is better.
 */
export function Ahead({ size = 12 }: { size?: number }) {
  return (
    <svg className="glyph" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M8 3.4l5 9H3z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Behind({ size = 12 }: { size?: number }) {
  return (
    <svg className="glyph" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M8 12.6l-5-9h10z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Which way is better on a measure: up for higher, down for lower. */
export function Better({ dir, size = 14 }: { dir: "up" | "down"; size?: number }) {
  return (
    <svg className="glyph" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d={dir === "up" ? "M8 13V3M4.2 6.8L8 3l3.8 3.8" : "M8 3v10M4.2 9.2L8 13l3.8-3.8"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
