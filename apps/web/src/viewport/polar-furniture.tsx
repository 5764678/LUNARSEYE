"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineDashedMaterial,
  LineLoop,
  LineSegments,
  type Line,
  type Object3D,
} from "three";

import type { Vec3 } from "@/shared/lib/geo/selenographic";
import {
  MERIDIAN_LONGITUDES_DEG,
  meridianPoints,
  RING_LATITUDES_DEG,
  ringPoints,
  terminatorPoints,
} from "@/shared/lib/globe/polar";
import { cssColor } from "@/shared/ui/tokens";

/** Just above the surface and below the pins (1.002), so lines never sink into the sphere. */
const LINE_RADIUS = 1.0012;

function geometryOf(points: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(points, 3));
  return g;
}

/** Disposes what a `useMemo` made when it is replaced or the scene goes away. */
function useDisposed(object: Object3D | null) {
  useEffect(
    () => () => {
      object?.traverse((o) => {
        const line = o as Line;
        line.geometry?.dispose();
        (line.material as LineBasicMaterial | undefined)?.dispose();
      });
    },
    [object],
  );
}

/**
 * The 80, 85 and 89 degree S rings and the four meridian spokes (0, 90, 180, 270 degrees E)
 * between 89 and 80 degrees S. Drawn on the sphere, so the far side hides them. Neutral grey
 * (the data hues stay free for data), one pixel wide.
 */
export function PolarRings() {
  const invalidate = useThree((s) => s.invalidate);
  const group = useMemo(() => {
    const colour = cssColor("--fg-press");
    const root = new Group();
    for (const lat of RING_LATITUDES_DEG) {
      const outer = lat === -80;
      const ring = new LineLoop(
        geometryOf(ringPoints(lat, LINE_RADIUS, 240)),
        new LineBasicMaterial({ color: colour, transparent: true, opacity: outer ? 0.75 : 0.5 }),
      );
      root.add(ring);
    }
    const spokes: number[] = [];
    for (const lon of MERIDIAN_LONGITUDES_DEG) {
      const pts = meridianPoints(lon, -89, -80, LINE_RADIUS, 1);
      spokes.push(...pts.slice(0, 3), ...pts.slice(3, 6));
    }
    root.add(
      new LineSegments(geometryOf(spokes), new LineBasicMaterial({ color: colour, transparent: true, opacity: 0.35 })),
    );
    return root;
  }, []);
  useDisposed(group);
  useEffect(() => invalidate(), [group, invalidate]);
  return <primitive object={group} />;
}

/**
 * The day/night line: the great circle 90 degrees from the Sun, dashed. It is where the Sun is on
 * the horizon of a smooth sphere, not a terrain-aware shadow line. Nothing is drawn until the
 * Sun direction is known.
 */
export function DayNightLine({ sunBodyFixed }: { sunBodyFixed: Vec3 | null }) {
  const invalidate = useThree((s) => s.invalidate);
  const line = useMemo(() => {
    if (!sunBodyFixed) return null;
    const l = new LineLoop(
      geometryOf(terminatorPoints(sunBodyFixed, LINE_RADIUS + 0.0004, 720)),
      new LineDashedMaterial({
        color: cssColor("--fg-hot"),
        dashSize: 0.014,
        gapSize: 0.009,
        transparent: true,
        opacity: 0.9,
      }),
    );
    l.computeLineDistances();
    return l;
  }, [sunBodyFixed]);
  useDisposed(line);
  useEffect(() => invalidate(), [line, invalidate]);
  return line ? <primitive object={line} /> : null;
}
