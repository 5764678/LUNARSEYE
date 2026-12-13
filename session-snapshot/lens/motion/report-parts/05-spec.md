## E. Deliverable: the LUNARSEYE motion system

Files (all written, reviewed for syntax, not yet wired into the product, because this lens is read-only on the product):

| File | What it is |
|---|---|
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/motion-tokens.css` | CSS custom properties (durations, easings), component rules (controls, chevron, `<dialog>` drawer with `@starting-style`, cursor as `transform`, stale-while-revalidate, `scaleX` bars, `content-visibility`), reduced-motion block |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/motion.ts` | `SPRING` presets, `TAU` tokens, `damp()` / `dampAngle()` / `springStep()`, a single-rAF ticker that sleeps when idle, `useSpringNumber()` that writes `textContent` with no React render per frame |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/r3f-policy.tsx` | `Scene` wrapper (`frameloop` demand/never by visibility, `dpr=[1,1.5]`, `AdaptiveDpr`), `ShadowOnDemand`, `Rig` on drei `CameraControls` (camera-controls 3.1.2 is already in the lockfile as a drei dependency) |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/choreographies.md` | the three hero choreographies as keyframe tables (reproduced below) |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/measure.mjs` | the re-runnable measurement protocol |

### E1. Tokens

| Token | Value | Used for |
|---|---|---|
| `--dur-instant` | 80 ms, linear | hover / press colour (Apple uses 100 ms linear) |
| `--dur-fast` | 160 ms | chevron, stale veil, small fades |
| `--dur-base` | 280 ms | panel cross-fades, drawer |
| `--dur-slow` | 480 ms | bars, lane swap, relief morph |
| `--dur-hero` | 900 ms | intro beats |
| `--stagger` | 40 ms | lists, markers, numbers |
| `--ease-standard` | `cubic-bezier(.42,0,.58,1)` | symmetric moves (Apple easeBoth) |
| `--ease-decelerate` | `cubic-bezier(0,0,.5,1)` | things entering (Apple's workhorse) |
| `--ease-accelerate` | `cubic-bezier(.42,0,1,1)` | things leaving |
| `--ease-expo-out` | `cubic-bezier(.16,1,.3,1)` | hero moves (90 % of the travel in 33 % of the time) |
| `--ease-emphasised` | `cubic-bezier(.34,1.4,.64,1)` | one tiny overshoot (peak 1.053) |

Spring presets (mass 1; computed by `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spring-table.mjs`):

| Preset | stiffness / damping | zeta | overshoot | 90 % at | settled (2 %) | Use |
|---|---|---|---|---|---|---|
| `scroll` (the owner's) | 100 / 30 | 1.50 | 0 % | 645 ms | 1066 ms | scroll-linked values only |
| `ui` | 400 / 32 | 0.80 | 1.5 % | 150 ms | 188 ms | toggles, pills, list rows |
| `uiSoft` | 220 / 26 | 0.88 | 0.3 % | 223 ms | 301 ms | panels |
| `pop` | 520 / 28 | 0.61 | 8.7 % | 105 ms | 262 ms | markers, selected ring |
| `number` | 300 / 34 | 0.98 | 0 % | 220 ms | 325 ms | count tweens |
| `camera` | 60 / 15.5 | 1.00 | 0 % | 503 ms | 754 ms | site-to-site glide |

Why the owner's 100/30 is the wrong spring for everything except scroll: it is over-damped (zeta 1.5) and needs about 1.07 s to settle, which is right for a scroll-linked parallax and too slow for a toggle (HIG: "aim for brevity and precision in feedback animations"). Apple's own page springs are 100/20 (critically damped, 584 ms to settle).

### E2. Camera damping that does not depend on frame rate

Today (three-stdlib OrbitControls, `dampingFactor = 0.05`, applied once per `update()`): `delta *= 0.95` each frame, so the time constant is `tau = dt / -ln(0.95)`: 0.812 s at 24 Hz, 0.650 s at 30 Hz, **0.325 s at 60 Hz**, 0.217 s at 90 Hz, **0.162 s at 120 Hz**. The same drag coasts 5x longer on a throttled laptop than on a ProMotion iPad. Replace with

    x += (target - x) * (1 - Math.exp(-dt / tau))      // dt in seconds, from the ticker, clamped to 0.1 s

| tau token | seconds | Use |
|---|---|---|
| `TAU.follow` | 0.06 | camera follows the finger while dragging |
| `TAU.coast` | 0.35 | release inertia (about the 60 Hz feel users have today, now identical at every refresh rate) |
| `TAU.glide` | 0.28 | site to site |
| `TAU.zoom` | 0.12 | wheel / pinch (today a 5 % step in one frame) |
| `TAU.light` | 0.18 | Sun direction when the epoch jumps (keyboard step, preset) |

With drei `CameraControls` this is `smoothTime` 0.25 s and `draggingSmoothTime` 0.08 s, `dollySpeed` 0.6; see `r3f-policy.tsx`.

### E3. Rules (each one is checkable with `measure.mjs`)

1. **Compositor only.** Moving things are `transform` and `opacity` (and WebGL uniforms). Never animate `left/top/width/height/box-shadow`. (Today the timeline cursor is `left`, the bars are `width`.)
2. **One rAF owner.** One ticker drives the Play clock, tweens, number springs and `invalidate()`; it sleeps when nothing is active. No second `requestAnimationFrame` loop.
3. **`frameloop="demand"`** on both canvases; invalidate on control `change`, epoch change, texture load, resize and tween ticks; nothing draws more than 1.5 s after the last input (`restThreshold`).
4. **DPR cap.** `dpr={[1, 1.5]}` by default (today `[1, 2]`), `AdaptiveDpr` / `PerformanceMonitor` to step down below 50 fps, never above 2.
5. **Pause when unseen.** `IntersectionObserver` + `document.visibilityState` set `frameloop="never"`; the Play clock pauses with it.
6. **`content-visibility: auto`** with `contain-intrinsic-size` on below-the-fold cards (Compare, Data).
7. **No layout reads in handlers.** Cache the track rect with a `ResizeObserver`; never `getBoundingClientRect()` inside `pointermove`.
8. **Listeners and gestures.** `{ passive: true }` wherever the handler does not `preventDefault`; `touch-action` declared on every gesture surface; pointer capture on drags.
9. **`will-change`** only on persistent movers (`.cursor`, drawer, overlay), removed from one-shots.
10. **Reduced motion.** Honour `prefers-reduced-motion` in CSS and JS (Apple does both): no camera glide (cut), no count-up (snap), no stagger, no marker pop, no star twinkle; keep 160 ms opacity cross-fades so state changes stay visible; Play and drag inertia stay (they are user-initiated); add an in-app "Reduce motion" switch because HIG says "Make motion optional".
11. **Interruptible.** Every tween and spring retargets with its velocity preserved; ease-in-out is only for things that cannot be interrupted.
12. **Frequency rule.** High-frequency interactions (hover, scrub, wheel, Play tick) get at most 80-100 ms of feedback, never choreography (HIG: avoid motion on frequent interactions).
13. **Real data first.** A tween may only move between two values the app computed; the end of every choreography is the real state (SPICE Sun direction, site coordinates, numbers); decorative layers (stars) are labelled decoration.

### E4. Three hero choreographies

(Keyframe tables: t, target, property, from -> to, easing or spring. Full copy in `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/choreographies.md`.)

CHOREO_PLACEHOLDER
