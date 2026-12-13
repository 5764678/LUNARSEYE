# LUNARSEYE - Lens: MOTION & ANIMATION SMOOTHNESS (issue prefix MOT)

STATUS: IN PROGRESS (restart of the earlier attempt; written incrementally). Static inventory done, runtime measurement running.

Scratch + evidence: /tmp/claude-0/s/394161030896/scratchpad/lens/motion/
Re-runnable protocol: /tmp/claude-0/s/394161030896/scratchpad/lens/motion/measure.mjs (plain `node measure.mjs <url>`)

## Verdict
(pending)

## A. Motion inventory (static, from /tmp/claude-0/s/394161030896/scratchpad/deployed-src/apps/web/src)

Headline fact from grep: the deployed app contains ZERO `transition`, ZERO `animation`, ZERO `@keyframes`, ZERO `prefers-reduced-motion`, ZERO `scroll-behavior`, ZERO `will-change`, ZERO `IntersectionObserver`, ZERO `visibilitychange`, ZERO `content-visibility`, no animation library (framer-motion / react-spring / motion are not in `apps/web/package.json`). Every state change in the UI is a hard cut. The only things that move are (1) two always-rendering R3F canvases, (2) one JS `requestAnimationFrame` clock for "Play", (3) OrbitControls damping, (4) two instant CSS transforms (`:active` nudge, chevron flip).

| # | What moves | How | Trigger | Property | Duration / easing | Class |
|---|---|---|---|---|---|---|
| 1 | Moon globe render loop | R3F `<Canvas>` default `frameloop="always"` (`viewport/moon-globe.tsx:180`) | always, even when static | whole WebGL frame (192x128 sphere = 49,152 tris + ~27 marker groups) | continuous, vsync | GPU, but needless when idle |
| 2 | Terrain scene render loop | R3F `<Canvas shadows="percentage">` default `frameloop="always"` (`viewport/terrain-scene.tsx:198`) | always | 384x384 mesh (293,378 tris) drawn in a 4096x4096 shadow pass AND the main pass every frame | continuous | GPU, heaviest thing in the app |
| 3 | Globe/terrain drag inertia | drei `<OrbitControls>`: `enableDamping` defaults to **true**, three-stdlib `dampingFactor = 0.05` applied **per update() call** (`three-stdlib/controls/OrbitControls.js:191-236`, `drei/core/OrbitControls.js:11`) | pointer drag | camera spherical theta/phi | `delta *= 0.95` per frame => tau = 1/(f * -ln 0.95) = 0.325 s at 60 fps, 0.65 s at 30 fps, 0.16 s at 120 fps (frame-rate dependent) | JS camera, fine |
| 4 | Wheel / pinch zoom | same controls; `spherical.radius *= 0.95^zoomSpeed`, `scale = 1` reset each update => **not damped** | wheel / pinch | camera radius | 1 frame step of 5 % per notch, no easing | JS camera, abrupt |
| 5 | Camera on site change (Overview) | `CameraRig` effect sets `camera.position` and `lookAt` at once (`moon-globe.tsx:132-142`) | site select | camera position | 0 ms, no tween | abrupt |
| 6 | Camera on site change (Terrain) | `Rig` effect `controls.target.set(); camera.position.set()` (`terrain-scene.tsx:155-165`) | site select | camera | 0 ms | abrupt |
| 7 | Marker select state | radius 0.0045 -> 0.0065 and ring mount (`moon-globe.tsx:94,111`); pin 4 km -> 7 km tall (`terrain-scene.tsx:119`) | site select | mesh geometry swap | 0 ms | abrupt "pop" |
| 8 | "Play" clock | `requestAnimationFrame` loop in `features/time/controls.tsx:21-39`, writes zustand `epochMs` every frame | Play button | epoch -> React re-render of Overview/TimelinePanel/HUD/readouts/disc SVGs | 1 h/s .. 5 d/s simulated; per frame | JS + layout + paint (see B) |
| 9 | Timeline cursor | `style={{ left: pct% }}` on `.cursor` (`timeline-panel.tsx:261`) | Play, scrub, keys | `left` (LAYOUT property) | 0 ms | layout (cheap, absolute) |
| 10 | Sun direction on globe | `useFrame` writes `uLightDir` each frame (`moon-globe.tsx:44-46`) | every frame | shader uniform | per frame | GPU |
| 11 | Terrain Sun light | `<directionalLight position>` set in `useEffect` on each new epoch (`terrain-scene.tsx:55-60`) | Play/scrub | light position -> shadow map re-render | per frame | GPU |
| 12 | Button press | `.btn:active, .ev:active { transform: translateY(1px) }` (`globals.css:78,125`) | pointer down | `transform` | 0 ms (no `transition`) | compositor-safe but instant |
| 13 | Chevron flip | `.hud-note[open] .chev, .site-toggle[aria-expanded=true] .chev { transform: rotate(180deg) }` (`globals.css:154,170`) | open/close | `transform` | 0 ms | compositor-safe but instant |
| 14 | Hover/pressed/selected states | `background`, `color`, `border-color`, `filter: brightness(1.08)` (`globals.css:106-112,134-135`), `box-shadow: inset` for selected (`:61,91,335`) | hover / click | paint properties | 0 ms (no `transition`) | paint, instant |
| 15 | Evidence drawer | native `<dialog>.showModal()` (`shared/ui/evidence.tsx:97-105`) | click on any number | display, backdrop | 0 ms; no slide, no fade; `::backdrop` is a flat `--scrim` | instant |
| 16 | `<details>` HUD note | native disclosure (`shared/ui/hud-note.tsx`) | click | height | 0 ms | instant |
| 17 | Data arriving | TanStack Query: `Computing X...` one-liner replaces the 549 px summary; lanes -> 296 px dashed placeholder (`overview.tsx:184-190`, `timeline-panel.tsx:256`) | site/window change | layout | 0 ms; layout jumps | CLS source |
| 18 | Route change | Next `router.replace(..., {scroll:false})` for params; `<Link>` for pages (`shared/state/url.ts:41`) | nav | whole page | 0 ms; no transition, no shared-element | hard cut |
| 19 | Loading placeholders | text only ("Loading the globe...", "Checking API...") | load | - | no skeleton, no shimmer | static |
| 20 | Focus ring | `:focus-visible {outline: 2px}` - tokens say "never animated" | keyboard | outline | 0 ms | correct |

### Unique durations and easings in the codebase
- Durations declared in CSS: **none** (0 `transition-duration`, 0 `animation-duration`). JS-timed: only the sim clock (rates 3,600 / 21,600 / 86,400 / 432,000 simulated s per real s) and OrbitControls damping factor 0.05 per frame.
- Easings declared: **none** (no `cubic-bezier`, no `ease*`, no `linear` keyword, no spring). The only "easing" is OrbitControls' per-frame geometric decay (an exponential ease-out whose time constant depends on the frame rate).
- Motion tokens in `tokens.css`: **none** (no `--dur-*`, no `--ease-*`).
- So there is no motion system to be inconsistent with: it is a clean slate, and the cheapest possible win is to define one.

### Compositor-only vs layout/paint-heavy (what WOULD animate if transitions existed)
- Compositor-safe (transform/opacity): `.btn:active`, `.ev:active`, `.chev` rotate.
- Layout: `.cursor { left: % }` (timeline), `.fit-bar i` width on Compare (static), `.lane` SVG repaint on every epoch change at index step.
- Paint-only: all hover/selected backgrounds, `filter: brightness`, `box-shadow: inset`.

(Runtime sections B-E follow below as they are measured.)
