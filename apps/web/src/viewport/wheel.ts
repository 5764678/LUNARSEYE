/**
 * Wheel and touch policy for the 3D views.
 *
 * The page scrolls first: a plain mouse wheel over a canvas must not be swallowed. The view
 * zooms only with Ctrl or Cmd held (a trackpad pinch arrives as a Ctrl wheel), or with two
 * fingers on a touch screen.
 */
export interface WheelLike {
  ctrlKey: boolean;
  metaKey: boolean;
}

export function isZoomWheel(event: WheelLike): boolean {
  return event.ctrlKey || event.metaKey;
}

/** Wheel delta in pixels, whatever unit the browser reports (pixels, lines or pages). */
export function wheelPixels(delta: number, deltaMode: number): number {
  if (deltaMode === 1) return delta * 16;
  if (deltaMode === 2) return delta * 120;
  return delta;
}

/** Zoom rate: one 100 px wheel notch changes the distance by about 13 %. */
const ZOOM_RATE = 0.0012;
/** One event never moves more than about 40 %, however large its delta. */
const MAX_STEP_PX = 280;

/** Distance after one wheel event: scrolling up (negative delta) moves in. Clamped to the range. */
export function zoomedDistance(distance: number, deltaPx: number, min: number, max: number): number {
  const step = Math.max(-MAX_STEP_PX, Math.min(MAX_STEP_PX, deltaPx));
  return Math.max(min, Math.min(max, distance * Math.exp(step * ZOOM_RATE)));
}

export function isMacPlatform(nav: { platform?: string; userAgent?: string } | undefined): boolean {
  const text = `${nav?.platform ?? ""} ${nav?.userAgent ?? ""}`;
  return /\b(Mac|iPhone|iPad|iPod)/i.test(text);
}

export type HintKind = "zoom" | "touch";

export function hintText(kind: HintKind, mac: boolean): string {
  if (kind === "touch") return "Use two fingers to rotate or zoom";
  return mac ? "⌘ + scroll to zoom" : "Ctrl + scroll to zoom";
}
