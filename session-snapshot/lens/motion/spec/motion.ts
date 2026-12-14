// LUNARSEYE motion system: springs, frame-rate-independent damping, one shared ticker, number tween.
// Spec file (not in the product). React 19, R3F 9, drei 10.7, three 0.187, zustand 5.  mass is always 1.

/** Spring presets. zeta = damping / (2*sqrt(stiffness)).  Step-response numbers are COMPUTED (spring-table.mjs), not guessed. */
export const SPRING = {
  /** scroll/scrub-linked progress (the owner's own numbers). zeta 1.50: never overshoots; 90 % in 645 ms, within 2 % in 1066 ms */
  scroll: { stiffness: 100, damping: 30, restDelta: 0.001 },
  /** UI state changes that move (selection pill, list-row highlight). zeta 0.80: +1.5 % overshoot, 90 % in 150 ms */
  ui: { stiffness: 400, damping: 32, restDelta: 0.001 },
  /** big panels, sheets. zeta 0.88: +0.3 %, 90 % in 223 ms */
  uiSoft: { stiffness: 220, damping: 26, restDelta: 0.001 },
  /** marker pop, selection ring. zeta 0.61: +8.7 % overshoot, 90 % in 105 ms. Markers only. */
  pop: { stiffness: 520, damping: 28, restDelta: 0.001 },
  /** headline numbers. zeta 0.98: no overshoot, 90 % in 220 ms, settled in 325 ms */
  number: { stiffness: 300, damping: 34, restDelta: 0.0005 },
  /** camera hop between sites (1-D parameter such as longitude). zeta 1.00: 90 % in 503 ms, settled in 754 ms */
  camera: { stiffness: 60, damping: 15.5, restDelta: 0.0005 },
} as const;

/** Exponential time constants in seconds for x += (target - x) * (1 - exp(-dt / tau)). 95 % of the way after 3 tau. */
export const TAU = {
  follow: 0.06, // camera follows the pointer while dragging (draggingSmoothTime-like): 95 % in 180 ms
  coast: 0.35, // release inertia; today's drei OrbitControls is 0.325 s at 60 Hz, 0.16 s at 120 Hz, 0.65 s at 30 Hz
  glide: 0.28, // site-to-site camera glide: 95 % in 0.84 s
  zoom: 0.12, // wheel / pinch zoom smoothing (today: none, each notch is a 5 % step in one frame)
  light: 0.18, // terminator / sun-direction easing when the epoch jumps (scrub release, window change)
} as const;

/** Frame-rate independent smoothing: identical result at 30, 60 or 120 Hz. Clamp dt so a tab switch cannot teleport. */
export const damp = (current: number, target: number, tau: number, dt: number): number =>
  current + (target - current) * (1 - Math.exp(-Math.min(dt, 0.1) / tau));

const wrapPi = (a: number) => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
/** Same, along the shortest arc (longitudes, azimuths). Radians. */
export const dampAngle = (current: number, target: number, tau: number, dt: number): number =>
  current + wrapPi(target - current) * (1 - Math.exp(-Math.min(dt, 0.1) / tau));

/** Semi-implicit Euler spring step; stable while sqrt(stiffness) * dt < 2 (all presets above at dt <= 0.032). */
export function springStep(s: { x: number; v: number }, target: number, cfg: { stiffness: number; damping: number }, dt: number) {
  const h = Math.min(dt, 0.032);
  s.v += (cfg.stiffness * (target - s.x) - cfg.damping * s.v) * h;
  s.x += s.v * h;
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------------------------------------------------------
// ONE rAF owner. Everything that animates outside CSS (number tweens, the Play clock, camera glides) subscribes here.
// The loop starts with the first subscriber and stops with the last, so an idle page schedules ZERO frames.
type Tick = (dt: number, now: number) => boolean | void; // return false to unsubscribe
const subs = new Set<Tick>();
let raf = 0;
let last = 0;
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const fn of [...subs]) if (fn(dt, now) === false) subs.delete(fn);
  raf = subs.size ? requestAnimationFrame(loop) : 0;
}
export function tick(fn: Tick): () => void {
  subs.add(fn);
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  return () => void subs.delete(fn);
}

// ---------------------------------------------------------------------------------------------------------------
// Number tween that writes textContent directly: zero React renders per frame, no layout shift because the element is
// tabular-nums with a fixed min-inline-size. Snaps when reduced motion is on.
import { useEffect, useRef, type RefObject } from "react";

export function useSpringNumber(
  ref: RefObject<HTMLElement | null>,
  target: number,
  format: (v: number) => string,
  cfg: { stiffness: number; damping: number; restDelta?: number } = SPRING.number,
) {
  const state = useRef<{ x: number; v: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!state.current || prefersReducedMotion()) {
      state.current = { x: target, v: 0 };
      el.textContent = format(target);
      return;
    }
    const s = state.current;
    const eps = (cfg.restDelta ?? 0.0005) * Math.max(1, Math.abs(target));
    return tick((dt) => {
      springStep(s, target, cfg, dt);
      const done = Math.abs(target - s.x) < eps && Math.abs(s.v) < 10 * eps;
      el.textContent = format(done ? target : s.x);
      if (done) { s.x = target; s.v = 0; return false; }
    });
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
}

/* Usage:  const el = useRef<HTMLSpanElement>(null);  useSpringNumber(el, 73.5, (v) => `${v.toFixed(1)} %`);
 *         <span ref={el} className="mono" style={{ minInlineSize: "5.5ch", display: "inline-block", textAlign: "right" }} /> */
