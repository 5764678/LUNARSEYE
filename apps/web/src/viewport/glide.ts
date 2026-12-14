import { selenographicToScene } from "@/shared/lib/geo/selenographic";

import { dampAngle, damp, TAU, wrapPi } from "./motion";

/** Camera angles in the three.js `Spherical` convention (Y up): theta about Y from +Z, phi from +Y. */
export interface PolarAngles {
  theta: number;
  phi: number;
}

/** The latitude the globe camera looks from: over the south polar region. */
export const POLAR_VIEW_LATITUDE_DEG = -80;

/** Camera angles for a view from over the south polar region on a site's meridian. */
export function polarViewAngles(siteLongitudeDeg: number, latitudeDeg = POLAR_VIEW_LATITUDE_DEG): PolarAngles {
  const [x, y, z] = selenographicToScene(latitudeDeg, siteLongitudeDeg, 1);
  return { theta: Math.atan2(x, z), phi: Math.acos(Math.max(-1, Math.min(1, y))) };
}

/** The camera never goes exactly over the pole: looking straight along its own up vector is undefined. */
export const POLE_TILT_RAD = 0.012;

/**
 * The Overview's first view: straight over the south pole (0.7 degrees off the axis, so the pole is
 * at the centre of the picture), 0 degrees E at the top and 90 degrees E on the right as seen from
 * above the pole, the cap with its 27 sites in the frame. `theta` is a quarter turn so that the
 * 0 degrees E side is the top of the screen. `distance` is in lunar radii from the Moon's centre.
 */
export const POLE_VIEW = { theta: Math.PI / 2, phi: Math.PI - POLE_TILT_RAD, distance: 1.7 } as const;

/** Angular distance (radians) below which a glide is finished and snaps onto its goal (~0.2 deg). */
const GLIDE_REST = 0.004;

export interface GlideStep extends PolarAngles {
  done: boolean;
}

/** One frame of the glide: exponential approach along the shortest arc, snapping at the end. */
export function stepGlide(current: PolarAngles, goal: PolarAngles, dt: number, tau: number = TAU.glide): GlideStep {
  const remaining = Math.abs(wrapPi(goal.theta - current.theta)) + Math.abs(goal.phi - current.phi);
  if (remaining < GLIDE_REST) return { theta: goal.theta, phi: goal.phi, done: true };
  return {
    theta: dampAngle(current.theta, goal.theta, tau, dt),
    phi: damp(current.phi, goal.phi, tau, dt),
    done: false,
  };
}

/** Spherical offset of a camera from its target. */
export interface Offset {
  radius: number;
  theta: number;
  phi: number;
}

export function offsetFromVector(x: number, y: number, z: number): Offset {
  const radius = Math.hypot(x, y, z);
  return { radius, theta: Math.atan2(x, z), phi: radius === 0 ? 0 : Math.acos(Math.max(-1, Math.min(1, y / radius))) };
}

export function vectorFromOffset({ radius, theta, phi }: Offset): [number, number, number] {
  const s = Math.sin(phi) * radius;
  return [s * Math.sin(theta), Math.cos(phi) * radius, s * Math.cos(theta)];
}

/** Terrain glide: the camera target and its offset ease together; theta takes the short way. */
export interface Flight {
  target: [number, number, number];
  offset: Offset;
}

const FLIGHT_REST_KM = 0.05;
const FLIGHT_REST_ANGLE = 0.003;

export function stepFlight(current: Flight, goal: Flight, dt: number, tau: number = TAU.glide): Flight & { done: boolean } {
  const gap =
    Math.hypot(goal.target[0] - current.target[0], goal.target[1] - current.target[1], goal.target[2] - current.target[2]) +
    Math.abs(goal.offset.radius - current.offset.radius);
  const turn = Math.abs(wrapPi(goal.offset.theta - current.offset.theta)) + Math.abs(goal.offset.phi - current.offset.phi);
  if (gap < FLIGHT_REST_KM && turn < FLIGHT_REST_ANGLE) return { ...goal, done: true };
  return {
    target: [
      damp(current.target[0], goal.target[0], tau, dt),
      damp(current.target[1], goal.target[1], tau, dt),
      damp(current.target[2], goal.target[2], tau, dt),
    ],
    offset: {
      radius: damp(current.offset.radius, goal.offset.radius, tau, dt),
      theta: dampAngle(current.offset.theta, goal.offset.theta, tau, dt),
      phi: damp(current.offset.phi, goal.offset.phi, tau, dt),
    },
    done: false,
  };
}
