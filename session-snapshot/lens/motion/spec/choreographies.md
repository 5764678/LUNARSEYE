# LUNARSEYE hero choreographies (spec)

Conventions: t in seconds from the start of the choreography. `E.*` are easing tokens, `S.*` spring presets, `D.*` duration tokens
from `motion-tokens.css` / `motion.ts`. Everything that moves in the DOM is `transform` or `opacity`; everything in WebGL is a
uniform, a transform or a material opacity. The END STATE of every choreography equals the real resting state of the app
(real SPICE Sun direction at the cursor epoch, real site coordinates, real numbers); presentation never changes data.

## 1. "Launch": 6.0 s Moon intro (Overview, first visit per session, skippable)

Real end-state numbers (Connecting ridge, 2027): Sun above skyline 73.5 % (flat 57.3 %), longest dark 19.7 d, Earth in view 54.2 %.
Today's resting camera: distance 2.20 (|[0.38, -2.17, 0]|), latitude -80 deg, longitude = site meridian (222.510 deg E).

| # | t start | dur | target | property | from -> to | easing / spring |
|---|---|---|---|---|---|---|
| 1 | 0.00 | 0.90 | stars (one `Points` draw call, 1,800 deterministic stars; decoration, never data) | material opacity | 0 -> 0.85 | E.decelerate |
| 2 | 0.30 | 1.20 | Moon group | position.y (scene units) | -0.22 -> 0 ("rises") | E.expo-out |
| 3 | 0.30 | 0.90 | Moon material | new uniform `uOpacity` | 0 -> 1 | E.decelerate |
| 4 | 0.70 | 1.60 | Moon material | `uLightDir`: sub-solar longitude offset (terminator sweep) | +150 deg -> 0 of the real SPICE direction at the cursor epoch | E.expo-out; unit test: final frame equals `globeSunAt()` exactly |
| 5 | 1.10 | 2.40 | camera | distance 6.00 -> 2.20; latitude -25 -> -80 deg; longitude (site - 35 deg) -> site meridian | dolly + tilt to the south pole | E.expo-out (or S.camera on each scalar) |
| 6 | 3.00 | 0.60 | pole graticule + "S pole" label (new, per OV-2) | opacity | 0 -> 1 | E.decelerate |
| 7 | 3.30 | 0.26 each, +0.04 stagger | 27 site markers, ordered by angular distance from the pole (nearest first); last starts 4.34 | scale 0 -> 1; opacity 0 -> 1 in the first 0.16 s | pop with +8.7 % overshoot | S.pop (stiffness 520 / damping 28) |
| 8 | 3.90 | 0.50 | selected-site ring + name flag | scale 0.6 -> 1; opacity 0 -> 1 | | S.pop + D.fast fade |
| 9 | 4.00 | 0.90 | headline number in a hero overlay | count 0.0 -> 73.5 %, tabular-nums, 1 decimal, fixed `min-inline-size` | | S.number |
| 10 | 4.12 / 4.24 | 0.90 | "19.7 d longest dark", "54.2 % Earth in view" | count 0 -> value | +0.12 s stagger | S.number |
| 11 | 4.70 | 0.48 each, +0.06 stagger | chrome: top bar, site list, summary, time controls, lanes (in that order) | opacity 0 -> 1; translateY 12 px -> 0 | | E.decelerate (D.base-slow) |
| 12 | 5.00 | 0.60 | hero overlay number (FLIP dock into the summary heading slot) | translate + scale from overlay rect to slot rect | | E.expo-out |
| 13 | 6.00 | 0 | handoff | controls enabled; `frameloop` -> "demand"; `sessionStorage["lunarseye.intro"] = "1"` | | |

- Skip: any key, click, tap or scroll during the intro retargets every spring/tween to its end value, preserving velocity: done in <= 300 ms; no hard jump.
- Reduced motion: no stars, no camera move, no stagger, no count-up: one 400 ms opacity cross-fade from the plate colour to the final composed state.
- Budget while it plays: <= 60 draw calls/frame (stars = 1, markers as one `InstancedMesh`), 0 layout reads, 0 React state updates per frame (tweens write refs / uniforms).
- Replay: "Replay intro" in the About menu. Never auto-play on route changes, only on the first Overview load of a session.

## 2. Site switch (Connecting ridge -> Malapert massif as the worked example)

Real numbers: Connecting ridge 73.5 % lit, mean disc 68.5 %, longest dark 19.7 d, Earth 54.2 %.  Malapert massif 46.4 % lit, mean disc 41.4 %, longest dark 27.5 d, Earth 50.7 %.
Longitude 222.510 -> 359.764 deg E: shortest arc = +137.25 deg.

| t | dur | target | property | from -> to | easing / spring |
|---|---|---|---|---|---|
| 0 | 80 ms | list row (new) and row (old) | background, border-color | to / from `--panel-raised` + `--fg` border | D.instant, linear |
| 0 | ~260 ms | old marker + ring | scale 1.45 -> 1; ring scale 1 -> 0.6, opacity 1 -> 0 | | S.ui |
| 0 | ~0.9 s | camera | longitude 222.5 -> 359.8 deg (short arc), distance +4 % at mid-flight then back, latitude stays -80 deg | glide | `setLookAt(..., true)` with smoothTime 0.25 s (tau 0.25-0.28 s: 95 % at ~0.8 s) |
| 0.12 | ~330 ms | new marker + ring | scale 1 -> 1.45; ring scale 0.6 -> 1 and opacity 0 -> 1 (starts when the camera has covered ~40 % of the arc) | | S.pop |
| 0 | 160 ms | summary column + lanes (old data) | opacity 1 -> 0.55, height reserved (`--reserve-h`), never collapsed | | linear |
| a (data arrives, 0.2-2 s) | ~330 ms | the numbers 73.5 -> 46.4 %, 68.5 -> 41.4 %, 19.7 -> 27.5 d, 54.2 -> 50.7 % | in-place tween, tabular-nums, +0.04 s stagger per row | | S.number |
| a | 160 ms | stale veil | opacity 0.55 -> 1 | | linear |
| a | 280 ms | lanes (4 SVGs) | cross-fade of two stacked layers (old 1 -> 0, new 0 -> 1) | | E.standard |
| a | 480 ms | stacked bars / rank strip (OV-9) | `transform: scaleX(old%)` -> `scaleX(new%)`, origin left | | E.expo-out |
| a + 0.48 | 160 ms | HUD title | cross-fade of the name and coordinates (coordinates are NOT tweened: a site does not slide) | | linear |

- The time cursor keeps its epoch. A second click mid-flight retargets (velocity preserved); the in-flight request is cancelled (TanStack passes `signal`).
- Reduced motion: camera cut (no glide), 160 ms cross-fade of the numbers, no marker pop.

## 3. Terrain <-> Flat toggle (global "Terrain | Flat Moon" switch; also the Terrain page's relief control)

Real numbers: sunlight 73.5 % -> 57.3 %, mean disc 68.5 -> 51.9 %, whole disc 62.6 -> 46.8 %, longest lit >= 154.5 -> >= 139.8 d, longest dark 19.7 -> 137.5 d (Connecting ridge).

| t | dur | target | property | from -> to | easing / spring |
|---|---|---|---|---|---|
| 0 | ~150 ms | segmented control pill | translateX 0 -> 100 % of one segment | | S.ui |
| 0 | 600 ms | sky-chart skyline polygon | scaleY about the 0 deg baseline: k 1 -> 0 (`vector-effect: non-scaling-stroke`), so the real skyline flattens onto the dashed 0 deg line | | E.standard |
| 0 | 480 ms | lane "filled = terrain" area vs "line = flat" outline | opacity 1 -> 0.18 (fill) and 0.5 -> 1 (outline) | | E.standard |
| 0 | 280 ms | "hidden by terrain" hatch on the sky chart | opacity 1 -> 0 | | E.decelerate |
| 0.08 | ~330 ms each, +0.04 stagger | the five summary numbers | tween between the Terrain and Flat values | | S.number |
| 0.08 | 480 ms | bar fills | scaleX | | E.expo-out |
| 0 | 480 ms | Terrain page 3D relief | vertex-shader uniform `uRelief` 1 -> 0 (flat disc) or 0 -> 1; today's code rebuilds a 147,456-vertex geometry on the main thread per click | | E.expo-out; shadow map `needsUpdate` each frame of the tween only |
| 0.48 | 160 ms | state label "Terrain" <-> "Flat Moon" | cross-fade | | linear |

- Interruptible: toggling again mid-morph reverses from the current k (springs / tweens retarget, never restart).
- Reduced motion: 160 ms cross-fade between the two states; numbers snap.
