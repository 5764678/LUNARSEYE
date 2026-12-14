# FUN lens: paste-ready specs (untested sketches; run typecheck and look at them before shipping)

Source anchors are in the deployed source copy: /tmp/claude-0/s/394161030896/scratchpad/deployed-src/apps/web/src/. Everything below only touches presentation and camera behaviour. No science, no API, no number changes. Numbers quoted in copy examples are from the real data in /tmp/claude-0/s/394161030896/scratchpad/data/.

## 0. Motion budget (what each kind of feedback should cost)

| event | budget | curve |
|---|---|---|
| hover / press on a control | 120 ms | --ease-out |
| toggle, chip, segmented thumb | 240 ms | --ease-spring |
| panel, popover, lane redraw | 480 ms | --ease-out |
| scene reveal, camera fly-to, count-up | 800-900 ms | --ease-settle / ease-out-quart |
| playback start / rate change | rate ramps 0 -> target in ~0.7 s | exponential |
| anything with prefers-reduced-motion: reduce | 0 ms, no autoplay, no count-up, no idle drift | - |

Animate transform and opacity only (plus background-color on small controls, which is paint-only). No layout properties.

## 1. Motion tokens: app/tokens.css (FUN-1)

```css
:root {
  --dur-1: 120ms; --dur-2: 240ms; --dur-3: 480ms; --dur-4: 800ms;
  --ease-out:   cubic-bezier(0.22, 1, 0.36, 1);   /* quint-out: quick start, long settle */
  --ease-inout: cubic-bezier(0.65, 0, 0.35, 1);
  /* damped-spring step responses (x'' + 2*zeta*w*x' + w^2*x = w^2, w = 15 rad/s), generated numerically */
  --ease-spring: linear(0.000, 0.044, 0.153, 0.296, 0.451, 0.600, 0.734, 0.847, 0.935, 1.000, 1.044, 1.070, 1.082, 1.083, 1.077, 1.066, 1.054, 1.041, 1.029, 1.018, 1.010, 1.003, 0.998, 0.995, 0.994, 0.993, 1.000); /* zeta 0.62: 8 % overshoot */
  --ease-settle: linear(0.000, 0.054, 0.175, 0.321, 0.466, 0.596, 0.706, 0.793, 0.861, 0.911, 0.946, 0.971, 0.987, 0.997, 1.002, 1.005, 1.006, 1.006, 1.006, 1.005, 1.004, 1.003, 1.000); /* zeta 0.85: <1 % overshoot */
}
```

## 2. Component transitions + reduced motion: app/globals.css (FUN-1)

```css
.btn, .chip, .segmented button, .site-row, .ev {
  transition: background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out),
              color var(--dur-1) var(--ease-out), transform var(--dur-2) var(--ease-spring);
}
.btn:active, .segmented button:active { transform: scale(0.97); }
.site-row:hover { transform: translateX(2px); }

/* one reveal for everything that currently swaps from "Computing..." to content */
@keyframes reveal { from { opacity: 0; transform: translateY(4px); } }
.reveal { animation: reveal var(--dur-3) var(--ease-out) both; }      /* put key={value} on the node to replay */

/* skeleton instead of "Computing the timeline... (about 2 s)": transform-only sweep */
.skeleton { position: relative; overflow: hidden; }
.skeleton::after { content: ""; position: absolute; inset: 0; transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.05), transparent);
  animation: sweep 1.4s var(--ease-inout) infinite; }
@keyframes sweep { to { transform: translateX(100%); } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important;
    transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
```

Sliding thumb for every `.segmented` (window Year/90/30, rates, relief, mission answers): one absolutely positioned `<span class="thumb">` moved with `transform: translateX(var(--x)); width: var(--w); transition: transform var(--dur-3) var(--ease-spring), width var(--dur-3) var(--ease-spring);` where `--x` and `--w` come from the pressed button's `offsetLeft` / `offsetWidth` in a `useLayoutEffect`.

## 3. First 10 seconds: Moon first, no placeholder, no triple pop (FUN-2)

```tsx
// app/layout.tsx (server component): start the 1.7 MB texture at ~0.1 s, not after the canvas mounts at 1.6 s
import { preload } from "react-dom";
preload("/textures/moon/moon-color.jpg", { as: "image", fetchPriority: "high" });   // check the <link> in the built HTML

// viewport/moon-globe.tsx
const ready = texture !== null && sunDir !== null;      // never draw MODE_PROCEDURAL to a visitor
<Canvas style={{ opacity: ready ? 1 : 0, transition: "opacity var(--dur-4) var(--ease-out)" }}>

// inside useFrame: ease the SPICE light in instead of setting it (removes the +73 % brightness pop)
light.current.lerp(sunDir, 1 - Math.exp(-6 * dt)).normalize();                      // ~0.5 s to settle
```

Optional, biggest first-second win: a 20-30 kB WebP "poster" of the Moon at the default camera as the plate's CSS background (`background: #020305 url(/moon-poster.webp) center / contain no-repeat`), faded out when `ready`. Caption it "Illustration" (the HUD already says "Illustration, not a measurement"). The LCP element becomes the Moon instead of the jargon paragraph.

## 4. Camera: fly-to instead of cut; Home button; idle breathing (FUN-3, FUN-11, FUN-12)

Facts: drei 10.7.9 `OrbitControls` already has `enableDamping = true` (three 0.187 `dampingFactor = 0.05`, applied per frame, so the glide is shorter on 120 Hz screens). What is missing is a tween when a site is chosen (moon-globe.tsx:132-139 and terrain-scene.tsx:155-161 call `camera.position.set` directly).

```tsx
// moon-globe.tsx CameraRig: damp spherical coordinates toward the site; abort when the visitor grabs the globe
const cur = useRef(new THREE.Spherical()), goal = useRef(new THREE.Spherical()), flying = useRef(false);
useEffect(() => {
  if (!site) return;
  cur.current.setFromVector3(camera.position);
  goal.current.setFromVector3(lonLatToCameraPosition(site, cur.current.radius));    // your existing lat -80 rule
  flying.current = true;
}, [site]);
useFrame((_, dt) => {
  if (!flying.current) return;
  const s = cur.current, g = goal.current, k = 1 - Math.exp(-5 * dt);               // ~0.9 s to within 1 %
  const dTheta = ((g.theta - s.theta + Math.PI) % (2 * Math.PI)) - Math.PI;         // shortest way round
  s.theta += dTheta * k; s.phi += (g.phi - s.phi) * k; s.radius += (g.radius - s.radius) * k;
  camera.position.setFromSpherical(s); camera.lookAt(0, 0, 0);
  if (Math.abs(dTheta) + Math.abs(g.phi - s.phi) < 1e-3) flying.current = false;
});
<OrbitControls onStart={() => (flying.current = false)} /* ...existing props... */ />
```

Home button (top-right of the HUD, next to the relief toggle): sets `flying` toward the default camera. Double-click on empty space does the same. Fixes the "almost entirely black after one drag and one zoom" dead end seen in the playtest.

Idle breathing until first touch (Stripe-style "alive on load", but calm): a pendulum of +-4 degrees about the polar axis, period 14 s, stops at `onStart`, never with reduced motion. Per frame: `camera.position.applyAxisAngle(POLAR_AXIS, A * w * Math.cos(w * t) * dt)` with `A = 0.07 rad`, `w = 2 * Math.PI / 14`. Skip while `flying.current`.

## 5. Make the markers and pins feel live (FUN-4)

```tsx
import { useCursor, Html } from "@react-three/drei";
const [hover, setHover] = useState<string | null>(null);
useCursor(hover !== null);                                   // pointer cursor on hover
// per marker: a generous invisible hit sphere (the visible dot is 0.0045 = ~7 px) + a name flag
<group position={p}>
  <mesh onPointerOver={(e) => { e.stopPropagation(); setHover(site.id); }} onPointerOut={() => setHover(null)} onClick={...}>
    <sphereGeometry args={[0.016, 12, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
  </mesh>
  {hover === site.id && <Html center distanceFactor={6} style={{ pointerEvents: "none" }}><span className="flag">{site.name}</span></Html>}
</group>
```
Scale the dot 1.0 -> 1.35 with a damped value in `useFrame`, and highlight the matching `.site-row` through the same zustand `hoverSiteId` (two-way: hovering a list row pulses its marker). On first load, if no pointer has touched the globe within 6 s, show the existing hint ("Drag to rotate, scroll to zoom, click a marker to pick a site.") as a 4-second caption on the plate, not inside the closed `<details>` (hud-note.tsx:12).

## 6. Lane hover: ghost cursor and live preview (FUN-6)

timeline-panel.tsx:232-233 scrubs only when `event.buttons === 1`. Keep that, and add:

```tsx
const [hoverFrac, setHoverFrac] = useState<number | null>(null); const raf = useRef(0);
onPointerMove={(e) => {
  if (e.buttons === 1) scrub(e.clientX);
  const x = e.clientX; cancelAnimationFrame(raf.current);
  raf.current = requestAnimationFrame(() => setHoverFrac(fracAt(x)));                 // at most one update per frame
}}
onPointerLeave={() => setHoverFrac(null)}
// render: 1 px hairline at hoverFrac (transform: translateX), a flag with the UTC date and the four lane states
// at that hour ("Sun up, Earth down"), and keep the existing click/drag to commit.
```

Sky chart (illumination/sky-chart.tsx has no pointer handlers): add `onPointerMove` that shows the same flag and `onClick` that calls `useTime.seek(...)`. A chart that answers a click teaches the visitor that every chart does.

## 7. Playback: "Play the year in 12 s" and a weighted start (FUN-7)

```ts
// shared/state/time.ts:23-27
export const RATES = [
  { value: 3_600, label: "1 h/s" }, { value: 21_600, label: "6 h/s" }, { value: 86_400, label: "1 d/s" },
  { value: 432_000, label: "5 d/s" },
  { value: 2_592_000, label: "30 d/s" },     // 365 d / 30 d/s = 12.2 s: the whole 2027 window as one gesture
];
// usePlayback rAF loop: ramp the rate so Play and rate changes feel weighted, not switched
const ramp = 1 - Math.exp(-(now - startedAt) / 220);          // ~0.7 s to full rate
simSeconds += rate * ramp * dtSeconds;
```
Above 5 d/s show the date only in the clock label (at 30 d/s an hour-resolution label changes 720 times a second). Measured today: default 1 d/s = 365 s per year, 5 d/s = 73 s, 6 h/s = 24 min, 1 h/s = 2.4 h.

Sun dot at the compass wrap (sky-chart.tsx; measured: 34.9 px per 0.2 s, then a 997 px jump on a 1,086 px chart about every 4.3 s at 5 d/s): draw the dot three times under the chart's clipPath so it slides out of one edge while its twin slides in from the other.

```tsx
<clipPath id="sky-clip"><rect width={width} height={height} /></clipPath>
<g clipPath="url(#sky-clip)">{[-width, 0, width].map((dx) => <circle key={dx} cx={x + dx} cy={y} r={r} />)}</g>
```
Add a fading trail (polyline of the last 30 days of samples, opacity 1 -> 0, split where azimuth wraps).

## 8. Numbers that land: count-up hook (FUN-13)

```ts
import { useEffect, useRef, useState } from "react";
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export function useCountUp(target: number | null, ms = 600): number | null {
  const [shown, setShown] = useState<number | null>(target);
  const live = useRef<number | null>(target);                       // value currently on screen
  useEffect(() => {
    if (target === null || live.current === null || reduced()) { live.current = target; setShown(target); return; }
    const from = live.current, t0 = performance.now(); let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms), e = 1 - (1 - p) ** 4;                    // ease-out quart
      live.current = from + (target - from) * e; setShown(live.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}
// <td className="num">{(useCountUp(sunFraction * 100) ?? 0).toFixed(1)} %</td>      (IBM Plex Mono is already tabular)
```

## 9. Evidence without the interruption (FUN-9)

Replace the full-height modal (evidence.tsx:88-111, 520 x 900, 597 words for one number) with a non-modal popover anchored to the chip: `dialog.show()` (not `showModal()`), `position: fixed` from the chip's `getBoundingClientRect()`, 340 px wide, Esc closes, focus returns to the chip. Order: (1) "In plain words", one or two sentences; (2) `<details>` Method; (3) `<details>` Files and SHA-256. Copy template with real numbers: "In plain words: at Connecting ridge the Sun is above the local skyline for 73.5 % of the hours of 2027. A perfectly smooth Moon would give 57.3 %." The user can keep comparing numbers while it is open; the lanes stay visible.

## 10. Guided tour: "Where would you land?" (FUN-5)

Beats (all numbers computed from the real data by /tmp/claude-0/s/394161030896/scratchpad/lens/fun/make_beats.py -> tour-beats.json): 0 "27 candidate sites within 185 km of the pole" -> 1 "The Sun never climbs: -2.06 to +2.05 degrees, circles the compass 13 times" -> 2 "The ground makes the difference: 57.3 % smooth vs 73.5 % with the real skyline" -> 3 "Four 19-day dark spells, then 154 days of light" -> 4 "Earth, in 14 visits: 54.2 %, outages up to 12.7 days, two sites never see it" -> 5 "Sun and Earth together: 43.4 %; neither 15.7 %" -> 6 "So where would you land? Peak near Shackleton 71.3 / 100, stable under all 6 one-step changes", then hand the three mission questions to the visitor.

```ts
type TourApi = { selectSite(id: string): void; setWindow(id: "year" | "90d" | "30d"): void;
  seek(iso: string): void; play(rate: number): void; pause(): void; focusLane(id: string | null): void; go(path: string): void };
type Beat = { id: number; title: string; big: { value?: number; from_?: number; to?: number; unit: string };
  caption: string; duration_s: number; enter(api: TourApi): void };
// state: { i: number; autoplay: boolean }   keys: ArrowRight next, ArrowLeft back, Esc exit, Space pause
// UI: a card bottom-left of the existing viewport (big number via useCountUp, caption <= 18 words), 7 progress dots,
//     "Skip tour" always visible. Autoplay is OFF by default (visitor paces it); reduced motion: no autoplay, no count-up.
// Entry: one quiet button "Take the 45-second tour" in the Overview page-head, plus ?tour=1 for sharing.
```
Reuses: `useTime` (seek/play), `useSelectedSite`, the lanes, the sky chart, and Compare's recommendation (beat 6 can render the real `rec` object). It adds one feature folder and no API.

Scroll-linked variant for a landing page (Apple pattern from the css-tricks and ddingpy write-ups): `.tour { height: 600vh } .stage { position: sticky; top: 0; height: 100vh }`; `p = clamp01((scrollY - top) / (height - innerHeight))`; `beat = Math.min(6, Math.floor(p * 7))`; follow it through a critically damped lag instead of 1:1, `progress += (p - progress) * (1 - Math.exp(-8 * dt))`, and drive `useTime.seek(yearStart + progress * yearMs)` so scroll IS time. IntersectionObserver for the copy reveals; transform and opacity only.
