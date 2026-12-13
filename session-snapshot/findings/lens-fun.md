# LUNARSEYE - Lens: FUN / DELIGHT / ENGAGEMENT (issue prefix FUN)

Live site reviewed: https://lunarseye.onrender.com (pages `/`, `/illumination`, `/terrain`, `/compare`, `/data`). Source read-only at `/tmp/claude-0/s/394161030896/scratchpad/deployed-src/apps/web/src/`.
Scratch and evidence: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/`. Think-aloud log: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/playtest.md`. Paste-ready specs: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/specs.md`.

## Verdict

1. Fun score **4.0 / 10**. It is an honest, responsive instrument with three real toys (hold the Moon, scrub the lanes, Play the year) and one very good what-if loop (Compare). It is not yet a thing you want to poke at: the toys are found late and by accident, and half of what looks clickable is dead.
2. The first 10 seconds contain no "wow". A visitor sees a jargon paragraph (the LCP element in all 6 runs), a "Loading the globe..." card, then a fake placeholder Moon (2.4-2.6 s on the quietest runs; median 5.5 s over the three runs, two of which ran on a loaded machine), then the real texture, then a +73 % brightness pop when the SPICE light lands. Numbers arrive at 5.5-6.0 s on quiet runs (median 8.35 s on the loaded set; verifier re-run, see Corrections). Nothing animates (0 CSS animations, 0 transition rules, 0 keyframes in the whole stylesheet set).
3. Worst: the product answers instantly but never *moves* into the answer. Camera cuts (62.6 % of the globe's pixels change in one frame on a marker click), panels pop, text swaps. Nothing has weight, so nothing feels crafted, and cause and effect is only legible if you already know what to look for.
4. The story exists and is strong (a Sun that never climbs above +2.05 deg; a ridge that is 73.5 % lit yet goes dark for 19.7 days; Earth in view 54.2 %; a best site at 71.3 / 100 - the top score of all 27 at the default, ASSUMED equal weights, which the app presents as "best of the 3 ranked sites" for the demo trio), but it is never told. The answer ("where would you land?") lives on tab 4 and its name sits at y = 696 of a 900 px screen.
5. Single biggest lever: make the first 10 seconds and the first touch rewarding (Moon first, no placeholder, eased light, "drag me" cue, live markers, one opening sweep). Second lever: a 7-beat "Where would you land?" tour built from numbers that are already in the API. Neither needs new science or a new endpoint.

## Score: 4.0 / 10, itemised

| item | points | why (evidence) |
|---|---|---|
| base: honest, working, dark-theme science dashboard with a real NASA Moon | +4.0 | loads, answers, no errors (audit-overview.md section 1) |
| direct manipulation that works: lane scrub (Moon, lanes and numbers follow one drag), globe drag with inertia, wheel zoom | +1.5 | playtest rows 13, 14, 18; 4.8 % of pixels still moving after release |
| "Play" shows real physics: the SPICE terminator sweeps; 5 d/s = one year in 73 s | +1.0 | playtest row 16; 5.01 d/s measured |
| Compare what-if loop: plain questions, 0.2-0.6 s answers, the sentence rewrites itself | +1.0 | playtest rows 37, 40; 291 / 556 / 197 ms |
| small joys: keyboard scrub, typed slope limit that answers in 1.8 s, state in the URL | +0.5 | playtest rows 19, 36; shared/state/url.ts |
| subtotal | 8.0 | |
| first 10 s: jargon LCP, placeholder -> texture -> relit triple pop, numbers at 8.35 s, phone shows the Moon only in the bottom 41 % | -1.5 | section "First 10 seconds" |
| dead affordances: markers, pins, sky chart, lane hover, intro chips look live and answer nothing (5 dead-end probes of 42 moments; 6 PROBE moments counting the no-ease list hover) | -1.0 | playtest rows 10, 11, 17, 26, 34 |
| no motion system: 0 transitions, camera cuts, 3.6 s blank lanes on "30 days", "Computing..." text rooms | -1.0 | MOT lens inventory; playtest rows 12, 21 |
| no narrative path: no tour, answer on tab 4 | -0.5 | section "Narrative" |
| **total** | **4.0** | |

## Measured

All times are seconds after "press Enter", cold cache. Software GL on a shared 4-core VM with about a dozen other agents running: **timings are upper bounds and noisy; frame rates are not representative of a real GPU**. Use the order of events and the counts, not the stopwatch.

| name | value | how | where |
|---|---|---|---|
| First paint / FCP (desktop, 3 fast runs) | 0.62 s / 2.62 s (0.36-0.98 / 0.66-2.73). VERIFIER: FCP 0.53-0.54 s in 2 re-runs, so the 2.6-2.7 s values are machine load, not the page | PerformanceObserver paint entries | first10-overview-fast-{1,2,3}.json; fun-verify/first10-r{1,2}.json |
| LCP element | the intro `<p>` (jargon paragraph), 35,532 px^2, in 5 of 5 desktop runs and the phone run | PerformanceObserver LCP | same files, first10-mobile-fast-1.json |
| Canvas mounted (3 fast runs) | median 4.67 s (1.58 / 4.67 / 5.33). VERIFIER re-runs: 1.65 / 1.77 s (phone 1.46 s); the 4.7-5.3 s runs were loaded | MutationObserver on `.globe canvas` | same files; fun-verify/first10-r{1,2}.json |
| First Moon-like pixels (placeholder) | median 5.54 s (2.50 / 5.54 / 6.14). VERIFIER re-runs: 2.57 / 2.41 s (phone 2.30 s) | CDP screencast frames, luminance of globe box | first10-pixel-metrics.json |
| Hero visual states before it settles | 4 (black, placeholder, NASA texture, SPICE-lit); globe mean luminance 32.5 -> 43.8 -> 75.9 -> 78.2; the light step is +73 %. VERIFIER re-runs reproduced 33.0 -> 43.8 -> 75.9 -> 78.3 in both runs (identical step sizes, gaps 0.8-2 s inflated by software GL) | frame luminance steps | first10-pixel-metrics.json |
| Summary numbers on screen | median 8.35 s (5.51 / 8.35 / 8.92). VERIFIER re-runs: 5.48 / 6.04 s (phone 4.76 s). Quote "about 5.5-6 s on a quiet machine; 8-9 s under load", not "8.35 s" | DOM first-seen of `.side table` | first10-overview-fast-*.json |
| Slow-4G (n = 2) summary numbers / final lit globe | 9.4-14.7 s / 17.4-21.9 s | Lighthouse slow-4G preset | first10-overview-slow4g-*.json |
| Texture request waits for the canvas mount | 1.46 s (fast) to 3.7-5.6 s (slow 4G) before the 1.7 MB JPEG is even requested | network waterfall | first10-overview-fast-1.json |
| CSS animations running in the first 10 s | 0 in 6 of 6 runs; stylesheet has 354 rules, 0 `transition`, 0 `@keyframes`, 0 `prefers-reduced-motion`, 13 hover rules | `document.getAnimations()` every 250 ms; CSSOM walk | first10-*.json, playtest.json row "CSS facts" |
| Phone first 10 s (n = 1, 390 x 844 @2x) | FCP 0.63 s, canvas 2.34 s, first Moon pixels 3.41 s, texture swap 5.42 s, SPICE light 6.02 s; Moon visible only below y ~ 500, i.e. at most 40.8 % of the screen, with the HUD card over its top | screencast + pixel luminance of the bottom 40 % (3.0 -> 23.5 -> 37.0 -> 69.7) | first10-mobile-fast-1.json, first10-mobile-pixels.json |
| Playtest, 42 moments | DM 7 (17 %), CTL 8 (19 %), READ 15 (36 %), PROBE 6 (14 %), WAIT 6 (14 %) | tallied from playtest.md | playtest.md |
| Delight / friction | delight 8 (19 %); friction + confusion 19 (45 %); neutral 15 | same | playtest.md |
| Delight density per page | Overview 5 / 23 (22 %), Illumination 0 / 4, Terrain 1 / 9 (11 %), Compare 2 / 5 (40 %), Data 0 / 1 | same | playtest.md |
| Time to first interactive "oh nice" | +63.6 s, the 4th thing tried (drag the Moon); earliest possible = canvas interactive at ~1.7 s (quiet runs; ~4.7 s in the loaded set). VERIFIER: +63.6 s is script pacing (think time and waits chosen by the author), not a user statistic; do not quote it as a time-to-delight | scripted persona session | playtest.json |
| Direct-manipulation vs reading | DM : READ = 7 : 15; 27 of 42 moments were reading, probing in vain or waiting | tally | playtest.md |
| First screen inventory (desktop) | 43 buttons, 8 links, 1 slider, 1 canvas; cursor styles: pointer x 95, ew-resize x 11, none on the canvas | DOM inventory | playtest.json |
| Dead affordances | marker radius 0.0045 (= ~7 px DIAMETER, 3.4 px radius; verified by projecting the camera), cursor `auto` (verified on hover),  0 % pixels change on hover; sky chart hover and click: 0 % change, epoch unchanged; Terrain pin hover: cursor `auto` | pixel diff before/after hover | playtest.json |
| Jump size of key actions | marker click: 62.6 % of globe pixels change in one frame; Terrain pin click: 45.6 %; drag 224 px: 39.1 % then 4.8 % still moving after release (inertia present) | pixel diff | playtest.json, playtest2.json |
| Evidence dialog | 520 x 900 modal, 597 words for one number | DOM measure | playtest.json row 20 |
| Playback: seconds per simulated 2027 | 1 h/s = 8,760 s (2.4 h); 6 h/s = 1,460 s (24 min); 1 d/s = 365 s (6.1 min); 5 d/s = 73 s; proposed 30 d/s = 12.2 s | 365 d / rate; 5.01 d/s measured | time.ts RATES |
| Sun dot at the compass wrap (Illumination, 5 d/s) | 34.8 px per 0.2 s, then a 997 px jump on a 1,086 px chart, about every 6 s (first wrap 4.3 s after Play). VERIFIER recomputed from the timeline JSON: -12.18 deg/day = 34.9 px/day, 997.07 px across the wrap on a 1,032 px plot (1,086 - PAD 44 - 10), wraps every 29.5 d = 5.9 s at 5 d/s. The "4.3 s" depends on the epoch Play started from (0.7 s from 2027-01-01) | position sampling | playtest.md row 27 |
| Compare loop latency | 291 ms (ground critical), 556 ms (sun not needed), 197 ms (untick a site); layout slides 13 px when "Reset answers" appears | timed DOM change | playtest2.json |
| Compare answer position | recommendation card top 657 px, site name 696 px of 900 | bounding boxes | playtest2.json row 38 |
| Story numbers, recomputed independently | Sun elevation -2.0621 .. +2.0485 deg; 13 azimuth wraps; Sun and Earth both up 43.4 % of hours, neither 15.7 %; terrain 73.5 % vs flat 57.3 % | python over `data/timeline-connecting-ridge-year.json` | tour-beats.json |

## Issues (ordered by severity)

### FUN-1 [major] First 10 seconds: chrome and jargon first, the Moon arrives fake, then pops twice
- Where: `/` (Overview), `moon-globe.tsx`, `moon-shader.ts:10`, `hud-note.tsx`.
- What: FCP is a 3-line paragraph naming SPICE, LOLA and CALC / DERIVED / ASSUMED chips (LCP element in 6 of 6 runs). The globe card says "Loading the globe..." at 0.75-1.6 s, shows an empty canvas, then a procedural placeholder Moon (the code itself says "NOT lunar data"), then the NASA texture with no cross-fade, then the SPICE light lands and the globe brightens +73 %. Summary numbers arrive at a median 8.35 s. The 1.7 MB texture is requested only after the canvas mounts, 1.5-5.6 s late. On a phone the Moon sits below the intro and site picker and is at most 41 % of the first screen.
- Evidence: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/first10-run1-montage.jpg`, `first10-run1-globe-swap.jpg`, `first10-mobile-montage.jpg`, `first10-pixel-metrics.json`, `first10-mobile-pixels.json`.
- Why it matters: the best asset (a lit, real Moon with 27 sites) is not what a visitor sees first, and what they do see is a state machine in motion with no easing.
- Quick fix: Preload moon-color.jpg in the head, never draw the placeholder, fade the canvas in over 800 ms, ease the SPICE light in. Spec: specs.md section 3.
- VERIFIER CAUTIONS on this fix (specs.md section 3 as written would do harm in three ways): (a) `preload()` in the ROOT `layout.tsx` fetches the 1.7 MB texture on `/compare`, `/data`, `/terrain` and `/illumination`, which never draw the globe, and competes with their API calls on slow links; scope it to the Overview route only (`app/page.tsx`). (b) Gating the whole canvas on `texture && sunDir` leaves a black plate with no markers until BOTH arrive; the report's own slow-4G data puts the real texture at 15-20 s, so a slow visitor would see nothing instead of a placeholder at ~4 s, and if the texture or Sun request fails the PLACEHOLDER fallback (the evidence model's honest degrade path) is never reachable. Keep a 5-6 s timeout that reveals the placeholder with its chip. (c) The `lerp` on the light direction, if left running every frame, makes the drawn terminator lag the time cursor (about 0.8 simulated days at 5 d/s with the spec's 1/6 s time constant) while the HUD prints the exact sub-solar point; ease only the first reveal.
- Effort: S (preload + gate + fade), M with the eased light and a poster image.
- Verifier addition (not in the original report): while the placeholder is on screen (2.4-4.7 s) the HUD already says "Surface NASA SVS colour map (visualization only) DERIVED", and before the manifest returns (under 1 s) it says "procedural placeholder, not lunar data" when no globe exists yet. Both are wrong for the moment they appear; frames: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun-verify/r1-montage.jpg` (third tile) and `m1-montage.jpg` (first and third tiles).

### FUN-2 [major] Dead zones: things that look live and answer nothing
- Where: Overview globe markers and Terrain pins (cursor `auto`, 7 px target, no hover, no tooltip), Illumination sky chart (no pointer handlers), lane hover (cursor changes but nothing previews), intro chips ("click any CALC DERIVED ASSUMED tag" are inert `<span>`s, cursor default; `.intro .ev { cursor: default }`).
- Evidence: playtest rows 10, 11, 17, 26, 34 (5 of 42 moments are dead-end probes; row 22, the list hover, answers but without easing, which makes 6 PROBE moments); source grep: no `useCursor`, no `onPointerOver`, no double-click, no global shortcuts anywhere in `src/`; `moon-globe.tsx:94`.
- Why it matters: each dead probe teaches the visitor to stop trying, which is the opposite of play. The first three things a curious visitor tries on the Moon (hover it, hover a dot, click a dot) return nothing, nothing, and a confusing camera cut.
- Quick fix: Add useCursor pointer, a 24 px invisible hit sphere and a name flag to markers and pins; make a sky-chart click seek time. Spec: specs.md sections 5, 6.
- VERIFIER CAUTION: the 0.016-radius (about 12 px) hit sphere is wider than the spacing of the polar cluster. Computed from `sites.json`: 57 of 351 site pairs have overlapping spheres, 19 pairs have one centre inside the other's sphere, 24 of 27 sites touch a neighbour, and two sites (Leibnitz beta plateau and its "extended boundaries" twin) share identical coordinates. R3F picks the nearest-to-camera hit, so neighbours would steal clicks and hover flags. Use a screen-space nearest-centre pick (or a radius that shrinks with zoom), and show both names for the identical pair.
- Effort: M.

### FUN-3 [major] Feedback is instant but never felt: no motion system, camera cuts, text swaps
- Where: whole app. `moon-globe.tsx:132-139` and `terrain-scene.tsx:155-161` set `camera.position` directly; evidence `<dialog>` appears at once; "Computing X..." replaces the 549 px summary column; hover is `transition-duration: 0s`.
- Evidence: marker click changes 62.6 % of globe pixels in one frame; Terrain pin click 45.6 %; "relief 4x" jumps; the motion lens counted 0 transitions and 0 keyframes (`findings/lens-motion.md`, section A). Drag inertia does exist (drei damping; 4.8 % pixels still moving after release) and is the only thing with weight.
- Why it matters: this is the difference between "responds" and "feels good". It is also the Apple-launch yardstick the owner named. See MOT-* for the smoothness side; this issue is the delight side (anticipation, arrival, weight).
- Quick fix: Define --dur/--ease tokens, damp the camera to the chosen site over ~0.9 s, add one .reveal animation for everything that swaps from Computing. Spec: specs.md sections 0-2, 4.
- VERIFIER CAUTION: two defects in the paste-ready snippets. (1) The shortest-way-round line in specs.md section 4, `((g.theta - s.theta + Math.PI) % (2 * Math.PI)) - Math.PI`, goes the long way whenever the difference is below -pi (e.g. g = -3, s = 1 gives -4.00 instead of +2.28), because JS `%` keeps the sign; use `Math.atan2(Math.sin(d), Math.cos(d))`. (2) The component CSS in section 2 targets `.site-row`, a class that does not exist; the site list items are `.site` (`site-list.tsx`, `globals.css:173`), so the hover and press styles would never apply to the list. (The report's own text also says `.site-row` in the playtest and inventory rows; read it as `.site`.)
- Effort: M.

### FUN-4 [major] No story and no early answer: "Where would you land?" is tab 4
- Where: `/` intro, nav order (Overview, Illumination, Terrain, Compare, Data), `/compare`.
- Evidence: the intro asks a good question and answers it with a method statement; the primary button is "Compare the demo trio" (a mechanism, not a result). On Compare the recommendation card top is at y = 657 and the name at y = 696 of 900 (verifier re-measured 656.8 / 695.7); the "Why" bullets (758-872 px) still fit on a 900 px screen, but the "What it gives up" text and the robustness line (885-903 px) straddle or fall below the fold (below it at 1366 x 768).
- Verifier note on the quick fix: the recommendation is a result for the compared set (the demo trio by default) under ASSUMED equal priorities (medium / medium / medium). "Where would you land?" is fine as a hook, but the answer card must keep "best of these 3 sites, equal weights assumed" next to the name; 71.3 / 100 also tops all 27 sites on the same fixed scales (three 9-site batches: 71.3, 60.0, 64.8). The data for a 7-beat narrative is already in the API and was recomputed (tour-beats.json).
- Why it matters: the product has a beginning (the question), middle (sunlight, dark spells, Earth) and an answer (Peak near Shackleton, 71.3 / 100, stable under all 6 one-step changes), but a visitor has to assemble it across four pages.
- Quick fix: Retitle the primary CTA "Where would you land?" and open Compare answer-first; then add a 7-beat tour card driven by useTime and useSelectedSite. Spec: specs.md section 10, tour-beats.json.
- Effort: S for the CTA and layout, L for the tour.

### FUN-5 [major] The best toys are hidden
- Where: Overview globe, lane slider, keyboard.
- Evidence: the only GLOBE how-to sentence ("Drag to rotate, scroll to zoom, click a marker to pick a site.") sits in a closed `<details>` (`hud-note.tsx:12`; verified `open` = false). VERIFIER correction: the original wording "the only how-to sentence" was too strong. The Intro always shows a muted three-step line, "1 Pick a cited site (list or globe marker) - 2 press Play or drag the timeline - 3 open the other pages..." (`overview.tsx`, visible in every first-10 frame), so Play and the lane drag ARE named; what is missing is the globe gesture, the grab cursor and the keyboard cue (a screen-reader-only help text exists on the slider via `aria-describedby="timeline-help"`, Shift+arrow = 1 day); the canvas cursor is `auto` (no grab); no idle motion anywhere (0 animations); keyboard scrub (arrows 1 h, PageUp 1 d) has no hint. The first interactive delight was the 4th thing tried (+63.6 s in a scripted session); the earliest possible is ~4.7 s.
- Why it matters: Apple-style pages prove they are alive in the first second; this one needs a manual.
- Quick fix: Show the drag/scroll/click hint as a 4 s caption on the plate, set cursor: grab, add 14 s idle breathing until first touch. Spec: specs.md sections 4, 12.
- Effort: S.

### FUN-6 [minor] "Play" is a clock, not a toy; it also looks like it glitches
- Where: `features/time/controls.tsx`, `shared/state/time.ts:23-27`, `illumination/sky-chart.tsx`.
- Evidence: the fastest rate is 5 d/s = 73 s per year; the default 1 d/s = 6.1 min; the rate starts at full speed (no ramp); Play stops silently at year end (`setPlaying(false)` when `next >= endMs`); on Illumination the Sun dot jumps 997 px on a 1,086 px chart each time its azimuth wraps (about every 6 s at 5 d/s).
- Why it matters: "play the year like a video" is the most natural delight in a time-driven product; the wrap jump reads as a bug.
- Quick fix: Add a 30 d/s rate (year in 12 s), ramp rate over 0.7 s, and draw the Sun dot across the compass wrap. Spec: specs.md section 7.
- VERIFIER CAUTION: the three-circle wrap snippet in specs.md section 7 offsets the twin by `width` (1,086 px) but the chart's plot is `width - PAD.left - PAD.right` = `width - 54` px wide (`sky-chart.tsx:10,18`), so the twin enters 54 px late and the clip rectangle exposes the 44 px axis gutter; use `dx = plotWidth` and clip to the plot rect. Also Play already restarts from 1 Jan when pressed at year end (`controls.tsx`: `if (!playing && epochMs >= window.endMs) setEpoch(window.startMs)`), so "stops silently" is true but a replay is one click, which the report's "replay at the end" should acknowledge.
- Effort: S.

### FUN-7 [minor] Waiting rooms are text, not motion
- Where: summary column, lanes, Terrain "first read takes about 10-15 s", the "30 days" window.
- Evidence: "30 days" blanks the lanes for 3,597 ms; site selection shows "Computing Idel'son L crater 1..." for 4.2 s (software-GL inflated); no skeletons, no shimmer; summary collapses and the layout jumps (OV-19).
- Why it matters: a wait with nothing moving feels twice as long; a wait with the previous values dimmed and a progress sweep feels like work in progress.
- Quick fix: Replace "Computing..." text with skeleton rows at final heights; keep the previous site's numbers dimmed under a thin progress bar. Spec: specs.md section 2.
- Effort: S.

### FUN-8 [minor] Numbers do not land
- Where: Overview summary tables (twelve equal-weight values), Compare score.
- Evidence: values replace each other instantly; no count-up; the headline fact (73.5 % sunlit) has the same size as "Longest sunlit run" (OV-9).
- Why it matters: the "keynote stat" is the cheapest delight available and the data already has the numbers.
- Quick fix: Add a useCountUp hook (600 ms, ease-out quart) and one big keynote stat, e.g. 73.5 % sunlit, above the twelve table cells. Spec: specs.md section 8.
- VERIFIER CAUTION: when the count runs from the previous site's value to the new one (as the hook is written), the screen briefly shows numbers that belong to no site and sit next to an evidence chip. Count up only on the first reveal (or from zero), mark the animated node `aria-hidden` with the final value in a visually hidden twin, and snap on every later change.
- Effort: S/M.

### FUN-9 [minor] Evidence interrupts instead of rewarding curiosity
- Where: any number (`shared/ui/evidence.tsx:88-111`).
- Evidence: a 520 x 900 `showModal()` dialog with 597 words, hashes and a leap-seconds kernel as the first source; it covers the lanes, so you cannot keep comparing (playtest row 20; OV-16). VERIFIER re-measure: 520 x 900 modal (`:modal` true), 589 words for the "Sunlight" number, first source the leap-seconds kernel (confirmed). Precisely, it docks to the right 36 % of a 1440 px screen (x 920-1440): it hides the summary column and the right part of the lanes and dims and inerts the rest, so the visitor cannot read the other numbers while it is open. Screenshot: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun-verify/i-02-dialog.png`. The API evidence objects have `statement`, `method`, `assumptions`, `limitations` but no plain-language field, so "In plain words first" needs new copy per evidence item (effort M/L, not M) and should start from `statement`, never from invented prose.
- Why it matters: the honesty feature is the product's personality; at present it is a wall, not a reveal.
- Quick fix: Open evidence as a non-modal 340 px popover anchored to the chip, "In plain words" first, method and hashes behind details. Spec: specs.md section 9.
- Effort: M.

### FUN-10 [minor] Terrain is the prettiest scene but late, slow, mute and jumpy
- Where: `/terrain`.
- Evidence: canvas at 7.9-9.9 s (software GL); about ten pins visible, none labelled, hover cursor `auto`; a pin click cuts to another massif (45.6 % of pixels in one frame); "relief 4x" jumps in one step; yet typing a slope limit answers in 1.8 s and the scene itself (`shots/playtest2-01-T0-terrain-fold.png`) is the strongest picture in the product.
- Why it matters: the best "wow" asset is the third tab, and the first thing it asks of you is patience.
- Quick fix: Show the site name on pin hover, fly the camera to the picked massif over 0.9 s, and tween relief 1x/2x/4x over 480 ms. Spec: specs.md sections 4, 5.
- Effort: M.

### FUN-11 [minor] Compare: delightful loop, no motion, answer below the inputs
- Where: `/compare`.
- Evidence: answers in 0.2-0.6 s and rewrites the sentence ("Clear lead" becomes "Moderate lead", runner-up changes) with no transition; the page slides 13 px when "Reset answers" appears; the recommendation top is at 657 px of 900.
- Why it matters: this page already has the product's best interaction (change an assumption, watch the verdict change); making the verdict move would turn it into the demo.
- Quick fix: Put the recommendation above the inputs, tween score bars with FLIP re-sorting, and reserve space for "Reset answers" to stop the 13 px slide.
- Effort: M.

### FUN-12 [minor] Phone: the toys are below the fold or behind a scroll trap
- Where: `/` at 390 px.
- Evidence: the Moon starts at y ~ 500 of 844 and is first visible at 3.41 s as the placeholder; the 1 s frame shows an orange PLACEHOLDER chip on the HUD card (honest, but a warning is the first thing the globe says); the canvas sets `touch-action: none` (OV-15) so a vertical swipe that starts on the globe does not scroll (VERIFIER: precisely, the computed value is `auto` on the `<canvas>` itself and `none` as an INLINE style on the R3F wrapper div two levels up, set by drei's OrbitControls, so the scroll trap is real but a CSS-only `touch-action: pan-y` fix is overridden by the inline style; set `controls.domElement.style.touchAction` in JS); markers are ~5 px.
- Why it matters: first-time visitors on phones never meet the Moon as a toy.
- Quick fix: Cap the globe at 300 px with touch-action: pan-y and put a Moon poster above the intro so the first phone screen shows the Moon.
- Effort: M.

### FUN-13 [polish] Nothing to send to a friend
- Where: `shared/state/url.ts`.
- Evidence: the URL holds `site`, `window` and (Compare) `sites` and the mission answers, but not the time cursor; there is no copy-link or snapshot (source grep: no `clipboard`, no share).
- Why it matters: "look at this 19.7-day dark spell" is the most shareable moment in the product and cannot be shared.
- Quick fix: Write the time cursor to the URL as t=2027-04-20T06Z on pause or scrub release, and add a "Copy link to this moment" button. Spec: specs.md section 13. VERIFIER: `Date.parse("2027-04-20T06Z")` is NaN in V8 (hour-only ISO is not valid), so the restore guard in the spec would silently never restore the time; write `2027-04-20T06:00Z` (`toISOString().slice(0, 16) + "Z"`) or reuse `toIsoUtc`.
- Effort: S/M.

## Strengths

- The lane scrub is a real toy. One horizontal drag moves the Moon's terminator, four lanes, the cursor and every number together (Feb to Oct in one drag, playtest row 18). `.track` uses `touch-action: pan-y`, so it also works under a thumb. This is the same idea Apple's scroll-linked pages sell ("input is time"), already implemented.
- Real physics visibly moves: the SPICE-lit terminator sweeps across the pole in Play and a year takes 73 s at 5 d/s.
- The globe has weight after release (drei damping on: 4.8 % of pixels still moving after release).
- Compare's mission loop is plain-language and fast (0.2-0.6 s), and its robustness line ("Stable: the pick stays the same under all 6 one-step changes") is a satisfying payoff.
- Typed assumptions answer back (slope limit 5 deg: "68.4 % of footprint cells steeper than 5 deg" in 1.8 s).
- Keyboard slider is fully implemented (arrows 1 h, PageUp / Down 1 d, Home / End); site and window are in the URL; the time store is shared across pages.
- Honesty is the product's voice: evidence chips, "Illustration, not a measurement", N/C. Delight for experts and journalists.
- Materials are good: a real NASA colour map, tabular mono numerals, a dark theme that suits a night-sky subject, and a Terrain scene that looks great once it loads.
- The data story is already strong enough to carry a keynote (beats below, all recomputed from the real JSON).

## Lens deep dives

### 1. Playtest: what a curious non-expert did (full log: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/playtest.md`)

Persona: knows the Moon's south pole has ice and sunlight; does not know SPICE, LOLA, DEM or "evidence chips". Three scripted sessions, cold cache, one page at a time (F1 first 10 s; S1 Overview, Illumination, Terrain; S2 Terrain cold open, Compare, Data). 42 timestamped moments with screenshots in `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/shots/` and contact sheets `playtest-sheet-A.jpg`, `playtest-sheet-B.jpg`, `playtest-globe-interactions.jpg`.

| page | moments | DM | CTL | READ | PROBE | WAIT | delight | friction + confusion |
|---|---|---|---|---|---|---|---|---|
| Overview | 23 | 5 | 3 | 8 | 4 | 3 | 5 | 11 |
| Illumination | 4 | 0 | 0 | 2 | 1 | 1 | 0 | 4 |
| Terrain | 9 | 2 | 2 | 2 | 1 | 2 | 1 | 3 |
| Compare | 5 | 0 | 3 | 2 | 0 | 0 | 2 | 1 |
| Data | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| total | 42 | 7 | 8 | 15 | 6 | 6 | 8 | 19 |

Direct-manipulation moments: 7 (drag the Moon, wheel zoom, click a marker, scrub the lanes, keyboard scrub, orbit the terrain, click a pin). Static-reading moments: 15. The visitor spends 27 of 42 moments reading, probing in vain or waiting. Highest delight density is on Compare (40 %), the fourth page; lowest on Illumination (0 of 4: nothing to drag, no scrub, hover and click on the chart answer nothing).

Time to first "oh nice": **passive: none in the first 10 s** (rows 1-7: 0 delight, 1 confusion, 2 friction, 4 neutral). **Interactive: +63.6 s, drag-rotate the Moon, the 4th thing tried** after hover (nothing), hover a dot (nothing), click a dot (camera cut, 1.9 s to a name, 4.2 s to numbers). Best moment: scrubbing the lanes (+115.1 s). A visitor who dragged immediately could get there at about 5 s; nothing on screen tells them to.

### 2. First 10 seconds, frame by frame

Method: fresh browser, cache disabled, CDP screencast (swap timestamps), network waterfall, DOM observer; 1440 x 900; three fast runs and two Lighthouse slow-4G runs; plus one phone run (390 x 844 @2x). Frames: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/frames/overview-run{1,2,3}/t{0.3,1,2,4,8,10}s.jpg`, `frames-throttled/`, `frames/mobile-run1/`. Run 1 was the quietest; the other runs show the same sequence 2-4x later.

| t | desktop, what the visitor sees | feel |
|---|---|---|
| 0.0-0.35 s | blank (first screencast frame is white; a headless artefact, unverified for real browsers) | nothing |
| 0.35-0.65 s | first paint, then FCP 0.66 s: top bar, a 3-line intro paragraph (SPICE, LOLA, CALC / DERIVED / ASSUMED chips) and 3 buttons. This paragraph is the LCP element. | text, not wow |
| 0.75 s | "Loading the globe..." on a black plate; right column says "Pick a site to see its sunlight and Earth visibility." (no site offered yet); lane area "Computing the timeline... (about 2 s)" | waiting room |
| 1.58 s | canvas exists but is an empty black rectangle | empty |
| 2.50 s | first Moon pixels: the PROCEDURAL PLACEHOLDER (synthetic craters, "NOT lunar data" per `moon-shader.ts:10`) under a hard-coded default light | first "moon", but fake |
| 4.60 s | real NASA colour map swaps in, no cross-fade (luminance 32.5 -> 43.8) | pop 1 |
| 5.48 s | SPICE Sun direction applied: 43.8 -> 75.9 (+73 %); numbers and lanes appear at 5.51 s | pop 2, the answer arrives |
| 6.6 s | last tweak 75.9 -> 78.2 | settled |

Medians over the three fast runs: canvas 4.67 s, first Moon pixels 5.54 s, numbers 8.35 s. Slow 4G (n = 2): numbers 9.4-14.7 s, real texture 15.3-19.8 s, final lit globe 17.4-21.9 s. Critical path (run 1): HTML 2.7 kB (0.11 s), 17 chunks and 5 fonts (to 0.6 s), `/textures/moon/manifest.json` (0.73 s), 243.6 kB globe chunk (1.52 s), canvas mount, **only then** the 1.7 MB `moon-color.jpg` (requested at 1.58 s, done 2.50 s), decode and upload, real Moon (4.6 s), Sun series 236 kB (3.6 s), relit (5.5 s). A `<link rel=preload as=image>` would start the texture at about 0.1 s.

Phone (n = 1): FCP 0.63 s; the first screen is the intro paragraph, three buttons and a site picker (the frame at 1 s shows an orange PLACEHOLDER chip on the HUD card); canvas at 2.34 s; the placeholder Moon appears at 3.41 s in the lower 40 % of the screen; real texture at 5.42 s; light at 6.02 s. `first10-mobile-montage.jpg`.

Is there a wow? No. Is the first thing the best asset? No: chrome and a jargon paragraph come first, the Moon is fake until 2.5-5.5 s and correct at 5.5-9.5 s, and on a phone it is under the fold. The hero changes three times without a cross-fade, and nothing in the DOM animates for 10 s.

### 3. Interaction richness inventory

Discoverability scale: 3 = the UI invites it (cursor change plus visible hint or label plus idle motion); 2 = a cursor or label says it; 1 = only convention; 0 = hidden or misleading. Toy quality = continuous feedback to continuous input.

| page | affordance | feedback | toy? | discover. | note |
|---|---|---|---|---|---|
| Overview | drag the globe | live per frame, damped glide (4.8 % of pixels still moving after release) | yes | 1 | cursor `auto`, hint inside a closed `<details>`, no idle motion |
| Overview | wheel / pinch zoom | stepped 5 % per notch, not damped | no | 1 | no on-screen + / - / Home (OV-2) |
| Overview | click a marker | camera cut (62.6 % of pixels in one frame), 1.9 s to name, 4.2 s to numbers (software GL) | no | 0 | 7 px target, no hover, no tooltip |
| Overview | site-list row | hover bg in 60 ms with `transition: 0s`; click selects | no | 3 | the dependable way to pick; no hover link to the marker |
| Overview | Play and rate chips | continuous; 1 d/s is subtle (3.4 % of globe pixels per second); 5 d/s sweeps | yes | 3 / 2 | rate units unlabelled (OV-12); stops silently at year end |
| Overview | window chips Year / 90 / 30 | lanes blank 3.6 s | no | 3 | "90 / 30 days" are the first 90 / 30 days of 2027 only |
| Overview | **scrub the lanes (drag)** | everything follows at once: terminator, lanes, cursor, numbers | **yes, the best** | 2 | cursor `ew-resize`; scrub only when `buttons === 1`, so hover previews nothing |
| Overview | slider keys (arrows, PageUp / Down, Home / End) | instant | partly | 0 | no hint anywhere |
| Overview | click a number | instant full-height modal, 597 words | no | 2 | dotted underline is the only cue |
| Overview | intro chips ("click any CALC DERIVED ASSUMED tag") | none, inert `<span>` | no | 0 | misleading |
| Overview | 3 intro buttons | page navigation | no | 3 | "Compare the demo trio" names a mechanism, not a result |
| Illumination | sky chart (hover, click) | none; time does not move | no | 0 | looks like a scrub target |
| Illumination | Play | Sun dot glides, then jumps 997 px at the wrap | partly | 3 | reads as a glitch |
| Terrain | orbit by drag | live (4.4 % of pixels), damped | yes | 1 | cursor `auto`; no reset, no presets (TR-8) |
| Terrain | click a pin | camera cut to another massif (45.6 % of pixels) | no | 0 | ~10 pins, unlabelled, cursor `auto` |
| Terrain | relief 1x / 2x / 4x | instant jump | no | 3 | not tweened |
| Terrain | type a slope limit | answer in 1.8 s ("68.4 % of footprint cells steeper than 5 deg") | what-if | 2 | delightful |
| Compare | three mission answers | verdict and sentence rewrite in 0.29-0.56 s | what-if | 3 | plain language; no motion; 13 px slide |
| Compare | 27 site chips (max 10) | table columns in 0.2 s | no | 3 | |
| Data | none (0 buttons, 9 links, 374 words) | - | no | - | an honest reference page |

Summary: **3 true toys** (hold the Moon, scrub the lanes, Play), **2 what-if instruments** (Compare answers, Terrain thresholds); the rest are plain controls. Discoverability averages 1.6 of 3 over the 18 rated Overview, Illumination and Terrain affordances; the three toys score 1, 2 and 3.

### 4. Narrative: beginning, middle, answer

Today the product asks the right question ("Which lunar south-pole sites get sunlight, and can see Earth?") and answers it with a method statement. The nav order (Overview, Illumination, Terrain, Compare, Data) is a tool order, not a story order; the answer is on tab 4.

The guided path below is a keynote sequence of 7 beats. Every number was recomputed from the real JSON (`/tmp/claude-0/s/394161030896/scratchpad/lens/fun/make_beats.py` -> `tour-beats.json`; spot-checked again in this pass: elevation -2.0621 .. +2.0485 deg, 13 azimuth wraps, both 43.4 %, neither 15.7 %, terrain 73.5 % vs flat 57.3 %). Site: Connecting ridge, 2027, unless stated.

| # | headline (one idea) | big number | scene and gesture | source |
|---|---|---|---|---|
| 0 | Where would you land? | 27 candidate sites | pole-centred globe, 27 pins drop in 25 ms apart; slow idle rotation until first touch | `/api/v1/sites` |
| 1 | The Sun never climbs | +2.05 deg at its very highest (range -2.06 to +2.05) | sky chart: Sun dot sweeps the compass on a fading trail, 30 d/s for 6 s; it circles 13 times | `timeline.sun.elevation_deg, azimuth_deg` |
| 2 | The ground makes the difference | 57.3 % -> 73.5 % of 2027 in sunlight | a hollow "smooth Moon" marker slides to the filled "real skyline" marker; dark spell 137.5 d -> 19.7 d | `sun.astronomical` vs `sun.terrain` |
| 3 | Four 19-day dark spells, then at least 154 days of light (the last run is cut by the window end; verifier recomputed the four gaps as 19.17, 19.67, 19.58, 18.96 d and the open run as 154.5 d) | 19.7 d longest dark spell (15 Apr 05:00 to 4 May 21:00 UTC) | lane 2: gold run, four labelled brackets (19.2, 19.7, 19.6, 19.0 d); open-ended arrow on the last run (at least 154.5 d, cut by the window end) | `sun.terrain.visible_windows` |
| 4 | Earth, in 14 visits | 54.2 % of 2027 with Earth in view | blue lane with outages bracketed (longest 12.7 d); Earth never leaves a 129.8-145.1 deg patch of sky; two of 27 sites never see Earth | `earth.terrain`, `/compare` |
| 5 | Sun and Earth together | 43.4 % of hours with both; neither 15.7 % | stacked bar both / sun only / Earth only / neither; the longest "neither" run (12.3 d from 20 Mar 06:00 UTC) flashes on the lanes; label it as arithmetic on the two series | the two hourly series |
| 6 | So where would you land? | 71.3 / 100 for the default mission | three bars re-sort as the visitor flips Critical / Not needed on three questions; "Stable under all 6 one-step changes". Peak near Shackleton: 88.3 % sunlit, longest dark 5.7 d; Connecting ridge 73.5 % / 19.7 d; Malapert massif 46.4 % / 27.5 d | `/api/v1/compare summary.recommendation` (ASSUMED weights, keep the tag) |

Evaluation of delivery formats (details and code in specs.md section 10):
- **Tour card on the existing Overview** (recommended first): a card bottom-left, big number via count-up, caption of at most 18 words, 7 progress dots, "Skip tour" always visible, ArrowRight / ArrowLeft / Esc. It reuses `useTime`, `useSelectedSite`, the lanes, the sky chart and the real Compare `rec` object, and needs no new API. Autoplay OFF by default; entry "Take the 45-second tour" plus `?tour=1`.
- **Scroll-linked landing** (Apple pattern; sticky stage, scroll progress `p`, one beat per 1/7 of the scroll, critically damped lag): the strongest "keynote" feel, but a larger build and a second front door. Good as a later `/story` route where scroll drives `useTime.seek(...)`, so scroll literally is time.
- Keep the science honest: no invented numbers, keep the ASSUMED tag on beat 6, label beat 5 as derived arithmetic, and say "at least 154.5 d" because the window cuts the last run.

### 5. Comparators (pages actually read in this pass)

| comparator | read | 2-3 mechanics that create delight | LUNARSEYE equivalent? |
|---|---|---|---|
| NASA Eyes on the Solar System | https://www.jpl.nasa.gov/news/explore-the-solar-system-with-nasas-new-and-improved-3d-eyes/ (the app page https://eyes.nasa.gov/apps/solar-system/ returned only its title to the fetcher) | follow bodies "as far back as 1949 and as far into the future as 2049"; spin objects, set them side by side, adjust view angle and lighting; "scroll through rich interactive journeys" such as Voyager's Grand Tour; a video tutorial to start | time travel: yes, and better (one shared axis over four lanes). Fly-to, guided story, tutorial: none. Side-by-side: yes (Compare) |
| NASA Moon Trek | https://cesium.com/blog/2017/10/31/moontrek (plus search-result summaries) | "fly-overs" in 3D; measuring distances; elevation plots; slope and lighting analysis; layers that can be "stacked, blended"; feature search; draw a box to export for 3D printing | slope thresholds: yes (typed). Fly-over, measure, layer blending, feature search, export: none. Moon Trek is tool-first, so it has less story than a launch page |
| Google Earth / Moon | search results only (blog.google, maps.googleblog.com/2009/07/fly-yourself-to-moon.html); the pages were not fetched in full | a Guided Tours layer with a narrated fly-through of the Apollo 11 site (2009); Voyager guided tours and quizzes, 50+ stories; click-through stories as the front door | none. No guided path, no landing-site fly-in. (Current state of these features unverified; the sources are 2009-2019) |
| Apple (AirPods Pro page) | https://www.apple.com/airpods-pro/ ; build write-ups https://css-tricks.com/?p=308477 and https://ddingpy.github.io/mynote/posts/building-an-apple-style-scroll-experience-like-the-macbook-neo-page | one claim per section ("The sound of science.", "The best thing you've never heard"); big stat callouts ("Up to 2x", "4x", "2 hours more"); a frame sequence on a fixed canvas where scroll fraction picks the frame (148 JPEGs, body 500vh, all frames preloaded, a single fallback image on slow connections); sticky stage with `p = (scrollY - top) / (height - vh)`, three copy states, 600 ms reveals, reduced-motion respected | numbers: it has them (73.5 %, 19.7 d) but as 12 equal cells. Input-as-time: the lane scrub is the same idea. Scroll-linked sequence, reveals, reduced-motion: none. (Apple motion claims here are from third-party write-ups and page text, not Apple documentation) |
| Stripe (globe) | https://stripe.com/blog/globe | globe auto-rotates on load and can be controlled and spun; scrolling spins it (`rotation.y += scrollDelta * SCROLL_EPSILON`); arcs draw over 2.5 s; twinkle shader; a hard 60 fps requirement with a static-image fallback; antialiasing off to stay smooth on high-res screens | drag-rotate with inertia: yes. Idle or auto rotation, scroll link, drawn arcs, fallback: none. The 60 fps discipline is the transferable lesson |
| Linear | https://linear.app/now/behind-the-latest-design-refresh | polish from "tweaking a series of small details" and removing "paper cuts"; "not every element of the interface should carry equal visual weight"; "most of what makes software feel good is what you aren't likely to see" | equal visual weight everywhere (OV-9); micro-polish absent; keyboard is partly there (slider only) |
| Vercel Ship | https://vercel.com/ship | the fetched text is link-driven cards and speaker lists with no visible interactive demo; I could not verify any scroll mechanics, so it is listed only as a "no kinetic claim" data point | n/a |
| Data journalism scrollytelling | https://shorthand.com/the-craft/scrollytelling-examples/ (NBC News "Built to keep Black from white": scroll-driven map animation 1930-2019 with text pinned beside the map; Stuff "The tale of two pandemics": date and "days in lockdown" counters that increase as you scroll over a case-count graph, photos that morph into charts); https://pudding.cool/process/responsive-scrollytelling/ | pinned graphic, steps change it; a counter that moves with scroll; "keep it short and sweet: a few steps to grab the user and make your point and then you're out"; transitions only if "truly meaningful, not just something to make it pop"; replace hover with fixed annotation on phones | none. LUNARSEYE already has the ideal "counter": the epoch. A 7-beat tour is the same craft, and the Pudding rules (short, meaningful, no hover-only) match the audit's phone findings |

### 6. Delight backlog (ranked)

Ranking is my judgement: P = delight (1-5) x reach (1-5) / effort (S = 1, M = 2, L = 4). Reach 5 = every visitor within 10 s, 3 = people who touch the timeline or globe. Scoring script and JSON: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/backlog.py`, `backlog.json`. Each item plugs into existing components; specs.md has the code. No gamification is proposed (no streaks, badges, points): everything here serves the science.

| rank | id | interaction and where it plugs in | effort | P | seen in first 10 s? |
|---|---|---|---|---|---|
| 1 | D1 | **Moon-first first frame.** `layout.tsx` preload of the texture; `moon-globe.tsx` gate on `texture && sunDir`, fade the canvas in 800 ms, ease the light with a damped lerp | S | 20 | yes |
| 2 | D3 | **Motion tokens and feel.** `tokens.css` durations and springs; `.btn/.chip/.segmented/.site-row` transitions, press scale, sliding segmented thumb, one `.reveal` | S | 15 | yes (numbers reveal) |
| 3 | D4 | **"Drag me".** Grab cursor, a 4 s hint caption on the plate (instead of the closed `<details>`), idle breathing until first touch | S | 15 | yes |
| 4 | D10 | **Opening sweep.** Once the texture and Sun series are ready, wind the shared clock from 30 Jan back to 1 Jan in 2.4 s: the real terminator sweeps one lunation; skipped for reduced motion and return visits | M | 12.5 | yes |
| 5 | D8 | **Numbers that land.** `useCountUp` and one big stat for the selected site above the table; reuses evidence buttons | S | 12 | yes (5-8 s) |
| 6 | D7 | **Play the year in 12 s.** A 30 d/s rate, a 0.7 s rate ramp, replay at the end, Sun-dot wrap drawn three times with a fading trail | S | 12 | no |
| 7 | D2 | **Live markers and pins.** `useCursor`, 24 px hit sphere, name flag, two-way hover with `.site-row` through the shared store | M | 8 | on first hover |
| 8 | D5 | **Camera fly-to and Home.** Damped spherical lerp in `CameraRig` and terrain `Rig`; Home button and double-click reset; abort on grab | M | 8 | no |
| 9 | D13 | **Skeletons.** Replace "Computing..." with final-height skeleton rows; dim the previous numbers under a progress sweep | S | 8 | partly |
| 10 | D6 | **Lane hover preview.** A ghost cursor with a UTC date flag and the four lane states; the Moon terminator previews at the hover time; sky chart click seeks time | M | 6 | no |
| 11 | D12 | **Compare answer-first.** Recommendation above the inputs; score bars tween and re-sort with FLIP; reserve space for Reset | M | 6 | no |
| 12 | D18 | **Jump chips that glide.** "Next dark spell", "Next Earth outage", "Sun returns" built from the windows already in the API; an 800 ms ease on the epoch then a lane flash | M | 6 | no |
| 13 | D9 | **7-beat tour "Where would you land?".** New feature folder on `useTime`, `useSelectedSite` and the Compare `rec`; entry button in the Overview page-head | L (button S) | 5 | entry button only |
| 14 | D11 | **Evidence as a popover.** Non-modal, anchored to the chip, "In plain words" first, method and hashes behind details | M | 4.5 | no |
| 15 | D15 | **"Stand here".** Dive from the globe to the site's skyline: the real 1,440-sample horizon extruded, the Sun (0.27 deg) and Earth (0.93 deg) at true size at the current epoch; lanes keep scrubbing | L | 3.8 | no |
| 16 | D16 | **Scroll is time.** A `/story` route with a sticky stage, 600vh, scroll progress mapped to `useTime.seek`, one beat per 1/7 | L | 3.8 | no |
| 17 | D14 | **A moment you can send.** `t=` in the URL, "Copy link to this moment", optional 1200 x 630 PNG card | M | 3 | no |
| 18 | D17 | **Terrain: hover labels, fly-to, relief tween.** Name flag on pin hover, 0.9 s camera fly, relief 1x / 2x / 4x tweened over 480 ms | M | 3 | no |

Things that would be seen in the first 10 seconds if the top five are built: a Moon that fades in already lit, a terminator that sweeps once, numbers that count up, a caption that says how to hold the Moon, and a grab cursor. Today the first 10 seconds show none of these.

### 7. Anti-fun (what kills delight today)

1. **Blank, then jargon first screen.** White first frame (headless artefact), then an intro paragraph with three undefined acronyms as the LCP element; 43 buttons on the first screen (FUN-1).
2. **Triple pop on the hero.** Placeholder, texture, +73 % light with no cross-fade (FUN-1).
3. **Dead zones.** Markers, pins, sky chart, lane hover, intro chips (FUN-2). The text literally says "click any CALC DERIVED ASSUMED tag" and the chips are inert.
4. **Hidden affordances.** How-to hint inside a closed `<details>`, no grab cursor, keyboard scrub with no cue (FUN-5).
5. **Camera cuts.** 62.6 % and 45.6 % of pixels change in one frame on a marker or pin click; the Moon "jumps and goes dark" and the visitor loses spatial memory (FUN-3, OV-2).
6. **Modal interruption.** Every number opens a 520 x 900 modal with 597 words that hides the lanes (FUN-9).
7. **Blank waits.** "30 days" blanks the lanes for 3.6 s; "Computing X..." replaces the 549 px summary; Terrain warns "first read takes about 10-15 s" (FUN-7; software-GL inflated).
8. **Jargon walls.** SPICE, LOLA, DEM, azimuth, horizon mask, evidence kinds, "Flat" undefined (OV-5, OV-11, XC-6).
9. **Layout shifts.** The Compare page slides 13 px when "Reset answers" appears; the Overview summary column collapses while loading (OV-19).
10. **Silent ends.** Play stops at 31 Dec without a word; the Sun dot teleports at the compass wrap (FUN-6).
11. **Phone scroll trap.** Globe `touch-action: none`, markers about 5 px (FUN-12, OV-15).
12. **Order of the story.** The answer is tab 4 and below the fold (FUN-4).

## Proposals / spec

Everything below is in `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/specs.md` (untested sketches; run the typecheck and look at them before shipping). They only touch presentation and camera behaviour, never science or numbers. VERIFIER: six defects in those sketches (root-layout preload, canvas gate without a fallback, `.site-row`, shortest-angle `%`, hour-only `Date.parse`, wrap twin offset) are listed under FUN-1, FUN-2, FUN-3, FUN-6 and FUN-13 and in "Corrections applied by verifier"; corrected snippets are in `/tmp/claude-0/s/394161030896/scratchpad/lens/fun-verify/specs-fixes.md`. Apply those before pasting anything from specs.md.

- Motion budget and tokens: hover and press 120 ms `--ease-out`; toggles and chips 240 ms spring; panels, popovers and lane redraw 480 ms; scene reveal, camera fly-to, count-up 800-900 ms settle; reduced motion = 0 ms, no autoplay, no count-up, no idle drift. Tokens: `--dur-1..4`, `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-inout`, damped-spring `linear(...)` curves (zeta 0.62 for 8 % overshoot, 0.85 for settle). Section 1 and 2.
- Moon-first first frame (preload, gate, fade, eased light): section 3.
- Damped camera fly-to, Home, idle breathing: section 4. Live markers and pins: section 5. Lane hover ghost cursor and sky-chart seek: section 6.
- Playback `30 d/s` and rate ramp, Sun-dot wrap fix: section 7. `useCountUp`: section 8. Evidence popover: section 9.
- Guided tour engine (type `Beat`, `TourApi`, keys, entry) and scroll-linked variant: section 10, beats in `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/tour-beats.json`.
- Opening sweep: section 11. "Drag me" caption and grab cursor: section 12. `t=` URL param and copy-link: section 13. Gliding jump chips: section 14. "Stand here" concept: section 15.
- Reduced-motion contract that must ship with any of the above: one `@media (prefers-reduced-motion: reduce)` block that zeroes durations, skips autoplay, the sweep, the count-up and the idle drift (section 2).

## Caveats

- Software GL on a shared 4-core VM at about 4 fps and with about a dozen other agents running: all waits (4.2 s to numbers after a marker click, 7.9-9.9 s for Terrain, 3.6 s for "30 days") are upper bounds; do not quote them as user-felt times. Only the order of events and the counts (pixel changes, handler presence, CSS rule counts, inventory) are robust.
- The playtest is one scripted persona driven by me, not real users; the DM / READ / delight counts describe this session, not a statistic. VERIFIER: the tallies add up (re-counted: DM 7, CTL 8, READ 15, PROBE 6, WAIT 6; delight 8, neutral 15, friction 15, confusion 4), but the order of the first four probes (hover, hover, click, drag) and every "+N s" timestamp were chosen by the scripter, a single rater labelled delight, and the persona was written by the same reviewer who judged it. Treat the counts as an illustration of the walk-through, not as evidence of a rate. Delight is my judgement, tied to the observation in each row of playtest.md.
- First-10-seconds: desktop n = 3 fast and 2 slow-4G runs, phone n = 1. The white first screencast frame may be a headless artefact. FCP varied 0.66-2.73 s between runs because of neighbouring load.
- The glide length of OrbitControls damping could not be measured at about 4 fps; the inertia claim rests on "4.8 % of pixels still changing after release" plus the drei default (`enableDamping`).
- Comparators: Eyes app, Google Earth and Vercel gave little or nothing to the fetcher (title only, search snippets, or link-only text). Eyes details come from the JPL release; Google Earth items are from 2009-2019 search-result summaries; Apple mechanics are from third-party write-ups and the page text, not Apple documentation. Listed as such in the table.
- The score (4.0 / 10) and the backlog P values are judgement with itemised rationale, not measurements.
- Spec snippets are untested sketches. The opening sweep rewinds the shared clock, so the At-cursor tiles and numbers re-render each frame for 2.4 s; check on a mid-range phone before shipping.
- No product file was edited; GET requests only; at most one browser page at a time; a small number of page loads in total (6 first-10 runs, 2 playtest sessions of a handful of navigations each).

## Evidence files

- First 10 s: `/tmp/claude-0/s/394161030896/scratchpad/lens/fun/first10-run1-montage.jpg`, `first10-run1-globe-swap.jpg`, `first10-mobile-montage.jpg`, `first10-overview-fast-{1,2,3}.json`, `first10-overview-slow4g-{1,2}.json`, `first10-mobile-fast-1.json`, `first10-pixel-metrics.json`, `first10-mobile-pixels.json`, frames in `frames/`, `frames-throttled/`.
- Playtest: `playtest.md`, `playtest.json`, `playtest2.json`, `playtest.log`, `playtest-sheet-A.jpg`, `playtest-sheet-B.jpg`, `playtest-globe-interactions.jpg`, `shots/`.
- Narrative and backlog: `tour-beats.json`, `make_beats.py`, `backlog.py`, `backlog.json`, `backlog.md`, `specs.md`.
- Cross-references: `/tmp/claude-0/s/394161030896/scratchpad/findings/audit-overview.md` (OV-2, OV-3, OV-5, OV-8, OV-9, OV-11, OV-12, OV-15, OV-16, OV-19), `audit-illumination-and-terrain.md` (IL-1, TR-3, TR-8), `audit-compare-data-and-brand.md` (CP-1, CP-5, XC-6), `lens-motion.md` (motion inventory).

## Corrections applied by verifier

Independent re-measurement by a second reviewer; full log in `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-fun-verify.md`, scratch and evidence in `/tmp/claude-0/s/394161030896/scratchpad/lens/fun-verify/`. Re-derived and confirmed without change (LCP element and its 35,532 px^2, 43 / 8 / 1 / 1 first-screen inventory, 62.6 % camera cut (63.0 % re-measured), 45.6 % pin cut (re-diffed from the report's own screenshots), 520 x 900 modal, Compare 657 / 696 px, 291 ms what-if, 13 px slide, 354 rules with 0 transitions / keyframes / reduced-motion and 13 hover rules, 5 d/s = 73 s by source, every story number, playtest tallies, score arithmetic). NOT re-measured by the verifier (still the original author's numbers): the two slow-4G runs, the 3.6 s '30 days' blank, the 4.2 s marker-to-numbers wait, the Terrain 7.9-9.9 s canvas time, the 39.1 % drag diff and 4.8 % inertia, the 3.4 % per second Play change, live keyboard scrub, the Data page counts.

1. Verdict items 2 and 4, Measured rows (FCP, canvas, first Moon pixels, summary numbers, time-to-delight): the headline medians (FCP 2.62 s, canvas 4.67 s, placeholder 5.54 s, numbers 8.35 s) come from three runs of which two were load-contaminated. Re-runs gave FCP 0.53 s, canvas 1.7 s, placeholder 2.4-2.6 s, numbers 5.5-6.0 s, and reproduced the luminance steps exactly. Order of events, step sizes and the "no gate, no fade" structure stand; the stopwatch values were annotated.
2. Verdict item 4 and FUN-4: "best site at 71.3 / 100" now carries its qualifier (best of the 3 ranked demo sites in the app; also the top of all 27 on the same fixed scales; ASSUMED equal weights). FUN-4 evidence corrected: the "Why" bullets fit inside 900 px, the "gives up" text and robustness line do not.
3. FUN-5: "the only how-to sentence" corrected to "the only globe how-to sentence"; the Intro has a muted 3-step line that already names Play and the lane drag; a screen-reader-only keyboard help exists.
4. FUN-12: `touch-action: none` is an inline style on the R3F wrapper div, not on the `<canvas>`; the CSS-only fix would be overridden.
5. FUN-9: modal measured at 589 words (597 in the original, different number); it docks right (x 920-1440), hides the summary column and the right of the lanes and inerts the rest; effort raised M to M/L because no plain-language field exists in the API.
6. FUN-6: "first wrap 4.3 s after Play" depends on the start epoch (0.7 s from 1 Jan); Play already restarts from 1 Jan at year end.
7. Beat 3 wording: "at least 154 days of light" (open run is censored at the window end).
8. Specs and quick-fix defects found (corrected snippets in `/tmp/claude-0/s/394161030896/scratchpad/lens/fun-verify/specs-fixes.md`): (a) texture `preload` in the root layout loads 1.7 MB on four pages that never show the globe; (b) canvas gate with no timeout or failure path blocks the honest PLACEHOLDER fallback and shows nothing for 15-20 s on slow 4G; (c) per-frame light `lerp` makes the terminator lag the time cursor; (d) `.site-row` is not a real class (it is `.site`); (e) fly-to shortest-angle formula goes the long way for differences below -pi; (f) `Date.parse("...T06Z")` is NaN so the `t=` restore never works; (g) compass-wrap twin offset ignores the 54 px plot padding; (h) 12 px invisible hit spheres overlap for 24 of 27 sites and two sites share coordinates; (i) count-up between sites shows numbers that belong to no site.
9. Added a defect the report missed: during the placeholder phase the HUD says "NASA SVS colour map" while a synthetic surface is drawn, and says "procedural placeholder" before any globe exists (FUN-1 addendum).
10. Playtest caveat strengthened: the +63.6 s and every "+N s" are script pacing, the persona and the rater are the same reviewer.

Not covered by the original lens and not covered here either (see the log): a cold-start (30-60 s) first impression, a phone interaction playtest, the Terrain page re-measured live (only its source and the report's own before / after screenshots were re-checked), and any real-user evidence.
