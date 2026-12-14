import { RingGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * A flat ring made of `dashes` equal arcs with gaps between them (the selected-site ring).
 * `fill` is the share of each step that is drawn.
 */
export function dashedRingGeometry(inner: number, outer: number, dashes = 16, fill = 0.58): BufferGeometry {
  const step = (2 * Math.PI) / dashes;
  const arcs = Array.from({ length: dashes }, (_, i) => new RingGeometry(inner, outer, 4, 1, i * step, step * fill));
  const merged = mergeGeometries(arcs);
  arcs.forEach((a) => a.dispose());
  if (!merged) throw new Error("dashed ring: nothing to merge");
  return merged;
}
