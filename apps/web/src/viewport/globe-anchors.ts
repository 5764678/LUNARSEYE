import { selenographicToBodyFixed, selenographicToScene, type Vec3 } from "@/shared/lib/geo/selenographic";
import {
  latLonOf,
  MERIDIAN_LONGITUDES_DEG,
  RING_LATITUDES_DEG,
  terminatorCrossingsDeg,
} from "@/shared/lib/globe/polar";

import type { Anchor } from "./globe-projection";

/** Names of the anchors the overlay asks the probe for. One place, so a typo cannot hide. */
export const anchorId = {
  site: (id: string) => `site:${id}`,
  pole: "pole",
  poleEast0: "pole-0e",
  poleEast90: "pole-90e",
  ring: (latDeg: number) => `ring:${latDeg}`,
  meridian: (lonDeg: number) => `meridian:${lonDeg}`,
  /** Where the day/night line crosses a ring (k = 0 or 1). */
  line: (latDeg: number, k: number) => `line:${latDeg}:${k}`,
  /** A point a little way from that crossing toward the Sun, to tell which side is day. */
  lineSun: (latDeg: number, k: number) => `line-sun:${latDeg}:${k}`,
} as const;

/** Radius the pins and their anchors sit at (lunar radii). */
export const PIN_SURFACE = 1.002;
/** The ring tags sit on the rings at this east longitude. */
export const RING_TAG_LON_DEG = 135;
/** The meridian tags sit just inside the 80 degree S ring, where there are no pins. */
export const MERIDIAN_TAG_LAT_DEG = -81.4;

/** How far (as a fraction of the radius) toward the Sun the "which side is day" point lies: about 2.3 degrees. */
const SUN_SIDE_STEP = 0.04;

/** A named place on the Moon: the overlay asks where it is on screen. */
export interface AnchorSpec {
  id: string;
  latDeg: number;
  lonDeg: number;
  /** Lunar radii from the centre (the 3D view lifts pins a little off the surface). */
  radius: number;
}

/**
 * Every place the overlay needs: the pins, the pole and two reference points for the compass, a
 * tag spot on each ring and each meridian, and where the day/night line crosses each ring.
 */
export function anchorSpecs(
  sites: ReadonlyArray<{ id: string; latitude_deg: number; longitude_deg: number }>,
  sunBodyFixed: Vec3 | null,
): AnchorSpec[] {
  const out: AnchorSpec[] = sites.map((s) => ({
    id: anchorId.site(s.id),
    latDeg: s.latitude_deg,
    lonDeg: s.longitude_deg,
    radius: PIN_SURFACE,
  }));
  out.push(
    { id: anchorId.pole, latDeg: -90, lonDeg: 0, radius: 1 },
    { id: anchorId.poleEast0, latDeg: -88, lonDeg: 0, radius: 1 },
    { id: anchorId.poleEast90, latDeg: -88, lonDeg: 90, radius: 1 },
  );
  for (const lat of RING_LATITUDES_DEG) out.push({ id: anchorId.ring(lat), latDeg: lat, lonDeg: RING_TAG_LON_DEG, radius: 1.002 });
  for (const lon of MERIDIAN_LONGITUDES_DEG)
    out.push({ id: anchorId.meridian(lon), latDeg: MERIDIAN_TAG_LAT_DEG, lonDeg: lon, radius: 1.002 });

  if (sunBodyFixed) {
    const len = Math.hypot(...sunBodyFixed) || 1;
    const sun: Vec3 = [sunBodyFixed[0] / len, sunBodyFixed[1] / len, sunBodyFixed[2] / len];
    for (const lat of RING_LATITUDES_DEG) {
      terminatorCrossingsDeg(sun, lat).forEach((lon, k) => {
        const p = selenographicToBodyFixed(lat, lon);
        const toward = latLonOf([p[0] + SUN_SIDE_STEP * sun[0], p[1] + SUN_SIDE_STEP * sun[1], p[2] + SUN_SIDE_STEP * sun[2]]);
        out.push(
          { id: anchorId.line(lat, k), latDeg: lat, lonDeg: lon, radius: 1.002 },
          { id: anchorId.lineSun(lat, k), latDeg: toward.latDeg, lonDeg: toward.lonDeg, radius: 1.002 },
        );
      });
    }
  }
  return out;
}

/** The anchors in scene space, for the 3D view's probe. */
export function buildAnchors(
  sites: ReadonlyArray<{ id: string; latitude_deg: number; longitude_deg: number }>,
  sunBodyFixed: Vec3 | null,
): Anchor[] {
  return anchorSpecs(sites, sunBodyFixed).map((a) => ({
    id: a.id,
    position: selenographicToScene(a.latDeg, a.lonDeg, a.radius),
  }));
}
