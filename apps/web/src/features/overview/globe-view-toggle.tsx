/** Which picture of the south pole the Overview shows. */
export type GlobeView = "2d" | "3d";

/**
 * The 2D | 3D switch in the corner of the Overview picture. 3D is the lit globe; 2D is the same
 * pole as a flat map (no WebGL, so it also works where 3D does not). `aria-pressed` carries the
 * state, as on the other segmented controls.
 */
export function GlobeViewToggle({ view, onChange }: { view: GlobeView; onChange: (view: GlobeView) => void }) {
  return (
    <span className="segmented" role="group" aria-label="Picture of the south pole">
      <button type="button" aria-pressed={view === "2d"} aria-label="2D map" title="2D map" onClick={() => onChange("2d")}>
        2D
      </button>
      <button type="button" aria-pressed={view === "3d"} aria-label="3D globe" title="3D globe" onClick={() => onChange("3d")}>
        3D
      </button>
    </span>
  );
}
