import { POLE_VIEW } from "./glide";

/** Radius of a site's pin head on the globe, in lunar radii (7.8 km), at the first view. */
export const PIN_RADIUS = 0.0045;

/**
 * Pins keep about the same size on screen as the visitor zooms: the globe is `distance - 1` lunar
 * radii from the camera to the surface, so the scale follows that, clamped so a pin never
 * vanishes when zoomed out nor swallows the surface when zoomed in. 1 at the first view.
 */
export function pinZoomScale(cameraDistance: number): number {
  const s = (cameraDistance - 1) / (POLE_VIEW.distance - 1);
  return Math.min(3.5, Math.max(0.45, s));
}
