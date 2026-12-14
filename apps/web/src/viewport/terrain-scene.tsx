"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  LinearToneMapping,
  Object3D,
  RingGeometry,
  SphereGeometry,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";

import type { SiteOut } from "@/shared/api/client";
import type { Vec3 } from "@/shared/lib/geo/selenographic";
import { latLonToMap, mapToMoonMe, moonMeToLocalKm, sceneHeightAt } from "@/shared/lib/terrain/polar";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cssColor } from "@/shared/ui/tokens";

import { newMarkerFx, ringScale, stepMarkerFx } from "./marker-fx";
import { MarkerPicker, type PickableSite } from "./marker-picker";
import { TerrainRig } from "./rigs";
import { Stage, type StageApi } from "./stage";
import { fillLightDirection } from "./terrain-light";
import { useElapsed } from "./use-elapsed";
import { ViewControls } from "./view-controls";

export interface SceneGrid {
  gridSize: number;
  halfExtentM: number;
  heights: ReadonlyArray<number | null>;
}

/** If the SPICE Sun is not back after this long the terrain is shown anyway, under flat light. */
const SUN_CEILING_MS = 2500;

/**
 * Lighting, a display choice (disclosed in the HUD as "Illustration, not a measurement").
 * ACES at exposure 1 drew every shadow at the background colour (shadow floor L* 1.7 against
 * a plate at L* 0.8). A linear tone map at exposure 2, ambient light 0.11 and a faint fill
 * lamp opposite the Sun lift the shadow floor to a neutral grey (about L* 29) with the lit
 * slopes still clearly brighter. The markers are `toneMapped={false}` and are unaffected.
 */
const TONE = { toneMapping: LinearToneMapping, toneMappingExposure: 2 };
const AMBIENT = 0.11;
const FILL_INTENSITY = 0.35;
/** Flat light when the Sun direction is unavailable. */
const AMBIENT_NO_SUN = 0.4;

const CANVAS = {
  camera: { fov: 35, near: 1, far: 2000, position: [60, 110, 170] as [number, number, number] },
  dpr: [1, 2] as [number, number],
  shadows: "percentage" as const,
  gl: TONE,
};

/** Mesh in local kilometres. Triangles touching a missing vertex are not drawn. */
function buildGeometry(grid: SceneGrid, exaggeration: number): BufferGeometry {
  const n = grid.gridSize;
  const spacing = (2 * grid.halfExtentM) / (n - 1);
  const positions = new Float32Array(n * n * 3);
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      const h = grid.heights[row * n + col];
      const p = moonMeToLocalKm(
        mapToMoonMe(-grid.halfExtentM + col * spacing, grid.halfExtentM - row * spacing, (h ?? 0) * exaggeration),
      );
      positions.set(p, (row * n + col) * 3);
    }
  }
  const indices: number[] = [];
  for (let row = 0; row < n - 1; row += 1) {
    for (let col = 0; col < n - 1; col += 1) {
      const a = row * n + col;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      if ([a, b, c, d].some((i) => grid.heights[i] == null)) continue;
      // Counter-clockwise seen from above (+Y).
      indices.push(a, c, b, b, c, d); // counter-clockwise seen from above (+Y)
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function Sun({ direction, reach }: { direction: Vec3; reach: number }) {
  const light = useRef<DirectionalLight>(null);
  const target = useMemo(() => new Object3D(), []);
  useEffect(() => {
    if (!light.current) return;
    light.current.position.set(direction[0] * reach * 2, direction[1] * reach * 2, direction[2] * reach * 2);
    light.current.target = target;
    light.current.shadow.camera.updateProjectionMatrix();
  }, [direction, reach, target]);
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        intensity={3.2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.6}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-near={reach * 0.2}
        shadow-camera-far={reach * 4}
      />
    </>
  );
}

/** A faint lamp from the side away from the Sun. It casts no shadow. */
function Fill({ sun, reach }: { sun: Vec3; reach: number }) {
  const [x, y, z] = fillLightDirection(sun);
  return <directionalLight position={[x * reach * 2, y * reach * 2, z * reach * 2]} intensity={FILL_INTENSITY} />;
}

/**
 * The 4096 x 4096 shadow map is drawn only when something it shows has changed (the Sun
 * direction or the relief), not on every frame. With `frameloop="demand"` a change that is
 * not followed by a frame draws nothing, so each change also asks for one.
 */
function ShadowOnDemand({ sun, geometry, reach }: { sun: Vec3 | null; geometry: BufferGeometry; reach: number }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, invalidate, sun, geometry, reach]);
  return null;
}

interface Placed {
  site: SiteOut;
  position: [number, number, number];
}

interface PinColors {
  marker: string;
  selected: string;
  halo: string;
}

interface PinGeometry {
  pole: CylinderGeometry;
  poleHalo: CylinderGeometry;
  head: SphereGeometry;
  headHalo: SphereGeometry;
  selected: RingGeometry;
  selectedBack: RingGeometry;
  hover: RingGeometry;
  hoverBack: RingGeometry;
}

/** Pin sizes are those of an unselected pin (km); the selected pin is scaled up from them. */
const POLE = 4;
const HEAD_RADIUS = 0.8;
const HEAD_Y = 4.4;
const SELECTED_GROWTH = 0.7;

function setRing(mesh: Mesh | null, opacity: number, scale: number, facing: { quaternion: Object3D["quaternion"] }) {
  if (!mesh) return;
  mesh.visible = opacity > 0.01;
  if (!mesh.visible) return;
  mesh.scale.setScalar(scale);
  mesh.quaternion.copy(facing.quaternion); // a ring around the head that always faces the camera
  (mesh.material as MeshBasicMaterial).opacity = opacity;
}

function Pin({
  placed,
  selected,
  hovered,
  colors,
  geometry,
  reduced,
}: {
  placed: Placed;
  selected: boolean;
  hovered: MutableRefObject<ReadonlySet<string>>;
  colors: PinColors;
  geometry: PinGeometry;
  reduced: boolean;
}) {
  const { site, position } = placed;
  const fx = useRef(newMarkerFx());
  const group = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const ringBack = useRef<Mesh>(null);
  const hoverRing = useRef<Mesh>(null);
  const hoverBack = useRef<Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [selected, invalidate]);

  useFrame((state, dt) => {
    const f = fx.current;
    const moving = stepMarkerFx(f, hovered.current.has(site.id), selected, dt, reduced);
    // The selected pin grows from its base; a hovered one a little.
    group.current?.scale.setScalar(1 + SELECTED_GROWTH * f.selected + 0.25 * f.hover * (1 - f.selected));
    const camera = state.camera;
    setRing(ring.current, f.selected, ringScale(f.selected), camera);
    setRing(ringBack.current, f.selected, ringScale(f.selected), camera);
    const h = f.hover * (1 - f.selected);
    setRing(hoverRing.current, h, 0.85 + 0.15 * h, camera);
    setRing(hoverBack.current, h, 0.85 + 0.15 * h, camera);
    if (moving) state.invalidate();
  });

  const color = selected ? colors.selected : colors.marker;
  // Rings are never hidden by the ground: the head floats above it, and a ring that shows
  // through a ridge still says where the pin is.
  const ringMaterial = (c: string) => (
    <meshBasicMaterial
      color={c}
      side={DoubleSide}
      toneMapped={false}
      transparent
      opacity={0}
      depthWrite={false}
      depthTest={false}
    />
  );
  return (
    <group ref={group} position={position}>
      {/* A pole from the surface, so the marker reads against relief. */}
      <mesh geometry={geometry.pole} position={[0, POLE / 2, 0]}>
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh geometry={geometry.poleHalo} position={[0, POLE / 2, 0]}>
        <meshBasicMaterial color={colors.halo} side={BackSide} toneMapped={false} />
      </mesh>
      <mesh geometry={geometry.head} position={[0, HEAD_Y, 0]}>
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {/* A dark halo around the head: a larger sphere seen from inside. The head floats
          above the ground, so the halo is not hidden by the terrain. */}
      <mesh geometry={geometry.headHalo} position={[0, HEAD_Y, 0]}>
        <meshBasicMaterial color={colors.halo} side={BackSide} toneMapped={false} />
      </mesh>
      <mesh ref={ringBack} geometry={geometry.selectedBack} position={[0, HEAD_Y, 0]} renderOrder={10} visible={false}>
        {ringMaterial(colors.halo)}
      </mesh>
      <mesh ref={ring} geometry={geometry.selected} position={[0, HEAD_Y, 0]} renderOrder={11} visible={false}>
        {ringMaterial(colors.selected)}
      </mesh>
      <mesh ref={hoverBack} geometry={geometry.hoverBack} position={[0, HEAD_Y, 0]} renderOrder={10} visible={false}>
        {ringMaterial(colors.halo)}
      </mesh>
      <mesh ref={hoverRing} geometry={geometry.hover} position={[0, HEAD_Y, 0]} renderOrder={11} visible={false}>
        {ringMaterial(colors.marker)}
      </mesh>
    </group>
  );
}

function Pins({
  placed,
  selectedId,
  onSelect,
  api,
  reduced,
}: {
  placed: Placed[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  api: StageApi;
  reduced: boolean;
}) {
  const colors = useMemo<PinColors>(
    () => ({
      marker: cssColor("--site-marker"),
      selected: cssColor("--site-marker-selected"),
      halo: cssColor("--site-halo"),
    }),
    [],
  );
  const geometry = useMemo<PinGeometry>(
    () => ({
      pole: new CylinderGeometry(0.12, 0.12, POLE, 6),
      poleHalo: new CylinderGeometry(0.26, 0.26, POLE, 6),
      head: new SphereGeometry(HEAD_RADIUS, 14, 10),
      headHalo: new SphereGeometry(HEAD_RADIUS * 1.45, 14, 10),
      selected: new RingGeometry(1.75, 2.1, 48),
      selectedBack: new RingGeometry(1.66, 2.2, 48),
      hover: new RingGeometry(1.45, 1.75, 40),
      hoverBack: new RingGeometry(1.38, 1.83, 40),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const g of Object.values(geometry)) g.dispose();
    },
    [geometry],
  );
  // Picked by the head, which is what the eye goes to.
  const pickable = useMemo<PickableSite[]>(
    () =>
      placed.map((p) => {
        const lift = HEAD_Y * (p.site.id === selectedId ? 1 + SELECTED_GROWTH : 1);
        return { id: p.site.id, name: p.site.name, position: [p.position[0], p.position[1] + lift, p.position[2]] };
      }),
    [placed, selectedId],
  );
  const hovered = useRef<ReadonlySet<string>>(new Set());
  return (
    <>
      {placed.map((p) => (
        <Pin
          key={p.site.id}
          placed={p}
          selected={p.site.id === selectedId}
          hovered={hovered}
          colors={colors}
          geometry={geometry}
          reduced={reduced}
        />
      ))}
      <MarkerPicker sites={pickable} hovered={hovered} onSelect={onSelect} tip={api.tip} />
    </>
  );
}

export default function TerrainScene({
  grid,
  sites,
  selectedId,
  onSelect,
  sunLocal,
  exaggeration,
}: {
  grid: SceneGrid;
  sites: SiteOut[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Unit vector toward the Sun in the local frame, or null while it is computed. */
  sunLocal: Vec3 | null;
  exaggeration: number;
}) {
  const reduced = useReducedMotion();
  const geometry = useMemo(() => buildGeometry(grid, exaggeration), [grid, exaggeration]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const reach = (grid.halfExtentM / 1000) * 1.45;
  const selected = sites.find((s) => s.id === selectedId) ?? null;

  // Sites inside the tile, on the ground.
  const placed = useMemo<Placed[]>(
    () =>
      sites.flatMap((site) => {
        const [mx, my] = latLonToMap(site.latitude_deg, site.longitude_deg);
        const h = sceneHeightAt(grid.heights, grid.gridSize, grid.halfExtentM, mx, my);
        if (h === null) return [];
        const [x, y, z] = moonMeToLocalKm(mapToMoonMe(mx, my, h * exaggeration));
        return [{ site, position: [x, y, z] as [number, number, number] }];
      }),
    [sites, grid, exaggeration],
  );
  const target = useMemo(() => placed.find((p) => p.site.id === selectedId)?.position ?? null, [placed, selectedId]);

  // Drawn only once the light is known, so the terrain does not change from flat to lit in
  // front of the visitor; after the ceiling it is shown under flat light (the HUD says so).
  const sunCeiling = useElapsed(SUN_CEILING_MS);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (sunLocal !== null || sunCeiling) setRevealed(true);
  }, [sunLocal, sunCeiling]);

  const background = useMemo(() => cssColor("--plate"), []);
  const ground = useMemo(() => cssColor("--scene-terrain"), []);
  const span = Math.round((2 * grid.halfExtentM) / 1000);
  const label =
    `3D south-pole terrain, ${span} km across, lit from the computed Sun direction with drawn shadows: ` +
    `an illustration, not a measurement. ${placed.length} of ${sites.length} candidate sites fall inside it` +
    `${target && selected ? `, ${selected.name} is selected` : ""}. Choose a site from the list.`;
  return (
    <Stage
      name="terrain"
      label={label}
      ready={revealed}
      loadingLabel="Lighting the terrain…"
      fadeMs={480}
      canvas={CANVAS}
    >
      {(api) => (
        <>
          <color attach="background" args={[background]} />
          <ambientLight intensity={AMBIENT} />
          {sunLocal ? (
            <>
              <Sun direction={sunLocal} reach={reach} />
              <Fill sun={sunLocal} reach={reach} />
            </>
          ) : (
            <ambientLight intensity={AMBIENT_NO_SUN} />
          )}
          <ShadowOnDemand sun={sunLocal} geometry={geometry} reach={reach} />
          <mesh geometry={geometry} castShadow receiveShadow>
            <meshStandardMaterial color={ground} roughness={1} metalness={0} />
          </mesh>
          <Pins placed={placed} selectedId={selectedId} onSelect={onSelect} api={api} reduced={reduced} />
          <ViewControls
            minDistance={8}
            maxDistance={600}
            rotateSpeed={1}
            pan
            maxPolarAngle={Math.PI * 0.49}
            reducedMotion={reduced}
            onZoomHint={() => api.hint("zoom")}
          />
          <TerrainRig target={target} siteId={selectedId} reduced={reduced} />
        </>
      )}
    </Stage>
  );
}
