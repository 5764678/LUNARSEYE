# QA report: AREA canvas (DPR, resize, rAF cleanup, pause, performance)

Build under test: `app/dist` through a private `vite preview` (port 4931) and, for StrictMode, a private dev server (5931, cache dir outside `app/`). Both stopped afterwards. Nothing in `app/` was touched. Network was blocked (fallback data), so no live NASA calls.
Scripts, raw JSON, screenshots: `/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/canvas/` (`t1`..`t12`, `lib.mjs` = rAF/listener/observer/canvas-call instrumentation). Chromium 158 headless-shell, **software raster, no GPU**, 4 cores shared with other QA agents (load 2 to 3), so absolute fps is pessimistic and noisy.

## Verdict

Lifecycle of the canvas is good: no leak, no second rAF chain, no blank flash, exact bitmap sizing at DPR 1/2/3 and fractional DPRs, clean pause/resume on scroll and tab visibility. **One real bug**: after a runtime reduced-motion change the canvas never runs again during the pinned scrub (finding 1, one-effect fix). The other weak points are cost and sharpness at high pixel counts (cannot be fully judged without a GPU) and small polish items.

| # | Sev | Finding |
|---|---|---|
| 1 | **Medium (bug)** | After reduced-motion is switched on and off at runtime (or the page was loaded reduced and the user turns it off), the canvas draws **0 frames/s for the whole 300vh scrub** (hero and missions still run). The IntersectionObserver in `CanvasStage.tsx:35-47` keeps observing the old, detached `#orbit` node because `OrbitalScrub` swaps its tree under `reduced`. |
| 2 | Medium (risk) | Backing store is capped by DPR (2), not by pixel count; no frame-time governor. 5.2 MP (1440x900@2x) rasterises at 36 to 45 ms/frame in software; 14.7 MP (2560x1440@2x, a 5K iMac) at 110 to 137 ms. GPU result unknown. |
| 3 | Low | At DPR 3 the bitmap is 2x, upscaled 1.5x: edges 41 to 45% softer than a native 3x bitmap. Spec says `devicePixelRatio`. Raising the cap costs 2x fill on phones, so it only makes sense together with #2. |
| 4 | Low | Runtime DPR change (monitor move, OS scale) is polled every 90 frames and never while paused: 0.4 s to 1.5 s of wrong-resolution bitmap. |
| 5 | Nit | Velocity spring uses `restDelta: 0.001` on px/s values, so the framer rAF loop runs ~4.1 s at 60 Hz after every hard flick, also while the canvas is paused. |
| 6 | Nit | `render()` allocates about 3.4 KB/frame (4.6 KB/frame for the engine as a whole): one scavenge every ~2 s, ~0.8 ms each. Harmless. |
| 7 | Nit | Engine is created in `useEffect`, so at 4x CPU the first globe frame lands 35 to 55 ms after first contentful paint (pops in). Same frame at 1x. |

Everything else asked for passes (details below).

## 0. Finding 1: canvas frozen in the pinned scrub after a reduced-motion change (`t13*.mjs`)

Repro (prod build and dev, 1440x900, motion on):
1. Scroll to orbit 50%: 60 draws/s. Emulate `prefers-reduced-motion: reduce`, then back to `no-preference`.
2. Same scroll position: **0 draws/s**, 0 engine rAF pending. Scrolling to orbit 20%, 50%, 85% gives 0 draws/s at each; scrolling to the hero gives 60 again; missions 60 (`A2`, `B` lines in `t13f.mjs`).
3. Same result when the page is loaded with reduced motion and the user switches it off (`B`).

Cause, confirmed with `console.warn` breadcrumbs in a throw-away copy of `src` under `qa/canvas` (deleted again; `t13e.mjs` was the driver): at the toggle `engine.setReducedMotion(false)` runs with `active === false`, and `start()` returns early. `active` is false because `CanvasStage.tsx:35-47` creates its IntersectionObserver once, over `document.getElementById('orbit')`, and `OrbitalScrub.tsx:140` returns `<StaticStages />` (its own `<section id="orbit">`, line 98) when `reduced`, otherwise the pinned track `<section id="orbit">` (line 142). The `#orbit` node is therefore replaced on every reduced-motion change (`document.getElementById('orbit') === oldNode` is false, `oldNode.isConnected` is false), and the observer keeps watching the detached one. `#mission` and `#missions` keep their nodes, which is why the hero and the switcher still animate.

Impact: the headline feature (the pinned orbital scrub) shows a frozen or blank canvas while the callouts keep gliding, for the rest of the session, after something as ordinary as macOS Reduce Motion or a DevTools emulation toggle.

Fix, `components/CanvasStage.tsx` (declare it after the engine effect so `engine.current` exists; effects run in declaration order, also under StrictMode):

```tsx
// remove the IntersectionObserver block from the first effect, keep subscribeTheme there
useEffect(() => {
  const e = engine.current
  if (!e) return
  const visible = new Set<string>()
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target.id)
      else visible.delete(entry.target.id)
    }
    e.setActive(visible.size > 0)
    e.setStillZone(visible.has('missions') ? 'mission' : visible.has('mission') ? 'hero' : 'none')
  })
  for (const zone of ZONES) {
    const el = document.getElementById(zone)
    if (el) io.observe(el)
  }
  return () => io.disconnect()
}, [reduced]) // re-query the zones whenever OrbitalScrub swaps its tree
```
(Alternative that needs no hook change: render one stable `<section id="orbit">` in both branches of `OrbitalScrub` and put `StaticStages` inside it.) Re-run `t13f.mjs`: every scroll position should read 60 draws/s.

## 1. DPR 1 / 2 / 3 (`t1-dpr.mjs`, `t1b-sharp.mjs`, `t10-frac.mjs`)

Bitmap = CSS size x min(dpr, 2), exact:

| viewport | DPR | bitmap | bitmap / device px |
|---|---|---|---|
| 1366x768 | 1 / 2 / 3 | 1366x768 / 2732x1536 / 2732x1536 | 1.00 / 1.00 / **0.667** |
| 390x844 (touch) | 1 / 2 / 3 | 390x844 / 780x1688 / 780x1688 | 1.00 / 1.00 / **0.667** |

Fractional DPRs (1.25, 1.5, 1.75 at odd viewport sizes): bitmap within 0.05% of device size, so no visible resampling. DPR 2.625: 2x bitmap on 2.625x device (same cap effect as DPR 3).

**Finding 3, sharpness at DPR 3** (`engine.ts:1255`, `:1288`, `Math.min(window.devicePixelRatio || 1, 2)`). Same still frame (reduced motion) at DPR 3, shipped cap 2 vs a qa-only copy of `dist` patched to cap 3 (`dist-cap3`, not in app):

| metric (luminance per device px) | cap 2 | cap 3 |
|---|---|---|
| p99 edge gradient, dark | 60.1 | 106.9 |
| p99 edge gradient, light | 65.8 | 119.6 |
| mean gradient on edges, dark / light | 16.3 / 17.4 | 27.6 / 30.2 |

DPR 2 is identical either way (cap not hit). Visual: `shots/sharp-compare-dark.png` (left cap 2, right cap 3, 3x nearest-neighbour zoom): the cap-2 hairlines are visibly soft. Cost of cap 3 (software, forced flush, 390x844 phone): hero 13.8 -> 27 ms, orbit 10.4 -> 20.3 ms, fps 60 -> 32 to 43. So the cap is a defensible trade-off; the problem is that nothing adapts. Fix: see #2.

## 2. Resize without blank flash (`t2-resize.mjs`, `t2b-cast.mjs`)

- 40 viewport changes at DPR 2: 40 bitmap resizes, **40/40 repainted inside the same callback** (a microtask right after `canvas.width = ...` read non-zero alpha). Final bitmap 2366x1798 = 1183x899 x 2, exact. `engine.ts:1302` (`render(0)` in the same task) does its job.
- Resize cost (width set to end of callback): p50 1.7 ms, p95 3.4 ms at DPR 1; p50 5.8 ms, p95 10.1 ms at DPR 2.
- Resize while the canvas is paused (bento): one repaint at resize, bitmap correct, scroll back resumes with a single chain and a populated bitmap.
- Compositor screencast during 60 resizes (80 frames): the canvas content is never missing. 3 frames show the whole page (header, text, globe) cropped at the old height with black below; that is the CDP viewport emulation, it hits DOM and canvas alike.
- Screenshots after a resize sequence at DPR 1 (`shots/after-resize-montage.png`): globe round, not stretched.

## 3. Runtime DPR change (Finding 4)

`engine.ts:1255` rechecks `devicePixelRatio` only every 90th frame while running, and `engine.ts:1307` listens to `resize` only. CDP switch DPR 1 -> 2 at runtime: bitmap updated after 451 ms (hero, running); while paused at the bento it stays stale and updates 434 ms after scrolling back (it waits for the 90-frame poll, so up to 1.5 s). Fix (event driven, also works while paused):

```ts
// engine.ts, next to the resize listeners
let dprMq: MediaQueryList | null = null
const onDpr = (): void => { resize(); watchDpr() }
const watchDpr = (): void => {
  dprMq?.removeEventListener('change', onDpr)
  dprMq = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
  dprMq.addEventListener('change', onDpr, { once: true })
}
watchDpr()
// destroy(): dprMq?.removeEventListener('change', onDpr)
```
and the `frames % 90` poll at `:1255` can go.

## 4. rAF chain and listener cleanup, StrictMode (`t3-lifecycle.mjs`, `t3b`, `t3c`, `t3d`)

Dev server (React StrictMode double mount) with a wrapper around `requestAnimationFrame`, `addEventListener` / `removeEventListener`, `ResizeObserver`, `IntersectionObserver`, `MutationObserver`:

- After load: exactly **1** pending engine rAF callback; engine listeners live: `window:resize`, `window:pointermove`, `document:visibilitychange`, one each (the first StrictMode mount removed its own). Observers created/disconnected: RO 2/1, MO 2/1, IO 18/9 (the live ones are 1 engine RO, 1 theme MO, 1 CanvasStage IO, 8 framer `inView`). Prod (no double mount) shows the same live set: 1 chain, 161 listeners, RO 1, IO 9, MO 1.
- 6 full scroll cycles (hero, bento, orbit, missions, bento, hero): listeners, RO, IO, MO counts did not change (164 / 1 / 9 / 1 dev, 161 prod); never more than one engine chain.
- Unmount of the React root (dev `window.__orbital.unmount()`): engine rAF pending 0, canvases 0, **0 draws in the next 1.2 s**, 0 engine listeners left, RO/IO/MO live 0 (2/2, 18/18, 2/2 created = disconnected). `window.__raf.active` 0.
- 20 rapid visibility flips (hidden/visible) leave exactly one chain.
- Reduced motion from page load: 0 draws, 0 engine rAF (hero and orbit). Reduced motion toggled at runtime: the chain stops, but it does **not** come back in the orbit zone, see finding 1 below (BUILD-NOTES says "restarts cleanly"; that holds only when the viewport is in the hero or missions zone).
- Dev hooks are stripped: `__raf` and `__orbital` do not occur in `dist/assets/*.js`; no `console.*` anywhere in `src`; no engine warnings in the dev console.
- Not the engine, FYI: after unmount framer-motion keeps one `window:resize` listener (`addDomEvent`) and its frame loop runs until the velocity spring settles (see #5); neither is app code and the root never unmounts in production.

## 5. Pause when hidden / offscreen (`t4-pause.mjs`, `t7-misc.mjs`)

Dense sweep, 52 scroll positions (every 120 px through the 7025 px page), engine running vs "canvas visible" (viewport not fully covered by the opaque bento/footer): **0** positions where the canvas is visible but frozen; the only "running while covered" sample is y = 3600, where the orbit track's bottom edge equals the viewport top (zero-area touch, harmless). Geometry: mission 0 to 900, orbit 900 to 3600, bento 3600 to 5650, missions 5650 to 6550, footer 6550 to 7025.

Draw rate (canvas `clearRect`/s): hero 60, orbit 15/50/85% 59 to 60, bento 30% **0**, bento 80% 60 (missions strip is on screen), missions 60, footer 46 to 60 (missions strip visible). Reduced motion: **0** draws, 0 rAF from the engine at hero and orbit.
Hidden tab: headless cannot background a tab (`document.hidden` stayed false after `bringToFront`), so visibility was driven through `document.hidden` + `visibilitychange`: 59 draws/s -> 0 (pending engine rAF 1 -> 0) -> 61/s again.

## 6. Per-frame allocations, finding 6 (code read plus heap sampling, `t6-alloc.mjs`, `t6b-gc.mjs`)

Code read of `engine.ts` `render()` (`:817` to `:1238`) and everything it calls: no array, object, closure, string or gradient is created per frame in steady state. Scratch buffers (`Float32Array`/`Float64Array`) are allocated once; `OUT` is a reused object; strokes use cached `css*` strings; `rgb()/rgba()/createRadialGradient/paintRadial` run only in `rebuildColors` (palette tween, about 30 frames per theme switch), `hush()` only in `resize()`. Sprites are 5 x 256 px + 2 x 64 px canvases.

Measured (V8 sampling heap profiler, 10 s at orbit stage 2, 1440x900, prod): 3883 KB total with the canvas running vs 1091 KB with it paused (bento) = 279 KB/s = **4.6 KB per frame** attributable to the engine; `render()` self alone 2055 KB over 603 frames = 3.4 KB/frame. Most likely boxed doubles from closure `let`s (`K`, `camCx`, `camCy`, `vN`, `spin`, `time`, ...), not isolated further. GC (trace, 30 s): 14 scavenges running vs 2 paused, about 0.8 ms each. So one tiny pause every ~2 s, nowhere near a frame budget. Optional zero-garbage fix: keep those scalars in one `Float64Array` instead of closure variables.

## 7. Frame time, CPU throttling, scroll (`t5-perf.mjs`, `t7`, `t8`)

How to read this: canvas 2D ops are recorded in JS (callback 0.2 to 0.4 ms at 1x) and rasterised later, so I report (a) the engine rAF interval (what the user sees), (b) the JS callback time, and (c) a forced-flush pass (`getImageData` inside the callback) that attributes the CPU raster cost. Throttling applies to the renderer, which here also contains the software raster, so 4x/6x numbers are a stress test, not a phone forecast.

Natural cadence, interval p50 / p95 in ms, share of frames > 25 ms:

| config (bitmap) | CPU | hero | orbit 50% | missions 40% | scroll storm 8 s |
|---|---|---|---|---|---|
| 1440x900@1 (1.3 MP) | 1x | 16.7/16.7, 0% | 16.7/16.8, 0.4% | 16.7/16.8, 0% | 16.7/33.4, 14% (51.8 fps) |
| 1440x900@1 | 4x | 50/66.7 (19 fps) | 50/50 | 50/66.7 | 66.6/83.4 |
| 1440x900@2 (5.2 MP) | 1x | 50/66.7 (18 fps) | 33/50 (26 fps) | 50/50 (22 fps) | 50/66.7 (19 fps) |
| 390x844@3, cap 2 (1.3 MP) | 1x | 16.7/16.8, 0% | 16.7/16.7, 0% | 16.7/16.8, 0.4% | 16.7/16.8, 2% (58 fps) |
| same | 4x | 66.6/83.3 | 50/66.6 | 66.6/66.7 | 50/83.3 |
| same | 6x | 100/116.7 | 83/100 | 66.7/100 | 83/133 |
| 390x844@3, cap 3 copy (3 MP) | 1x | 33/33 (35 fps) | 16.7/33 (48 fps) | 33/33 (39 fps) | 16.7/33 (41 fps) |

JS callback time (the part that would stay on a phone's main thread): p95 0.3 to 1.5 ms at 1x, 2.1 to 4.9 ms at 4x, 4.7 to 6.1 ms at 6x. So the main-thread budget is fine even on a slow CPU; the cost is fill rate.

Attributable raster cost per frame (software, forced flush, 1x, median): 1440x900@1 8 to 11 ms; 1440x900@2 36 to 45 ms; **2560x1440@2 (5120x2880) 110 to 137 ms**; phone cap 2 10 to 14 ms; phone cap 3 20 to 27 ms. It scales with pixel count (about 8 ns/px). Micro-benchmark at 2880x1800 (`t8-micro.mjs`): one full-canvas destination-out hush gradient 17 ms (clipped to its box still 15 ms), the hero body-glow sprite (256 px sprite scaled to ~3500 device px, `engine.ts:598-610`) 15.5 ms, disc sprite 6 ms, mesh 5 ms, particles 1.7 ms, clear 0.8 ms. The 3 hush fills at `engine.ts:1216-1234` plus the glow dominate; on a GPU these are cheap, on a CPU raster they are the frame.

Honest limit: I cannot tell from here whether a real GPU holds 60 fps at 5.2 MP, 14.7 MP or on a mid Android at 3 MP. That is exactly why a governor is the right fix (below), not a guess at a new cap. BUILD-NOTES claim 5 of 411 frames over 20 ms in a 7 s scroll; my back-and-forth wheel storm at DPR 1 gave 58 of 415 over 25 ms under shared CPU load, so treat that claim as "best case".

### Finding 2 fix: pixel budget plus step-down governor (untested sketch, all in `engine.ts`)

```ts
const MAX_PX = 6_000_000            // 1440x900@2x (5.2 MP) and 390x844@3x (3 MP) stay native
let dprCeil = 3                     // raised from 2: the governor, not a fixed cap, protects the frame rate
let slow = 0
// resize():
const nd = Math.min(window.devicePixelRatio || 1, dprCeil, Math.sqrt(MAX_PX / (w * h)))
// frame(), before dt is clamped:
const raw = now - last
slow = raw > 24 ? slow + 1 : Math.max(0, slow - 1)
if (slow > 45 && dprCeil > 1) { dprCeil = Math.max(1, dprCeil - 0.5); slow = 0; resize() }
```
Never steps back up (no oscillation). Also `dpr` compare at `:1289` already triggers the re-allocation. Optional cheaper win independent of DPR: skip the `hushHero` fill once `heroText` is below ~0.05 and clip `hushLeft` to its bounding box (`engine.ts:1221-1231`).

## 8. Small items

- **#5 velocity spring** `hooks/useScene.tsx:32`. After a 3000 px flick the non-engine rAF loop (framer) kept firing at ~60 Hz for 4.1 s (`t7`, series `15,15,16...` per 250 ms, then 0). Cause: `restDelta: 0.001` applied to a px/s quantity (the engine only uses `velocity/3200`). Fix: `const velocity = useSpring(useVelocity(scrollY), { ...SCROLL_SPRING, restDelta: 0.5 })` (the owner's `0.001` stays on hero/scrub/mission, which are 0..1 values). Also confirmed: with no scroll ever, the page does zero rAF besides the engine; the 5 s ISS poll and the Num counters start short framer bursts of about 1 s, which is legitimate.
- **#7 first frame** `components/CanvasStage.tsx:22`. First canvas sizing/draw vs first contentful paint: 1x 166/168, 176/180, 201/200, 183/196 ms (same frame); 4x 575/520, 543/500, 491/456, 492/464 ms (35 to 55 ms after FCP). Fix: `useLayoutEffect` for the first effect (client-only app, no SSR concern), or fade the canvas in with `opacity` on the first frame.
- **Out of area, FYI:** the 500 ms theme tween drops frames in this sandbox (hero 127 of 168 frames over 25 ms, orbit 59 of 198, and **bento with the canvas paused 80 of 156**), so the cost is the page-wide colour transition, not the canvas. Hand to the theme/motion reviewers.

## What was not testable here

Real GPU raster; 120/144 Hz displays (engine is dt-based and clamps dt to 50 ms, code read says fine); a truly backgrounded tab (simulated by `document.hidden`, the browser also stops rAF there); Safari/Firefox; iOS toolbar behaviour of the `100lvh` canvas (bitmap deliberately does not resize with the toolbar).

## Reproduce

```
cd app && node node_modules/.bin/vite preview --host 127.0.0.1 --port 4931 --strictPort &
node node_modules/.bin/vite --config ../qa/canvas/vite.dev.config.mjs &      # dev, port 5931, cache outside app/
cd ../qa/canvas && node t1-dpr.mjs && node t2-resize.mjs && node t3-lifecycle.mjs && node t4-pause.mjs
node t13f.mjs   # finding 1; reads URL env var, default = the preview build
node t5-perf.mjs '[{"label":"D1440 dpr2","width":1440,"height":900,"dpr":2,"throttle":1,"flush":true,"storm":false}]'
```
