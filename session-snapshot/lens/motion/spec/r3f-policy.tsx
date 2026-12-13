// R3F render policy for the Moon globe and the Terrain scene. Spec snippet: adapt names to the product.
"use client";
import { AdaptiveDpr, CameraControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type CameraControlsImpl from "camera-controls";

/** 1. Render only when something changed. drei's CameraControls / OrbitControls call invalidate() themselves
 *     (verified in node_modules/@react-three/drei/core/CameraControls.js: 'update' and 'wake' -> invalidateAndRegress()). */
export function Scene({ children, onVisible }: { children: React.ReactNode; onVisible?: (v: boolean) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    // 4. pause when scrolled out of view (phone layout scrolls as one document) or when the tab is hidden
    const io = new IntersectionObserver(([e]) => { setVisible(!!e?.isIntersecting); onVisible?.(!!e?.isIntersecting); }, { threshold: 0.01 });
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, [onVisible]);
  return (
    <div ref={wrap} className="viz-fill">
      <Canvas
        frameloop={visible ? "demand" : "never"}          // 'always' today: 57 draws + 60k triangles per frame forever
        dpr={[1, 1.5]}                                      // today [1, 2]; AdaptiveDpr drops it further while moving
        gl={{ antialias: true, powerPreference: "high-performance" }}
        performance={{ min: 0.5 }}
      >
        <AdaptiveDpr pixelated={false} />
        {children}
      </Canvas>
    </div>
  );
}

/** 2. Anything driven by React props must ask for a frame: with frameloop="demand" a changed uniform draws nothing until invalidate(). */
export function useInvalidateOn(...deps: unknown[]) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { invalidate(); }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

/** 3. Terrain: the 4096 x 4096 shadow map is re-rendered every frame today (shadowMap.autoUpdate defaults to true).
 *     Re-render it only when the Sun direction or the relief changes. */
export function ShadowOnDemand({ sun, relief }: { sun: unknown; relief: number }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    return () => { gl.shadowMap.autoUpdate = true; };
  }, [gl]);
  useEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [gl, invalidate, sun, relief]);
  return null;
}

/** 5. Camera: frame-rate independent smoothing with zero new dependencies (camera-controls 3.1.2 ships with drei 10.7.9).
 *     smoothTime / draggingSmoothTime are seconds; setLookAt(..., true) glides with the same smoothing and ends exactly on the goal.
 *     Coordinates: reuse selenographicToScene() so the glide lands where today's CameraRig puts the camera (lat -80 deg, site meridian). */
import { selenographicToScene } from "@/shared/lib/geo/selenographic";

export function Rig({ siteLongitudeDeg, distance }: { siteLongitudeDeg: number; distance: number }) {
  const controls = useRef<CameraControlsImpl>(null);
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [x, y, z] = selenographicToScene(-80, siteLongitudeDeg, distance);
    void c.setLookAt(x, y, z, 0, 0, 0, !reduced); // glide; a plain cut when reduced motion is on. Check the 0/360 deg seam takes the short way.
  }, [siteLongitudeDeg, distance]);
  return (
    <CameraControls
      ref={controls}
      makeDefault
      smoothTime={0.25}            // coast / glide time constant (library default; ~ TAU.glide)
      draggingSmoothTime={0.08}    // pointer follow while dragging (library default 0.125)
      dollySpeed={0.6}             // wheel zoom is smoothed, not a 5 % step per notch
      minDistance={1.12}
      maxDistance={6}
      azimuthRotateSpeed={0.5}
      polarRotateSpeed={0.5}
    />
  );
}
