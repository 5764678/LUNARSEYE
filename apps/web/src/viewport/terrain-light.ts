import type { Vec3 } from "@/shared/lib/geo/selenographic";

/**
 * Direction toward the fill lamp for the terrain view, in the local frame (+Y up): 30 degrees
 * above the horizon, on the side away from the Sun. It lifts the shadows to a neutral grey so
 * crater floors and "no data" are not the same black as the background. A display choice,
 * not a measurement: the HUD says "Illustration, not a measurement".
 */
export function fillLightDirection(sun: Vec3, elevationDeg = 30): Vec3 {
  const horizontal = Math.hypot(sun[0], sun[2]);
  // A Sun straight overhead has no side: pick a fixed one.
  const [hx, hz] = horizontal < 1e-6 ? [1, 0] : [-sun[0] / horizontal, -sun[2] / horizontal];
  const elevation = (elevationDeg * Math.PI) / 180;
  const c = Math.cos(elevation);
  return [hx * c, Math.sin(elevation), hz * c];
}
