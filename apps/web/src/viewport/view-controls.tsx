"use client";

import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";

import { isZoomWheel, wheelPixels, zoomedDistance } from "./wheel";

const { ACTION } = CameraControlsImpl;

/**
 * Orbit controls for both views.
 *
 * - Smoothing is time based (camera-controls `smoothTime`), so drag follow, release inertia
 *   and zoom feel the same at 30, 60 and 120 Hz.
 * - The mouse wheel belongs to the page: it zooms only with Ctrl or Cmd held (which is also
 *   how a trackpad pinch arrives), eased, and a plain wheel shows `onZoomHint` and scrolls
 *   the page. camera-controls' own wheel handling is off.
 * - Touch: one finger is left to the page (the stage sets `touch-action: pan-y`), two
 *   fingers rotate and zoom.
 */
export function ViewControls({
  minDistance,
  maxDistance,
  rotateSpeed,
  pan,
  maxPolarAngle,
  reducedMotion,
  onZoomHint,
}: {
  minDistance: number;
  maxDistance: number;
  rotateSpeed: number;
  /** Right-drag pans (the terrain); the globe has no pan. */
  pan: boolean;
  maxPolarAngle?: number;
  reducedMotion: boolean;
  onZoomHint: () => void;
}) {
  const element = useThree((s) => s.events.connected) as HTMLElement | undefined;
  const controls = useThree((s) => s.controls) as CameraControlsImpl | null;
  const goal = useRef<number | null>(null);
  const hint = useRef(onZoomHint);
  hint.current = onZoomHint;

  const mouseButtons = useMemo(
    () => ({
      left: ACTION.ROTATE,
      middle: pan ? ACTION.DOLLY : ACTION.NONE,
      right: pan ? ACTION.SCREEN_PAN : ACTION.NONE,
      wheel: ACTION.NONE,
    }),
    [pan],
  );
  const touches = useMemo(() => ({ one: ACTION.NONE, two: ACTION.TOUCH_DOLLY_ROTATE, three: ACTION.NONE }), []);

  useEffect(() => {
    if (!controls || !element) return;
    const onWheel = (event: WheelEvent) => {
      if (!isZoomWheel(event)) {
        hint.current(); // not swallowed: the page scrolls
        return;
      }
      event.preventDefault(); // also stops the browser's own page zoom
      event.stopPropagation();
      const from = goal.current ?? controls.distance;
      const next = zoomedDistance(from, wheelPixels(event.deltaY, event.deltaMode), minDistance, maxDistance);
      goal.current = next;
      void controls.dollyTo(next, true);
    };
    // After a drag, a pinch or a rest the target is where the camera is.
    const forget = () => {
      goal.current = null;
    };
    element.addEventListener("wheel", onWheel, { passive: false, capture: true });
    controls.addEventListener("controlstart", forget);
    controls.addEventListener("rest", forget);
    return () => {
      element.removeEventListener("wheel", onWheel, { capture: true });
      controls.removeEventListener("controlstart", forget);
      controls.removeEventListener("rest", forget);
    };
  }, [controls, element, minDistance, maxDistance]);

  return (
    <CameraControls
      makeDefault
      mouseButtons={mouseButtons}
      touches={touches}
      minDistance={minDistance}
      maxDistance={maxDistance}
      maxPolarAngle={maxPolarAngle}
      azimuthRotateSpeed={rotateSpeed}
      polarRotateSpeed={rotateSpeed}
      // Reduced motion: follow the pointer directly and stop where released.
      smoothTime={reducedMotion ? 0.01 : 0.25}
      draggingSmoothTime={reducedMotion ? 0.01 : 0.08}
    />
  );
}
