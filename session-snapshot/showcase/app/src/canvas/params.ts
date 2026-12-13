import type { MissionId } from '../data/missions'
import { TAU } from '../lib/math'

export const MISSION_ORDER: readonly MissionId[] = ['iss', 'perseverance', 'jwst']

export interface BodyParams {
  /** world position of the central body (Earth radius = 1) */
  x: number
  y: number
  r: number
  /** 0 = Earth (cobalt), 1 = Mars (amber) */
  tint: number
}

export interface RingParams {
  cx: number
  cz: number
  a: number
  b: number
  inc: number
  rot: number
  start: number
  sweep: number
}

export interface MissionScene {
  body: BodyParams
  ring: RingParams
  zoom: number
  panX: number
  pitch: number
}

/**
 * Geometry per mission. The engine blends these numbers by the cross-fade weights, so a ring
 * physically opens from a circle into a transfer arc instead of popping between scenes.
 */
export const MISSION_SCENES: Record<MissionId, MissionScene> = {
  iss: {
    body: { x: 0, y: 0, r: 1, tint: 0 },
    ring: { cx: 0, cz: 0, a: 1.3, b: 1.3, inc: 0.9, rot: -0.45, start: 0, sweep: TAU },
    zoom: 1.12,
    panX: 0,
    pitch: 0.36,
  },
  perseverance: {
    body: { x: 1.75, y: 0, r: 0.64, tint: 1 },
    ring: { cx: -0.42, cz: 0, a: 2.17, b: 1.35, inc: 1.2, rot: 0, start: Math.PI, sweep: Math.PI },
    zoom: 0.92,
    panX: 0.42,
    pitch: 0.3,
  },
  jwst: {
    body: { x: -1.85, y: 0, r: 0.4, tint: 0 },
    ring: { cx: 1.95, cz: 0, a: 0.55, b: 0.36, inc: 0.95, rot: 0.3, start: 0, sweep: TAU },
    zoom: 0.96,
    panX: 0,
    pitch: 0.28,
  },
}
