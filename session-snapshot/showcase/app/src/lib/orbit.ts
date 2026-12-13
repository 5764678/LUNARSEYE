import { DEG, TAU, clamp } from './math'

/** One-way light time in seconds for a distance in kilometres (c = 299,792.458 km/s). */
export function lightTimeSeconds(km: number): number {
  return km / 299792.458
}

/** Whole Martian solar days elapsed since landing (landing day is Sol 0, as NASA numbers the mission). */
export function marsSol(nowMs: number, landingMs: number, solLengthS: number): number {
  return Math.max(0, Math.floor((nowMs - landingMs) / 1000 / solLengthS))
}

const EPOCH_MS = Date.UTC(2026, 11, 13, 2, 27, 48)
const EPOCH_LAT_DEG = -22.878
const EPOCH_LON_DEG = -144.739
const EARTH_ROTATION_RAD_S = 7.2921159e-5

/**
 * Illustrative circular-orbit ground track, anchored to one real fix of the station (13 Dec 2026, 02:27:48 UTC).
 * It is only ever shown when no live fix is available and is always labelled "Modelled".
 */
export function modelIssGroundTrack(
  tMs: number,
  inclinationDeg: number,
  periodMin: number,
): { lat: number; lon: number } {
  const inc = inclinationDeg * DEG
  const n = TAU / (periodMin * 60)
  const u0 = Math.asin(clamp(Math.sin(EPOCH_LAT_DEG * DEG) / Math.sin(inc), -1, 1))
  const lonInertial0 = Math.atan2(Math.cos(inc) * Math.sin(u0), Math.cos(u0))
  const offset = EPOCH_LON_DEG * DEG - lonInertial0
  const dt = (tMs - EPOCH_MS) / 1000
  const u = u0 + n * dt
  const lat = Math.asin(Math.sin(inc) * Math.sin(u))
  let lon = offset + Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u)) - EARTH_ROTATION_RAD_S * dt
  lon = ((((lon + Math.PI) % TAU) + TAU) % TAU) - Math.PI
  return { lat: lat / DEG, lon: lon / DEG }
}
