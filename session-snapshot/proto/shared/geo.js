// shared/geo.js — geometry of the LUNARSEYE app, ported 1:1 from apps/web/src/shared/lib/{terrain/polar.ts, geo/selenographic.ts}.
// Conventions (do not change them, the real data depends on them):
//   * Moon reference sphere R = 1 737 400 m. Frame MOON_ME: +X toward 0°N 0°E, +Y toward 0°N 90°E, +Z north. Latitude is planetocentric, longitude is EAST.
//   * South polar stereographic MAP PLANE (metres, true scale at the pole): map x points toward 90°E, map y toward 0°E.
//     The scene grid (scene-384.json) is row-major, row 0 = top edge = map y = +half_extent, col 0 = left edge = map x = -half_extent.
//   * three.js LOCAL frame used by the real terrain scene (km, Y up, pole at the origin):  local = (x_me, -(z_me + R), y_me) / 1000.
//     So local +X = toward 0°E (map up), local +Z = toward 90°E (map right), local +Y = up at the pole.
//   * Sun/Earth directions in the API (direction_moon_me) are MOON_ME unit vectors; a MOON_ME DIRECTION d maps to the local frame as (dx, -dz, dy).
export const R = 1_737_400;
export const RAD = Math.PI / 180;

/** MOON_ME position (m) of a map-plane point (m) at height h (m) above the sphere. */
export function mapToMoonMe(mx, my, h = 0) {
  const rho = Math.hypot(mx, my);
  const colat = 2 * Math.atan(rho / (2 * R));
  const lon = rho === 0 ? 0 : Math.atan2(mx, my);
  const r = R + h;
  const horiz = r * Math.sin(colat);
  return [horiz * Math.cos(lon), horiz * Math.sin(lon), -r * Math.cos(colat)];
}

/** Map-plane coordinates (m) of a planetocentric point in the southern hemisphere. */
export function latLonToMap(latDeg, lonDeg) {
  const colat = (90 + latDeg) * RAD;
  const rho = 2 * R * Math.tan(colat / 2);
  const lon = lonDeg * RAD;
  return [rho * Math.sin(lon), rho * Math.cos(lon)];
}

/** Inverse: map-plane (m) -> {latDeg, lonDeg(0..360)}. */
export function mapToLatLon(mx, my) {
  const rho = Math.hypot(mx, my);
  const colat = 2 * Math.atan(rho / (2 * R));
  let lon = rho === 0 ? 0 : Math.atan2(mx, my) / RAD;
  if (lon < 0) lon += 360;
  return { latDeg: colat / RAD - 90, lonDeg: lon };
}

/** MOON_ME position (m) -> map-plane (m) and height above the sphere (m). Works for any point in the southern hemisphere. */
export function moonMeToMap([x, y, z]) {
  const r = Math.hypot(x, y, z);
  const colat = Math.acos(Math.max(-1, Math.min(1, -z / r)));
  const lon = Math.atan2(y, x);
  const rho = 2 * R * Math.tan(colat / 2);
  return { mx: rho * Math.sin(lon), my: rho * Math.cos(lon), h: r - R };
}

export function moonMeToLocalKm([x, y, z]) { return [x / 1000, -(z + R) / 1000, y / 1000]; }
export function dirToLocal([x, y, z]) { return [x, -z, y]; }
/** Map-plane point + height -> three.js local km. */
export function mapToLocalKm(mx, my, h = 0) { return moonMeToLocalKm(mapToMoonMe(mx, my, h)); }

/** MOON_ME unit vector of a lat/lon (deg). */
export function latLonToVec(latDeg, lonDeg, radius = 1) {
  const la = latDeg * RAD, lo = lonDeg * RAD, c = Math.cos(la);
  return [radius * c * Math.cos(lo), radius * c * Math.sin(lo), radius * Math.sin(la)];
}
/** three.js globe scene frame of the real app's Moon globe: scene = (x_me, z_me, -y_me), unit = 1 lunar radius. */
export function vecToGlobeScene([x, y, z]) { return [x, z, -y]; }

export const fmtLat = (d, k = 3) => `${Math.abs(d).toFixed(k)}°${d < 0 ? "S" : "N"}`;
export const fmtLon = (d, k = 3) => `${(((d % 360) + 360) % 360).toFixed(k)}°E`;
