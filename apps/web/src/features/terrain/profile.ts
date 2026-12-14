/**
 * A cross-section of the ground along the Sun's compass bearing, with the Sun's ray drawn on it.
 * Everything is read off the terrain mesh the page already has (653 m spacing) plus the Sun's
 * azimuth and elevation from the site timeline. Pure functions: no React, no fetch.
 *
 * Geometry: the ground point at distance s along the great circle from the site sits at angle
 * phi = s / R round the Moon's centre. A straight ray from radius R0 at elevation e crosses that
 * angle at radius r = R0 cos e / cos(phi + e), so its height above the reference sphere is
 * r - R. Heights above the sphere are what the mesh stores, so ground and ray compare directly,
 * and the Moon's curvature is in both.
 */
import { latLonToMap, REFERENCE_RADIUS_M, sceneHeightAt } from "@/shared/lib/terrain/polar";

import type { MeshGrid } from "./lit";

const RAD = Math.PI / 180;

export interface ProfilePoint {
  /** Distance along the bearing from the site (m). */
  s: number;
  /** Ground height above the reference sphere (m), from the mesh. */
  ground: number;
  /** The Sun's ray height above the reference sphere at the same distance (m). */
  ray: number;
}

export interface SunProfile {
  points: ProfilePoint[];
  /** Ray origin: mesh height at the site plus the observer's eye height (m). */
  originM: number;
  /** Where the ray first meets the ground (m from the site), or null if it never does within the profile. */
  blockedAtM: number | null;
  blockedGroundM: number | null;
  /** How far the ground is above the ray there (m). */
  blockedClearanceM: number | null;
  /** The highest the ground rises in the sky as seen from the site, in degrees, and how far away that is. */
  crestDeg: number | null;
  crestAtM: number | null;
  /** The ground there, so the chart can mark it (m above the sphere). */
  crestGroundM: number | null;
  /** The profile stops here (m): the length asked for, or where the mesh ends. */
  endsAtM: number;
}

/**
 * Where a point `arcM` from the site along `bearingDeg` is, as map-plane coordinates.
 * The great circle is walked in MOON_ME and projected with the scene's own stereographic maths.
 */
export function mapPointAlongBearing(
  latDeg: number,
  lonDeg: number,
  bearingDeg: number,
  arcM: number,
): [number, number] {
  const lat = latDeg * RAD;
  const lon = lonDeg * RAD;
  const az = bearingDeg * RAD;
  const u: [number, number, number] = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  const north: [number, number, number] = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)];
  const east: [number, number, number] = [-Math.sin(lon), Math.cos(lon), 0];
  const d = [0, 1, 2].map((k) => Math.cos(az) * north[k]! + Math.sin(az) * east[k]!);
  const phi = arcM / REFERENCE_RADIUS_M;
  const p = [0, 1, 2].map((k) => u[k]! * Math.cos(phi) + d[k]! * Math.sin(phi));
  const pLat = Math.asin(Math.max(-1, Math.min(1, p[2]!))) / RAD;
  const pLon = Math.atan2(p[1]!, p[0]!) / RAD;
  return latLonToMap(pLat, pLon);
}

/** Height (m above the sphere) of a straight ray from radius `originRadiusM` at `elevationDeg`, above ground arc `arcM` away. */
export function rayHeightAt(originRadiusM: number, elevationDeg: number, arcM: number): number {
  const e = elevationDeg * RAD;
  const phi = arcM / REFERENCE_RADIUS_M;
  return (originRadiusM * Math.cos(e)) / Math.cos(phi + e) - REFERENCE_RADIUS_M;
}

export function sunProfile(args: {
  grid: MeshGrid;
  latDeg: number;
  lonDeg: number;
  /** Compass bearing of the Sun at the site, clockwise from north. */
  bearingDeg: number;
  /** The Sun's elevation above the site's flat horizon (degrees; negative when below it). */
  sunElevationDeg: number;
  observerHeightM: number;
  maxM: number;
}): SunProfile | null {
  const { grid, latDeg, lonDeg, bearingDeg, sunElevationDeg, observerHeightM, maxM } = args;
  const spacing = (2 * grid.halfExtentM) / (grid.gridSize - 1);
  const stepM = spacing / 2;
  const [x0, y0] = latLonToMap(latDeg, lonDeg);
  const h0 = sceneHeightAt(grid.heights, grid.gridSize, grid.halfExtentM, x0, y0);
  if (h0 === null) return null;
  const originM = h0 + observerHeightM;
  const originRadius = REFERENCE_RADIUS_M + originM;

  const points: ProfilePoint[] = [];
  let blockedAtM: number | null = null;
  let blockedGroundM: number | null = null;
  let blockedClearanceM: number | null = null;
  let crestDeg: number | null = null;
  let crestAtM: number | null = null;
  let crestGroundM: number | null = null;
  let endsAtM = 0;

  for (let s = 0; s <= maxM + 1e-6; s += stepM) {
    const [mx, my] = mapPointAlongBearing(latDeg, lonDeg, bearingDeg, s);
    const ground = s === 0 ? h0 : sceneHeightAt(grid.heights, grid.gridSize, grid.halfExtentM, mx, my);
    if (ground === null) break; // the mesh ends (or has a hole) here
    const e = sunElevationDeg * RAD;
    const phi = s / REFERENCE_RADIUS_M;
    if (phi + e >= Math.PI / 2 - 1e-6) break;
    const ray = rayHeightAt(originRadius, sunElevationDeg, s);
    points.push({ s, ground, ray });
    endsAtM = s;
    if (s > 0) {
      if (blockedAtM === null && ground >= ray) {
        blockedAtM = s;
        blockedGroundM = ground;
        blockedClearanceM = ground - ray;
      }
      // Angle of the ground above the site's flat horizon, in the vertical plane of the bearing.
      const rg = REFERENCE_RADIUS_M + ground;
      const angle = Math.atan2(rg * Math.cos(phi) - originRadius, rg * Math.sin(phi)) / RAD;
      if (crestDeg === null || angle > crestDeg) {
        crestDeg = angle;
        crestAtM = s;
        crestGroundM = ground;
      }
    }
  }
  if (points.length < 2) return null;
  return { points, originM, blockedAtM, blockedGroundM, blockedClearanceM, crestDeg, crestAtM, crestGroundM, endsAtM };
}
