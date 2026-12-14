# LUNARSEYE - Lens: MOTION & ANIMATION SMOOTHNESS (issue prefix MOT)

Reviewer: Motion and animation smoothness specialist. Live site https://lunarseye.onrender.com (all 5 pages), deployed source `/tmp/claude-0/s/394161030896/scratchpad/deployed-src/apps/web/src`. Date 2026-12-13.
Reading order: Verdict, Measured, Issues and Strengths are the 10-minute read; sections A-E are the inventory, the method and the paste-ready spec.
Scratch and evidence: `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/` (raw runs in `runs/`, filmstrips in `evidence/`, spec files in `spec/`).
Re-runnable protocol: `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/measure.mjs` (`node measure.mjs <url>`; prints the tables used below).

## Verdict

1. LUNARSEYE is not janky, it is un-animated. Under interaction the frame pacing is fine (GPU-free profile: orbit-drag 60.0 fps with p95 frame gap 16.7 ms and 0.3 ms of JS per frame; scrub input-to-DOM latency p50 8 ms; 0 blank frames on route changes), but the source contains **0** `transition`, `@keyframes`, `animation`, `cubic-bezier`, `will-change`, `prefers-reduced-motion`, `IntersectionObserver` and `frameloop` settings, so every state change is a hard cut: the camera jumps in one frame, the evidence drawer is fully open in its first frame, markers swap size, the summary column is replaced by a text line.
2. Worst structural problem: both WebGL canvases never sleep. With nothing changing the Overview globe runs 60 rAF/s and 3,424 draw calls/s (57 per frame), the Terrain page 60 rAF/s, 2,523 draws/s and 592,000 triangles per frame (a 293k-triangle mesh drawn into a 4096 x 4096 shadow map and again in the main pass). The three static pages (Illumination, Compare, Data) idle at exactly 0.
3. The one thing that already feels weighted (orbit inertia, tau 0.31 s) is accidental and frame-rate dependent: the same drag coasts 2x longer at 30 fps than at 60 fps and half as long at 120 Hz; wheel zoom is an un-eased 5 % step in one frame; a site change teleports the camera (15-19 degrees of arc, 99-137 degrees of apparent rotation about the pole, in 1 frame, 9 of 9 selections).
4. Play (the hero interaction) re-renders React at 60 Hz: 1.00 layout + 1.01 style recalc + 11 DOM mutations per frame on Overview, 10.9 ms of main-thread time per 16.7 ms frame, which becomes 25-34 fps at 4x CPU throttling while the same Play on the WebGL-free Illumination page holds 58 fps. [Verifier: re-measured at lower machine load, Overview Play at 4x is 37-42 fps and Illumination 60 fps; and about 40 % of the Overview frame at 4x (9.4-11.8 of 23-27 ms) is the always-on render loop that Play still needs, because the Sun uniform changes every tick, so `frameloop="demand"` does not remove it during Play. See Corrections.] [Verifier-2: a second independent re-measure (own script, n=3 per cell, GPU-free, load about 2.4) gives Overview Play at 4x = 40.4 / 44.5 / 49.4 fps (19.6-24.5 ms task per frame), Overview idle at 4x = 10.3 ms per frame, Illumination Play at 4x = 60.0 fps in all 3 windows. Quote '37-49 fps at low load; 25-34 fps was a loaded-VM figure'.]
5. Biggest lever: three small changes, about 2-3 engineer-days, take motion from **3.5/10 to about 7/10** [Verifier: the effort and the 7/10 are the author's projection, unverifiable; the camera-controls swap alone needs a spike (pan, seam, invalidate-on-Sun, see Corrections) and sections 3-5 of the tokens file need markup changes, so "paste" covers only the control, chevron and drawer rules]: (a) paste `motion-tokens.css` (5 durations, 5 easings, reduced-motion block), (b) `frameloop="demand"` + shadow-map-on-change, (c) a camera-controls glide with `1 - exp(-dt/tau)` smoothing. The 6-second launch choreography (spec below) is what then turns it into an "Apple launch" first impression.

Score **3.5 / 10** (itemised in the Issues section header).

## Measured

All runs: Chromium 158 headless, Playwright + CDP, `measure.mjs`. The VM was shared with about a dozen other agents (load average 3-4 on 4 cores during runs B-F; about 1 during run A), so wall-clock numbers are noisy; every row is a median with (min..max) over n repeats. Two profiles: **GPU-free** (`--nodraw`: WebGL draw calls are counted but not executed, so numbers isolate the app's JS, React, DOM, layout and GL-command-encoding cost from software-GL cost) and **software GL** (SwiftShader, which saturates one core and makes the app render 4 frames/s, so only structure and relative cost are meaningful). Nothing here is "N fps for users" (see Caveats).

| # | Area | Measure | Value | How (runs in `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/runs/`) |
|---|---|---|---|---|
| M1 | Idle, `/` Overview, 10 s, no input | app rAF/s; draws/s; draws/frame; triangles/frame | **60.1** (60.0..60.1); **3,424** (3,419..3,424); 57; 60k | GPU-free, n=3, run-C **[Verifier: confirmed n=3 windows x 1 load, GPU-free: 60.0-60.1 rAF/s, 3,419-3,425 draws/s, 57 per frame, 60,192 triangles, task 2.4-3.5 ms per frame, busy 14.7-21.2 %, 0 layouts, 0 recalcs, 0 long tasks.]** |
| M2 | Idle, `/terrain` | same | **60.1**; **2,523** (2,517..2,523); 42; **592k** | GPU-free, n=3, run-C **[Verifier: confirmed: 60.0-60.1 rAF/s, 2,519-2,525 draws/s, 42 per frame, 592,276 triangles, 1 shadow-pass draw per frame into a 4096x4096 viewport; cost per frame re-measured 2.9-3.1 ms, busy 17.5-18.4 % (report 4.8 ms, 29 %).]** |
| M3 | Idle `/illumination`, `/compare`, `/data` | rAF/s, draws/s, main-thread busy | **0, 0, 0 %** | GPU-free, n=3/2/2, run-C **[Verifier: confirmed, 0 rAF, 0 draws, 0 % busy on all three pages.]** |
| M4 | Idle main-thread cost of a static 3D scene | task ms per frame (script ms per frame); main busy % | Overview **3.3 ms** (0.5 ms JS), 20 % (17..27); Terrain **4.8 ms** (0.9 ms JS), 29 % (29..36); DPR-3 phone profile 6.7 / 7.9 ms (n=2) | GPU-free, n=3, run-C; phone run-E [Verifier-2: three independent re-measures give 2.4-5.4 ms per frame, busy 15-32 % (Overview) and 2.9-6.1 ms, busy 18-37 % (Terrain); the report's 3.3 / 4.8 ms sit inside that range, the spread is machine load and capture-hook overhead. Idle rAF 59.6-60.1 / s, draws 3,397-3,424 / s (57 per frame, 60,192 triangles) and 2,518-2,521 / s (42 per frame, 592,276 triangles, exactly 1 framebuffer draw and 1 viewport(4096,4096) per frame) reproduce in this third pass; Illumination, Compare and Data 0 / 0 / 0 again.] |
| M5 | Idle with real (software) GL | GPU-process CPU-seconds per second; app rAF/s | Overview **0.98** (0.98..1.00), 3.8 rAF/s; Terrain **0.84** (0.72..0.91), 4.1 rAF/s | software GL, n=3, run-A1 (04:41 UTC, load about 1) |
| M6 | Orbit-drag 5 s (3 s drag + coast) | fps; rAF gap p95; frames > 33 ms; JS/frame; layouts | 60.0 (60.0..60.2); 16.7 ms; 0 %; 0.3 ms; 0 | GPU-free, n=3, run-B; phone profile (390x844, DPR 3) 59.8 fps, run-E |
| M7 | Same drag, CPU throttled 4x (mid-range phone) | fps; rAF gap p95; JS/frame | 52.9 (35.1..53.9); 33 ms (33..52); 1.85 ms | GPU-free, n=3, run-B; phone profile 49.9 fps (47.2..52.6), run-E. **[Verifier: partly refuted. Re-measured at load about 2 (n=2): 60.0-60.2 fps, p95 16.7 ms, 0.0-0.3 % frames over 33 ms, 10 ms task per frame at 4x. The 35-54 fps range was contaminated by the other agents' load; the structural point (4x leaves 6-7 ms of headroom, not much) stands.]** [Verifier-2: reproduced a second time at load 2.5-2.9 (n=3): 60.0 fps in all three windows, p95 gap 16.7-16.8 ms, 0.0 % over 33 ms, 11.5-12.3 ms task per frame (69-74 % of a frame). The 52.9 fps (35.1..53.9) row is a loaded-VM artefact, not a property of the app.]** |
| M8 | Timeline scrub 5 s | fps; layout and recalc per frame; pointer-to-DOM commit p50 / p95; pointer-to-next-GL-draw p50 | 59.8; 0.69 / 0.69; **8 / 18 ms**; 8 ms | GPU-free, n=3, run-B **[Verifier: scrub re-measured GPU-free n=3: 60.1-60.2 fps, 0.47-0.50 layouts and recalcs per frame, 12.8-13.7 mutations per frame; pointer-event dispatch to DOM commit p50 2.0-2.3 ms, p95 2.9-5.4 ms (measured from the capture-phase pointermove, so it excludes input-to-dispatch lag; the report's 8 / 18 ms uses a different start point). Conclusion 'no input-latency problem at 1x' confirmed.]** [Verifier-2: both start points are right and both reproduce. 1x, n=3: input-event arrival (`event.timeStamp`) to DOM commit p50 3.1 / 13.5 / 14.7 ms (bimodal, depends on the phase against the frame boundary) and p95 18.5-18.7 ms; capture-listener to commit p50 1.6-1.8 ms; 0.57-0.72 layouts and recalcs per frame (report 0.69), 16-20 DOM mutations per frame, 60.0 fps. The report's 8 / 18 ms is the first kind of start point.]** |
| M9 | Scrub at 4x CPU | fps; rAF gap p95; commit p50 / p95; LoAF max | 39.0 (23.0..47.0); 50 ms; 17 / 44 ms; 123 ms | GPU-free, n=3, run-B **[Verifier: re-measured n=3: 47.7-51.6 fps, p95 gap 33.4 ms, commit p50 6.6-10.0 ms, p95 16.4-20.7 ms; load-dependent, the report's 39 fps and 17 / 44 ms are the pessimistic end.]** [Verifier-2: own probe, n=3: 53.9 / 55.6 / 57.5 fps, p95 gap 16.8-33.3 ms, event-to-commit p50 11.2-13.7 ms and p95 19.6-25.8 ms, listener-to-commit p50 6.0-7.2 ms.]** |
| M10 | **Play** on Overview, 5 s | fps; layout / recalc / DOM mutations per frame; main-thread task ms per frame (script) | 57.7 (55.9..58.6); **1.00 / 1.01 / 11.1**; **10.9 ms** (4.1 ms script, 0.63 layout, 0.10 style) | GPU-free, n=3, run-B **[Verifier: confirmed n=3 GPU-free: 59.6-60.2 fps, 1.00 layout, 1.00 recalc, 11.1-12.0 mutations, 7.8-10.5 ms task per frame.]** |
| M11 | Play on Overview at 4x CPU | fps; frames > 33 ms; task ms per frame | **29.7 (24.9..34.4)**; 28 %; 34.2 ms | GPU-free, n=2, run-B; phone profile 30.8 fps (28.8..32.7), 24 % frames > 33 ms, run-E **[Verifier: partly. Re-measured n=3: 37.2 / 39.8 / 42.4 fps, 11.8-22.2 % frames over 33 ms, 23.4-26.8 ms task per frame; Overview idle at 4x already costs 9.4-11.8 ms per frame, so about 40 % of this is the render loop, not Play. Quote 37-42 fps as the low-load figure, 25-34 as the loaded one.]** [Verifier-2: third pass: 40.4 / 44.5 / 49.4 fps (0.5-4.4 % of frames over 33 ms; the series rises window to window, so the first window after load is the worst). Quote '37-49 fps at low load'.]** |
| M12 | Play on Illumination (no WebGL) and Terrain | fps; layout / recalc / mutations per frame; task ms per frame | Illum 59.4; 1.01 / 0.42 / 3.0; 4.6 ms. Terrain 60.0; 1.00 / 0.02 / 7.2; 9.1 ms | GPU-free, n=3, run-B **[Verifier: confirmed n=3 GPU-free: Illumination 60.0-60.2 fps, 1.00 layout, 0.40 recalc, 3.0 mutations, 2.6 ms task; Terrain 60.0-60.2 fps, 1.00 layout, 0.00 recalc, 7.2-7.4 mutations, 5.4-7.0 ms.]** |
| M13 | Play at 4x CPU, Illumination / Terrain | fps | **58.0** / 45.0 (39.1..50.9) | GPU-free, n=2, run-B **[Verifier: Illumination 59.8-60.2 fps (9.1-10.2 ms task); Terrain 44.0 / 47.8 / 53.8 fps. Confirmed.]** [Verifier-2: third pass at 4x: Illumination 60.0 / 60.0 / 60.0 fps (6.3-6.8 ms task, 1.00-1.01 layout, 0.40 recalc, 3.0 mutations), Terrain 47.1 / 46.0 / 54.2 fps (18.0-21.8 ms task, 1.00 layout, 7.3-7.6 mutations).]** |
| M14 | Paint events while Play on Illumination | Paint / Layout per 5.1 s | 610 / 308 (about 2 paints and 1 layout per frame) | software-GL traced pass, run-A2 |
| M15 | Orbit inertia after release | per-frame decay; time constant tau; coast length | **0.9465-0.9473 per frame** (theory 0.95) **[Verifier: re-measured 0.9496-0.9500 per frame, tau 0.320-0.325 s from both a frame-ratio fit and a time-domain fit, n=4 windows, 1x and 4x; equals theory 0.325 s, so the earlier 0.306-0.315 s was about 4 % low]** [Verifier-2: confirmed independently with a different method (camera step between consecutive-frame viewMatrix uploads; steps above 0.04 degrees only): median step ratio 0.9501-0.9505 (36-43 steps per window, 9 windows incl. 4x CPU and reduced motion), time-domain fit tau 0.325-0.326 s. The coast angle depends on release speed (7.0-7.3 degrees after my 3 s circular drag, 3.0-5.8 in the first verifier's, 4.0-4.1 in the report), so it is not a constant.]**; **tau 0.306-0.315 s** at 60 Hz (5/5 windows, desktop and phone); inertia ends about 52 frames (0.9 s) after release, about 4.0-4.1 degrees of extra rotation | camera angle recovered from the globe modelView matrix every frame, GPU-free, run-B + run-E |
| M16 | Same inertia under CPU throttling | tau from time-domain fit | 0.34, 0.31, 0.82, 1.56, 1.57 s (5 throttled windows; irregular frame pacing, low confidence) [Verifier-2: with steady 60 fps pacing at 4x the decay is still 0.9505 per frame (n=36 steps); the 0.82-1.57 s fits came from irregular frame pacing on the loaded VM, not from the app.] vs 0.31 s at 60 Hz. Theory for 0.95 per frame: 0.81 s at 24 Hz, 0.65 s at 30 Hz, 0.325 s at 60 Hz, 0.16 s at 120 Hz | run-B, run-E, `spring-table.out` |
| M17 | Wheel zoom | camera distance per notch | 2.203 to 2.093 to 1.988: **x0.950 in exactly one frame per notch**, no easing **[Verifier: confirmed, zoom-out 2.203 to 2.319 to 2.441 to 2.569 to 2.705 (x1.0526 = 1/0.95), each step in one frame. Also: three-stdlib 2.36.1 `getZoomScale()` is `Math.pow(0.95, zoomSpeed)` with no deltaY term, so every wheel event is a full 5 % step: five events of deltaY = 10 took 2.705 to 3.495 (x1.29). Trackpads and Magic Mice that emit many small wheel events zoom far faster than a mouse notch. Not in the original report.]** [Verifier-2: reproduced: zoom-out 2.203 to 2.319 to 2.441 (x1.0526 = 1 / 0.95, one frame per notch); five events of deltaY = 10 took 2.569 to 3.155 (x1.29 in total). camera-controls 3.1.2 scales the dolly with the wheel delta (`Math.pow(0.95, -delta * dollySpeed)`, source line 2498), so the suggested swap does fix this.]** | n=2, run-C |
| M18 | Site change, camera | frames in which the camera moved | **1** (9 of 9 selections: 6 in run-C, 3 in run-F) to a pose 15.2 / 17.6 / 18.6 degrees away on the sphere while the apparent rotation about the pole is 98.8 / 123.9 / 137.3 degrees (computed from site longitudes in `data/sites.json`) | GPU-free, run-C + run-F [Verifier-2: 3 of 3 further selections moved the camera in exactly 1 frame (own viewMatrix probe): arcs 15.15 / 15.15 / 18.61 degrees (equal to the great-circle formula at latitude -80), azimuth steps 98.8 / 98.8 / 137.3 degrees. With the first verifier's 12 of 12, 15 of 15 selections are one-frame cuts.] |
| M19 | Site change, layout | summary column height; CLS; time the lane area is a dashed placeholder | 520 to 549 / 520 to 575 / 575 to 549 px; CLS 0.004 / 0.011 / 0.033; **placeholder from 1-6 ms until 1.74-2.06 s** after the click [Verifier-2: GPU-free at load below 1.7, two uncached sites: the 'Computing' state is visible for 1.2-1.5 s, so the 1.74-2.06 s is server-load dependent (the app's own text says 'about 2 s'). New: `main` scroll height falls 1,336 to 1,037 px (-299 px) while the placeholder shows and returns to 1,362 / 1,336 px; CLS excluding input-adjacent shifts 0.000-0.007 in my runs.] (Malapert, Peak near Shackleton; Connecting ridge came from the query cache, no placeholder, height change only) | software GL, n=2, run-A3 |
| M20 | Declared transitions | computed `transition` on interactive elements; `document.getAnimations()` | all 78 elements `0s all ease`; **0 running animations** (sampled in every window and, by the FUN lens, every 250 ms for 10 s on 5 cold loads) [Verifier-2: 481 elements, 79 interactive (my selector counts one more), every one `all 0s ease`; `document.getAnimations()` 0; no element with a named animation; `scroll-behavior: auto`; canvas cursor `auto`.] | run-A3 |
| M21 | Evidence drawer (`<dialog>.showModal()`) | distinct visual states in 14 consecutive rAF frames after the click; `<details>` HUD note height | **1** (open in the first frame; no fade or slide); 108 px to 185 px within one frame [Verifier-2: 24 consecutive frames after the click: 1 distinct visual state (open, opacity 1, transform none, left 920, width 520 from the first sampled frame); a `<details>` goes 24 to 102 px in one frame.] | run-A3 |
| M22 | Hover | DOM mutations, layouts, recalcs while the pointer sweeps lanes and globe; canvas cursor | 0, 0, 0; cursor `auto` | run-A3 |
| M23 | Route change (click on nav) | click to `aria-current` / to settled; blank frames; CLS; scroll | 23-43 ms (303 ms first, chunk load) / 157-314 ms; **0**; 0-0.007; scroll position reset 480-500 to 0 **[Verifier: re-measured GPU-free, n=1 per route: aria-current 7-69 ms, settled 43-373 ms; 0 empty frames except Data, which shows heading plus intro only (118 characters) for 6 frames (about 100 ms) before its body arrives; Terrain nav has LoAF 75 and 139 ms; Overview return LoAF 200 ms and a fresh WebGL context plus a new 4096x2048 texture. Raw layout shift is 0.19 on Overview to Compare and back (the 288 px site column leaves, `main` goes from x 288 / 1152 wide to x 0 / 1440 wide); it is flagged hadRecentInput so it is excluded from CLS, as the report's own `clsAll` 0.1902 shows. The visible jump is by design but is a hard cut (MOT-12).]** | software GL, n=1 per route, run-A3 |
| M24 | Terrain page relief 1x / 2x / 4x control (**[Verifier: relabelled; there is no Terrain/Flat toggle in the product, Terrain and Flat are two always-visible table columns and a fill/line pair in the lanes]**) | long-animation-frame max; script ms per click | **103-110 ms**; 126-139 ms (a 147,456-vertex geometry rebuild on the main thread) **[Verifier: GPU-free, 5 clicks: LoAF 110, 65, 64, 75, 85 ms (median 75 ms, script 59-101 ms); the first click is the slowest. Still above the 50 ms long-task line, but 'a 100+ ms freeze on every click' is the upper end, not the typical value.]** [Verifier-2: 6 clicks, own script: LoAF 116 / 68 / 73 / 72 / 85 / 68 ms (median 72.5, script 58-104 ms); the only buttons are 'relief 1x / 2x / 4x', none contains 'flat'. Relabel confirmed.]** | n=2, run-A3 |
| M25 | Scene cost, Overview globe | canvas; draws; textures | 752x548 css; 57 draws = 1 sphere (192x128 = 49,152 tris) + 27 markers x 2 meshes + selection rings; 3 programs; one 4096x2048 sRGB texture with 13 mip levels (about 44.7 MB, computed); antialias on, alpha on, `powerPreference: high-performance` | patched GL calls, run-A1/C |
| M26 | Scene cost, Terrain | canvas; draws; shadow map | 1152x519 css; 42 draws; 592k tris per frame = 2 x 293,378 (shadow pass + main pass); shadow map = 4096x4096 RGBA8 colour + 4096x4096 DEPTH24 attachments, up to about 134 MB in total (computed: 67 MB each) re-rendered every frame (`shadowMap.autoUpdate` default); phone profile 26 draws, 590k tris | run-A1, run-E |
| M27 | DPR | canvas backing store | both canvases `dpr={[1, 2]}`: at DPR 2 and DPR 3 a 752x549 box is 1504x1097 px (x2.00); phone 390x420 box is 780x840 px at DPR 3 | run-A1 |
| M28 | `prefers-reduced-motion: reduce` emulated | idle draws/s; drag camera frames | 3,421 / s (same as normal 3,424); 271 camera frames (damping unchanged): **nothing responds** [Verifier-2: reproduced with `reducedMotion: reduce` (matchMedia true): 59.9-60.0 rAF/s, 3,416-3,418 draws/s (normal 3,397-3,424), drag coast ratio 0.9501 unchanged.] | GPU-free, n=2, run-C |
| M29 | Off-screen policy (phone layout scrolls as one document) | draws/s with the globe in view vs scrolled out | 199 vs 205 (**no pause**) [Verifier-2: phone profile 390x844 DPR 3, GPU-free: in view 60.0 rAF/s, 3,418 draws/s; canvas bottom at -1,231 px, i.e. fully out of view, 60.2 rAF/s, 3,429 draws/s. Backing store 780x840 for a 390x420 box (x2.00).] | software GL, n=2, run-A1 |
| M30 | Boot | canvas in DOM; first GL draw; the answer (lanes) | 1.15-1.42 s; 1.93-2.24 s; 5.9-6.0 s after navigation; FCP 0.60-0.86 s (n=2, run-A1). FUN lens measured the three visible swaps (placeholder Moon about 2.5 s, real texture 4.6 s, SPICE-lit 5.5 s). My filmstrip agrees (below) **[Verifier: structure confirmed, absolute times are software-GL and load inflated. GPU-free, n=3: canvas in DOM 0.93-2.52 s, first GL draw 1.07-2.69 s, texture response end 1.74-3.09 s, `/ephemeris/sun` response end 3.22-3.68 s, summary table and lanes 4.00-4.64 s. Order and the four events (placeholder, texture, Sun light, numbers) hold; the server calls (`ephemeris/sun` about 2.7-3.1 s, timeline about 2.6-3.1 s) dominate the late events.]** [Verifier-2: three more GPU-free loads agree on structure and shift the late times: FCP 0.52-0.95 s; canvas created 1.46-1.85 s; first draw 1.62-2.06 s; `moon-color.jpg` (1,745 KB) is requested only after the canvas mounts (1.46-1.85 s) and completes at 1.87-2.27 s although `manifest.json` is back by 0.64-1.12 s, a request waterfall a preload removes; `/ephemeris/sun` (235 KB) completes 3.50-3.61 s; the timeline 4.01-4.30 s; the 'Computing' text disappears at 4.0-4.3 s. So lanes arrive at about 4.0-4.3 s here, not 5.9-6.0 s.] | run-A1, `evidence/film-boot-montage.jpg` |

Evidence images (I looked at all three): `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/evidence/film-boot-montage.jpg` (0.35 s black; 0.85 s chrome plus "Loading the globe..." and "Computing Connecting ridge..."; 3.1 s still loading; 3.9 s a Moon appears in one frame; 4.6 s it re-lights; 5.4 s the whole right-hand column and lanes arrive in one frame), `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/evidence/film-site-montage.jpg` (frames 0.0-2.0 s unchanged; 2.76 s the list selection, the rotated globe, the one-line "Computing Malapert massif..." and the dashed lane placeholder all appear together; Playwright's click itself took about 2.5 s under software GL, so I do not use these timestamps as latency) and `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/evidence/film-drawer-late-montage.jpg` (drawer absent at 2.08 s, fully open with its scrim at 2.50 s; screencast gaps are 0.2-0.4 s, so the "first frame" claim rests on M21, not on this picture).

## Issues (ordered by severity)

Score breakdown (10): frame pacing and input latency under interaction 2.5 / 3 (excellent at 1x, Play costs a layout per frame, 4x throttle halves Play); designed motion (transitions, easing system, choreography) 0.5 / 3 (zero declared, only OrbitControls' inertia); idle and render policy 0 / 2 (always-on loops, 4096 shadow pass every frame, no pause); perceived continuity (camera, data arrival, boot) 0.5 / 1.5; reduced-motion and cost control 0 / 0.5 (absent). Total **3.5 / 10**. [Verifier-2: the arithmetic holds (2.5 + 0.5 + 0 + 0.5 + 0 = 3.5) and five majors with no blocker is consistent with 3.5. The pacing credit of 2.5 / 3 is main-thread only: the GPU-free profile excludes all GPU execution, and the heaviest scene (592k triangles plus a 4096 x 4096 shadow pass every frame) was never timed on a real GPU, so treat it as an upper bound (minus up to 0.5). The 3.5 to about 7 projection and the 2-3 engineer-day estimate are unverifiable.]

### MOT-1 [major] No motion system: every state change is a hard cut
- **Where:** whole app: `apps/web/src/app/globals.css`, `tokens.css`, `shared/ui/evidence.tsx:101` (`showModal`), `shared/ui/hud-note.tsx`, marker meshes.
- **What:** 0 `transition`, 0 `animation`, 0 `@keyframes`, 0 `cubic-bezier` or named easing, 0 `will-change`, no motion library in `package.json`, no motion tokens. All 78 interactive elements compute `transition: 0s all ease`. The drawer is open in its first frame (14 sampled frames, 1 distinct state); the HUD `<details>` jumps 108 to 185 px in one frame; selected markers change radius 0.0045 to 0.0065 instantly (`moon-globe.tsx:94`).
- **Evidence:** M20, M21, filmstrips; grep counts in section A.
- **Why it matters:** the "Apple feel" is a small shared vocabulary (a decelerate curve, five durations, 80-100 ms linear hover) applied everywhere; without it every change reads as a glitch rather than a response. Apple's own overview stylesheet ships `--motion-duration-long`, `--staggered-delay` etc. (section D).
- **Quick fix:** add `motion-tokens.css` (5 durations, 5 easings), 80 ms linear control transitions and a 280 ms `@starting-style` drawer rule.
- **Effort:** M

### MOT-2 [major] Both WebGL canvases render forever: 60 frames/s of nothing
- **Where:** `viewport/moon-globe.tsx:180`, `viewport/terrain-scene.tsx:198` (`<Canvas>` with default `frameloop="always"`), `terrain-scene.tsx:68` (4096 shadow map, `shadows="percentage"`).
- **What:** with no input: 60.1 rAF/s, 3,424 draws/s (globe) and 2,523 draws/s, 592k tris/frame (terrain); 3.3-4.8 ms of main-thread time per frame (6.7-7.9 ms on the DPR-3 phone profile); in software GL the GPU process sits at 0.84-0.98 CPU-s per second. The 4096x4096 shadow map is re-rendered every frame although the light only moves when the epoch changes. Scrolled out of view (phone) it keeps drawing (205 vs 199 draws/s).
- **Evidence:** M1-M5, M25, M26, M29.
- **Why it matters:** battery, heat and fan noise for a page that is "a still picture"; it also steals the frame budget from every real interaction (Play at 4x: 25-34 fps on the loaded VM, 37-49 fps at low load, vs 58-60 fps on the canvas-free page). It is the opposite of the calm, deliberate feel of an Apple page.
- **Quick fix:** `frameloop="demand"` on both Canvases (drei controls call `invalidate()`); `shadowMap.autoUpdate=false`, `needsUpdate` on Sun or relief change; pause when off-screen. **[Verifier: correct, and verified (idle 60.0 rAF/s, 57 / 42 draws per frame, 1 shadow-pass draw into a 4096x4096 viewport every frame). Must be paired with `invalidate()` whenever the `sun` prop or `exaggeration` changes, otherwise the terminator freezes during Play and scrub; and note that during Play the loop is needed every tick anyway, so this fix saves idle power, not Play cost.]**
- **Effort:** M

### MOT-3 [major] A site change teleports the camera and swaps everything at once
- **Where:** `viewport/moon-globe.tsx:132-142` (`CameraRig` effect sets position and `lookAt` immediately), `viewport/terrain-scene.tsx:155-165`, marker radius at `moon-globe.tsx:94`; overlaps OV-2 and OV-19.
- **What:** the camera moved in exactly 1 frame in 9 of 9 selections (15.2-18.6 degrees of arc at latitude -80, 98.8-137.3 degrees of apparent rotation about the pole). In the same frame the selection marker changes size, the right column becomes the one-line "Computing Malapert massif..." and the lanes become a dashed box for 1.7-2.1 s; the summary height jumps 520 to 549/575 px (CLS up to 0.033).
- **Evidence:** M18, M19, `evidence/film-site-montage.jpg`.
- **Why it matters:** spatial memory is destroyed on every click (OV-2) and the screen has no "from" and "to". Apple's rule: motion should explain where something came from; HIG "strive for realistic feedback motion that follows people's gestures and expectations".
- **Quick fix:** replace `CameraRig` with camera-controls `setLookAt(x,y,z,0,0,0,true)` (smoothTime 0.25 s, short arc); tween marker scale with the `pop` spring; keep stale numbers visible.
- **Effort:** M

### MOT-4 [major] Play re-renders the whole Overview 60 times per second, with layout
- **Where:** `features/time/controls.tsx:21-39` (rAF loop writes zustand `epochMs` every frame), `features/timeline/timeline-panel.tsx:261` (`.cursor { left: % }`), `:123` (`getBoundingClientRect` in the scrub handler), readouts and disc SVGs re-rendered by React.
- **What:** per frame on Overview: 1.00 layout, 1.01 style recalc, 11.1 DOM mutations, 4.1 ms script, 10.9 ms main-thread task (65 % of a 60 Hz frame) at 1x; at 4x CPU 34 ms per frame, so 25-34 fps (24-28 % of frames over 33 ms). [Verifier-2: those are loaded-VM figures; at low load (two independent re-measures) 19.6-26.8 ms per frame and 37-49 fps, 0.5-12 % of frames over 33 ms; Overview idle alone is 9.4-11.8 ms of that at 4x and the WebGL-free Illumination Play frame is 6.3-10.2 ms, so roughly 10 / 6-10 / 5 ms is render loop / shared Play baseline / Overview-only React work.] The same Play on Illumination (no WebGL, 3 mutations) is 58 fps at 4x. Scrub: 0.69 layouts per frame, commit latency p50 8 ms (fine at 1x), 17 ms p50 and 44 ms p95 at 4x.
- **Evidence:** M8-M14.
- **Why it matters:** Play is the only "animation" the product has, and it is the one that drops frames first on a mid-range phone; the cursor moving by `left` is the textbook non-compositor animation.
- **Quick fix:** keep `epoch` in a ref; move the cursor with `transform: translate3d`, write numbers via `textContent`, and update React state only when the lane sample index changes. **[Verifier: attribution corrected. Re-measured n=3 per cell, GPU-free: Overview Play 1x 59.6-60.2 fps, 1.00 layout, 1.00 recalc, 11.1-12.0 mutations, 7.8-10.5 ms task per frame; at 4x 37.2 / 39.8 / 42.4 fps, 23.4-26.8 ms task per frame, of which the idle render loop alone is 9.4-11.8 ms (Overview idle at 4x, n=2). Illumination Play at 4x holds 60 fps with the same 1.00 layout per frame, 3.0 mutations, 9.1-10.2 ms task. Terrain Play 1x 60 fps, 7.2-7.4 mutations; 4x 44-54 fps. So the budget 'Overview Play at 4x at least 50 fps' needs cheaper GL frames as well (InstancedMesh for the 54 marker meshes, adaptive DPR), not only the React and cursor work.]**
- **Effort:** M

### MOT-5 [major] The launch moment is three visual pops and a layout jump
- **Where:** boot path: `features/overview/overview.tsx:71` (texture manifest), `viewport/moon-globe.tsx:163` (texture requested only after the canvas mounts), shader placeholder in `viewport/moon-shader.ts`.
- **What:** black canvas at 0.35 s, "Loading the globe..." at 0.85 s, a Moon in a single frame at about 3.9 s (procedural placeholder per FUN lens), a re-light at about 4.6 s, the numbers and lanes arrive in one frame at about 5.4-6.0 s. No stars, no fade, no sequence. [Verifier-2: the times above are software-GL and load inflated; GPU-free: placeholder Moon at 1.6-2.1 s, texture at about 1.9-2.3 s, re-light when the Sun arrives at 3.5-3.6 s, numbers and lanes at 4.0-4.3 s. The sequence of pops is right, the absolute times are about 1.5-2 s too late. Also missed by the report: the boot itself contains long frames even with GL execution removed, long-animation-frame entries of 225 / 104 / 158 ms on `/` (2 long tasks) and 4 LoAFs on `/terrain`, i.e. a visible hitch inside the 'launch moment' (texture decode and upload of the 1,745 KB JPEG into a 13-level 4096x2048 texture, scene build). Not attributed to a cause here; texture uploads still ran on SwiftShader in this profile, so the size of the hitch on a real GPU is unknown.]
- **Evidence:** M30, `evidence/film-boot-montage.jpg`, FUN lens first-10-seconds table (`/tmp/claude-0/s/394161030896/scratchpad/findings/lens-fun.md`).
- **Why it matters:** this is the only moment every visitor sees; an Apple launch page spends its first 6 seconds on one composed reveal. Here the best asset (the Moon) appears as a placeholder and changes twice.
- **Quick fix:** hold the canvas at opacity 0 until texture and SPICE Sun are ready, then fade 480 ms; `<link rel=preload as=image>` for the texture; use the 6 s choreography (spec E4-1). **[Verifier: harmful as written without a timeout. `/ephemeris/sun` returned 3.2-3.7 s after navigation here (free-tier cold starts are 30-60 s), so holding the canvas black until it arrives turns a 1.1-2.7 s first Moon into a 3.2 s or longer black plate and removes the PLACEHOLDER fallback if the call fails; gate on texture and Sun with a 2.5 s ceiling, then reveal anyway. Preload belongs in `app/page.tsx` only (the 1.7 MB texture is useless on the other four pages). The E4-1 timeline is clocked from t = 0 while real numbers arrive at 4.0-4.6 s here: start the clock on data-ready or hold it at beat 8 until the timeline resolves.]**
- **Effort:** M (fade and preload S; full choreography L)

### MOT-6 [minor] Camera inertia is frame-rate dependent; zoom is a one-frame step
- **Where:** `viewport/moon-globe.tsx:185` and `terrain-scene.tsx:207` (drei `<OrbitControls>`; drei defaults `enableDamping = true`, `drei/core/OrbitControls.js:11`; three-stdlib `dampingFactor = 0.05` applied once per `update()`, `three-stdlib/controls/OrbitControls.js:43,191-236`).
- **What:** delta decays x0.95 per frame: measured 0.9465-0.9473, tau 0.306-0.315 s at 60 Hz [Verifier-2: corrected to 0.9501-0.9505 and 0.325-0.326 s, equal to theory; see M15.]. At 120 Hz the identical drag coasts with tau 0.16 s, at 30 Hz 0.65 s; under 4x throttling the fits scattered from 0.31 to 1.57 s. The pointer-follow lag is the same first-order filter. Wheel and pinch: each notch is a single-frame x0.95 step (2.203 to 2.093 to 1.988).
- **Evidence:** M15-M17, `spring-table.out`.
- **Why it matters:** "weighted inertia" should feel the same on a 60 Hz laptop, a 120 Hz iPad and a throttled phone; stepped zoom is the clearest tell of a non-Apple feel.
- **Quick fix:** use `x += (target - x) * (1 - exp(-dt/tau))`, via camera-controls `smoothTime` 0.25 s, `draggingSmoothTime` 0.08 s; smooth zoom with tau 0.12 s. **[Verifier: the direction is right, the pasted `Rig` in `spec/r3f-policy.tsx` is not safe as is. camera-controls 3.1.2 defaults are `mouseButtons.right = TRUCK`, `touches.two = TOUCH_DOLLY_TRUCK`, `touches.three = TOUCH_TRUCK`, so swapping `OrbitControls enablePan={false}` for `CameraControls` re-enables right-drag and two-finger panning of the globe off the Moon centre; set right and three to NONE and two to TOUCH_DOLLY. `setLookAt(..., true)` goes through `rotateTo`, which interpolates theta numerically with no shortest-arc logic (only `normalizeRotations()` re-bases it), so call `normalizeRotations()` before every glide or the 222.5 to 359.8 degree hop can spin the long way. Wheel: three-stdlib 2.36.1 treats every wheel event as a full 5 % step regardless of deltaY (verified, five events of deltaY = 10 gave x1.29), so a trackpad zooms much faster than a mouse; CameraControls' dolly scales with delta and fixes that too.]** [Verifier-2: the pan warning is specific to the Moon globe (`enablePan={false}`); the Terrain scene's `<OrbitControls makeDefault>` has pan on today, so there camera-controls' default right-button TRUCK matches current behaviour. Confirmed from a fresh unpkg fetch of camera-controls 3.1.2 (lines 663-675: left ROTATE, middle DOLLY, right TRUCK, two touches TOUCH_DOLLY_TRUCK, three TOUCH_TRUCK) and from `r3f-policy.tsx`, which sets none of `mouseButtons` / `touches`.]**
- **Effort:** M

### MOT-7 [minor] Data arrival collapses the layout and leaves a two-second hole
- **Where:** `features/overview/overview.tsx:184-190`, `features/timeline/timeline-panel.tsx:256`; overlaps OV-19.
- **What:** lanes and summary are replaced, not updated: dashed placeholder from 1-6 ms to 1.74-2.06 s after the click (1.2-1.5 s in my GPU-free re-measure; server dependent); column height 520/549/575 px; CLS 0.004-0.033 per switch (under the 0.1 "good" line, but visible).
- **Evidence:** M19, `evidence/film-site-montage.jpg`.
- **Why it matters:** the numbers a visitor was reading vanish and return with a different height; Apple-style continuity keeps the old state on screen, dimmed, until the new one can replace it.
- **Quick fix:** stale-while-revalidate: keep old content at 55 % opacity with a reserved `min-block-size`, then cross-fade 160-280 ms when new data lands. **[Verifier: valid (TanStack `placeholderData: keepPreviousData`), with three cautions. (1) The gap is mostly server work, the app's own placeholder says 'about 2 s' (re-measured 1.30-1.55 s, n=2, GPU-free), so this is a continuity fix, not a speed fix. (2) Dimmed numbers for the previous site stay on screen while the globe and list already show the new one: keep the visible 'Computing <new site>...' label and mark the column `aria-busy`, so nobody reads Connecting ridge's 73.5 % as Malapert's. (3) `--reserve-h: 549px` in `motion-tokens.css` is too small for the 575 px column (Peak near Shackleton), so CLS 0.011 would remain; reserve 575 or measure. At 55 % opacity, computed on the panel #0b0f14: muted text #8d97a6 falls from 6.51:1 to 2.75:1 and body text #e6eaef from 15.91:1 to 5.35:1; acceptable only because the state is transient, and the muted lines (units, evidence tags) become hard to read.]**
- **Effort:** S

### MOT-8 [minor] Terrain scene: heavy per-frame cost and a main-thread geometry rebuild on every relief toggle
- **Where:** `viewport/terrain-scene.tsx:68` (`shadow-mapSize={[4096, 4096]}`), `buildGeometry` called from `useMemo` on `exaggeration`.
- **What:** 592k tris per frame, two 4096x4096 attachments (up to about 134 MB of GPU memory, computed), a 103-110 ms long-animation-frame per relief 1x / 2x / 4x click (script 126-139 ms; GPU-free re-measures 64-116 ms, median 72-75 ms), then an instant swap of the relief with no morph.
- **Evidence:** M24-M26.
- **Why it matters:** an up-to-134 MB shadow map is an unknown on phones; a 110 ms freeze on every toggle makes the one 3D control feel broken.
- **Quick fix:** shadow map 2048x2048 with updates on demand; drive relief with a vertex-shader uniform `uRelief` tweened over 480 ms instead of rebuilding geometry.
- **Effort:** M

### MOT-9 [minor] DPR and anti-aliasing are not adaptive
- **Where:** `dpr={[1, 2]}` in both canvases; `antialias` default on.
- **What:** a DPR-3 phone renders a 780x840 backing store for a 390x420 box (x2.00) with MSAA, with no step-down when the frame rate drops. Under 4x CPU the drag falls to 35-54 fps (p95 gap 33-52 ms), Play on Overview to 25-34 fps. [Verifier-2: loaded-VM figures: two re-measures at lower load give drag 60.0 fps at 4x (p95 16.7 ms) and Play on Overview 37-49 fps. The adaptive-DPR argument therefore rests on Play and on unmeasured real GPUs, not on the drag.]
- **Evidence:** M7, M11, M27.
- **Why it matters:** pixels are the cheapest thing to trade for smoothness; Apple's 3D viewers hold motion first and sharpen when still.
- **Quick fix:** `dpr={[1, 1.5]}` plus drei `<AdaptiveDpr>` / `<PerformanceMonitor>`, dropping to DPR 1 while dragging or playing.
- **Effort:** S

### MOT-10 [minor] No reduced-motion, visibility or off-screen policy
- **Where:** none of `prefers-reduced-motion`, `visibilitychange`, `IntersectionObserver`, `content-visibility` exists in `apps/web/src`.
- **What:** with `reduce` emulated the loop is identical (3,421 draws/s) and damping unchanged; the phone globe keeps drawing when scrolled out of view. Today very little decorative motion exists, so the risk is low, but as soon as MOT-1/3/5 land this must exist (HIG: "make motion optional", "let people cancel motion").
- **Evidence:** M28, M29, HIG (section D).
- **Why it matters:** accessibility, and it is cheap to build in at the same moment the motion system is created.
- **Quick fix:** add the `@media (prefers-reduced-motion)` block from `motion-tokens.css`, a JS `matchMedia` check in `motion.ts`, an `IntersectionObserver` that sets `frameloop="never"`, and an in-app "Reduce motion" switch.
- **Effort:** S

### MOT-11 [polish] The globe gives no hover or press feedback
- **Where:** marker meshes (`onClick` only, `moon-globe.tsx:98`), `.btn:active` `transform: translateY(1px)` (`globals.css:78,125`) with no transition.
- **What:** canvas cursor stays `auto` over markers; no hover ring or scale; the 1 px press nudge is instant; pressed/hover backgrounds swap in 0 ms.
- **Evidence:** M22, M20.
- **Why it matters:** hover and press feedback is the cheapest "alive" signal; Apple uses 100 ms linear for colour and 0.2 s ease for transform (section D).
- **Quick fix:** R3F `onPointerOver/Out` set `cursor: pointer` and scale the marker 1.25x with the `pop` spring; 80 ms linear on buttons.
- **Effort:** S

### MOT-12 [polish] Route changes are hard cuts and Overview remounts WebGL
- **Where:** `shared/state/url.ts:41` (`router.replace(..., { scroll: false })` for params), `<Link>` for pages.
- **What:** 0 blank frames (good) and 157-314 ms to settle, but no cross-fade, scroll reset 480-500 to 0, and returning to Overview re-creates the canvas (LoAF 271 ms in software GL). [Verifier-2: confirmed GPU-free: WebGL contexts 1 to 2 to 3 and the 4096x2048 texture re-uploaded on each return to Overview, LoAF 169-174 ms on return, 74 ms on arrival at Terrain, nothing on Compare.]
- **Evidence:** M23.
- **Why it matters:** page-to-page continuity is where a product feels like one object.
- **Quick fix:** wrap navigation in `document.startViewTransition` with a 200 ms opacity cross-fade and keep the globe canvas in a persistent layout. [Verifier-2: the persistent canvas has to be paused (`frameloop="never"`, zero draws) on Illumination, Compare and Data, otherwise it spends the 'static pages idle at exactly 0' strength and keeps about 45 MB of Moon texture resident; the cheaper half is a module-level texture cache so the 4096x2048 upload happens once instead of on every return (contexts 1 to 2 to 3 measured).]
- **Effort:** M

## Strengths

- **Interaction cost is low.** Orbit-drag in the GPU-free profile is 60.0 fps with 0.3 ms of JS per frame and zero layouts; hover costs 0 DOM mutations, 0 layouts, 0 recalcs; scrub input-to-DOM latency p50 is 8 ms (a frame); route changes show 0 blank frames and settle in 157-314 ms.
- **The static pages are perfectly quiet.** Illumination, Compare and Data idle at 0 rAF/s, 0 % main-thread busy; no timers, no polling (`setInterval` count 0).
- **Pointer handling is correct.** The timeline uses pointer capture, `touch-action: pan-y` on the track (`globals.css:261`), pauses Play on grab (`timeline-panel.tsx:228-229`); no animated focus ring ("never animated" in tokens), which is the right call.
- **A clean slate.** Because nothing is declared, there is no inconsistent legacy (no 40 different easings to unpick): the whole motion system can be added in one tokens file. All needed libraries are already in the lockfile (drei 10.7.9 ships `camera-controls` 3.1.2: `package-lock.json` lines 958 and 1717).
- **Real-data discipline is compatible with motion.** The scene end-states are computed (SPICE Sun direction, site coordinates); a choreography only has to tween toward them.
- **Weighted inertia exists** and has a pleasant length at 60 Hz (tau 0.31 s, 0.9 s to rest), close to the `TAU.coast` 0.35 s proposed below.

## A. Motion inventory (static; verified again by grep on 2026-12-13)

Headline: in `apps/web/src` and `package.json` the counts are `transition` 0, `@keyframes` 0, `animation` 0, `damping` (explicit) 0, `frameloop` 0, `scroll-behavior` 0, `will-change` 0, `prefers-reduced-motion` 0, `IntersectionObserver`/`visibilitychange` 0, `content-visibility` 0, `passive` 0, `invalidate` 0, `setInterval` 0, motion libraries (framer-motion, react-spring, motion, gsap) 0; `requestAnimationFrame` 2 (both in `features/time/controls.tsx`), `useFrame` 2, `OrbitControls` 2 canvases, `dpr` 2, `antialias` 1 (CSS font smoothing only), `shadows` 1.

| # | What moves | How | Trigger | Property | Duration / easing | Class |
|---|---|---|---|---|---|---|
| 1 | Moon globe loop | R3F `<Canvas dpr={[1,2]}>` default `frameloop="always"` (`moon-globe.tsx:180`) | always | whole WebGL frame (57 draws, 60k tris) | continuous vsync | GPU, needless when idle |
| 2 | Terrain loop | R3F `<Canvas shadows="percentage">` (`terrain-scene.tsx:198`), 4096 shadow map | always | 42 draws, 592k tris | continuous | GPU, heaviest thing in the app |
| 3 | Orbit inertia | drei `OrbitControls` (`enableDamping` true by default) with three-stdlib `dampingFactor 0.05` per `update()` | drag release | camera spherical delta x0.95 per frame | tau 0.325 s at 60 Hz, 0.65 s at 30, 0.16 s at 120 | JS camera, frame-rate dependent |
| 4 | Wheel / pinch zoom | same controls, scale step 0.95 per notch, reset each update | wheel | camera radius | 1-frame 5 % step | JS camera, abrupt |
| 5 | Camera on site change (Overview) | `CameraRig` `useEffect` (`moon-globe.tsx:132-142`) | site select | `camera.position.set`, `lookAt` | 0 ms | abrupt |
| 6 | Camera on site change (Terrain) | `Rig` (`terrain-scene.tsx:155-165`) | site select | `controls.target.set`, `camera.position.set` | 0 ms | abrupt |
| 7 | Marker select state | radius 0.0045 to 0.0065 + ring mount (`moon-globe.tsx:94,111`); pin height 4 to 7 km (`terrain-scene.tsx:119`) | site select | geometry swap | 0 ms | abrupt pop |
| 8 | Play clock | `requestAnimationFrame` loop writing zustand `epochMs` (`controls.tsx:21-39`) | Play | epoch to React re-render of Overview, TimelinePanel, readouts, disc SVGs | 1 h/s to 5 d/s simulated; every frame | JS + layout + paint |
| 9 | Timeline cursor | `style={{ left: pct% }}` (`timeline-panel.tsx:261`) | Play, scrub, keys | `left` | 0 ms | layout |
| 10 | Sun direction (globe) | `useFrame` sets `uLightDir` each frame (`moon-globe.tsx:44-46`) | every frame | shader uniform | per frame | GPU |
| 11 | Sun light (terrain) | `useEffect` on `direction` sets light position (`terrain-scene.tsx:55-60`) | epoch change | light position + shadow re-render | per frame | GPU |
| 12 | Button press | `.btn:active, .ev:active { transform: translateY(1px) }` (`globals.css:78,125`) | pointer down | `transform` | 0 ms | compositor-safe but instant |
| 13 | Chevron flip | `.hud-note[open] .chev`, `.site-toggle[aria-expanded=true] .chev { rotate(180deg) }` (`globals.css:154,170`) | click | `transform` | 0 ms | compositor-safe but instant |
| 14 | Hover / pressed / selected | `background`, `color`, `border-color`, `filter: brightness(1.08)` (`:134`), inset `box-shadow` (`:61,91,335`) | hover / click | paint properties | 0 ms | paint, instant |
| 15 | Evidence drawer | `<dialog>.showModal()` (`evidence.tsx:101`) | click a number | display, scrim | 0 ms | instant |
| 16 | HUD note | native `<details>` | click | height | 0 ms | instant |
| 17 | Data arriving | TanStack Query; `Computing X...` line, 296 px dashed lanes placeholder | site / window change | layout | 0 ms | CLS source |
| 18 | Route change | `router.replace(..., { scroll:false })`, `<Link>` | nav | whole page | 0 ms | hard cut |
| 19 | Loading | text only ("Loading the globe...") | load | - | no skeleton | static |
| 20 | Focus ring | `:focus-visible { outline: 2px }`, "never animated" (`tokens.css:39`) | keyboard | outline | 0 ms | correct |

**Unique durations and easings.** Declared in CSS: none. JS-timed: the Play clock rates (3,600 / 21,600 / 86,400 / 432,000 simulated seconds per real second) and the OrbitControls decay 0.95 per frame. Easings: none; the only "easing" is that geometric decay. Motion tokens in `tokens.css`: none. So there is no system to be inconsistent with, which makes the cheapest win to define one (spec E1).

**Compositor-only vs layout/paint-heavy.** Compositor-safe today: `.btn:active`, `.ev:active`, `.chev` rotate (all instant). Layout: `.cursor { left }` (timeline), `.fit-bar i` width (Compare, static), lane SVG repaint at every epoch index step. Paint-only: all hover/selected backgrounds, `filter: brightness`, inset `box-shadow`. Not used anywhere: `backdrop-filter`, blur, animated `box-shadow`, animated `filter`.

## B. Runtime measurement: how it was done and what it shows

Method: `measure.mjs` injects (via `addInitScript`) a rAF wrapper (counts the app's frames and the time inside its callbacks, adds no frames of its own during idle windows), prototype patches on `WebGLRenderingContext` / `WebGL2RenderingContext` (`drawElements`, `drawArrays`, instanced and range variants, `bindFramebuffer`, `texImage2D`, `texStorage2D`, `uniformMatrix4fv` to recover the camera), PerformanceObservers (`longtask`, `long-animation-frame`, `layout-shift`, `event`), a MutationObserver and pointer markers. CDP `Performance.getMetrics` deltas give LayoutCount, RecalcStyleCount, ScriptDuration, TaskDuration; `SystemInfo.getProcessInfo` gives CPU-seconds for renderer, GPU and browser processes (with software GL the GPU process is the proxy for GPU work); `browser.startTracing` gives Paint / Layout / DrawFrame counts; `Emulation.setCPUThrottlingRate` gives the 4x phone emulation.

1. **Idle (10 s, no input).** M1-M5. The loop produces a frame every 16.7 ms although nothing changes; main-thread cost per static frame is 3.3 ms (globe) and 4.8 ms (terrain), 6.7 / 7.9 ms on the DPR-3 phone profile, even with the GPU work removed, so the waste is real CPU time on the main thread as well as GPU time. In software GL the GPU process is saturated at 0.84-0.98 CPU-s/s. This is exactly the "always-on 60 fps loop for a static scene" the task warns about. One early window in an unguarded run read 0 rAF/s because it was taken before first draw on a cold box; the protocol now waits for the first draw (guard in `scIdle`), and the table above uses only guarded runs.
2. **During interactions.** M6-M14, M17-M19, M21-M24. Orbit-drag, scrub and Play are all at or near 60 fps in the GPU-free profile with a few ms of JS; the costs that show are Play's per-frame layout and React render (M10-M12), the relief rebuild (M24) and, under 4x throttling, frame-rate loss (M7, M9, M11).
3. **Input latency.** Pointer event to next DOM commit p50 8 ms / p95 18 ms (scrub, 1x), 5 / 7 ms during Play; pointer to next GL draw p50 8-11 ms; at 4x CPU 17-27 ms p50 (44 ms p95 on scrub). The app has no input-latency problem at 1x; the issue is that the response, when it arrives, is a cut (MOT-1, MOT-3).
4. **Scene cost.** M25-M27: no post-processing, no extra render targets beyond the terrain shadow pass, textures 4096x2048 (Moon colour) and 4096x4096 x2 (shadow map), antialias on, DPR capped at 2 (not 3, correct) but never reduced.
5. **Reduced motion and visibility.** M28, M29. Emulated `prefers-reduced-motion: reduce` changes nothing (nothing reads it). No visibility or off-screen handling; backgrounded tabs are throttled by the browser itself (not verifiable headless, so marked unverified), but a visible-yet-scrolled-out canvas keeps drawing.

**Frame-gap histogram (own rAF sampler, interaction windows only; GPU-free profile; gaps are quantised to the 16.67 ms vsync grid, so I report percentiles and the 33 / 50 ms tails, not "over 16.7 ms").** Desktop = run-B (1440x900, n=3, n=2 for Play at 4x), phone = run-E (390x844, DPR 3, touch profile, n=2). Frames sampled in brackets.

| Window | CPU | p50 / p95 / p99 gap (ms) | frames over 33 ms | frames over 50 ms |
|---|---|---|---|---|
| Orbit-drag + coast, desktop | 1x | 16.7 / 16.7 / 16.8 (904) | 0.0 % | 0.0 % |
| same | 4x | 16.7 / 33.3 / 49.9 (720) | 6.5 % | 1.9 % |
| same, phone | 4x | 16.7 / 33.4 / 53.0 (503) | 4.0 % | 1.0 % |
| Scrub, desktop | 1x | 16.7 / 16.8 / 16.8 (904) | 0.0 % | 0.0 % |
| same | 4x | 16.7 / 50.0 / 83.4 (571) | 17.3 % | 7.2 % |
| Play on Overview | 1x | 16.7 / 16.8 / 33.4 (884) | 0.5 % | 0.1 % |
| same | **4x** | **33.3 / 65.4 / 75.0 (331)** | **25.7 %** | **10.6 %** |
| same, phone | 4x | 33.3 / 50.1 / 63.2 (344) | 23.5 % | 6.7 % |
| Play on Illumination (no WebGL) | 4x | 16.7 / 16.8 / 25.1 (614) | 0.8 % | 0.2 % |
| Play on Terrain | 4x | 16.7 / 41.7 / 44.0 (484) | 7.2 % | 0.6 % |

[Verifier-2: the 4x rows in this table (6.5 %, 17.3 %, 25.7 %, 10.6 % of frames over 33 ms) come from runs at load 3-4. Re-measured at load 2.4-2.9: 4x drag 0.0 % over 33 ms (p95 16.7-16.8 ms), 4x scrub p95 gap 16.8-33.3 ms, Overview Play 4x 0.5-4.4 % over 33 ms (p95 33.4 ms), Illumination Play 4x 0.0 %, Terrain Play 4x 0.0-0.5 %. Read the 4x rows as an upper bound.]

Idle structure (run-C, n=3): LayoutCount and RecalcStyleCount deltas are 0 per second, 0 long tasks, 0 long animation frames on every page, including the two WebGL pages: the idle cost is entirely the render loop (M1-M4), not layout.

## C. Perceived smoothness

- **Damping and inertia.** Present, pleasant, and accidental. Measured per-frame decay 0.9465-0.9473 and tau 0.306-0.315 s at 60 Hz (5 windows, desktop and phone profile) [Verifier-2: 0.9501-0.9505 and 0.325-0.326 s on re-measurement, see M15], total coast about 4.0-4.1 degrees and about 52 frames (0.9 s) to rest. Because it is "x0.95 per frame" it is frame-rate dependent: 0.16 s at 120 Hz, 0.65 s at 30 Hz. The same first-order filter delays the camera's response to the pointer by tau (the camera reaches 63 % of the pointer speed after about 20 frames), which is the "mushy" start; Apple-style direct-follow plus inertia on release would use tau 0.06 s while the pointer is down and 0.35 s after release (spec E2).
- **Easing of transitions.** There are none to judge: nothing is linear or default-ease, it is instantaneous (all 78 elements 0 s).
- **Abrupt state swaps.** (a) Camera on site change: 1 frame, 99-137 degrees of apparent rotation. (b) Wheel zoom: 5 % in one frame. (c) Drawer, HUD note: single frame. (d) Selected marker and ring: instant size change. (e) Every number: a hard swap of text (Play updates 11 DOM nodes per frame, so a fast-playing clock "flickers" digits rather than easing them), no tabular-numeral tween. (f) Boot: three pops (MOT-5).
- **Popping of markers/labels.** 27 markers appear with the globe; none animates in; there are no labels to pop.
- **Scroll behaviour.** No `scroll-behavior`, no sticky or scroll-linked anything, no `content-visibility`. Route changes reset scroll to 0. On the phone layout the page scrolls as one document, the globe leaves the view and keeps rendering (M29), and OV-15 notes the globe traps vertical swipes (`touch-action: none`).
- **Layout shift when data arrives.** CLS 0.004-0.033 per site switch, summary 520 to 549/575 px (M19); route changes CLS 0-0.007; initial load CLS raw 0.005 (run-A1).
- **Text/number jitter.** The time readout and cursor change every frame during Play (11 mutations/frame); the cursor is positioned in `%` of the track, so it sub-pixel jitters rather than glides (it lands on whole device pixels after layout, not on a GPU-composited layer).

## D. Apple-launch comparators (only what I read)

Sources read on 2026-12-13:
1. **Apple Human Interface Guidelines, Motion**, https://developer.apple.com/design/human-interface-guidelines/motion (the `.md` variant, in full): "Add motion purposefully, supporting the experience without overshadowing it"; "Make motion optional"; "Aim for brevity and precision in feedback animations"; "In apps, generally avoid adding motion to UI interactions that occur frequently"; "Let people cancel motion... don't make people wait for an animation to complete before they can do anything"; for games "maintaining a consistent frame rate of 30 to 60 fps typically results in a smooth, visually appealing experience" and "let people customize the visual experience... to optimize performance or battery life". The visionOS notes (use fades to relocate objects; do not rotate a virtual world; avoid sustained oscillation near 0.2 Hz) do not apply to a flat page, except that "fades to relocate" is a good fallback for reduced motion.
2. **WWDC23 session 10158, "Animate with springs"**, https://developer.apple.com/videos/play/wwdc2023/10158/ (transcript): springs take "just 2 parameters: duration and bounce"; "When you're not sure, use a spring with bounce 0"; "A small bounce, like around 15 %, doesn't feel very bouncy yet"; "30 %... noticeable bounciness"; "be cautious about using values higher than around 0.4"; interruption: "a spring animation uses the velocity it had when it was retargeted as the initial velocity towards its new destination"; ease-in-out is "just a prespecified curve, so there's no way to represent an initial velocity... its motion jerks to a halt as the gesture ends"; "springs are the only type of animation that maintains continuity both for static cases and cases with an initial velocity". Conversion: mass 1, `stiffness = (2 pi / duration)^2`. The transcript extract did not give a usable damping formula, so I derived `damping = 4 pi (1 - bounce) / duration` myself and checked it numerically in `spring-table.mjs`.
3. **motion.dev, React scroll animations**, https://motion.dev/docs/react-scroll-animations: "Smooth changes to a scroll value by passing one through useSpring" with `{ stiffness: 100, damping: 30, restDelta: 0.001 }`, and scroll-linked animations run on the browser's native ScrollTimeline where possible. These are the owner's own numbers; computed: zeta 1.50, no overshoot, 90 % of travel at 645 ms, within 2 % at 1,066 ms.
4. **Apple product-page assets** (AirPods Pro overview: `https://www.apple.com/airpods-pro/`, its `overview.built.css` 965 KB and `main.built.js` 881 KB; iPhone and MacBook Pro overview stylesheets as cross-checks), downloaded to `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/apple/` as untrusted data and only grepped:

| Fact (counted by grep) | Value | Use for LUNARSEYE |
|---|---|---|
| Workhorse curve | `cubic-bezier(0,0,0.5,1)` x2 (e.g. `transition:transform .3s cubic-bezier(0,0,0.5,1)` x2); iPhone x5 | `--ease-decelerate` (90 % of the travel in 71 % of the time, computed) |
| Fades | `transition:opacity 400ms ease-in-out` x8; `opacity .4s ease-out` x2; `opacity .2s ease-out` x2 | fades 160-480 ms |
| Hover / press | `opacity 100ms linear, transform .2s ease` x7; `background 100ms linear, color 100ms linear, opacity 100ms linear` x2 | `--dur-instant` 80 ms linear |
| Pop curves | `cubic-bezier(0.3,2,0.5,1)` x2 (peak 1.25), `(0.34,2.16,0.64,1)` x1 (peak 1.31) | too much overshoot for a science tool; use a spring with +8.7 % on markers only |
| Tokens | `--motion-duration-long:320ms`, `--motion-delay-medium/short/rapid: 80/40/20ms`, `--staggered-delay:0.15`, `--staggered-opacity-duration:0.9`, `--staggered-translate-y-duration:0.7`, `--staggered-translate-y:30px`, `--frame-transition-duration:200ms` | the page is token-driven; so should LUNARSEYE be |
| JS springs (`main.built.js`) | `{stiffness:100, damping:20}` (zeta 1.0, no overshoot, settles in 584 ms) used widely (62 `damping` mentions); also `damping:8` and `damping:10` and `{duration:.5, bounce:0}` | page springs are critically damped for big things |
| JS curves | easeBoth `(.42,0,.58,1)`, easeIn `(.42,0,1,1)`, compass `(.25,.1,0,1)` | `--ease-standard`, `--ease-accelerate` |
| 360 viewer drag | `friction {x:.95, y:.95}, acceleration .1, minVelocity .5, maxVelocity 20` | the same 0.95 constant as OrbitControls; I did not trace whether Apple applies it per frame or per second |
| Reduced motion | `prefers-reduced-motion` in CSS (4 in the stylesheet, `animation:none`/`transition:none` x6/3) and JS (`reducedMotion` 113 mentions, `matchMedia`) | same two layers |
| Compositor | `will-change` x25 (opacity/transform), `position:sticky` x6 | will-change only on persistent movers |
| Media | 15 `<video muted playsinline preload="none">`, 0 `<canvas>` in the HTML (JS creates canvas only for a video-texture 3D viewer); no WebGL on the main scroll path | Apple's "launch-video smoothness" on the web is pre-rendered video + CSS reveals + a scroll-keyframe engine with springs, not live WebGL |
| Scroll engine | the scroll engine (`scrollContainer` x79, `rafEmitter`, `keyframeController`) reads in `onDOMRead`, writes in `onDOMWrite` (batched read/write) | one rAF owner, no layout reads in handlers |

What I could NOT verify and therefore do not cite: UIScrollView deceleration-rate constants (the Apple doc page is JavaScript-rendered; its `.md` variant returned 404 in the earlier attempt), and any frame-rate figure for apple.com itself (I did not measure Apple).

Takeaways with numbers: (1) the feel is **restraint plus continuity**: one decelerate curve, 4-5 durations (100 / 200 / 320 / 400 ms, 0.7-0.9 s for hero reveals), springs that settle without bounce, stagger 20-40-80 ms (0.15 s for hero groups), and everything interruptible. (2) Apple's smoothness is partly pre-rendered media; LUNARSEYE must stay live (real SPICE numbers) so it cannot copy that, but it can script a time-based intro on top of the live scene (E4-1) and drive any scroll-linked story with `useSpring(scrollYProgress, {100, 30, 0.001})`.

## E. Deliverable: the LUNARSEYE motion system

Files (written and syntax-checked; not applied to the product, which this lens may not edit):

| File | Content |
|---|---|
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/motion-tokens.css` | durations, easings, component rules (controls, chevron, `<dialog>` drawer with `@starting-style`, cursor as `transform`, stale-while-revalidate, `scaleX` bars, `content-visibility`), reduced-motion block |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/motion.ts` | `SPRING` presets, `TAU` constants, `damp()` / `dampAngle()` / `springStep()`, one rAF ticker that sleeps when idle, `useSpringNumber()` (writes `textContent`, no React render per frame) |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/r3f-policy.tsx` | `Scene` wrapper (demand / never frameloop, `dpr=[1,1.5]`, `AdaptiveDpr`), `ShadowOnDemand`, `Rig` on drei `CameraControls` |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spec/choreographies.md` | the three hero choreographies (reproduced below) |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/measure.mjs` | the re-runnable measurement protocol |
| `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/spring-table.mjs` and `spring-table.out` | the computed spring and bezier numbers quoted here |

### E1. Tokens

| Token | Value | Used for |
|---|---|---|
| `--dur-instant` | 80 ms, linear | hover / press colour (Apple 100 ms linear) |
| `--dur-fast` | 160 ms | chevron, chip on/off, row highlight, stale veil |
| `--dur-base` | 280 ms | drawer, popover, card enter, lane cross-fade (Apple 250-320 ms) |
| `--dur-slow` | 480 ms | bar morphs (`scaleX`), number tween, Terrain/Flat (Apple 400 ms fades) |
| `--dur-hero` | 900 ms | intro beats, staggered hero reveals (Apple 0.9 s opacity / 0.7 s translate) |
| `--stagger` | 40 ms | siblings (Apple 20/40/80 ms); cap any chain at 400 ms |
| `--ease-standard` | `cubic-bezier(.42,0,.58,1)` | symmetric moves (Apple easeBoth): toggles, morphs |
| `--ease-decelerate` | `cubic-bezier(0,0,.5,1)` | entering, reveal, settle (Apple's workhorse) |
| `--ease-accelerate` | `cubic-bezier(.42,0,1,1)` | leaving only (Apple easeIn) |
| `--ease-expo-out` | `cubic-bezier(.16,1,.3,1)` | hero moves, bar growth, camera hop (90 % of travel at 33 % of the time) |
| `--ease-emphasised` | `cubic-bezier(.34,1.4,.64,1)` | DOM pop-ins only, +5.3 % overshoot (Apple's pops overshoot 25-31 %) |

Spring presets (mass 1; values computed by `spring-table.mjs`):

| Preset | stiffness / damping | zeta | overshoot | 90 % at | settled (2 %) | Use |
|---|---|---|---|---|---|---|
| `scroll` (the owner's) | 100 / 30, restDelta 0.001 | 1.50 | 0 % | 645 ms | 1,066 ms | scroll-linked progress only |
| Apple page springs (for reference) | 100 / 20 | 1.00 | 0 % | 389 ms | 584 ms | what apple.com uses for large objects |
| `ui` | 400 / 32 | 0.80 | 1.5 % | 150 ms | 188 ms | toggles, pills, list rows |
| `uiSoft` | 220 / 26 | 0.88 | 0.3 % | 223 ms | 301 ms | panels |
| `pop` | 520 / 28 | 0.61 | 8.7 % | 105 ms | 262 ms | markers, selection ring only |
| `number` | 300 / 34 | 0.98 | 0 % | 220 ms | 325 ms | count tweens |
| `camera` | 60 / 15.5 | 1.00 | 0 % | 503 ms | 754 ms | 1-D camera parameters |

The owner's 100/30 is the right spring for scroll-linked values (smooth, over-damped, never overshoots) and the wrong one for UI feedback (needs 1.07 s to settle; HIG: "brevity and precision in feedback animations"). In code, a scroll-linked story is `useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 })` (`motion/react`) or `springStep(state, target, SPRING.scroll, dt)` from `motion.ts`.

### E2. Frame-rate independent camera smoothing

Today: `delta *= 0.95` per `update()`, so `tau = dt / -ln(0.95)` = 0.812 s at 24 Hz, 0.650 s at 30 Hz, **0.325 s at 60 Hz** (measured 0.325-0.326 s by two verifiers; the report's own 0.306-0.315 s was about 4 % low), 0.217 s at 90 Hz, **0.162 s at 120 Hz**. Replace by

    x += (target - x) * (1 - Math.exp(-dt / tau))   // dt in seconds from the ticker, clamped to 0.1 s

| tau | seconds | Use |
|---|---|---|
| `TAU.follow` | 0.06 | camera follows the pointer while dragging (95 % in 180 ms) |
| `TAU.coast` | 0.35 | release inertia (today's 60 Hz feel, now identical at every refresh rate) |
| `TAU.glide` | 0.28 | site-to-site (95 % in 0.84 s) |
| `TAU.zoom` | 0.12 | wheel / pinch (today one 5 % step in one frame) |
| `TAU.light` | 0.18 | Sun direction when the epoch jumps (scrub release, window change) |

With drei `CameraControls` (camera-controls 3.1.2 is already a drei dependency in the lockfile): `smoothTime={0.25}`, `draggingSmoothTime={0.08}`, `dollySpeed={0.6}`, `setLookAt(x,y,z,0,0,0,true)` for glides (ends exactly on the goal). Angles (longitudes) use `dampAngle()` so the glide takes the short way round the 0/360 degree seam.

### E3. Rules (each one is checkable with `measure.mjs`)

[Verifier notes on E1-E3: (a) rule 1 says never animate `box-shadow`, but `motion-tokens.css` section 1 transitions `box-shadow` on every control at 80 ms; drop it from the list or from the rule. (b) Section 6 `.page .card { content-visibility: auto }` adds paint containment to every card on every page (clips anything that overflows a card) and defers the ResizeObserver widths used by `use-element-width.ts` until a card scrolls into view; spike it on Compare and Data only. (c) `.bar-fill`, `.is-stale` and `.skeleton-keep` do not exist in the product yet and `.cursor` is positioned by an inline `left`, so sections 3-5 do nothing until the TSX changes; only sections 1 (controls, chevrons) and 2 (drawer) take effect on paste. (d) Rule 13 says a tween may only move between two values the app computed, but the E4-1 count-up starts at 0.0 and every count shows intermediate numbers that belong to no site next to an evidence badge; show the final value from the first frame and animate opacity or the bar instead, or restrict count-ups to a labelled intro. The terminator sweep in E4-1 beat 4 is likewise a decoration over real data and should be labelled as such.]

1. **Compositor only.** Moving things are `transform` and `opacity` (and WebGL uniforms). Never animate `left/top/width/height/box-shadow/filter/backdrop-filter`.
2. **One rAF owner.** One ticker drives the Play clock, tweens, number springs and `invalidate()`; it sleeps when nothing is active (0 scheduled frames on an idle page).
3. **`frameloop="demand"`** on both canvases with `invalidate()` on control change, epoch change, texture load, resize and tween ticks; nothing draws more than about 1.5 s after the last input. Terrain shadow map: `autoUpdate=false`, `needsUpdate` only when the Sun or the relief changes.
4. **DPR cap.** `dpr={[1, 1.5]}` default, `AdaptiveDpr` / `PerformanceMonitor` step down to 1 while moving or below 50 fps, never above 2.
5. **Pause unseen.** `IntersectionObserver` + `document.visibilityState` set `frameloop="never"` and pause the Play clock.
6. **`content-visibility: auto`** with `contain-intrinsic-size` on below-the-fold cards (Compare, Data).
7. **No layout in handlers.** Cache the track rect with a `ResizeObserver`; no `getBoundingClientRect()` in `pointermove` (today `timeline-panel.tsx:123`).
8. **Listeners and gestures.** `{ passive: true }` wherever the handler does not `preventDefault`; `touch-action` on every gesture surface; pointer capture on drags (already done on the timeline).
9. **`will-change`** only on persistent movers (`.cursor`, drawer, overlay), never on one-shots.
10. **Reduced motion.** CSS and JS: no camera glide (cut), no count-up (snap), no stagger, no marker pop, no star twinkle; keep 100-160 ms opacity cross-fades so changes stay visible; user-initiated Play and drag inertia stay; add an in-app "Reduce motion" switch.
11. **Interruptible.** Every tween and spring retargets with its velocity preserved; ease-in-out only for non-interruptible, non-gesture moves.
12. **Frequency rule.** High-frequency interactions (hover, scrub, wheel, Play tick) get at most 80-100 ms of feedback, never choreography.
13. **Real data first.** A tween may only move between two values the app computed; the end of every choreography is the real state; decorative layers (stars) are labelled decoration.

### E4. Three hero choreographies

Conventions: `t` seconds from the start; `E.*` = easing tokens, `S.*` = spring presets, `D.*` = duration tokens. DOM moves use `transform`/`opacity`; WebGL moves use uniforms, transforms or material opacity. The end state of every choreography equals the real resting state of the app (SPICE Sun direction at the cursor epoch, real site coordinates, real numbers).

**1. "Launch": 6.0 s Moon intro** (Overview, first visit per session, skippable). Real end-state, Connecting ridge 2027: Sun above skyline 73.5 % (flat horizon 57.3 %), longest dark 19.7 d (1,699,200 s), Earth in view 54.2 %. Today's resting camera: distance 2.20, latitude -80 degrees, longitude = site meridian (222.510 degrees E).

| # | t start | dur | target | property | from -> to | easing / spring |
|---|---|---|---|---|---|---|
| 1 | 0.00 | 0.90 | stars (one `Points` draw call, 1,800 deterministic stars; decoration, never data) | material opacity | 0 -> 0.85 | E.decelerate |
| 2 | 0.30 | 1.20 | Moon group | position.y (scene units) | -0.22 -> 0 (rises) | E.expo-out |
| 3 | 0.30 | 0.90 | Moon material | new uniform `uOpacity` | 0 -> 1 | E.decelerate |
| 4 | 0.70 | 1.60 | Moon material | `uLightDir`: sub-solar longitude offset (terminator sweep) | +150 degrees -> 0 of the real SPICE direction at the cursor epoch | E.expo-out; unit test: final frame equals the real Sun vector exactly |
| 5 | 1.10 | 2.40 | camera | distance 6.00 -> 2.20; latitude -25 -> -80 degrees; longitude (site - 35 degrees) -> site meridian | dolly + tilt to the south pole | E.expo-out (or S.camera on each scalar) |
| 6 | 3.00 | 0.60 | pole graticule + "S pole" label (new, per OV-2) | opacity | 0 -> 1 | E.decelerate |
| 7 | 3.30 | 0.26 each, +0.04 stagger | 27 site markers, nearest the pole first; last starts 4.34 | scale 0 -> 1; opacity 0 -> 1 in first 0.16 s | pop with +8.7 % overshoot | S.pop (520 / 28) |
| 8 | 3.90 | 0.50 | selected-site ring + name flag | scale 0.6 -> 1; opacity 0 -> 1 | | S.pop + D.fast fade |
| 9 | 4.00 | 0.90 | headline number in a hero overlay | count 0.0 -> 73.5 %, tabular-nums, 1 decimal, fixed `min-inline-size` | | S.number |
| 10 | 4.12 / 4.24 | 0.90 | "19.7 d longest dark", "54.2 % Earth in view" | count 0 -> value | +0.12 s stagger | S.number |
| 11 | 4.70 | 0.48 each, +0.06 stagger | chrome: top bar, site list, summary, time controls, lanes (in that order) | opacity 0 -> 1; translateY 12 px -> 0 | | E.decelerate |
| 12 | 5.00 | 0.60 | overlay number (FLIP dock into the summary heading slot) | translate + scale from overlay rect to slot rect | | E.expo-out |
| 13 | 6.00 | 0 | handoff | controls enabled; `frameloop` -> "demand"; `sessionStorage["lunarseye.intro"]="1"` | | |

- Skip: any key, click, tap or scroll retargets every spring and tween to its end value with velocity preserved, finished in 300 ms or less; no hard jump.
- Reduced motion: no stars, no camera move, no stagger, no count-up: one 400 ms opacity cross-fade from the plate colour to the final composed state.
- Budget while it plays: 60 draw calls or fewer per frame (stars = 1, markers as one `InstancedMesh`), 0 layout reads, 0 React state updates per frame (tweens write refs and uniforms).
- Replay: "Replay intro" in the About menu; never auto-play on route changes, only on the first Overview load of a session.

**2. Site switch** (Connecting ridge to Malapert massif as the worked example). Real numbers (compare API, `data/compare-demo-trio.json`): Connecting ridge 73.5 % lit, mean disc 68.5 %, longest dark 19.7 d, Earth 54.2 %; Malapert massif 46.4 % lit, mean disc 41.4 %, longest dark 27.5 d, Earth 50.7 %. Longitude 222.510 to 359.764 degrees E, shortest arc 137.25 degrees.

| t | dur | target | property | from -> to | easing / spring |
|---|---|---|---|---|---|
| 0 | 80 ms | list row (new) and row (old) | background, border-color | to / from `--panel-raised` + `--fg` border | D.instant, linear |
| 0 | about 260 ms | old marker + ring | scale 1.45 -> 1; ring scale 1 -> 0.6, opacity 1 -> 0 | | S.ui |
| 0 | about 0.9 s | camera | longitude 222.5 -> 359.8 degrees (short arc), distance +4 % at mid-flight then back, latitude stays -80 degrees | glide | `setLookAt(..., true)`, smoothTime 0.25 s (95 % at about 0.8 s) |
| 0.12 | about 330 ms | new marker + ring | scale 1 -> 1.45; ring scale 0.6 -> 1, opacity 0 -> 1 (starts when the camera has covered about 40 % of the arc) | | S.pop |
| 0 | 160 ms | summary column + lanes (old data) | opacity 1 -> 0.55, height reserved (`--reserve-h`), never collapsed | | linear |
| a (data arrives, 0.2-2 s) | about 330 ms | numbers 73.5 -> 46.4 %, 68.5 -> 41.4 %, 19.7 -> 27.5 d, 54.2 -> 50.7 % | in-place tween, tabular-nums, +0.04 s stagger per row | | S.number |
| a | 160 ms | stale veil | opacity 0.55 -> 1 | | linear |
| a | 280 ms | lanes (4 SVGs) | cross-fade of two stacked layers (old 1 -> 0, new 0 -> 1) | | E.standard |
| a | 480 ms | stacked bars / rank strip (OV-9) | `transform: scaleX(old%)` -> `scaleX(new%)`, origin left (never `width`) | | E.expo-out |
| a + 0.48 | 160 ms | HUD title | cross-fade of name and coordinates (coordinates are not tweened: a site does not slide) | | linear |

- The cursor keeps its epoch. A second click mid-flight retargets with velocity preserved and cancels the in-flight request (TanStack passes `signal`).
- Reduced motion: camera cut, 160 ms cross-fade of the numbers, no marker pop.

**3. Terrain <-> Flat toggle** (global switch and the Terrain page relief control). **[Verifier: no such toggle exists in the product. `grep -ri flat` over `apps/web/src` finds only the table header in `summary.tsx` and the lane legend; Terrain and Flat are always shown side by side, the only 3D control is relief 1x / 2x / 4x (`terrain.tsx:35, 315-326`), which changes the mesh, not the Terrain / Flat statistics. Read this choreography as a design for a possible future 'show flat horizon' switch, or reduce it to the relief control rows; the numbers in it are correct (73.5 / 57.3 %, 68.5 / 51.9 %, 62.6 / 46.8 %, 19.7 / 137.5 d, 154.5 / 139.8 d all re-derived from `timeline-connecting-ridge-year.json`).]** Real numbers (Connecting ridge, from `audit-overview.md` section 9): sunlight 73.5 % -> 57.3 %, mean disc 68.5 -> 51.9 %, fully lit 62.6 -> 46.8 %, longest dark 19.7 -> 137.5 d, longest lit at least 154.5 -> at least 139.8 d.

| t | dur | target | property | from -> to | easing / spring |
|---|---|---|---|---|---|
| 0 | about 150 ms | segmented-control pill | translateX 0 -> 100 % of one segment | | S.ui |
| 0 | 600 ms | sky-chart skyline polygon | `scaleY` about the 0 degree baseline: k 1 -> 0 (`vector-effect: non-scaling-stroke`), so the real skyline flattens onto the dashed 0 degree line | | E.standard |
| 0 | 480 ms | lane "filled = terrain" area vs "line = flat" outline | opacity 1 -> 0.18 (fill) and 0.5 -> 1 (outline) | | E.standard |
| 0 | 280 ms | "hidden by terrain" hatch | opacity 1 -> 0 | | E.decelerate |
| 0.08 | about 330 ms each, +0.04 stagger | the five summary numbers | tween between Terrain and Flat values | | S.number |
| 0.08 | 480 ms | bar fills | `scaleX` | | E.expo-out |
| 0 | 480 ms | Terrain page 3D relief | vertex-shader uniform `uRelief` 1 -> 0 (flat disc) or 0 -> 1; today's code rebuilds a 147,456-vertex geometry on the main thread per click (103-110 ms frame) | | E.expo-out; shadow map `needsUpdate` each frame of the tween only |
| 0.48 | 160 ms | state label "Terrain" <-> "Flat Moon" | cross-fade | | linear |

- Interruptible: toggling mid-morph reverses from the current k; springs and tweens retarget, never restart.
- Reduced motion: 160 ms cross-fade between the two states; numbers snap.

### E5. Measurement protocol and acceptance budgets

Run (plain node, Playwright found automatically under `/opt/node22/lib/node_modules`, any URL):

    node /tmp/claude-0/s/394161030896/scratchpad/lens/motion/measure.mjs https://lunarseye.onrender.com --repeat 3 --throttle 4 --trace --json out.json
    node measure.mjs http://localhost:3000 --nodraw --only idle,drag,scrub,play,snap --pages /,/terrain   # GPU-free: isolates JS/React/layout
    node measure.mjs <url> --mobile --viewport 390x844 --dpr 3 --nodraw --only idle,drag,play --throttle 4   # phone profile
    node analyze.mjs out.json        # damping fit (per-frame decay, tau), wheel steps, structure table

Scenarios (`--only`): idle, load, drag, wheel, scrub, play, hover, panels, site, snap, relief, routes, reduced, offscreen, dpr. It prints a median (min..max) table with app rAF/s, rAF gap p95, % frames over 33 ms, JS ms per frame, long tasks, LoAF max, layouts and recalcs per frame, main-thread busy, GPU CPU-s/s, draws/frame, tris/frame, CLS; `--trace` adds Paint / Layout / DrawFrame counts. DOM selectors live in one `SEL` object at the top for other apps. Always report the caveat (software GL, shared VM).

Acceptance budgets (today = measured above; "pass" = what the implementers must reach, re-measured with the same commands):

| Check | Today | Pass |
|---|---|---|
| Idle app rAF/s on `/` and `/terrain`, 1.5 s after the last input | 60.1 / 60.1 | 0 (at most 1) |
| Idle draws/s | 3,424 / 2,523 | 0 |
| Idle main-thread busy | 20 % / 29 % | under 1 % |
| Static pages idle (Illumination, Compare, Data) | 0 | stay 0 |
| Orbit-drag rAF gap p95: 1x / 4x | 16.7 / 16.7-33 ms (33 ms on the loaded VM, 16.7 ms at low load) | hold (no regression) |
| Scrub input-to-commit p50: 1x / 4x | 8 / 17 ms (input-event timestamp to commit; p50 is bimodal 3-15 ms at 1x, p95 18.5 ms) | at most 10 / 20 ms p50, at most 20 / 30 ms p95 |
| Overview Play at 4x CPU: fps; DOM mutations per frame | 29.7 on the loaded VM, 37-49 at low load; 11.1 | at least 50; at most 3 (needs a cheaper GL frame as well, see MOT-4) |
| Timeline cursor | `left`, 0.69 layouts/frame while scrubbing | `transform`, layouts/frame at most 0.1 while scrubbing |
| Site switch: frames in which the camera moved | 1 | at least 30 (0.5 s glide), at most 90 |
| Site switch: CLS; time showing a blank/dashed lane area | 0.004-0.033; 1.2-2.1 s (server dependent) | at most 0.005; 0 s |
| Declared transitions on interactive elements | 0 s | 80 ms linear |
| Drawer open: distinct visual states in 14 frames | 1 | at least 8 |
| Relief control (1x / 2x / 4x) long-animation-frame | 68-116 ms, median 73 (103-110 in software GL) | under 50 ms |
| Reduced motion: camera glide, count-up, stagger | n/a (nothing reads it) | all off, 100-160 ms fades remain |
| Off-screen canvas | draws (205/s) | 0 |

## Caveats

- **Software GL on a shared VM.** SwiftShader makes the app render 4 frames/s (GPU process saturated), so I never quote a software-GL frame rate as a user-facing fps. User-facing claims rest on the GPU-free profile (`--nodraw`), where draws are counted but not executed. That profile excludes GPU execution time, so a real GPU may add cost to the heavy Terrain scene (592k tris/frame) that I cannot measure here: unverified.
- **Noisy neighbours.** Runs B-F were taken with load average 3-4 on 4 cores (other agents' browsers). Wall-clock values (frame gaps, latencies) carry that noise; I quote medians and ranges and prefer counts (draws, layouts, mutations). Run A (software GL, idle structure) was taken at 04:41-05:07 UTC under lighter load and was not repeated.
- **4x CPU throttling is an emulation** of a mid-range phone (it slows the main thread only, not the GPU or the network). The throttled tau fits are low-confidence (irregular frame pacing).
- **Camera angles** are recovered from the sphere's modelView matrix; the site-change arc (15-19 degrees) is computed from site longitudes, not from a baseline sample (three.js only re-uploads the matrix when it changes, so the camera-sample count is a clean "frames in which the camera moved" counter but gives no pre-move pose).
- **Filmstrips** are screencasts under software GL (0.2-0.4 s between frames); they illustrate, they are not used for timing. Playwright's `click()` took about 2.5 s there because of its own actionability checks under load.
- **Not verified:** real-device frame rates (iOS, Android, ProMotion), hidden-tab behaviour (headless pages are always visible; browsers throttle hidden-tab rAF natively), Safari / Firefox, battery draw, Apple page frame rates, and whether Apple's 0.95 viewer friction is per frame or per second.
- **Spec files are untested in the product** (read-only rules): the CSS, TS and TSX were syntax-checked and the numbers (springs, bezier peaks, tau tables) were computed with `spring-table.mjs`, but integration (R3F demand mode with the Surface `useFrame` uniform write, camera-controls seam handling) needs a short spike. The `useFrame` that writes `uLightDir` must call `invalidate()` when the Sun prop changes once `frameloop="demand"` is on (see `useInvalidateOn` in `r3f-policy.tsx`).
- No data about the Moon was invented: all numbers in the choreographies are the real values from `data/compare-demo-trio.json` and `audit-overview.md` section 9.

## Corrections applied by verifier

Verifier: independent second reviewer, 2026-12-13. Full log, method and numbers: `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-motion-verify.md`; scripts and raw output in `/tmp/claude-0/s/394161030896/scratchpad/lens/motion-verify/`; unedited original kept as `/tmp/claude-0/s/394161030896/scratchpad/lens/motion-verify/lens-motion.orig.md`. Every edit above is marked `[Verifier: ...]`; nothing was deleted. Overall: mostly solid, structural claims reproduce, several load-dependent numbers and two spec items are wrong.

1. **Terrain/Flat toggle does not exist** (M24 label, MOT-8, choreography E4-3). The product shows Terrain and Flat side by side; the only 3D control is relief 1x / 2x / 4x. Relabelled M24 and MOT-8, flagged E4-3 (its numbers are correct).
2. **Relief click cost**: GPU-free re-measure 64-110 ms (median 75 ms, n=5), not 103-110 ms.
3. **Inertia constants**: re-measured per-frame decay 0.9496-0.9500 and tau 0.320-0.325 s (equal to theory 0.325 s); the earlier 0.9465-0.9473 / 0.306-0.315 s was about 4 % low. The frame-rate dependence is confirmed from source (three-stdlib 2.36.1 applies `dampingFactor` once per `update()`, no dt).
4. **4x CPU drag (M7, MOT-9)**: 52.9 fps (35-54) was contaminated by the other agents; at load about 2 it is 60.0-60.2 fps, 10 ms task per frame. Play at 4x on Overview is 37-42 fps (not 25-34); Illumination 60 fps; Terrain 44-54 fps. The 4x rows of M9 and M11 are therefore load-dependent: quote the ranges, not the means.
5. **MOT-4 attribution**: about 40 % of the Overview Play frame at 4x is the always-on render loop (9.4-11.8 of 23-27 ms), which Play still needs every tick; the 'at least 50 fps at 4x' budget needs cheaper GL frames too. Severity 'major' rests on an emulated throttle and no real device: defensible, unverified.
6. **MOT-5 quick fix** is harmful without a timeout (Sun ephemeris returns 3.2-3.7 s after navigation, 30-60 s on a cold free-tier start); preload belongs in `app/page.tsx` only; the E4-1 clock must start on data-ready. Boot times are software-GL inflated: GPU-free first draw 1.07-2.69 s, lanes 4.0-4.6 s.
7. **MOT-6 / spec `Rig`**: pasting `r3f-policy.tsx` as is re-enables right-drag and two-finger panning (camera-controls 3.1.2 default `TRUCK`), and the glide can take the long way round without `normalizeRotations()`. New finding: every wheel event is a full 5 % step regardless of deltaY, so trackpads zoom far faster than a mouse notch.
8. **MOT-7 / tokens**: `--reserve-h: 549px` is too small for the 575 px column; keep the 'Computing <site>...' label with dimmed stale numbers; muted text at 55 % opacity is 2.75:1.
9. **Spec consistency**: `box-shadow` is transitioned in the tokens file but banned by rule 1; `content-visibility` on every card needs a spike; `.bar-fill`, `.is-stale`, `.skeleton-keep` do not exist and `.cursor` uses an inline `left`, so only the control, chevron and drawer rules work on paste; count-ups show numbers that belong to no site, against rule 13.
10. **M23 nuance**: Data page shows heading plus intro (118 characters) for about 100 ms; raw layout shift 0.19 on Overview to Compare is the 288 px site column leaving (by design, excluded from CLS because of the click); Terrain nav LoAF 75 and 139 ms.
11. **Effort and 7/10 projection** (verdict 5) are unverifiable estimates; the camera-controls swap alone needs a spike.

Re-derived and left unchanged: zero declared motion (source and the live 28,397-byte CSS), 481 elements / 79 interactive with `all 0s ease`, 0 running animations, idle 60.0 rAF/s with 3,419-3,425 and 2,519-2,525 draws/s, 57 and 42 draws per frame, 60,192 and 592,276 triangles per frame, 1 shadow-pass draw per frame into a 4096x4096 viewport, 0 on the three static pages, one-frame camera jump on site change (arcs 15.15 / 17.63 degrees, azimuth 98.82 / 123.93 degrees), one-frame wheel step, one-frame drawer, reduced motion and off-screen ignored, DPR x2.00, all spring, bezier, arc and triangle arithmetic, Apple stylesheet and script counts, HIG quotes, and every real Moon number in the choreographies.

### Second verifier (independent re-measurement, 2026-12-14)

Log and method: `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-motion-verify.md` (section "Second pass"); scripts and raw output `/tmp/claude-0/s/394161030896/scratchpad/lens/motion-verify/v2/` (own harness `lib.mjs`; the report as it stood before these edits is kept as `lens-motion.before-v2.md` there). Edits above are tagged `[Verifier-2: ...]`; nothing was deleted. Machine load during my runs 0.4-2.9 (shared VM, 4 cores), GPU-free profile, one page at a time, about 27 page loads and 1 cold-start GET (37 s) in total.

1. **4x-CPU numbers are load artefacts and were still quoted unannotated in six places.** Drag at 4x: 60.0 fps x6 windows over two runs (report 52.9, 35.1-53.9). Overview Play at 4x: 37-49 fps over two independent re-measures (report 29.7, 24.9-34.4). Annotated the verdict, M7, M9, M11, M13, MOT-2 'why', MOT-4, MOT-9, the frame-gap table and the acceptance budgets. The structural conclusions are unchanged: Play costs one layout, one recalc and 11-12 mutations per frame (1x: 8-10 ms of a 16.7 ms frame), Illumination Play at 4x holds 60 fps, and Overview already spends about 10 ms of a 4x frame on the idle render loop before Play adds anything.
2. **Inertia constants second confirmation:** decay 0.9501-0.9505 per frame, tau 0.325-0.326 s (the report's 0.306-0.315 s stays superseded); coast angle is release-speed dependent, not a constant. Corrected the three places still quoting the old values (MOT-6, section C, E2).
3. **Site-change 'Computing' hold:** 1.2-1.5 s in my GPU-free runs against 1.74-2.06 s in the report (server dependent). New fact: the page's `main` shrinks by about 300 px while the placeholder shows. MOT-7 and the budgets annotated.
4. **Boot times** annotated in MOT-5 and M30: the pop sequence is real, the late events are about 1.5-2 s earlier than the software-GL figures (first draw 1.6-2.1 s, lanes 4.0-4.3 s). Added the texture request waterfall (requested only after the canvas mounts, about 1 s after the manifest) as the safe part of the MOT-5 fix.
5. **Spec caveat refined:** the camera-controls pan / touch defaults are harmful on the Moon globe only; the Terrain scene already pans.
6. **Score:** arithmetic and severity mix are consistent; the pacing credit is main-thread only (no GPU time was measurable), so 2.5 / 3 is an upper bound.
7. Scrub latency start points reconciled (event timestamp vs listener); relief-control LoAF range widened to 64-116 ms.

Re-derived and left unchanged (all within noise or to the digit): zero declared motion (source grep and 481 computed styles), idle rAF, draw, triangle and shadow-pass counts on all five pages, one-frame wheel step and its deltaY independence, one-frame camera jump with arcs 15.15 / 17.63 / 18.61 degrees, one-frame drawer, `<details>` jump, reduced motion ignored, off-screen drawing, DPR x2.00, WebGL remount on every return to Overview, spring / bezier / tau / triangle / memory arithmetic, contrast at 55 % opacity (2.76:1 and 5.32:1), all source line citations, the HIG, WWDC23 10158 and motion.dev quotes, and the Apple stylesheet and script counts.
