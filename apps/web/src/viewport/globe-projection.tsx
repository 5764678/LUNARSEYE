"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Vector3 } from "three";

import { REFERENCE_RADIUS_KM, type Vec3 } from "@/shared/lib/geo/selenographic";

import { PIN_RADIUS, pinZoomScale } from "./pins";

/** A point on the globe the overlay needs to know the screen position of. */
export interface Anchor {
  id: string;
  /** Scene position (lunar radii, Y up). */
  position: Vec3;
}

export interface ScreenPoint {
  /** px from the canvas's top-left corner. */
  x: number;
  y: number;
  /** On the near side of the Moon and inside the camera's depth range. */
  visible: boolean;
}

/** Where the anchors are on the screen, and the scale at the pole, for one drawn frame. */
export interface Projection {
  width: number;
  height: number;
  /** Screen px per km at the south pole, along the screen's horizontal (true scale at the pole). */
  pxPerKm: number;
  /** Radius of a pin head on screen (px). */
  pinPx: number;
  points: Readonly<Record<string, ScreenPoint>>;
}

/** Screen moves smaller than this (px) are not worth a re-render. */
const EPS = 0.25;

const SCALE_KM = 50;
const POLE = new Vector3(0, -1, 0);

/**
 * Reports where the anchors land on the screen after every frame the globe draws (so while it
 * is asleep it costs nothing). The DOM overlay (name flags, ring tags, scale bar) is positioned
 * from this; nothing here draws. Reports only when something moved by more than a quarter pixel.
 */
export function ProjectionProbe({
  anchors,
  onChange,
}: {
  anchors: readonly Anchor[];
  onChange: (projection: Projection) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const last = useRef<number[] | null>(null);
  const latest = useRef(onChange);
  latest.current = onChange;
  const vectors = useMemo(() => anchors.map((a) => new Vector3(a.position[0], a.position[1], a.position[2])), [anchors]);
  const work = useMemo(() => new Vector3(), []);
  const probeA = useMemo(() => new Vector3(), []);
  const probeB = useMemo(() => new Vector3(), []);

  // A sleeping canvas draws nothing: ask for a frame when the anchors or the size change.
  useEffect(() => {
    last.current = null;
    invalidate();
  }, [anchors, size, invalidate]);

  useFrame(({ camera }) => {
    camera.updateMatrixWorld();
    const flat: number[] = [size.width, size.height];

    // Scale at the pole, along the direction on the surface that is most nearly screen-horizontal.
    const e = camera.matrixWorld.elements;
    const rx = e[0]!;
    const rz = e[2]!;
    const len = Math.hypot(rx, rz) || 1;
    probeA.copy(POLE).project(camera);
    probeB.set(POLE.x + ((rx / len) * SCALE_KM) / REFERENCE_RADIUS_KM, POLE.y, POLE.z + ((rz / len) * SCALE_KM) / REFERENCE_RADIUS_KM).project(camera);
    const pxPerKm =
      Math.hypot(((probeB.x - probeA.x) * size.width) / 2, ((probeB.y - probeA.y) * size.height) / 2) / SCALE_KM;
    const pinPx = PIN_RADIUS * pinZoomScale(camera.position.length()) * REFERENCE_RADIUS_KM * pxPerKm;
    flat.push(pxPerKm * 100, pinPx * 100);

    const points: Record<string, ScreenPoint> = {};
    anchors.forEach((a, i) => {
      const v = vectors[i]!;
      const near = v.dot(camera.position) > v.lengthSq();
      work.copy(v).project(camera);
      const x = (work.x * 0.5 + 0.5) * size.width;
      const y = (-work.y * 0.5 + 0.5) * size.height;
      const visible = near && work.z >= -1 && work.z <= 1;
      points[a.id] = { x, y, visible };
      flat.push(x, y, visible ? 1 : 0);
    });

    const before = last.current;
    if (before && before.length === flat.length && flat.every((v, i) => Math.abs(v - before[i]!) <= EPS)) return;
    last.current = flat;
    latest.current({ width: size.width, height: size.height, pxPerKm, pinPx, points });
  });
  return null;
}
