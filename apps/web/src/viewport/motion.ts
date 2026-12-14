/**
 * Frame-rate independent easing for the 3D views.
 *
 * Every smoothing step is `x += (target - x) * (1 - exp(-dt / tau))`. Chaining steps adds up
 * the same at 30, 60 or 120 Hz, which a fixed per-frame factor (the old OrbitControls
 * damping) does not. 95 % of the way is reached after 3 tau.
 */

/** Time constants in seconds. */
export const TAU = {
  /** Camera glide to the next site: 95 % in 0.75 s, a long expo-out tail. */
  glide: 0.25,
  /** Marker hover and ring pop: 95 % in about 165 ms. */
  pop: 0.055,
  /** First reveal of the SPICE light on the globe: 95 % in 0.6 s. */
  light: 0.2,
} as const;

/** A stalled frame (background tab, long task) must not teleport an animation. */
export const MAX_DT = 0.1;

export function damp(current: number, target: number, tau: number, dt: number): number {
  if (tau <= 0) return target;
  const step = Math.min(Math.max(dt, 0), MAX_DT);
  return current + (target - current) * (1 - Math.exp(-step / tau));
}

/** Wraps an angle to [-pi, pi). */
export function wrapPi(angle: number): number {
  const twoPi = 2 * Math.PI;
  return ((((angle + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
}

/** `damp` along the shortest arc (longitudes, azimuths). Radians. */
export function dampAngle(current: number, target: number, tau: number, dt: number): number {
  return current + damp(0, wrapPi(target - current), tau, dt);
}
