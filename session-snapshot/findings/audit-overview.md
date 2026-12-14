# LUNARSEYE - Overview page audit (UX and data visualisation)

Slice: **Overview** (`/`): 3D Moon globe and HUD, candidate-site list, right-hand summary tables, four-lane timeline and time controls, "At cursor" readout with the Sun and Earth disc drawings, intro text. Desktop (1440 px) and phone (390 px).
Checked: live site https://lunarseye.onrender.com/ on 2026-12-13 (loaded cleanly: no failed requests, only a three.js `THREE.Clock` deprecation warning; the one heavy asset is the 1.7 MB colour map), the deployed source in `deployed-src/apps/web/src`, and the real API responses in `data/`. No product file was edited. Probe scripts and my own zoom crops are in `/tmp/claude-0/s/394161030896/scratchpad/work-overview/`.

---

## 1. Verdict

The Overview is honest and carefully built, but today it is an expert's console. Every number opens its evidence, yet almost nothing is explained in pictures. For a smart non-expert the globe reads as an unlabelled crop of grey Moon with 27 identical dots, and the dots sit in "night" even when the numbers say the selected site is sunlit; the Terrain/Flat columns look contradictory (terrain gives MORE sun at the demo site); the four lanes are thin unannotated curves; and the At-cursor drawings are often an empty brown square. For an expert the page is also thinner than the data allows: dated sunlit windows, partial-visibility time, line-of-sight categories, the skyline shape, per-site comparison and local relief are all in the API but not drawn. The bones are right and must be kept (one shared time axis, gold/blue/brown colour roles, the terrain-versus-flat pairing, to-scale discs, evidence on every number). The fix is annotation, context and a much better hero picture, not more numbers.

## 2. If only five things get drawn

1. **Pole-centred globe/map with graticule, labelled pins and per-site status rings** (OV-1, OV-2, OV-3) - replaces the crop that is 96% empty.
2. **Annotated lanes with a clearance fill** (gold where the Sun is above the skyline, brown hatch where below) and dark gaps labelled in days (OV-6, OV-7).
3. **Skyline strip instead of the two 150 px tiles**, always containing the skyline, with "next sunset / Earth-rise" (OV-8).
4. **Define Terrain vs Flat**, add a delta and a one-sentence "why" with a mini skyline (OV-5, OV-14).
5. **Site list as a ranked micro-bar chart** (sunlit %, Earth %) with sort and search (OV-10) - the data for all 27 sites already exists.

## 3. What works well (keep)

- The evidence system: every number is a button that opens source, method and limits; chips differ by text, outline and fill (CALC grey outline, DERIVED, MODEL purple, ASSUMED dashed orange); a missing source is "N/C", never a made-up value.
- Colour roles are applied consistently: gold = Sun, blue = Earth, brown = terrain skyline, across lane labels, lines, fills and the disc drawings.
- One shared time axis with one cursor across four lanes; in the disc lanes "filled = terrain, line = flat" puts the product's central comparison inside the chart (e.g. Amundsen 1, 30 days: the flat line says 12 sunlit days, the filled area is a sliver).
- The At-cursor panel pairs each drawing with numbers, says "computed sample values (not interpolated)", draws discs at true angular radius (Sun 0.27 deg, Earth 0.93 deg) with equal degrees-per-pixel on both axes, and says the drawing is an illustration of the computed geometry.
- Summary tables: tabular numerals, right-aligned, terrain bold vs flat dim, `>=` for run lengths cut by the window edge, "none" for zero, and a clear "Geometric line of sight only. It does not imply a radio link."
- Honest globe disclosures: "NASA SVS colour map (visualization only)", "Lit sphere, no terrain shadows", and the globe really is lit by the SPICE Sun direction (the terminator moves correctly when scrubbing).
- The site caveat "not selected landing points" is prominent and tagged.
- Keyboard slider on the timeline (arrows, Page Up/Down, Home/End); the URL holds site and window; touch targets are 44 px on coarse pointers (measured: all buttons 44 px tall on the phone); narrow screens collapse the list into a picker and scroll as one document.
- Loading placeholder names what is happening ("computes its horizon mask from the 240 m DEM (about 2 s)").

---

## 4. Problems, ranked (most important first)

Screenshot names refer to `/tmp/claude-0/s/394161030896/scratchpad/before/` unless a path is given. `ln` = line numbers in `deployed-src/apps/web/src/...`.

### OV-1 [high] Globe: sunlit sites are drawn in darkness, and the caveat is hidden
- **Where:** Overview > globe (shading) and HUD row "Lit sphere, no terrain shadows".
- **What is wrong:** The globe is a smooth sphere with Lambert shading. At the pole the Sun is only a few degrees above the horizon, so everything there is near-black. At the first instant (2027-01-01 00:00 UTC) the At-cursor panel says Sun elevation 1.42 deg over a 0.61 deg skyline, "Visible disc (terrain) 100.0 %", and the table says "Time with direct sunlight 73.5 %", yet the whole marker cluster sits in the darkest part of the globe (a Sun 1.4 deg above the horizon gives sin 1.4 deg = 2.5% of overhead-Sun brightness on a smooth sphere). The terminator is a broad soft ramp. The disclaimer is a collapsed one-liner.
- **Evidence:** `overview-crop-globe.png` (cluster inside the black region) vs `overview-crop-atCursor.png` (same instant: Sun 100% visible). `viewport/moon-shader.ts` ln 216-218 (`smoothstep(-0.03, 0.08, ...)`, night floor), `viewport/moon-globe.tsx` ln 25 (`NIGHT_FLOOR = 0.045`), `features/overview/overview.tsx` ln 172-178 (note closed by default).
- **Why it hurts:** Dark = no sunlight to any viewer. The hero picture contradicts the numbers beside it, in a product whose whole point is sunlight.
- **Fix:** (a) Give every marker a status ring at the cursor time: solid gold fill = Sun disc fully visible, half = partly, hollow gold outline = dark (CALC). (b) Replace the collapsed note with a permanent one-line key under the globe: "Shading = Sun direction on a smooth sphere (MODEL). Rings = whether each site is lit now (CALC)." (c) Narrow the terminator ramp and draw a thin gold terminator line. (d) Later, terrain-aware shadows (see OV-4), captioned as approximate.

### OV-2 [high] Globe: framing gives no spatial context, and the view re-orients on every click
- **Where:** Overview > globe (default camera).
- **What is wrong:** The default camera is a close-up of roughly 60 x 40 deg of the Moon, tilted 10 deg off the pole; the limb is out of frame. Nothing marks the pole, latitude, north, scale or the 0 deg meridian. All 27 sites (within 6.1 deg = 185 km of the pole) fill a box of about 128 x 140 px, i.e. 4% of the 752 x 549 px canvas; the other 96% is unlabelled surface. Selecting a site snaps the camera to that site's meridian with no animation, so the cluster rotates and moves on screen every time (compare the cluster in `overview-crop-globe.png` with `work-overview/probe-site-amundsen1.png`), destroying spatial memory. Zoom is scroll-only; there are no on-screen +/-/reset controls.
- **Evidence:** `overview-crop-globe.png`; `viewport/moon-globe.tsx` ln 180 (`fov: 32 ... position [0.38, -2.17, 0]`), ln 132-142 (`CameraRig`: latitude -80, effect re-runs on longitude change), ln 185 (`OrbitControls enablePan={false}`).
- **Why it hurts:** A newcomer cannot say where the pole is, how large the region is, which sites are neighbours, or which way is which. It looks like a photo crop, not a map of the south pole.
- **Fix:** Default "South pole" view: camera straight above the pole, framed so the 6.5 deg (about 200 km) colatitude circle fills about 85% of the canvas height; graticule rings at 80, 85, 88 deg S (labelled), spokes every 90 deg of longitude labelled 0 / 90 / 180 / 270 deg E, a "90 deg S" pole dot, a north arrow, a scale bar "50 km". Fixed orientation (the view must not rotate on selection; animate a highlight, not the camera). Segmented toggle "South pole | Whole Moon" (Whole Moon = today's sphere with limb and terminator) and on-screen zoom/reset buttons.

### OV-3 [high] Globe markers: identical, unlabelled, tiny, overlapping, no hover, no data
- **Where:** Overview > globe markers; list-to-globe linking.
- **What is wrong:** 27 pale dots of about 8 px (halo 16 px), all the same; no names, no hover tooltip (the cursor stays `auto` over the canvas), nothing encoded. At default zoom 11 of 27 sites have a neighbour within 17 km (dots touch) and 20 of 27 within 35 km (halos overlap); "Leibnitz beta plateau" and "Leibnitz beta plateau, extended boundaries" have identical coordinates, so only 26 dots exist. Closest pairs: Shoemaker / Shoemaker Rim F 6.1 km, Connecting ridge / Shackleton rim 11.2 km. Hit target is about 7-8 px on desktop and about 5 px on a phone. Hovering a list row does nothing to the globe.
- **Evidence:** `overview-crop-globe.png`, `work-overview/globe-markers-zoom.png` (stacked dots, only the selected one has a ring); `viewport/moon-globe.tsx` ln 94 (`radius = selected ? 0.0065 : 0.0045`), ln 98-101 (click only, no pointer-over); my pairwise distances from `data/compare-all-*.json` lat/lon.
- **Why it hurts:** You can only find a site by clicking blindly. The picture cannot answer "where is Shackleton Rim B?" or "which sites are the sunniest?".
- **Fix:** (a) Name flag with a leader line on the selected and the hovered marker (white text on the plate colour) and on the top 3 sites. (b) Two-way hover: row <-> marker pulse. (c) Invisible hit area at least 24 px; merge identical coordinates into one pin with "x2". (d) Encode data: each marker is a small ring whose gold arc = share of time the Sun is visible and a blue tick = share of time Earth is in view for the chosen window (CALC; legend in the corner). (e) 2D magnifier inset for the central 50 km where 8 sites are within 45 km of the pole.

### OV-4 [high] Globe surface: no usable detail where the analysis happens
- **Where:** Overview > globe texture and relief.
- **What is wrong:** The surface is a 4096 x 2048 equirectangular colour map, 2.67 km per pixel; the pole region is a smeared grey disc (see my re-projection of the 15 deg polar cap). No relief ("No relief is added"), no shadows, no named features. The 240 m LOLA DEM that produces every number on the page is never shown on this picture; Shackleton (about 21 km) is about 8 texels wide. At the default zoom the sharp mid-latitude craters in the upper right are irrelevant to the analysis, while the polar cluster sits on featureless dark.
- **Evidence:** `overview-crop-globe.png`; `work-overview/tex-south-polar-15deg.png` (polar cap re-projected from `data/tex/moon-color.jpg`); `viewport/moon-shader.ts` ln 6-9; `data/scene-384.json` (384 x 384 grid, half-extent 125 km, 653 m spacing, heights -5237 to +7018 m) exists but is used only on /terrain.
- **Why it hurts:** "Make the picture more detailed" is the owner's first request. The globe is detailed in the wrong place and blank in the right place.
- **Fix:** Replace the cap inside 6.5 deg colatitude with a hillshaded (normal-mapped) DEM tile blended into the colour map; relief exaggeration toggle "x1 | x3" (labelled, because it is illustrative); optional 1 km contour rings; small-caps labels for the features the site names refer to (Shackleton, Faustini, Haworth, Shoemaker, de Gerlache, Cabeus, Malapert, Amundsen, Nobile, Leibnitz beta); credit line "LOLA 240 m DEM, DERIVED". The current +-125 km grid misses 5 of the 27 sites (Amundsen 1 is 185 km from the pole; also Nobile rim 2, Amundsen rim, Idel'son L crater 1, Malapert crater 1), so this needs a larger tile (+-200 km).

### OV-5 [high] "Terrain" vs "Flat" is never defined, and the result looks like an error
- **Where:** Overview > Sunlight / Earth line of sight tables (columns "Terrain" and "Flat").
- **What is wrong:** "Flat" is undefined on the page and reads as "flat ground". For the demo site terrain is better than flat: "Longest darkness 19.7 d | 137.5 d", "Mean visible Sun disc 68.5 % | 51.9 %". The reason is nowhere: 77.4% of this site's skyline azimuths dip below the flat horizon (mean -0.84 deg, min -3.36 deg), because the site stands 1942 m above the reference sphere. At Amundsen 1 the opposite happens ("3.8 % | 51.2 %", horizon 1.45 to 8.32 deg, height -3631 m). On a smooth Moon the five sites I checked get only 49-52% mean disc and 51-59% time with sunlight; the terrain column is the distance from that baseline (3.8% to 88.3% across the 27 sites). The demo trio shows the range: share of skyline below 0 deg is 100% / 77% / 39% for Peak near Shackleton / Connecting ridge / Malapert massif, and time with sunlight changes by +29 / +16 / -5 points against flat.
- **Evidence:** `overview-crop-side.png`; `features/timeline/summary.tsx` ln 76-86 (headers "Terrain" / "Flat"), ln 164-211; `data/timeline-connecting-ridge-year.json` `horizon.elevation_deg` (negative share 77.4%); live probe of Amundsen 1.
- **Why it hurts:** This is the product's core insight, and a first-time reader will think the bigger terrain number is a bug.
- **Fix:** Column sub-labels "Terrain: real skyline (LOLA 240 m)" and "Flat: smooth Moon, horizon at 0 deg". Replace the two plain numbers by a dumbbell per row: hollow tick = Flat, filled dot = Terrain, joined by a line, with a neutral-ink delta chip ("+16.6 pts", "-117.8 d"). Under the table one generated sentence that flips with the sign: "Terrain helps here: 77% of the compass looks out below the flat horizon because the ridge stands 1.9 km above its surroundings." / "Terrain hurts here: crater walls up to 8.3 deg block the Sun."

### OV-6 [high] Elevation lanes: two thin similar lines, one of them looks like noise
- **Where:** Overview > lanes "Sun elevation vs terrain horizon at its azimuth" and "Earth elevation ...".
- **What is wrong:** Each lane draws two 1-1.2 px lines (gold or blue vs brown). The brown line is the skyline in the Sun's direction; it zigzags 13 times because the Sun's azimuth sweeps 0-360 deg once per lunation (13 wraps in 2027), which looks like glitchy data, and no key names it. What decides lit/dark is the gap between the lines (clearance -2.3 to +5.2 deg here), which the eye must subtract on an 86 px lane (about 16 px per degree). Axis labels sit at the data extremes ("2.0 deg / 0 deg / -3.4 deg", "6.2 deg / 0 deg / -7.5 deg"), not round numbers, and the two lanes have different scales. Gold and brown are both warm; only lightness and weight separate them. The Earth lane's brown line varies only -0.96 to -0.84 deg, wasting the lane.
- **Evidence:** `overview-crop-lanes.png`, `work-overview/lane-sunelev-zoom.png`; `features/timeline/lanes.tsx` ln 58-75 (scale), ln 105-115 (labels at min/max); `features/timeline/timeline-panel.tsx` ln 152-177; `app/globals.css` ln 266-269 (1.2 px / 1 px strokes).
- **Why it hurts:** The central idea (sunlight happens when the Sun is above the skyline) is hidden behind two similar curves.
- **Fix:** Fill the area between the curves: gold tint where Sun >= skyline, brown hatch where Sun < skyline. Label both lines at their right ends ("Sun", "Skyline toward the Sun"). One-line caption: "The skyline line zigzags because the Sun circles the compass once a month." A thin neutral azimuth ribbon under the lane (sawtooth from `sun.azimuth_deg`, N-E-S-W ticks). Round ticks (-4 deg, -2 deg, 0 deg labelled "flat horizon", +2 deg), same degrees-per-pixel for Sun and Earth lanes, lane height 140 px. For Earth show clearance above the skyline only (its skyline is almost flat).

### OV-7 [high] Lanes are small, unannotated, partly below the fold, and 0% is drawn as light
- **Where:** Overview > timeline lanes (all four), especially "Sun disc visible".
- **What is wrong:** Lanes are 86 + 54 + 86 + 54 px tall; at 1440 x 900 only lane 1 and a sliver of lane 2 are above the fold, lanes 3-4 and the At-cursor panel need scrolling. The disc lanes draw 0% as a 2 px gold strip (`y = height - 2 - v*(height - 4)`), so every dark gap has a thin line of "light" on its floor (clear in Amundsen 1, where it looks like a faint but constant Sun). Sub-pixel slivers (a few hours wide at about 10 h per pixel) look like noise. The dark gaps, the sunlit runs and the open-ended last run are never labelled, although the API gives windows with start, end, duration and censored flags. For the demo site: four Sun dark spells of 19.2, 19.7, 19.6 and 19.0 d between mid-March and early July, a final lit run Jul 30 -> year end of 154.5 d (cut by the window edge), 14 Earth passes of 14.5-15.4 d with 12-13 d gaps.
- **Evidence:** `overview-crop-lanes.png`, `work-overview/lane-sundisc-zoom.png`, `work-overview/probe-30d-amundsen-lanes-crop.png`; `features/timeline/lanes.tsx` ln 8-9, ln 27-40, ln 134-138; `features/timeline/timeline-panel.tsx` ln 184-253; `data/timeline-connecting-ridge-year.json` `sun.terrain.visible_windows` (13), `earth.terrain.visible_windows` (14).
- **Why it hurts:** The lanes show shapes, not findings. A non-expert cannot say "how long are the nights, and when?" in 10 seconds, and the table's headline numbers are not located in time.
- **Fix:** Lanes at least 140 px (elevation) and 72 px (fraction). Direct labels on the data: a bracket with "19.7 d dark" on each long gap, an open-ended arrow on the last run ("at least 154.5 d, still lit at year end"), the flat outline captioned "without terrain: 137.5 d dark (Mar 7 - Jul 23)". Draw 0% as an empty lane with a hairline floor (no fill); give slivers a 2 px minimum or draw a per-pixel min/max envelope. Hovering a table row ("Longest darkness") highlights the matching span on the lane. Shrink the intro so two lanes clear the fold at 1440 x 900.

### OV-8 [high] At-cursor disc drawings fail exactly when something needs explaining
- **Where:** Overview > "At cursor" Sun and Earth tiles.
- **What is wrong:** Two 150 px tiles (3 x 3 deg Sun, 8 x 8 deg Earth) are centred on the body, so the skyline is out of frame whenever the body is more than 1.5 deg (Sun) or 4 deg (Earth) from it. 2027-01-01: the Earth tile is an all-brown square with a dashed ring (Earth is 5.85 deg below its skyline). 2027-02-11 23:00: the Sun tile is a black square with an unlabelled dotted line and no ground at all, while the numbers say "Azimuth / elevation 250.10 deg / -0.21 deg" and "Visible disc (terrain) 100.0 % flat: 6.6 %". At Amundsen 1 both tiles are all brown. The dotted 0 deg line and the brown skyline have no labels; the two tiles use different scales while the caption says "to scale"; each tile occupies about 150 of 540 px, leaving 60% of each half empty.
- **Evidence:** `overview-crop-atCursor.png`; `work-overview/probe-cursor-115.png` (Feb 11); `work-overview/probe-site-amundsen1.png`; `features/timeline/disk-view.tsx` ln 57, 60; `features/timeline/timeline-panel.tsx` ln 287, 300 (`halfSpanDeg` 1.5 / 4), ln 306-309; `app/globals.css` ln 284-285.
- **Why it hurts:** A negative elevation next to "100% visible" looks like a bug; an empty brown square says nothing about how close the body is to rising.
- **Fix:** One full-width "Sky from the site" strip (about 1120 x 170 px). Its vertical window always contains the skyline and the body; when the body is outside it, draw an arrow and text ("Earth is 5.9 deg below the skyline, rises 2027-01-09 21:00 UTC"). Label the dashed line "flat horizon 0 deg" and the brown edge "terrain skyline". Hatch the hidden part of the disc and print "73% visible" on it. Same scale for both discs (or a "1 deg" scale bar under each). Add readouts "Clearance +0.81 deg" (elevation minus skyline) and "Next sunset / Earth-rise" from the windows; compass word next to azimuth ("NE").

### OV-9 [medium] Summary tables: twelve numbers at equal weight, no scale, no picture
- **Where:** Overview > Sunlight and Earth line of sight tables.
- **What is wrong:** All text, equal weight, no bars. "Mean visible Sun disc 68.5 %" and "Time with direct sunlight 73.5 %" read as near-duplicates; the API's third number (fully visible time 62.6%, so partly visible 10.9%, dark 26.5%) is not shown. "Longest darkness", the most mission-relevant row, is third. Counts are missing (13 sunlit periods, 4 dark spells of about 19 d). Nothing places the site among the 27 (sunlit % ranges 3.8 to 88.3, Earth 0 to 68.8, longest dark 5.7 to 235.7 d). The terrain-versus-flat caption "Run lengths are +- 1.0 h; <= and >= mark bounds." is statistics jargon.
- **Evidence:** `overview-crop-side.png`; `features/timeline/summary.tsx` ln 90-93, ln 124-129; `data/timeline-connecting-ridge-year.json` `sun.terrain.fully_visible_time_fraction` 0.6257, `visible_time_fraction` 0.7353, `mean_visible_disk_fraction` 0.6847; `data/compare-all-*.json`.
- **Why it hurts:** A number without a scale carries no meaning ("is 73.5% good?"), and two similar percentages invite confusion.
- **Fix:** A generated headline sentence at the top ("Connecting ridge: Sun visible 73.5% of 2027, Earth 54.2%. Longest dark spell 19.7 d (Apr 15 - May 4).") Per body a 100% stacked bar: fully lit | partly lit (hatched) | dark, Terrain bar with the Flat bar under it. A rank strip per row: the 27 sites as faint ticks on a 0-100% line, this site highlighted, "3rd of 27". Replace the caption by "At least 154.5 d: still lit when the window ends". Keep exact values as clickable evidence numbers.

### OV-10 [medium] Site list: 27 text rows, no data, no sorting, uneven metadata
- **Where:** Overview > sidebar "Candidate sites".
- **What is wrong:** 27 rows of 2-4 lines in an independent scroll pane (about 2,400 px tall; 10 rows visible at 900 px), ordered "demo trio, then A-Z", with no search, sort or grouping and no data in the rows. 14 rows carry "Artemis III region (2022): ..." and 13 do not, with no explanation; "demo" and "27 cited" are unexplained; two rows share identical coordinates. Each first click costs about 2 s of computing. Meanwhile the data for all 27 already exists (sunlit % 3.8-88.3; four sites above 70%, fifteen below 35%; two sites never see Earth in 2027).
- **Evidence:** `overview-desktop-full.png` (sidebar), `overview-mobile-fold.png` (collapsed picker); `features/sites/site-list.tsx` ln 34-37, 61-89 (row), ln 77 (demo tag), ln 82-84; `data/compare-all-*.json`.
- **Why it hurts:** The list is the reliable way to choose a site (markers are 8 px), but it forces 27 blind clicks to learn which sites are sunny.
- **Fix:** Row = name + chips / coordinates / two micro-bars (gold = % time lit, blue = % time Earth in view) with right-aligned values and a rank. Header controls: search field, "Sort: Sunlit % | Earth % | Longest dark | Distance from pole | Name". Group headers by area (Shackleton ring, Shoemaker, Nobile, de Gerlache, Leibnitz beta, Malapert, Amundsen). Caption: "27 DEM tiles cited in Barker et al. 2021 (PGDA product 78)". Merge identical-coordinate rows ("2 entries"). Hover a row = pulse its marker. Show "-" until the numbers arrive.

### OV-11 [medium] Intro and onboarding: jargon, inert examples, no visual key
- **Where:** Overview > intro block; phone first screen.
- **What is wrong:** "LUNARSEYE answers with SPICE geometry and the LOLA terrain ... click any CALC DERIVED ASSUMED tag." Three acronyms are not expanded and only 3 of the 6 tag kinds appear. The sample chips in the sentence are inert `<span>`s (cursor `default`), so clicking the thing the sentence tells you to click does nothing. The three steps are dim 12-13 px text. Colour roles (gold, blue, brown) and the words azimuth, elevation, horizon, disc, flat are never defined. The primary button "Compare the demo trio" assumes you know what the trio is. On a phone the intro plus site picker take the first 500 px of an 844 px screen, so the globe starts at the fold.
- **Evidence:** `overview-desktop-fold.png`, `overview-mobile-fold.png`; `features/overview/overview.tsx` ln 35-63 (spans at ln 42-44); `app/globals.css` ln 392-395; probe: `.intro .ev-calculation` is a SPAN with cursor default; phone measurement: intro 265 px tall, globe top at y = 500 px.
- **Why it hurts:** In the first 10 seconds a newcomer cannot tell what the page shows, what the colours mean or why terrain matters.
- **Fix:** Replace the paragraph with a collapsible three-card "How to read this" row: (1) a schematic ridge cross-section labelled "schematic, not to scale": dashed flat horizon 0 deg, brown terrain skyline, gold Sun, caption "The Sun is visible when it is above the skyline"; (2) colour key chips (gold = Sun, blue = Earth, brown = terrain); (3) evidence legend with all six tags and one line each (OBS observation, DERIVED processed data, MODEL ephemeris/model output, CALC LUNARSEYE computation, ASSUMED, PLACEHOLDER) plus "N/C = not computed". Expand acronyms on first use. Rename the button to "Compare Connecting ridge, Malapert massif, Peak near Shackleton". Make the sample chips real buttons or remove "click".

### OV-12 [medium] Time controls and navigation: unlabelled, fixed window, no jumps
- **Where:** Overview > control row and lane cursor.
- **What is wrong:** "1 h/s  6 h/s  1 d/s  5 d/s" is not labelled as simulated time per real second. "Year 2027 / 90 days / 30 days" hide that the short windows are the first 90 and 30 days of 2027 (`START_2027` is fixed), so June at day resolution is unreachable. No step buttons, no "next sunrise / Earth-rise". The epoch text shows the scrub time ("2027-02-11 23:24 UTC") while the readout says "At 2027-02-11 23:00 UTC" (nearest sample). The cursor has no date flag, and hovering the lanes does nothing (only click-drag scrubs).
- **Evidence:** `features/time/controls.tsx` ln 64-89; `shared/state/time.ts` ln 22-27; `features/time/windows.ts` ln 12-24; `features/timeline/timeline-panel.tsx` ln 232-234, 261; probe at 2027-02-11 (control 23:24 vs readout 23:00).
- **Why it hurts:** Navigation is how users find the interesting moments; today they have to guess where to scrub.
- **Fix:** Group labels "Speed (simulated time per real second)" and "Window"; chip sublabels "Jan 1 - Dec 31", "Jan 1 - Mar 31", "Jan 1 - Jan 30" and a start-date field (the client already sends start/end to the API). "-1 d / +1 d" buttons; "< Sunset / Sunrise >" and "< Earth-set / Earth-rise >" jump buttons built from the window lists. A floating date flag on the cursor ("Feb 11 23:00") and a hover ghost-cursor with a two-line tooltip ("Sun 100% - Earth 100%"). Show the sample time, not the raw scrub time.

### OV-13 [medium] Earth lanes hide the interesting structure (why is Earth out of view?)
- **Where:** Overview > "Earth elevation" and "Earth disc visible" lanes; At-cursor "Line of sight".
- **What is wrong:** The API classifies every hour as clear / below the geometric horizon / blocked by terrain (demo site: 4747 / 4014 / 0 h) but this appears only as one word at the cursor. The fact that makes the Earth lane trivial to read is not stated: Earth always sits in the same 15 deg patch of sky (azimuth 129.8-145.1 deg, south-east) and bobs between -7.5 and +6.2 deg elevation, 14 passes in 2027. Outages are not marked ("Longest Earth outage 12.7 d").
- **Evidence:** `overview-crop-lanes.png` (Earth lanes), `features/timeline/timeline-panel.tsx` ln 96-101; `data/timeline-connecting-ridge-year.json` `earth.line_of_sight`, `earth.azimuth_deg`.
- **Why it hurts:** For communications-minded users the first question is "blocked by the Moon's bulk or by a ridge?", and the lane cannot answer.
- **Fix:** One Earth block: a thin three-state ribbon (solid Earth-blue = clear, brown hatch = blocked by terrain, grey outline only = below the geometric horizon, no new hue), the elevation lane drawn as clearance above the skyline, and a generated caption "Earth stays in the south-east (az 130-145 deg); 14 passes of 14.5-15.4 d in 2027; longest outage 12.7 d". Label outages on the ribbon.

### OV-14 [medium] "Terrain horizon" block is jargon with no picture
- **Where:** Overview > summary, "Terrain horizon CALC" block.
- **What is wrong:** "Horizon elevation, min ... max -3.36 deg ... 1.29 deg", row note "1440 azimuths, 200 km; 0 truncated", "Surface height at site 1942 m / above the 1737.4 km sphere; eye 2 m above it". Azimuth, truncated and sphere are undefined; a min..max range hides the shape of the skyline; 1942 m has no context (the 27 sites range from -3631 to 6401 m).
- **Evidence:** `overview-crop-side.png`; `features/timeline/summary.tsx` ln 164-211; `data/timeline-connecting-ridge-year.json` `horizon` (1440 samples at 0.25 deg).
- **Why it hurts:** This block is where terrain is explained, and it is a table of numbers.
- **Fix:** A 360 deg skyline strip (about 360 x 70 px): brown area from `horizon.elevation_deg`, dashed 0 deg line, portions below 0 deg shaded, N/E/S/W ticks, the Earth sector (az 130-145 deg) bracketed in blue and "Sun passes every direction" in gold. Plain-language rows: "Highest ground: 1.29 deg to the NNE (az 17 deg)", "Lowest: -3.36 deg to the NW (az 305 deg)", "Site height: 1942 m, 6th highest of 27 rows". Move "1440 azimuths, 200 km, eye 2 m" into the evidence drawer.

### OV-15 [medium] Phone: globe is a scroll trap, markers untappable, lane labels detached
- **Where:** Overview on 390 px.
- **What is wrong:** (a) The full-width 420 px globe sets `touch-action: none`; I measured a vertical touch drag that starts on the globe leaves the page at scrollY 0 while the same drag on the intro scrolls it (0 -> 285 px). Half of the first two screens traps scrolling and there is no side gutter. (b) Markers are about 5 px, untappable. (c) The four lane labels become a 4-line legend above the plots with axes reduced to text ranges ("-3.4 deg ... 2.0 deg"); the plot-to-label mapping is by order only. (d) The 150 px disc tiles are left-aligned with the right 60% empty, and values stack below, so At-cursor is about 800 px tall. (e) The timeline is about 1,720 px down. (f) Month ticks crowd at 12 px spacing.
- **Evidence:** `overview-mobile-fold.png`, `overview-mobile-full.png`; `app/globals.css` ln 429-431 (globe 420 px), ln 458-466 (lane legend, readout stacking); probe (touch events via CDP, canvas wrapper `touch-action: none`).
- **Why it hurts:** The hero picture blocks the page on a phone and cannot be used to pick a site.
- **Fix:** Globe or pole map at most 300 px tall with 16 px side gutters and `touch-action: pan-y` (rotate only with two fingers or an explicit "Rotate" toggle); on phones default to the 2D pole map with 28 px tap pins, falling back to the picker. Put each lane label inside its plot (top-left, 12 px) with a 100 px lane. At-cursor tiles as a 2-up grid (Sun | Earth, about 165 px each) with readouts under them. Month ticks every second month. A sticky Play/time bar.

### OV-16 [medium] Evidence drawer reads as an expert document
- **Where:** Overview > any evidence chip or underlined number.
- **What is wrong:** The first screen carries about ten outlined chips (DERIVED x4, CALC x4, MODEL, ASSUMED sample) and every number is a dotted-underline button. The drawer for "Mean visible Sun disc" opens with a technical statement, a "Method" paragraph ("chord integration in the tangent plane at the disk centre (128 chords) ...") and six sources, the first of which is a leap-seconds kernel. There is no plain-language "what this number means", no worked reading, and the chips never say what the kinds mean (only a hover title).
- **Evidence:** `work-overview/probe-evidence.png`; `shared/ui/evidence.tsx` ln 11-18, 91-193; `overview-desktop-fold.png`.
- **Why it hurts:** The honesty feature is also aimed at students and journalists, but the reading path is expert-only.
- **Fix:** First block in the drawer "In plain words": 1-2 sentences plus an example ("68.5% = on average, 68.5% of the Sun's disc stood above the skyline at each hour of 2027"); limits pulled up under it; sources collapsed behind "6 sources". A page-header popover with the six-tag legend. Keep one chip per block (already the rule), and drop the repeated DERIVED on credit lines.

### OV-17 [low] Legibility and accessibility of the charts
- **Where:** Overview > lanes, tick labels, globe.
- **What is wrong:** Lane lines are 1-1.2 px and the Sun/skyline pair differ mostly by lightness; tick labels are 11 px mono; the lane SVGs have no text alternative (axes are `aria-hidden`; only the slider has `aria-valuetext`); the globe canvas has no description; the dotted underline is the only cue that a number is clickable.
- **Evidence:** `app/globals.css` ln 255, 266-269; `features/timeline/lanes.tsx` ln 108; `features/timeline/timeline-panel.tsx` ln 214-225.
- **Why it hurts:** Low-vision and colour-blind users lose the Sun/skyline distinction; screen-reader users get no finding.
- **Fix:** 2 px data lines; direct labels so colour is never the only cue; a "Show as table" toggle listing the sunlit windows (start, end, duration) from the API; a `figure` + `figcaption` with the one-sentence finding as the lane's text alternative; tick labels at 12 px.

### OV-18 [low] HUD takes prime canvas space and speaks in coordinates
- **Where:** Overview > globe HUD (top-left).
- **What is wrong:** The HUD is about 361 x 108 px (9% of the canvas) on the most visible corner; it repeats the site name and coordinates already in the summary heading; "Sun sub-solar point 1.01 deg S . 263.12 deg E" is expert jargon; the only how-to-use sentence ("Drag to rotate, scroll to zoom, click a marker to pick a site.") is inside the collapsed note.
- **Evidence:** `overview-crop-globe.png`; `features/overview/overview.tsx` ln 134-179; `app/globals.css` ln 190-194.
- **Fix:** Reduce to a one-line key; move credit and chips to a small bottom-right caption; show a gold Sun glyph at the sub-solar point with a tooltip "Sun is overhead here (1.0 deg S, 263.1 deg E)"; show drag / scroll / click icons on first visit.

### OV-19 [low] Loading state collapses the layout
- **Where:** Overview > summary column and lanes while a new site computes.
- **What is wrong:** Switching site replaces the 549 px summary column with one line ("Computing Shackleton Rim B...") and swaps the lanes for a 296 px dashed placeholder; previous values vanish. The explanation uses jargon ("horizon mask from the 240 m DEM").
- **Evidence:** live probe; `features/timeline/timeline-panel.tsx` ln 256-259; `features/overview/overview.tsx` ln 186-190.
- **Fix:** Keep the previous site's numbers dimmed under a thin progress bar until the new ones arrive; skeleton rows with the final row heights; copy: "Working out sunlight and horizon for this site from the 240 m terrain model (about 2 s the first time)".

---

## 5. Missing detail (real data not yet drawn)

| What | Why it helps | Data available |
|---|---|---|
| Per-site headline numbers for all 27 sites on the list and as marker encodings (sunlit %, Earth %, longest dark/lit) | Find the sunny, comms-friendly sites in 5 s; shows the spread and the four-site top group | `data/compare-all-{0,1,2}.json` rows (`sun_illuminated_fraction`, `earth_visible_fraction`, `sun_longest_hidden_s`, `sun_longest_visible_s`, `earth_longest_outage_s`), 3 `/compare` calls of at most 10 sites; no null cells; lower-bound flags in `limitations` |
| Dated sunlit windows and Earth passes labelled on the lanes | Turns shapes into findings ("19.7 d dark, Apr 15 - May 4") | `timeline-*.json` `sun.terrain.visible_windows` (13 for the demo site), `earth.terrain.visible_windows` (14), plus `astronomical` for flat; start, end, duration, censored flags |
| Fully lit vs partly lit vs dark split | Explains why disc 68.5% differs from time lit 73.5%; shows penumbra time (10.9%) | `sun.terrain.fully_visible_time_fraction` 0.6257, `visible_time_fraction`, `mean_visible_disk_fraction`; per hour `terrain_visible_fraction` (2319 h zero, 5486 h one, 956 h partial) |
| Earth line-of-sight categories over time | Separates "the Moon's bulk blocks Earth" from "a ridge blocks Earth" | `earth.line_of_sight[8761]` (clear / below_geometric_horizon / terrain_obstructed; 4747 / 4014 / 0 h at the demo site) |
| Skyline panorama with Sun and Earth azimuth ranges | Shows which compass directions are blocked; explains Terrain vs Flat; Earth sits at az 129.8-145.1 deg | `horizon.azimuth_deg` / `horizon.elevation_deg` (1440 samples), `sun.azimuth_deg`, `earth.azimuth_deg` |
| Clearance (elevation minus skyline at that azimuth) as a drawn series | It is the quantity that decides visibility (-2.3 to +5.2 deg here) | `elevation_deg` minus `terrain_horizon_elevation_deg`, both per hour in the timeline |
| Countdowns: next sunset/sunrise, Earth-set/rise at the cursor | Plain-language "how long until" | window start/end in `visible_windows` |
| Slope, roughness, footprint hazard of the selected site | A landing number next to the Sun/Earth numbers (demo site: 5.45 deg slope over 40 m, p95 7.3 deg, 0.45 m rms roughness) | `/terrain/<site>` (`terrain-connecting-ridge.json`: `slope_at_site`, `footprint.slope_p95_deg`, `roughness_rms_m`), also compare rows |
| Local relief picture around each site (hillshade tile) | Shows what blocks the Sun and Earth; gives the globe real detail | LDEM_75S_240M (already used server-side for horizons), `scene-384.json` (+-125 km, 653 m); needs a new tile endpoint reaching +-200 km; site tiles listed in `site.catalog.tile_url` |
| Sub-Earth point and Earth-facing hemisphere edge on the globe | Explains why two sites never see Earth in 2027 (Connecting ridge extension, Shackleton rim: 0% in view, outage at least 365 d) | Needs new data: SPICE sub-Earth lat/lon series, like the existing `subsolar_latitude_deg` / `subsolar_longitude_deg` in `sun-year.json` |
| Lit / partly / dark state of all 27 sites at the cursor time | Status rings on every marker: "which sites are in sunlight right now?" | Needs new compact endpoint, or 27 timeline calls (about 1.2 MB each for a year, 150 KB for 30 days), or client-side from 27 horizon masks (1440 floats each) plus `sun-year.json` direction series with the existing client Sun maths |
| Lunation markers (new/full Moon, sunrise sweep) on the lanes | Explains the 13 repeats in the Sun lane (29.5 d rhythm) | Derivable from `sun-year.json` `subsolar_longitude_deg`; label DERIVED with the rule stated |
| Second-site overlay (ghost lane) | Compare two sites' timelines directly | timelines exist for the demo trio; any site via `/timeline` |
| Provenance chip for the selected calculation | Reproducibility | `computed_at_utc`, `compute_s`, `software` in the timeline response |

---

## 6. 2D ideas

1. **2D pole map mode** (default on phones, selectable on desktop): polar stereographic centred on the south pole, the projection NASA PGDA uses for its polar illumination and Earth-visibility products ([PGDA product 69](https://pgda.gsfc.nasa.gov/products/69)). Graticule, scale bar, hillshade, status-ring pins with name flags, magnifier inset on the central 50 km. An optional background of the 18.6-year average illumination or Earth-visibility raster from that product ([Mazarico et al. 2011](https://ntrs.nasa.gov/citations/20120010094)) must be labelled DERIVED with its own period so it is never mixed with the 2027 numbers.
2. **Site list as a ranked micro-bar chart** (gold sunlit %, blue Earth %, sort, search, grouping, rank).
3. **Sun-vs-Earth scatter of all 27 sites** (x = % time sunlit, y = % time Earth in view, selected site highlighted, the two zero-Earth sites labelled): the four-site top-right cluster (Peak near Shackleton, de Gerlache-Kocher massif, Connecting ridge, de Gerlache rim Site11) is visible at a glance. Hover links to list and map.
4. **Annotated lanes**: clearance fill, labelled dark gaps and passes, open-ended-run arrow, flat-horizon outline captioned, azimuth ribbon, 3-state Earth ribbon, cursor date flag, table-row-to-lane highlighting.
5. **"Sky from the site" strip** replacing the two tiles: 360 deg skyline silhouette with a magnifier lens per body at true angular size, hatched hidden part, "next event" countdown, clearance readout.
6. **Dumbbell and stacked bars in the summary**: fully / partly / dark bars for Terrain over Flat; hollow-tick Flat vs filled-dot Terrain per row; delta chips; rank-among-27 strip; one generated headline sentence.
7. **Skyline mini-panorama in the Terrain horizon block** with the Earth sector and below-flat shading.
8. **Small multiples**: Sun-disc lane for up to three sites on one time axis (the demo trio already has timelines).
9. **Lunation raster** as a tab beside the lanes: 13 rows (one per lunation) by 29.5 days, gold intensity = Sun disc visible, a second blue raster for Earth; reveals the repeating dark sectors and their seasonal drift.
10. **How-to-read row**: ridge cross-section schematic (labelled "schematic"), colour key, six-tag evidence legend.
11. **Layout**: compact intro (one line plus "How to read"), globe/map about 470 px tall, summary beside it, annotated lanes directly below so two lanes clear a 900 px fold; sticky time bar.

Sketch (desktop 1440 x 900):
```
[topbar 44]
[sidebar 288: search/sort, ranked micro-bar rows] [one-line question + "How to read this v"          ]
                                                  [pole map/globe 640x470 ........][summary 500: headline,
                                                  [ rings, labels, status rings   ][ stacked bars, dumbbells,
                                                  [ [South pole|Whole Moon] [2D|3D][ rank strips, skyline  ]
                                                  [Play  Speed  Window  date   -1d +1d  < sunrise >        ]
                                                  [Lane 1 Sun elevation + clearance fill (110)             ]
-------------------------------------------------- fold at 900 ---------------------------------------------
                                                  [Lane 2 Sun disc visible (64) | Lane 3/4 Earth block      ]
                                                  [At cursor: sky strip + clearance + next events          ]
```

## 7. 3D ideas (and where 3D does not help)

1. **Pole-centred 3D globe, upgraded**: starts looking straight down at the pole, graticule and name-flag pins, fly-to animation to the selected site (rotating the camera is fine in 3D as long as it is animated and the pole stays recognisable), DEM-hillshaded polar cap with a labelled relief-exaggeration toggle, optional terrain-aware shadows ray-marched on the 653 m scene grid for the cursor time (captioned MODEL, "approximate: coarser than the 240 m horizon behind the numbers"). Needs a larger tile (+-200 km).
2. **Sun and Earth rays on the selected pin**: a gold ray and a blue ray along the computed azimuths at the cursor time (`sun.azimuth_deg[i]`, `earth.azimuth_deg[i]`), so the lanes and the globe talk to each other.
3. **First-person "View from the site" (3D)**: camera at the site at 2 m eye height (the API's assumption), the 360 deg skyline extruded from the 1440-sample horizon mask as a ring, Sun (0.54 deg) and Earth (1.9 deg) discs at computed azimuth/elevation and true size, moving as the timeline is scrubbed. This is the most direct way for a non-expert to see "terrain horizon". Use the mask only (no invented terrain); the 653 m scene grid is too coarse for the near field, so a near-field mesh would need the 20 m PGDA tile.
4. **Sky dome (inside-out hemisphere)**: the Sun's path over a lunation as a gold trail circling the compass, Earth's small bobbing patch as a blue trail, skyline in brown; orbit from outside like a planetarium. Experts get the azimuth/elevation relation; newcomers get "the Sun circles once a month, the Earth barely moves".
5. **Billboard pins with arcs** for the 3D globe (gold arc = % lit, blue tick = % Earth) so the 2D encoding carries over.
6. **Optional polar heat-cap** from the PGDA average-illumination raster, labelled DERIVED with its 18.6-year period.

**3D would not help** for the four lanes (occlusion and perspective distort time series), the summary tables and dumbbells, the site list, the evidence drawer, or the scatter plot. Keep those 2D.

## 8. Guardrails for the redesign

- Colour is data: Sun gold, Earth blue, terrain brown (also "blocked by terrain"), ok green only for "clear / within threshold", caution orange only for assumed/placeholder/lower bound, model purple only for MODEL. No new hues; use hatch, outline and text for new states (hidden disc, below-flat, lower bound).
- Dark theme tokens and Plex Sans/Mono stay. Anything operable keeps a boundary of at least 3:1 (including the 24-28 px pins).
- No invented numbers. Every plain-language sentence must be generated from API fields (not hand-written per site). Anything illustrative is labelled: "schematic, not to scale", "relief x3", "approximate shadows (653 m grid)", "vertical scale stretched". A new picture carries its evidence chip (CALC for LUNARSEYE computations, DERIVED for DEM products, MODEL for ephemerides).
- Keep terrain-vs-flat, "geometric line of sight only", "not selected landing points", and the "not interpolated" statements wherever the new pictures appear.
- Rankings among the 27 sites are descriptive (rank of a measure), not recommendations; recommendations stay on /compare.

## 9. Real numbers to use in mock-ups

Demo site "Connecting ridge" (89.463 deg S, 222.510 deg E), Year 2027, 8761 hourly samples, eye 2 m:

- Sun, terrain / flat: mean disc 68.5% / 51.9%; any sunlight 73.5% / 57.3%; fully lit 62.6% / 46.8% (partly 10.9% / 10.5%); longest dark 19.7 d / 137.5 d; longest lit at least 154.5 d / at least 139.8 d.
- Sun sunlit windows (terrain): 13; 2027-01-01 -> 01-31 (30.5 d, cut by the window start), 02-03 -> 02-26 (23.1 d), 02-26 -> 02-27 (1.1 d), 03-06 -> 03-17 (10.9 d), 04-05 -> 04-12 (7.6 d), 04-13 -> 04-15 (1.9 d), 05-04 -> 05-12 (7.1 d), 05-12 -> 05-14 (1.7 d), 06-03 -> 06-10 (7.7 d), 06-11 -> 06-13 (2.1 d), 07-02 -> 07-13 (11.4 d), 07-17 -> 07-26 (8.7 d), 07-30 -> 2028-01-01 (154.5 d, cut by the window end). Dark spells of about 19 d: 03-17 -> 04-05 (19.2 d), 04-15 -> 05-04 (19.7 d), 05-14 -> 06-03 (19.6 d), 06-13 -> 07-02 (19.0 d).
- Flat horizon says dark 2027-03-07 -> 07-23 (137.5 d).
- Earth, terrain: mean disc 49.7%, in view 54.2%, longest pass 15.4 d, longest outage 12.7 d, 14 passes of 14.5-15.4 d (the last cut by the year end); azimuth always 129.8-145.1 deg; elevation -7.5 to +6.2 deg; line of sight clear 4747 h, below horizon 4014 h, blocked by terrain 0 h.
- Skyline: 1440 azimuths, min -3.36 deg (az 305.5), max +1.29 deg (az 17.25), mean -0.84 deg, 77.4% of azimuths below 0 deg; surface height 1942 m; Sun azimuth wraps 13 times in 2027; Sun elevation -2.06 to +2.05 deg; clearance -2.3 to +5.2 deg.
- Moments for the At-cursor drawings: 2027-01-01 00:00 (Sun az/el 40.61 / 1.42 deg, skyline 0.61 deg, 100% visible; Earth 144.64 / -6.69 deg, skyline -0.84 deg, 0%); 2027-02-11 23:00 (Sun 250.10 / -0.21 deg, skyline -2.23 deg, 100% visible vs 6.6% flat; Earth 130.79 / +5.47 deg, 100%, clear).

All 27 sites, 2027, terrain horizon (values from `data/compare-all-{0,1,2}.json`; "at least" marks a run cut by the window edge):

| Site | Lat | Lon E | Sun lit % | Sun disc % | Longest dark d | Longest lit d | Earth in view % | Longest Earth outage d | Height m | Horizon min..max deg |
|---|---|---|---|---|---|---|---|---|---|---|
| Peak near Shackleton | -88.811 | 123.690 | 88.3 | 84.1 | 5.7 | >= 130.2 | 60.6 | 11.2 | 1639 | -3.14 .. 0.01 |
| de Gerlache-Kocher massif | -85.830 | 243.678 | 82.9 | 79.9 | 8.8 | 28.4 | 60.3 | 11.0 | 2697 | -4.55 .. 3.06 |
| Connecting ridge | -89.463 | 222.510 | 73.5 | 68.5 | 19.7 | >= 154.5 | 54.2 | 12.7 | 1942 | -3.36 .. 1.29 |
| de Gerlache rim (Site11) | -88.683 | 292.068 | 70.3 | 64.5 | 16.5 | 116.3 | 59.8 | 11.2 | 1791 | -2.89 .. 2.42 |
| Malapert massif | -85.995 | 359.764 | 46.4 | 41.4 | 27.5 | 12.0 | 50.7 | 13.6 | 4786 | -4.83 .. 4.60 |
| Nobile rim 2 | -83.954 | 58.822 | 40.6 | 39.8 | 18.5 | 13.6 | 68.8 | 8.8 | 1010 | -0.59 .. 7.88 |
| Shackleton Rim B | -89.524 | 56.310 | 40.5 | 35.8 | 20.4 | 16.8 | 52.4 | 13.3 | -32 | -1.40 .. 14.15 |
| Leibnitz beta plateau, extended boundaries | -85.427 | 31.743 | 40.0 | 34.2 | 27.5 | 22.0 | 46.5 | 14.7 | 6401 | -4.85 .. 6.80 |
| Leibnitz beta plateau | -85.427 | 31.743 | 40.0 | 34.2 | 27.5 | 22.0 | 46.5 | 14.7 | 6401 | -4.85 .. 6.80 |
| Amundsen rim | -84.229 | 69.444 | 40.0 | 38.6 | 19.0 | 14.0 | 57.8 | 11.7 | 405 | -0.62 .. 5.83 |
| Connecting ridge extension | -89.032 | 258.001 | 38.3 | 36.0 | 21.2 | 11.3 | 0.0 | >= 365.0 | 1177 | -3.58 .. 10.58 |
| de Gerlache rim (SL2) | -88.230 | 295.372 | 37.2 | 36.2 | 20.9 | 13.6 | 53.9 | 12.9 | -88 | -2.73 .. 15.27 |
| Shoemaker | -87.183 | 62.835 | 34.9 | 33.2 | 22.6 | 13.5 | 42.2 | 15.7 | 544 | -0.72 .. 4.34 |
| Shoemaker Rim D | -88.632 | 74.624 | 34.1 | 29.7 | 115.7 | 14.5 | 50.7 | 13.6 | -448 | -0.69 .. 3.26 |
| Faustini Rim A | -87.890 | 90.000 | 32.0 | 28.1 | 27.6 | 17.7 | 48.5 | 14.1 | 44 | -1.59 .. 5.41 |
| Nobile rim 1 | -85.438 | 37.367 | 30.7 | 29.9 | 21.4 | 9.3 | 37.4 | 17.0 | 5942 | -5.26 .. 11.94 |
| Shoemaker Rim F | -87.342 | 60.255 | 29.8 | 23.3 | 58.2 | 10.5 | 44.3 | 15.1 | 475 | -2.03 .. 4.78 |
| Idel'son L crater 1 | -84.540 | 126.904 | 26.9 | 24.2 | 29.0 | 14.0 | 22.5 | 21.2 | -3097 | -0.32 .. 5.82 |
| Cabeus exterior wall 1 | -86.924 | 288.435 | 23.9 | 20.5 | 29.2 | 11.1 | 35.1 | 17.5 | -2230 | 0.61 .. 4.73 |
| Shoemaker Rim C | -88.965 | 37.235 | 23.8 | 20.1 | 58.8 | 11.2 | 37.7 | 17.0 | -459 | -0.72 .. 3.91 |
| Shoemaker Rim A | -88.079 | 11.889 | 23.2 | 19.5 | 29.4 | 8.7 | 44.3 | 15.3 | -620 | -0.42 .. 5.04 |
| Shoemaker Rim B | -88.383 | 16.587 | 19.9 | 16.9 | 29.0 | 12.0 | 50.5 | 13.8 | -406 | -0.42 .. 6.01 |
| Shoemaker Rim E | -87.946 | 71.274 | 17.7 | 14.0 | 146.2 | 13.9 | 47.4 | 14.5 | -859 | -0.95 .. 8.21 |
| Haworth | -86.764 | 337.223 | 16.2 | 12.9 | 29.2 | 9.0 | 42.0 | 15.8 | 1626 | 0.10 .. 5.92 |
| Shackleton rim | -89.767 | 188.130 | 11.4 | 9.2 | 204.1 | 8.8 | 0.0 | >= 365.0 | 771 | 0.06 .. 31.75 |
| Malapert crater 1 | -84.803 | 8.387 | 9.7 | 8.5 | 28.8 | 5.5 | 51.1 | 13.5 | -2261 | 2.34 .. 13.00 |
| Amundsen 1 | -83.905 | 89.535 | 3.8 | 1.8 | 235.7 | 3.6 | 34.8 | 17.6 | -3631 | 1.45 .. 8.32 |

Geometry facts for the map: 8 sites within 1.5 deg (45 km) of the pole, 15 within 3 deg, all 27 within 6.1 deg (185 km); closest pairs Shoemaker / Shoemaker Rim F 6.1 km, Shoemaker Rim A / B 10.2 km, Connecting ridge / Shackleton rim 11.2 km, the two Leibnitz rows 0 km. Amundsen 1 (hardest case) at 1.8% mean disc: Terrain 3.8% lit vs Flat 51.2%, horizon 1.45-8.32 deg, height -3631 m, longest dark 235.7 d.

## 10. How I checked

- Viewed all nine listed screenshots plus my own zoom crops (globe markers, Sun-disc lane, Sun-elevation lane, polar cap of the colour texture).
- Read the Overview source files listed in the brief and `windows.ts`, `shared/state/time.ts`, `shared/lib/format.ts`, `tokens.css`.
- Live read-only probes (Playwright; nothing submitted): hover over markers (cursor `auto`, no tooltip), intro chips are `<span>`, HUD note expanded, evidence drawer for "Mean visible Sun disc", other sites (Shackleton Rim B, Amundsen 1), 30 and 90 day windows, scrubbing to four dates, loading state, phone measurements (intro 265 px, globe top y = 500, buttons 44 px, lanes), touch-drag scroll test on phone (globe swallows the swipe), console and network check.
- Data checks on the real JSON (windows, partial visibility, line of sight, horizon statistics, azimuth wraps, pairwise site distances, texture resolution).
- Web check: NASA PGDA ["Lunar Polar Illumination" (product 69)](https://pgda.gsfc.nasa.gov/products/69) offers polar-stereographic maps of average illumination, permanent shadow, average Earth visibility and sky visibility at 240, 120 and 60 m per pixel; [Mazarico et al. 2011, Icarus 211](https://ntrs.nasa.gov/citations/20120010094) computed illumination from 240 m LOLA polar maps at one-hour steps over the 18.6-year nutation cycle; the site catalogue is [PGDA product 78](https://pgda.gsfc.nasa.gov/products/78).
