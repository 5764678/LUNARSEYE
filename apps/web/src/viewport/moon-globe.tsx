"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import {
  BufferGeometry,
  DoubleSide,
  LinearMipmapLinearFilter,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";

import type { Evidence, SiteOut } from "@/shared/api/client";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { sceneToBodyFixed, selenographicToScene, type Vec3 } from "@/shared/lib/geo/selenographic";
import { cssColor } from "@/shared/ui/tokens";

import { dashedRingGeometry } from "./dashed-ring";
import { anchorId, buildAnchors, PIN_SURFACE } from "./globe-anchors";
import { GlobeFrame, GlobeOverlay } from "./globe-overlay";
import { ProjectionProbe, type Projection } from "./globe-projection";
import { POLE_TILT_RAD, POLE_VIEW, vectorFromOffset } from "./glide";
import { dotScale, newMarkerFx, ringScale, stepMarkerFx } from "./marker-fx";
import { MarkerPicker, type PickableSite } from "./marker-picker";
import { damp, TAU } from "./motion";
import { MODE_PROCEDURAL, MODE_TEXTURE, moonFragmentShader, moonVertexShader } from "./moon-shader";
import { PIN_RADIUS, pinZoomScale } from "./pins";
import { DayNightLine, PolarRings } from "./polar-furniture";
import { GlobeRig } from "./rigs";
import { usePinFills } from "./use-pin-fills";
import { Stage, type StageApi } from "./stage";
import { useElapsed } from "./use-elapsed";
import { ViewControls } from "./view-controls";

/** The SPICE-lit globe has no earthshine: the night side is lifted so it reads as dark, not
 *  as the background. Display choice, disclosed in the HUD. */
const NIGHT_FLOOR = 0.09;

/** The canvas stays hidden until the Moon is there. If the SPICE Sun is not back after this
 *  long it is shown anyway (dim, no light) and the light eases in when the Sun arrives. */
const SUN_CEILING_MS = 2500;

/** With no texture address after this long (no manifest), the labelled placeholder surface is
 *  drawn instead of an empty stage. */
const PLACEHOLDER_AFTER_MS = 6000;

const FIRST_POSITION = vectorFromOffset({ radius: POLE_VIEW.distance, theta: POLE_VIEW.theta, phi: POLE_VIEW.phi });
const CAMERA = { fov: 32, near: 0.05, far: 50, position: FIRST_POSITION };
const DPR: [number, number] = [1, 2];

/** The colour map, loaded here so a failure is known and nothing fake is drawn meanwhile. */
function useMoonTexture(url: string | null): { map: Texture | null; failed: boolean } {
  const [loaded, setLoaded] = useState<{ url: string; map: Texture | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let made: Texture | null = null;
    new TextureLoader().load(
      url,
      (map) => {
        if (cancelled) return map.dispose();
        map.colorSpace = SRGBColorSpace;
        map.minFilter = LinearMipmapLinearFilter;
        map.anisotropy = 8;
        made = map;
        setLoaded({ url, map, failed: false });
      },
      undefined,
      () => {
        if (!cancelled) setLoaded({ url, map: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
      made?.dispose();
    };
  }, [url]);
  const current = loaded && loaded.url === url ? loaded : null;
  return { map: current?.map ?? null, failed: current?.failed ?? false };
}

function Surface({
  texture,
  sun,
  reduced,
  onUploaded,
}: {
  /** Null draws the labelled procedural placeholder. */
  texture: Texture | null;
  sun: Vec3 | null;
  reduced: boolean;
  onUploaded: () => void;
}) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: moonVertexShader,
        fragmentShader: moonFragmentShader,
        uniforms: {
          uLightDir: { value: new Vector3(1, 0, 0) },
          uLit: { value: 0 },
          uMode: { value: texture ? MODE_TEXTURE : MODE_PROCEDURAL },
          uColorMap: { value: texture },
          uExposure: { value: texture ? 1.1 : 1.0 },
          uNightFloor: { value: NIGHT_FLOOR },
        },
      }),
    [texture],
  );
  useEffect(() => () => material.dispose(), [material]);

  // Upload the texture now, before the fade starts, so the upload does not land in its frames.
  useEffect(() => {
    if (texture) gl.initTexture(texture);
    onUploaded();
    invalidate();
  }, [texture, gl, onUploaded, invalidate]);

  // The light direction follows the Sun directly (Play, scrub), with no lag behind the clock.
  // Only the first appearance of the light is eased, from none to full, so there is no pop.
  const seen = useRef(false);
  useEffect(() => {
    if (!sun) return;
    (material.uniforms.uLightDir!.value as Vector3).set(sun[0], sun[1], sun[2]).normalize();
    seen.current = true;
    invalidate();
  }, [sun, material, invalidate]);
  const lit = useRef(0);
  useFrame((_, dt) => {
    const target = seen.current ? 1 : 0;
    lit.current = reduced ? target : damp(lit.current, target, TAU.light, dt);
    if (Math.abs(lit.current - target) < 0.002) lit.current = target;
    material.uniforms.uLit!.value = lit.current;
    if (lit.current !== target) invalidate();
  });
  return (
    <mesh material={material}>
      <sphereGeometry args={[1, 192, 128]} />
    </mesh>
  );
}

interface Placed {
  site: SiteOut;
  position: [number, number, number];
  quaternion: Quaternion;
  below: [number, number, number];
}

interface MarkerColors {
  /** A pin whose share is not known (yet): neutral, never a guessed colour. */
  marker: string;
  rim: string;
  selected: string;
  halo: string;
}

interface MarkerGeometry {
  dot: SphereGeometry;
  rim: RingGeometry;
  halo: RingGeometry;
  selected: BufferGeometry;
  selectedBack: RingGeometry;
  hover: RingGeometry;
  hoverBack: RingGeometry;
}

/** Shows or hides a ring and sets its pop (scale) and fade (opacity). Transform and opacity only. */
function setRing(mesh: Mesh | null, opacity: number, scale: number) {
  if (!mesh) return;
  mesh.visible = opacity > 0.01;
  if (!mesh.visible) return;
  mesh.scale.setScalar(scale);
  (mesh.material as MeshBasicMaterial).opacity = opacity;
}

/**
 * One pin: a head coloured by the site's sunlit share (the neutral colour while the share is
 * unknown), a light rim and a dark halo so it reads on the lit surface and on the night side, and,
 * when selected, a dashed ring. Each lies in the local horizontal plane: its ring normal is the
 * radial direction. The whole pin keeps about the same size on screen as the view zooms.
 */
function Marker({
  placed,
  fill,
  selected,
  hovered,
  colors,
  geometry,
  reduced,
}: {
  placed: Placed;
  fill: string | null;
  selected: boolean;
  hovered: MutableRefObject<ReadonlySet<string>>;
  colors: MarkerColors;
  geometry: MarkerGeometry;
  reduced: boolean;
}) {
  const { site, position, quaternion, below } = placed;
  const fx = useRef(newMarkerFx());
  const group = useRef<Group>(null);
  const dot = useRef<Mesh>(null);
  const rim = useRef<Mesh>(null);
  const halo = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  const ringBack = useRef<Mesh>(null);
  const hoverRing = useRef<Mesh>(null);
  const hoverBack = useRef<Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [selected, fill, invalidate]);

  useFrame((state, dt) => {
    const f = fx.current;
    const moving = stepMarkerFx(f, hovered.current.has(site.id), selected, dt, reduced);
    group.current?.scale.setScalar(pinZoomScale(state.camera.position.length()));
    const s = dotScale(f);
    dot.current?.scale.setScalar(s);
    rim.current?.scale.setScalar(s);
    halo.current?.scale.setScalar(s);
    // The selection ring pops in from 60 % while it fades up (about 160 ms).
    setRing(ring.current, f.selected, ringScale(f.selected));
    setRing(ringBack.current, f.selected, ringScale(f.selected));
    // A hover ring, unless the selection ring is already there.
    const h = f.hover * (1 - f.selected);
    setRing(hoverRing.current, h, 0.85 + 0.15 * h);
    setRing(hoverBack.current, h, 0.85 + 0.15 * h);
    if (moving) state.invalidate();
  });

  const ringMaterial = (color: string) => (
    <meshBasicMaterial color={color} side={DoubleSide} toneMapped={false} transparent opacity={0} depthWrite={false} />
  );
  const flat = (color: string) => (
    <meshBasicMaterial color={color} side={DoubleSide} toneMapped={false} depthWrite={false} />
  );
  return (
    <group ref={group} position={position}>
      {/* A dark halo and a light rim, so the head reads against both the lit surface and the night side. */}
      <mesh ref={halo} geometry={geometry.halo} quaternion={quaternion} position={below} renderOrder={1}>
        {flat(colors.halo)}
      </mesh>
      <mesh ref={rim} geometry={geometry.rim} quaternion={quaternion} position={below} renderOrder={2}>
        {flat(colors.rim)}
      </mesh>
      <mesh ref={dot} geometry={geometry.dot} renderOrder={3}>
        <meshBasicMaterial color={fill ?? colors.marker} toneMapped={false} />
      </mesh>
      <mesh ref={ringBack} geometry={geometry.selectedBack} quaternion={quaternion} position={below} visible={false} renderOrder={1}>
        {ringMaterial(colors.halo)}
      </mesh>
      <mesh ref={ring} geometry={geometry.selected} quaternion={quaternion} visible={false} renderOrder={2}>
        {ringMaterial(colors.selected)}
      </mesh>
      <mesh ref={hoverBack} geometry={geometry.hoverBack} quaternion={quaternion} position={below} visible={false} renderOrder={1}>
        {ringMaterial(colors.halo)}
      </mesh>
      <mesh ref={hoverRing} geometry={geometry.hover} quaternion={quaternion} visible={false} renderOrder={2}>
        {ringMaterial(colors.rim)}
      </mesh>
    </group>
  );
}

/** A point on the sphere is seen from the camera when it lies beyond the horizon plane. */
function isOnNearSide(point: Vector3, camera: { position: Vector3 }): boolean {
  return point.dot(camera.position) > point.lengthSq();
}

function Markers({
  sites,
  fills,
  selectedId,
  onSelect,
  api,
  reduced,
}: {
  sites: SiteOut[];
  /** Pin colour per site id; a site without one is drawn in the neutral colour. */
  fills: ReadonlyMap<string, string>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  api: StageApi;
  reduced: boolean;
}) {
  const colors = useMemo<MarkerColors>(
    () => ({
      marker: cssColor("--site-marker"),
      rim: cssColor("--fg-press"),
      selected: cssColor("--site-marker-selected"),
      halo: cssColor("--site-halo"),
    }),
    [],
  );
  const d = PIN_RADIUS;
  const geometry = useMemo<MarkerGeometry>(
    () => ({
      dot: new SphereGeometry(d, 16, 12),
      rim: new RingGeometry(d * 0.96, d * 1.25, 32),
      halo: new RingGeometry(d * 1.25, d * 1.8, 32),
      selected: dashedRingGeometry(d * 2.2, d * 2.55, 14),
      selectedBack: new RingGeometry(d * 2.1, d * 2.7, 48),
      hover: new RingGeometry(d * 2.0, d * 2.3, 40),
      hoverBack: new RingGeometry(d * 1.9, d * 2.45, 40),
    }),
    [d],
  );
  useEffect(
    () => () => {
      for (const g of Object.values(geometry)) g.dispose();
    },
    [geometry],
  );
  const placed = useMemo<Placed[]>(
    () =>
      sites.map((site) => {
        const position = selenographicToScene(site.latitude_deg, site.longitude_deg, PIN_SURFACE) as unknown as [
          number,
          number,
          number,
        ];
        const normal = new Vector3(...position).normalize();
        return {
          site,
          position,
          quaternion: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal),
          below: normal.clone().multiplyScalar(-0.0003).toArray() as [number, number, number],
        };
      }),
    [sites],
  );
  const pickable = useMemo<PickableSite[]>(
    () => placed.map((p) => ({ id: p.site.id, name: p.site.name, position: p.position })),
    [placed],
  );
  const hovered = useRef<ReadonlySet<string>>(new Set());
  return (
    <>
      {placed.map((p) => (
        <Marker
          key={p.site.id}
          placed={p}
          fill={fills.get(p.site.id) ?? null}
          selected={p.site.id === selectedId}
          hovered={hovered}
          colors={colors}
          geometry={geometry}
          reduced={reduced}
        />
      ))}
      <MarkerPicker
        sites={pickable}
        hovered={hovered}
        onSelect={onSelect}
        tip={api.tip}
        // A marker on the far side of the Moon is not under the pointer.
        isVisible={isOnNearSide}
      />
    </>
  );
}

export default function MoonGlobe({
  sites,
  selectedId,
  onSelect,
  sunScene,
  textureUrl,
  sunlit,
  sunlitEvidence,
  sharesSettled,
  tools,
}: {
  sites: SiteOut[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Unit vector toward the Sun in scene axes, or null while it is being computed. */
  sunScene: Vec3 | null;
  textureUrl: string | null;
  /** The service's sunlit share of 2027 per site id (pin colour); empty until it has arrived. */
  sunlit: ReadonlyMap<string, number | null>;
  sunlitEvidence: Evidence | null;
  /** The shares have arrived or failed: a missing one is then "not computed". */
  sharesSettled: boolean;
  /** Controls the page adds to the corner (the 2D | 3D switch). */
  tools?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const { map: texture, failed } = useMoonTexture(textureUrl);
  const noTextureForLong = useElapsed(PLACEHOLDER_AFTER_MS);
  const sunCeiling = useElapsed(SUN_CEILING_MS);

  // The Moon first. Until the real texture is on the GPU the stage is empty and quiet; the
  // labelled procedural placeholder is drawn only when no texture address ever arrives.
  const placeholder = texture === null && !failed && !textureUrl && noTextureForLong;
  const [uploaded, setUploaded] = useState(false);
  const onUploaded = useCallback(() => setUploaded(true), []);
  const surfaceReady = placeholder || (texture !== null && uploaded);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (surfaceReady && (sunScene !== null || sunCeiling)) setRevealed(true);
  }, [surfaceReady, sunScene, sunCeiling]);

  const selected = sites.find((s) => s.id === selectedId) ?? null;
  const background = useMemo(() => cssColor("--plate"), []);

  // Pin colour: the sunlit share spread over the range of the sites, on the sun ramp tokens.
  const fills = usePinFills(sites, sunlit);

  // Day/night line and its tags follow the Sun; the anchors tell the overlay where things are.
  const sunBodyFixed = useMemo(() => (sunScene ? sceneToBodyFixed(sunScene) : null), [sunScene]);
  const anchors = useMemo(
    () =>
      buildAnchors(
        sites.map((s) => ({ id: s.id, latitude_deg: s.latitude_deg, longitude_deg: s.longitude_deg })),
        sunBodyFixed,
      ),
    [sites, sunBodyFixed],
  );
  const [projection, setProjection] = useState<Projection | null>(null);
  const [resetToken, setResetToken] = useState(0);

  const label =
    `3D Moon seen from above the south pole, lit from the computed Sun direction, with rings at 80, 85 and 89 degrees south. ` +
    `${sites.length} candidate sites are marked, coloured by their share of 2027 in sunlight${selected ? `; ${selected.name} is selected` : ""}. Choose a site from the list.`;
  return (
    <GlobeFrame>
      <Stage
        name="globe"
        label={label}
        ready={revealed}
        loadingLabel={failed ? "The Moon picture did not load." : "Loading the Moon…"}
        fadeMs={800}
        canvas={{ camera: CAMERA, dpr: DPR }}
      >
        {(api) => (
          <>
            <color attach="background" args={[background]} />
            {texture || placeholder ? (
              <Surface texture={texture} sun={sunScene} reduced={reduced} onUploaded={onUploaded} />
            ) : null}
            <PolarRings />
            <DayNightLine sunBodyFixed={sunBodyFixed} />
            <Markers sites={sites} fills={fills} selectedId={selectedId} onSelect={onSelect} api={api} reduced={reduced} />
            <ViewControls
              minDistance={1.12}
              maxDistance={6}
              rotateSpeed={0.5}
              pan={false}
              maxPolarAngle={Math.PI - POLE_TILT_RAD / 2}
              reducedMotion={reduced}
              onZoomHint={() => api.hint("zoom")}
            />
            <GlobeRig siteId={selected?.id ?? null} reduced={reduced} resetToken={resetToken} />
            <ProjectionProbe anchors={anchors} onChange={setProjection} />
          </>
        )}
      </Stage>
      <GlobeOverlay
        projection={revealed ? projection : null}
        sites={sites}
        sunlit={sunlit}
        selectedId={selectedId}
        evidence={sunlitEvidence}
        sharesSettled={sharesSettled}
        onResetView={() => setResetToken((n) => n + 1)}
        tools={tools}
      />
    </GlobeFrame>
  );
}
