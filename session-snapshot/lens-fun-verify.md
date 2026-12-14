# Verification log: FUN lens (Fun, delight and engagement)

Verifier: independent second reviewer. Report checked: `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-fun.md` (edited in place; see its last section "Corrections applied by verifier").
Scratch and evidence: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun-verify/`.
Method: own scripts (`first10.mjs`, `interact.mjs`, `compare.mjs`), source reading in `deployed-src`, recomputation from `S/data/*.json`, live CSS and HTML fetched with curl. Live page loads: 2 desktop first-10 runs, 1 phone run, 1 interaction session on `/`, 1 session on `/compare` (5 browser page loads, 1 at a time, 2 s apart, plus 3 plain GETs). Software GL on a shared 4-core VM (load average 3.6-6.2), so absolute times are upper bounds.

Overall: **mostly solid**. Every structural claim and nearly every count reproduced, several to the digit. The weak spots are (1) the headline stopwatch medians, inflated by machine load; (2) a few overstated or imprecise evidence sentences; (3) the paste-ready specs, which contain nine defects, at least three of which would do harm if pasted.

## Claims re-derived

| # | claim | my method | result | value found |
|---|---|---|---|---|
| 1 | LCP element is the intro `<p>`, 35,532 px^2 (6 of 6 runs) | PerformanceObserver on 3 new runs (2 desktop, 1 phone) | confirmed | `P`, 35,532 px^2 on both desktop runs (phone 26,714); now 9 of 9 runs |
| 2 | FCP 2.62 s, canvas 4.67 s, placeholder 5.54 s, numbers 8.35 s (medians) | same instrumentation, CDP screencast | partly (load-contaminated) | FCP 0.53 / 0.54 s; canvas 1.77 / 1.65 s; first Moon 2.41 / 2.57 s; numbers 6.04 / 5.48 s; phone 0.64 / 1.46 / 2.30 / 4.76 s. The report's own run 1 matches mine; runs 2-3 were loaded |
| 3 | Hero shows 4 states; light step +73 % (32.5 -> 43.8 -> 75.9 -> 78.2) | globe-box luminance of screencast frames | confirmed | 33.0 -> 43.8 -> 75.9 -> 78.3 in both runs; +73.3 % |
| 4 | 1.7 MB texture requested only after canvas mount; no preload | resource timing + HTML head | confirmed | requested at 1,650 ms, canvas at 1,649 ms; 1,786,943 B; only font preloads in `<head>` |
| 5 | 0 transitions, 0 keyframes, 0 reduced-motion, 354 rules, 13 hover rules, 0 running animations | live CSS file + CSSOM walk + getAnimations sampling | confirmed | 354 braces = 332 style rules + 15 @media + 7 @font-face; 13 `:hover` rules; 0 running animations in 29, 33 and 28 samples (every 250 ms, three runs) |
| 6 | Marker click: 62.6 % of globe pixels change in one frame | projected the camera to hit a marker, screencast around the click, diffed frames | confirmed | 63.0 % vs the pre-click frame, almost all in one step (59.5 % between two consecutive frames, nothing in between); `CameraRig` sets `camera.position` in an effect |
| 7 | Terrain pin click 45.6 % in one frame | re-diffed the report's before / after PNGs; read `terrain-scene.tsx` | confirmed (one-frame part by source only) | 45.63 % of pixels > 12 levels; `Rig` calls `camera.position.set` |
| 8 | Markers ~7 px, cursor `auto`, hover does nothing, click-only handler | camera projection, elementFromPoint cursor, source | confirmed | 3.4 px radius = 6.9 px diameter; cursor `auto` on canvas and wrapper; `onClick` only, no `useCursor` / `onPointerOver` anywhere |
| 9 | Evidence dialog 520 x 900 modal, 597 words | clicked a summary number | confirmed | 520 x 900, `:modal`, 589 words (different number), docks x 920-1440; first source is the leap-seconds kernel |
| 10 | Compare: card top 657, name 696 of 900; what-if 291 ms; 13 px slide | live `/compare`, MutationObserver | confirmed | 656.8 / 695.7 px; 290.5 ms and 199.7 ms; 13.25 px slide |
| 11 | "Reasons below the fold" on Compare | same | partly refuted | "Why" block 758-872 px is inside the 900 px screen; only "gives up" and the robustness line (885-903) straddle it |
| 12 | Story numbers (Sun -2.06..+2.05 deg, 13 wraps, 73.5 % vs 57.3 %, dark 19.7 d vs 137.5 d, Earth 54.2 %, outage 12.7 d, both 43.4 %, neither 15.7 %, longest neither 12.3 d from 20 Mar 06:00, 14 Earth windows, four spells 19.2 / 19.7 / 19.6 / 19.0 d, open run 154.5 d) | own Python on `timeline-connecting-ridge-year.json` | confirmed | -2.0621 / +2.0485; 13; 73.53 / 57.31 %; 19.67 / 137.54 d; 54.18 %; 12.67 d; 43.37 / 15.68 %; 12.33 d from 2027-03-20 06:00; 14; 19.17 / 19.67 / 19.58 / 18.96 d; 154.5 d (censored) |
| 13 | Two of 27 sites never see Earth; 71.3 / 100 best; Shackleton peak 88.3 % / 5.7 d; Malapert 46.4 % / 27.5 d; "within 185 km" | own Python on the three compare batches and `sites.json` | confirmed, with a qualifier | Earth 0.0 for Connecting ridge extension and Shackleton rim; 88.25 % / 5.71 d; 46.42 % / 27.54 d; max colatitude 184.8 km. 71.3 is the demo-trio "best of 3" and also the top of all 27 on identical fixed scales (batches: 71.3, 60.0, 64.8) |
| 14 | Sun dot: 34.8 px per sim day, 997 px jump on 1,086 px chart, wrap every ~6 s | azimuth series + `PAD` constants | confirmed | -12.18 deg/day = 34.9 px; 997.07 px across the wrap on a 1,032 px plot; wrap every 29.5 d = 5.9 s at 5 d/s. "First wrap 4.3 s after Play" depends on the start epoch (0.7 s from 1 Jan) |
| 15 | Playback seconds per year (1 h/s 8,760 s; 6 h/s 1,460; 1 d/s 365; 5 d/s 73; 30 d/s 12.2) | arithmetic + `RATES` and `usePlayback` | confirmed | 3,600 / 21,600 / 86,400 / 432,000 sim-s per s; my naive wall-clock check read 3.6 d/s only because Play / Pause clicks took ~2 s under load (26.2 sim days over 5.2 s of actual playing = 5.0 d/s) |
| 16 | Phone: Moon starts at y ~500 of 844 (<= 40.8 %); canvas has touch-action none | phone run, bounding boxes, ancestor computed styles | partly | canvas top 500.7, 343 of 844 px visible = 40.7 %; `touch-action: none` is an INLINE style on the R3F wrapper div; the `<canvas>` itself computes `auto` |
| 17 | 42-moment playtest tallies | re-counted `playtest.md` | confirmed | DM 7, CTL 8, READ 15, PROBE 6, WAIT 6; delight 8, neutral 15, friction 15, confusion 4; per-page rows add up |
| 18 | "The only how-to sentence is in a closed `<details>`" | source + frames | partly refuted | `<details>` closed (confirmed) but the Intro always shows a muted 3-step line naming Play and the lane drag; only the globe gesture is hidden |
| 19 | Intro chips inert though the text says "click any ... tag"; sky chart has no handlers; URL has no time; no clipboard | source grep | confirmed | `span.ev {cursor: default}`; no pointer handlers in `sky-chart.tsx`; `url.ts` handles `site` / `window` only; no `clipboard` anywhere |
| 20 | First-screen inventory 43 buttons, 8 links, 1 slider, 1 canvas | in-viewport count at 1440 x 900 | confirmed | 43 / 8 / 1 / 1 (69 buttons in the whole DOM) |

Not re-measured (left as the original author's numbers): the two slow-4G runs, the 3.6 s "30 days" blank, the 4.2 s marker-to-numbers wait, Terrain canvas 7.9-9.9 s, the 39.1 % drag diff and 4.8 % inertia, the 3.4 %/s Play change, live keyboard scrub, Data page counts, all comparator pages.

## Quick fixes: correct and not harmful?

| fix | verdict | why |
|---|---|---|
| FUN-1 preload texture in `layout.tsx` | harmful as written | root layout = 1.7 MB on `/compare`, `/data`, `/terrain`, `/illumination` that never draw it; scope to `app/page.tsx` |
| FUN-1 "never draw the placeholder", gate canvas on `texture && sunDir` | harmful without a timeout | black plate with no markers until both arrive (real texture at 15-20 s on the report's slow-4G runs); kills the PLACEHOLDER degrade path if either request fails |
| FUN-1 eased light `lerp` | harmful if permanent | terminator lags the time cursor (~0.8 simulated days at 5 d/s) while the HUD prints the exact sub-solar point; ease only the first reveal |
| FUN-2 24 px invisible hit spheres | wrong | 24 of 27 sites overlap a neighbour at r = 0.016; two sites are co-located; use screen-space nearest-centre |
| FUN-3 fly-to snippet | bug | shortest-angle `%` goes the long way when the difference < -pi |
| FUN-3 component CSS | bug | `.site-row` does not exist, the class is `.site` |
| FUN-6 wrap twin | bug | offset ignores plot padding (44 + 10 px) |
| FUN-8 count-up | caution | intermediate numbers belong to no site; animate first reveal only |
| FUN-9 popover | effort understated | needs a plain-language field the API does not have |
| FUN-12 `touch-action: pan-y` | would not work as CSS | drei sets an inline `none` on the wrapper |
| FUN-13 `t=2027-04-20T06Z` | bug | `Date.parse` returns NaN for hour-only ISO |
| FUN-4 "Where would you land?" CTA | needs a qualifier | the answer is best of the compared set under ASSUMED equal weights |
| Token, motion and reduced-motion CSS (sections 0-2), 30 d/s rate, skeleton, grab cursor | ok | neutral colours only; no one-hue-one-meaning violation found in any proposed element |

Corrected snippets: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun-verify/specs-fixes.md`.

## Score consistency

4.0 + 1.5 + 1.0 + 1.0 + 0.5 = 8.0; minus 1.5, 1.0, 1.0, 0.5 = 4.0. Arithmetic correct. 4 / 10 with five majors is consistent. Two notes: the "first 10 s" deduction rests partly on load-inflated times (its structural reasons stand), and "no motion system" overlaps the Motion lens (possible double count across the panel, not within this report). The "5 dead-end probes" count includes row 17 (lane hover), where the cursor does change; cleanly dead probes are 4 (rows 10, 11, 26, 34). Defensible within +-0.5.

## Important things the lens did not cover

1. Cold start: the free plan sleeps (30-60 s); what a first-time visitor sees then ("Checking API...") is the true first impression and was not examined.
2. Truthfulness of the first seconds: HUD says "NASA SVS colour map" while the synthetic placeholder is drawn, and "procedural placeholder" before any globe exists (added to FUN-1).
3. Phone interaction: only the phone first-10 s was run; thumb scrub on the lanes, pinch zoom, 5 px marker taps and the scroll trap were not played.
4. Layout shift as an engagement cost: on the phone the intro paragraph drops about 97 px when the site catalogue arrives (y 163 -> 260 between 0.65 s and 1.43 s in my frames), and on desktop the globe canvas resizes when the summary lands; not quantified in the report.
5. No real-user evidence: one persona, one rater, authored by the same reviewer; no second rater or any recorded real session.
6. Return visits and sharing: nothing on what changes on the second visit (state, saved site), beyond the `t=` idea.
7. Terrain was not re-measured live in the verification (source and the report's own screenshots only).
8. Sound and haptics: not applicable and not discussed; fine, but the report does not say so.

## Files

- Report (edited): `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-fun.md`
- This log: `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-fun-verify.md`
- Scratch: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun-verify/` (`first10-r1.json`, `first10-r2.json`, `first10-m1.json`, `interact.json`, `compare.json`, `r1-montage.jpg`, `m1-montage.jpg`, `click-montage.jpg`, `i-02-dialog.png`, `specs-fixes.md`, scripts)
