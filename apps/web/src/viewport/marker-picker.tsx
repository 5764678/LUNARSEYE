"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, type MutableRefObject } from "react";
import { Vector3, type Camera } from "three";

import { isDrag, nearestPick, pickRadius, type ScreenPoint } from "./pick";
import type { StageApi } from "./stage";

export interface PickableSite {
  id: string;
  name: string;
  /** Scene position of the point to pick (the dot, or the head of a pin). */
  position: readonly [number, number, number];
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Hover and click for the site markers, by screen distance to the nearest marker centre (see
 * `pick.ts`). Hovering shows the name flag and a pointer cursor; a click, not a drag, selects.
 * Renders nothing.
 */
export function MarkerPicker({
  sites,
  hovered,
  onSelect,
  tip,
  isVisible,
}: {
  sites: readonly PickableSite[];
  /** Written with the ids under the pointer; the markers read it every frame. */
  hovered: MutableRefObject<ReadonlySet<string>>;
  onSelect: (id: string) => void;
  tip: StageApi["tip"];
  /** Whether a marker can be seen from the camera (the far side of a globe cannot). */
  isVisible?: (position: Vector3, camera: Camera) => boolean;
}) {
  const camera = useThree((s) => s.camera);
  const canvas = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const names = new Map(sites.map((s) => [s.id, s.name]));
    const v = new Vector3();
    let down: { x: number; y: number } | null = null;

    const project = (rect: DOMRect): ScreenPoint[] => {
      const out: ScreenPoint[] = [];
      for (const s of sites) {
        v.set(s.position[0], s.position[1], s.position[2]);
        if (isVisible && !isVisible(v, camera)) continue;
        v.project(camera);
        if (v.z < -1 || v.z > 1) continue;
        out.push({ id: s.id, x: (v.x * 0.5 + 0.5) * rect.width, y: (-v.y * 0.5 + 0.5) * rect.height });
      }
      return out;
    };
    const pickAt = (event: PointerEvent | MouseEvent, pointerType: string) => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      return { x, y, pick: nearestPick(project(rect), x, y, pickRadius(pointerType)) };
    };
    const setHover = (ids: readonly string[]) => {
      const current = hovered.current;
      if (ids.length === current.size && ids.every((id) => current.has(id))) return;
      hovered.current = ids.length ? new Set(ids) : NONE;
      invalidate();
    };
    const clear = () => {
      setHover([]);
      tip(null);
    };

    const onMove = (event: PointerEvent) => {
      // No hover while dragging, and none for touch (there is no pointer to hover with).
      if (event.buttons !== 0 || event.pointerType === "touch") return clear();
      const { x, y, pick } = pickAt(event, event.pointerType);
      if (!pick) return clear();
      setHover(pick.ids);
      tip(
        pick.ids.map((id) => names.get(id) ?? id),
        x,
        y,
      );
    };
    const onDown = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      down = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      tip(null);
    };
    const onClick = (event: MouseEvent) => {
      const start = down;
      down = null;
      const { x, y, pick } = pickAt(event, (event as PointerEvent).pointerType || "mouse");
      if (!pick || (start && isDrag(start.x, start.y, x, y))) return;
      onSelect(pick.ids[0]!);
    };

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", clear);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("click", onClick);
    return () => {
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", clear);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("click", onClick);
      clear();
    };
  }, [sites, camera, canvas, invalidate, hovered, onSelect, tip, isVisible]);

  return null;
}
