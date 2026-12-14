"use client";

import type { CameraControlsImpl } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Vector3 } from "three";

import { offsetFromVector, POLE_VIEW, stepFlight, stepGlide, vectorFromOffset, type Flight, type PolarAngles } from "./glide";

/** Stops a glide the moment the visitor takes hold of the view. */
function useCancelOnControl(controls: CameraControlsImpl | null, cancel: () => void) {
  const latest = useRef(cancel);
  latest.current = cancel;
  useEffect(() => {
    if (!controls) return;
    const stop = () => latest.current();
    controls.addEventListener("controlstart", stop);
    return () => controls.removeEventListener("controlstart", stop);
  }, [controls]);
}

/**
 * Keeps the globe camera over the south pole (`POLE_VIEW`: 0 degrees E up, 90 degrees E right,
 * all 27 sites in the frame). The first view, and any view when reduced motion is on, is a cut.
 * Choosing a site, or pressing "Reset view" (`resetToken` changes), glides back to the pole view
 * along the shortest arc (about 750 ms to 95 %, `x += (goal - x) * (1 - exp(-dt / tau))`); if the
 * camera is already there nothing moves. Reset also restores the zoom; a site change keeps the
 * visitor's zoom. A glide stops the moment the visitor takes hold of the globe.
 */
export function GlobeRig({
  siteId,
  reduced,
  resetToken = 0,
}: {
  siteId: string | null;
  reduced: boolean;
  resetToken?: number;
}) {
  const controls = useThree((s) => s.controls) as CameraControlsImpl | null;
  const invalidate = useThree((s) => s.invalidate);
  const goal = useRef<PolarAngles | null>(null);
  /** undefined: nothing placed yet. */
  const placed = useRef<string | null | undefined>(undefined);
  const lastReset = useRef(resetToken);

  useEffect(() => {
    if (!controls) return;
    const next: PolarAngles = { theta: POLE_VIEW.theta, phi: POLE_VIEW.phi };
    const before = placed.current;
    placed.current = siteId;
    const reset = lastReset.current !== resetToken;
    lastReset.current = resetToken;
    if (before === undefined) {
      goal.current = null;
      void controls.dollyTo(POLE_VIEW.distance, false);
      void controls.rotateTo(next.theta, next.phi, false);
    } else if (reset || before !== siteId) {
      if (reset) void controls.dollyTo(POLE_VIEW.distance, !reduced);
      if (reduced) {
        goal.current = null;
        void controls.rotateTo(next.theta, next.phi, false);
      } else {
        goal.current = next;
        invalidate();
      }
    }
  }, [controls, siteId, resetToken, reduced, invalidate]);

  useCancelOnControl(controls, () => {
    goal.current = null;
  });

  // Before the controls' own update (priority -1), so the camera moves in the same frame.
  useFrame((_, dt) => {
    const target = goal.current;
    if (!target || !controls) return;
    const step = stepGlide({ theta: controls.azimuthAngle, phi: controls.polarAngle }, target, dt);
    void controls.rotateTo(step.theta, step.phi, false);
    if (step.done) goal.current = null;
    else invalidate();
  }, -2);
  return null;
}

/** Where the terrain camera sits, relative to the site, when a site is chosen. */
const DEFAULT_OFFSET = offsetFromVector(55, 60, 85);

/**
 * Points the terrain camera at the selected site. The first view and reduced motion cut; a new
 * site glides (target and viewing offset together, shortest way round). Changing the relief
 * only moves the target with the ground, so the visitor's viewpoint is kept.
 */
export function TerrainRig({
  target,
  siteId,
  reduced,
}: {
  target: [number, number, number] | null;
  siteId: string | null;
  reduced: boolean;
}) {
  const controls = useThree((s) => s.controls) as CameraControlsImpl | null;
  const invalidate = useThree((s) => s.invalidate);
  const goal = useRef<Flight | null>(null);
  const started = useRef(false);
  const lastSite = useRef<string | null>(null);
  const position = useMemo(() => new Vector3(), []);
  const look = useMemo(() => new Vector3(), []);

  const place = (flight: Flight) => {
    if (!controls) return;
    const [ox, oy, oz] = vectorFromOffset(flight.offset);
    const [tx, ty, tz] = flight.target;
    void controls.setLookAt(tx + ox, ty + oy, tz + oz, tx, ty, tz, false);
  };

  useEffect(() => {
    if (!controls || !target) return;
    const first = !started.current;
    const newSite = lastSite.current !== siteId;
    started.current = true;
    lastSite.current = siteId;
    controls.getPosition(position);
    controls.getTarget(look);
    const offset = first || newSite ? DEFAULT_OFFSET : offsetFromVector(position.x - look.x, position.y - look.y, position.z - look.z);
    const next: Flight = { target, offset };
    if (first || reduced) {
      goal.current = null;
      place(next);
    } else {
      goal.current = next;
      invalidate();
    }
    // `place` only reads `controls`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, target, siteId, reduced, invalidate]);

  useCancelOnControl(controls, () => {
    goal.current = null;
  });

  useFrame((_, dt) => {
    const flightGoal = goal.current;
    if (!flightGoal || !controls) return;
    controls.getPosition(position);
    controls.getTarget(look);
    const current: Flight = {
      target: [look.x, look.y, look.z],
      offset: offsetFromVector(position.x - look.x, position.y - look.y, position.z - look.z),
    };
    const step = stepFlight(current, flightGoal, dt);
    place(step);
    if (step.done) goal.current = null;
    else invalidate();
  }, -2);
  return null;
}
