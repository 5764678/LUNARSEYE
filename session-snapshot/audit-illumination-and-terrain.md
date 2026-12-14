# LUNARSEYE audit: Illumination & Earth and Terrain (live site, 2026-12-13)

Slice: two pages, desktop and phone.
- /illumination : sky chart (azimuth x elevation, terrain skyline, Sun and Earth tracks), legend, two terrain-vs-flat tables, two window lists.
- /terrain : 3D south-pole terrain scene with site pins and relief toggle, terrain analysis table, thresholds form.

How this was audited
- Viewed all 10 assigned screenshots in /tmp/claude-0/s/394161030896/scratchpad/before/ (desktop and phone, fold and full, plus the two crops).
- Read illumination.tsx, sky-chart.tsx, terrain.tsx, thresholds.ts, terrain-scene.tsx, polar.ts, sun.ts, globals.css, tokens.css and the time/controls/windows code.
- Re-checked the live site with Playwright (read-only GETs, no submissions): other sites (Malapert massif, Peak near Shackleton, Shackleton rim, Amundsen 1), the 90-day and 30-day windows, relief 4x, typed thresholds (5 deg, 0.3 m) into the form, phone emulation (touch-action, element sizes). My captures are in /tmp/claude-0/s/394161030896/scratchpad/audit-illum-terrain/ (index at the end).
- Computed from the real API JSON in /tmp/claude-0/s/394161030896/scratchpad/data/ (hourly series, windows, scene grid, all 27 sites) to see what the pictures hide. Every number quoted below is computed or read, none invented.

---------------------------------------------------------------------------------------------------

## 1. Verdict

Illumination & Earth. Precise and honest, but it reads like an expert's data dump. The sky chart collapses a year of Sun passes into 8,761 one-pixel hairlines that look like a hatched bar-code; you cannot tell when, which pass, or which part is hidden. The answer (Sun up 73.5 % of 2027, longest dark spell 19.7 d, Earth in view 54.2 %) is never said in words and sits below the picture. The two tables give correct paired numbers (terrain vs "No hills") but never say that terrain helps at one site and hurts at another. The window lists are 13 + 14 rows of timestamps with no picture, no dark-gap list and (on a phone) the Duration column cut off.

Terrain. The 3D scene is physically faithful (real LOLA heights on the curved sphere, SPICE Sun, shadows) but, as drawn, 66 % to 80 % of it is near-black (shadowed ground renders at about 6/255 against a 3/255 background), pins carry no names, there is no north/scale/graticule/height key, and the HUD says "LOLA 240 m" while the mesh is 653 m. The analysis table is seven bare numbers with no scale, no comparison and no picture of the 50 m footprint.

For an expert: the numbers are good, the pictures are thin (no time scrub, no joint Sun+Earth, no blocker distance, no footprint view). For a smart non-expert: every picture on both pages fails the 10-second test. On a phone the sky chart is stretched 13x vertically, the key table column is cropped, and the 3D scene both covers 40 % of itself with overlays and traps one-finger swipes.

### 10-second test

| Picture | What a non-expert reads today | What they should read |
|---|---|---|
| Sky chart | "A yellow hatched band, a brown hill shape, a blue stripe. Dots?" | "The Sun circles the horizon about once a month; in Mar-Jun about half of each circuit (0°-200° of azimuth) is behind the ridge; from late August every circuit is clear all round." |
| Sunlight table | "Six similar percentages; terrain horizon is higher than No hills - odd." | "Terrain adds sunlight here (73.5 % vs 57.3 %) because the site stands above its surroundings; the longest night drops from 137.5 d to 19.7 d." |
| Window lists | "A list of dates." | "Sun comes in 13 spells; the gaps are up to 19.7 d; Earth is in view for about 15 days out of every 27." |
| 3D terrain | "A dark grey landscape with white pins; which pin is which?" | "The site is here, on this ridge, in this region, with north this way and about this far from the pole." |
| Terrain table | "5.45 deg, 0.45 m - is that a lot?" | "About a 9.5 m rise per 100 m; steeper than 16 of the other 26 candidates, gentler than 10." |

---------------------------------------------------------------------------------------------------

## 2. What works well (keep)

- Honesty devices are consistent and visible: CALC / MODEL / DERIVED / ASSUMED chips, dotted-underline inspectable numbers, "N/C", lower-bound markers ("≥ 154.5 d"), the footnote explaining "≥", "Illustration, not a measurement" on the 3D scene, and the orange HUD line "Relief is exaggerated 4×, which also changes the drawn shadows."
- The counterfactual column pair "Terrain horizon | No hills (0°)" is the right idea: it isolates the effect of terrain. It only needs a visual and a sentence.
- The skyline is a real computed product (1,440 azimuths at 0.25°, ray-march with curvature, 200 km range, 2 m eye height) drawn at full azimuth resolution in the single "terrain brown" hue; "No truncated azimuths: every ray stayed inside DEM coverage" is a reassuring, specific line.
- Sun gold / Earth blue / terrain brown are used consistently on both pages and match the Overview.
- 3D scene: real heights on the curved reference sphere, SPICE-driven directional light with shadow map, orbit controls, dark halos around pin heads so they read against relief, selected pin larger and brighter, and the relief toggle is honest about shadows.
- Thresholds form: no default "safe" number ("LUNARSEYE ships no default “safe” slope or roughness"), clamping notes replace the hint on blur, result rows carry the ASSUMED chip.
- Phone: candidate list collapses to a select, tap targets grow to 44 px, HUD wraps instead of overlapping the toggle, tables show a scroll-edge cue.
- Typography: Plex Mono tabular numerals, right-aligned numeric columns, UTC stated on every timestamp.

---------------------------------------------------------------------------------------------------

## 3. Problems, ranked (19)

Ids: IL = Illumination page, TR = Terrain page.

### IL-1  [HIGH]  Sky chart: a year of Sun and Earth positions is a bar-code of 8,761 hairlines
- Where: Illumination > "Sky from the site" > Sun and Earth tracks.
- What is wrong: every hourly sample is its own 1 px vertical line at 28 % opacity. The Sun's 12 full monthly passes (13 wrap-arounds past north, plus two stubs at the start and end of the year) pile into one olive hatched band with black swooshes. There is no date, no separation of passes, no direction of travel, and "hidden" exists only as dimming where the ground fill overlaps.
- Evidence: illumination-crop-skyChart.png shows a comb texture from az 0° to 360° between about +2.3° and −1.6° with black streaks inside it. sky-chart.tsx:23-33 (`M cx,y1 V y2` per sample); globals.css:308 `.sky-track { stroke-width: 1; stroke-opacity: 0.28; }`. The Sun moves about 0.5°/h = 1.4 px/h at 2.87 px/°, so 1 px strokes alias into a comb. The black streaks are real (gaps between consecutive passes when elevation changes by more than the 0.54° disc, e.g. pass 2 to 3: mean elevation +0.60° to −0.22°) but nothing tells you so. My 30-day capture (sky-cr-30d.png) is clean and readable: the Year view is the problem, not the data. Data: Sun azimuth wraps 13 times in 2027 for Connecting ridge (4 Jan, 2 Feb, 4 Mar, 3 Apr, 2 May, 1 Jun, 30 Jun, 30 Jul, 28 Aug, 26 Sep, 26 Oct, 25 Nov, 24 Dec) and DEcreases with time (40.6°, 40.1°, 39.6°): the Sun moves right-to-left; in Play the dot jumps from the left edge to the right edge at N.
- Why it hurts understanding: nobody can say what the yellow band is, that it holds 12 lunar-day passes, that the passes from 2 Feb to 30 Jun are largely behind the terrain (the Mar-Jun passes are fully hidden across 0°-200° of azimuth) while the passes from 28 Aug to 26 Oct are clear all round, or which way time runs. The moiré reads as a rendering glitch.
- Fix: replace the hairline bars by one continuous ribbon per pass (12 full passes + 2 stubs): centre line at least 2 px plus a band of disc height; a month label at each ribbon's start ("Feb", "Mar"...), small arrowheads showing right-to-left travel. Shade by computed state, not by transparency: solid Sun gold where the whole disc is visible (terrain_visible_fraction = 1), half-tone gold where partly hidden (0 < f < 1), hollow dashed gold outline where hidden (f = 0). Highlight the current pass, others at 35 %. Add a stepper "Pass 3 of 12 · 4 Mar - 3 Apr  ‹ ›" and a "Show all passes" toggle. Add the compact companion in 2D idea B (pass raster).

### TR-1  [HIGH]  3D terrain: two-thirds black, flat grey, relief unreadable
- Where: Terrain > 3D scene (default Connecting ridge view and the wide view).
- What is wrong: shadowed ground renders almost the same level as the background, so craters, rims and the data edge dissolve into void; lit ground is a washed-out grey with no height cue.
- Evidence: measured on terrain-crop-terrainView.png (HUD and toggle masked): 65.6 % of pixels are below 10/255, median luminance 6/255, background plate #020305 is about 3/255. On the wide default (Amundsen 1 selected, terrain-amundsen1-loaded.png) 80.1 % of pixels are below 10/255. Shadow floor vs background contrast is about 1.0:1. terrain-scene.tsx:198-209: ambientLight 0.09, one directionalLight 3.2, single flat colour #9a958d (--scene-terrain), meshStandardMaterial roughness 1, default tone mapping. The Sun is 1.42° above the selected site's horizon on 2027-01-01, i.e. grazing light, so most ground is in shadow by design.
- Why it hurts understanding: a viewer cannot tell "shadowed" from "no data", cannot judge crater depth or ridge height, and the picture looks less detailed than the data is. The most honest physical lighting makes the least informative picture.
- Fix: two lighting modes, switchable in the scene toolbar. (1) "Relief" (default): neutral hillshade from a fixed 40° lamp, soft ambient occlusion, a height tint inside the terrain-brown family (#2b2622 at −5.2 km to #b08968 at +7.0 km) with a small colour bar, thin neutral contour lines every 1 km, background a step lighter than the plate so the data edge reads; label the toggle "Relief light (not the Sun)". (2) "Sun at cursor time": today's true shadows, but lift the shadow floor to at least 12 % grey and tone-map off. Keep the "Illustration, not a measurement" note on both.

### TR-2  [HIGH]  Pins are unlabeled and look identical; 5 of 27 sites are silently missing
- Where: Terrain > 3D pins; sidebar selection.
- What is wrong: about 10 near-identical white lollipops (only the selected one is bigger); no names, no hover, no link back to the sidebar list. Sites outside the ±125 km square get no pin and selecting them does nothing to the scene.
- Evidence: terrain-crop-terrainView.png. terrain-scene.tsx:116-149 has no text, no hover handlers. `placed` drops any site where sceneHeightAt() is null: Amundsen 1 (185 km from the pole), Amundsen rim (175 km), Idel'son L crater 1 (166 km), Malapert crater 1 (158 km), Nobile rim 2 (184 km) are outside the square, so 5 of 27 have no pin; "Leibnitz beta plateau" and "...extended boundaries" share one coordinate so one pin hides the other. Live check (terrain-amundsen1-loaded.png): with Amundsen 1 selected there is no highlighted pin and the HUD still says "Amundsen 1 computed: Sun elevation −5.04°, visible Sun disc 0.0 %". Pins are 4 km (selected 7 km) tall and the head 1.6-2.6 km wide in a scene whose total relief is 12.3 km: they are as tall as the mountains yet the site footprint is 0.1 km.
- Why it hurts understanding: the map and the list cannot be matched, and a viewer assumes every candidate is on the map.
- Fix: name chip on every pin head (short name; full name + coordinates for the selected one, leader line, collision-avoided); hover tooltip "Haworth · 86.764°S · Sun 16.2 % of 2027 · Earth 42.0 %" (real values from the compare rows; the other 26 sites have theirs too); hover/focus a sidebar row highlights its pin and vice versa. A chip row under the HUD: "5 sites are outside this ±125 km view: Amundsen 1, Amundsen rim, Idel'son L 1, Malapert crater 1, Nobile rim 2" and, when one is selected, an edge arrow pointing to its bearing plus the HUD note "Outside this view: 185 km from the pole". Label pins "marker not to scale". Make coincident pins one pin with "2 sites".

### IL-2  [HIGH]  Sky chart axes are stretched by an unstated 5.6x (desktop) and 13x (phone); the data ribbon uses a third of the plot
- Where: Illumination > sky chart y-axis and caption.
- What is wrong: 360° across and about 18° up with no stated ratio; auto-range is set by the lowest/highest of skyline, Sun and Earth, so the interesting band is squeezed.
- Evidence: sky-chart.tsx:136-147. Connecting ridge range −10° to +8°; chart 1086 x 326 CSS px = 2.87 px/° across vs 16.1 px/° up (5.6x). Phone 332 x 220 = 0.77 vs 10.2 px/° (13.2x). Sun + skyline span −3.4° to +2.3° = 5.8° of the 18° axis (32 %); the rest is black sky (top) and solid ground (bottom). Shackleton rim: skyline reaches +31.75° so the range runs to about +33° and the Sun band is a sliver on the 0° line (illum-shackleton-rim-full.png). The only caveat is "The two axes have different scales, so a disc appears as a bar."
- Why it hurts: a ±3° skyline looks like steep mountains; discs look like sticks; the caption blames the geometry, not the design, and gives no factor.
- Fix: print the factor on the chart ("Vertical ×5.6 · 1° = 16 px up, 2.9 px across"); add a true-scale inset (reuse the Overview's disc-vs-horizon drawing): 20° x 20° of the real skyline at 1:1 with a 0.54° Sun circle and a 1.9° Earth circle; split into two stacked panels sharing the azimuth axis: Sun + skyline zoomed to about −4°…+3°, Earth at about −9°…+8°; when a wall exceeds the panel, clip with an arrow "skyline continues to +31.8°".

### IL-3  [HIGH]  No plain-language answer; the picture comes before the result
- Where: Illumination top of page.
- What is wrong: the first card is the hardest picture; the numbers start in the second card; no sentence states what the site gets.
- Evidence: illumination-desktop-fold.png: heading "Illumination & Earth · Connecting ridge" then the chart; "73.5 %" first appears below it. Data: sun 73.5 % (flat 57.3 %), longest darkness 19.7 d (15 Apr 05:00 - 4 May 21:00), Earth 54.2 %, longest Earth outage 12.7 d; derivable from the hourly arrays: Sun and Earth together 43.4 % of hours, neither 15.7 %, longest neither-run 12.3 d from 20 Mar 06:00.
- Why: a journalist cannot write "Connecting ridge is sunlit about three-quarters of 2027, with dark spells up to 20 days" within 10 seconds.
- Fix: an "At a glance" strip above the chart with four tiles, each a big number plus a mini bar: "Sun above the skyline 73.5 % (flat Moon 57.3 %)"; "Longest dark spell 19.7 d (15 Apr - 4 May)"; "Earth in view 54.2 % · longest gap 12.7 d"; "Sun and Earth together 43.4 % · neither 15.7 %". Under it one generated sentence. Keep CALC chips; the last tile is arithmetic on two returned series and should be labelled "from the two series" or added to the API.

### IL-4  [HIGH]  Terrain-vs-flat tables: correct numbers, no story; the sign flips between sites
- Where: Illumination > "Sunlight" and "Earth line of sight" tables.
- What is wrong: plain numerals only, no bars, no delta, no definition of the three similar percentage rows, three names for one idea.
- Evidence: Sunlight: Mean visible disc 68.5 % / 51.9 %; Time with direct sunlight 73.5 % / 57.3 %; Time with the whole disc visible 62.6 % / 46.8 %; Longest sunlit run ≥ 154.5 d / ≥ 139.8 d; Longest darkness 19.7 d / 137.5 d. Column "No hills (0°)" vs the Overview's "flat" vs evidence title "astronomical horizon". Computed: at Connecting ridge terrain ADDS sun on 19.9 % of hours (Sun below the 0° line but above the skyline) and hides it on 3.7 % (net +16.2 pts). At Malapert massif terrain costs the Sun 4.6 pts and Earth 22.7 pts; at Peak near Shackleton it adds 29.0 pts; at Shackleton rim it removes 44.8 pts (11.4 % vs 56.2 %). The period is in no card title: on "30 days" (illum-cr-30d-page.png) the same card reads "Time with direct sunlight 100.0 % / 100.0 %", "Longest sunlit run ≥ 30.0 d", "Longest darkness none", and the list header says "1 windows"; only a 12 px footnote under the tables names the period.
- Why: people assume terrain only hides light, so 73.5 % > 57.3 % looks like an error; "mean visible disc", "direct sunlight" and "whole disc" are indistinguishable; the 137.5 d to 19.7 d collapse of the night is the headline and is buried; a 30-day "100 %" next to a year "73.5 %" reads as a contradiction because the card never says which period it describes.
- Fix: per row, two thin bars on one scale: outline = Flat Moon, solid (Sun gold / Earth blue) = with terrain, plus a neutral-ink delta chip ("+16.2 pts"); never green/red (the product does not judge). Duration rows on a 0-365 d axis so 137.5 d vs 19.7 d reads at once. A generated verdict line above each table: helps ("Terrain helps here: the skyline is below the flat horizon for 77 % of the compass"), hurts ("Terrain hides the Sun: the skyline climbs to +31.8°"), or mixed. A three-glyph key (whole disc / part / none) beside the row labels, and group rows "How much" and "How long". One term everywhere: "Flat Moon (no terrain)". Put the period in each card title ("Sunlight · Year 2027", "Sunlight · 1-30 Jan 2027 only") and fix the plural ("1 window").

### IL-5  [HIGH]  Window lists: long text tables, no picture, dark gaps absent, key column cut off on phones
- Where: Illumination > "Sunlit windows", "Earth-visible windows".
- What is wrong: 13 + 14 rows of ISO timestamps; only visible windows are listed, but "Longest darkness" is the planning headline; nothing shows the shape of the year.
- Evidence: illumination-desktop-full.png. illumination.tsx:85-140 lists `visible_windows` only. Dark gaps in the data: 12 for Connecting ridge (19.7 d 15 Apr 05:00 - 4 May 21:00; 19.6 d 14 May - 3 Jun; 19.2 d 17 Mar - 5 Apr); 36 for Malapert massif (37 sunlit rows, longest dark 27.5 d). Phone: `.table-scroll` scrollWidth 360 vs 332 visible, so the third column reads "Duratio", "≥ 30.5", "≥ 154.5" (illumination-mobile-full.png, mobile-windows-crop.png). Shackleton rim: Earth card says "0 windows" / "None in this period." and still prints the "≥" footnote.
- Why: planners need lengths and gaps, which require date arithmetic; the phone hides the one column that matters.
- Fix: lead with a "Windows ribbon" (see 2D idea D): 12 month columns, rows Sun (gold bars), Earth (blue bars), Sun + Earth, Neither; bars of 5 d or more carry the duration, the three longest gaps are called out ("19.7 d dark"), bars that touch the period edge get an open arrowhead (replaces ≤/≥ for a glance), click a bar to move the time cursor. Keep the table as the exact version with a "Dark before" column and a small length bar. Phone: two-line rows "3 Feb 02:00 → 26 Feb 04:00" with "23.1 d" right-aligned and the bar beneath. Empty state for Earth: say why and drop the footnote.

### TR-5  [HIGH]  Terrain analysis table: bare numbers, no scale, no comparison, no picture of the footprint
- Where: Terrain > "Terrain at Connecting ridge" and the half-empty "Your assumptions" card beside it.
- What is wrong: seven rows of numbers whose meaning needs expertise ("Footprint slope, 95th percentile 7.31°", "Roughness (RMS about best-fit plane) 0.45 m baseline 100 m", "above the 1737.4 km sphere, bilinear").
- Evidence: terrain-desktop-fold.png, mobile-terrain-table-crop.png (note column squeezed: "above the / 1737.4 km / sphere, / bilinear", "baseline 100 / m"). The 27-site data exist (compare-all): slope at site 0.71°-30.40° (median 5.06°), p95 slope 1.89°-33.13° (median 7.49°), roughness 0.16-1.22 m (median 0.39 m), height −3,631 to +6,401 m. Rank of Connecting ridge among the other 26 sites: 16 are gentler at the site (10 steeper), 12 are gentler at p95 (14 steeper), 17 are smoother (9 rougher), 21 are lower (5 higher). So its slope and roughness are above the middle of the field, not below it. The footprint is 16 cells inside a 14 x 14 window of 20 m cells (280 m square). tan(5.454°) = 9.5 % grade.
- Why: a generalist cannot say whether 5.45° or 0.45 m is large; "baseline" and "RMS about best-fit plane" are never explained on the page; the Footprint radius field changes numbers with no visual.
- Fix: each row gets a plain phrase ("5.45° ≈ 9.5 m rise per 100 m"; "1.94 km above the reference sphere") and a dot strip of all 27 candidates on one axis (this site filled and labelled, median tick, rank sentence "steeper than 16 of the other 26") using neutral ink; slope mean/p95/max as three ticks on one 0-15° bar; roughness with the baseline drawn as a 100 m ruler. Use the empty right-hand card for a to-scale footprint figure (2D idea I). Rename: "Roughness (RMS about best-fit plane)" becomes "Bumpiness after removing tilt (RMS, over 100 m)". Move "DEM window… ETag W/"a0b2f283-189327867b8"" and "served from the local window cache" into the evidence drawer. Phone: stack note under label.

### TR-3  [HIGH]  No orientation, scale, graticule or height key in the 3D scene
- Where: Terrain > 3D scene and HUD.
- What is wrong: no pole marker, no latitude rings, no compass, no scale bar, no height legend, no visible page title (h1 is sr-only so the site name appears only inside a HUD sentence). The ±125 km square ends abruptly in black.
- Evidence: terrain-scene.tsx has only terrain, Sun and Markers; polar.ts: map x toward 90°E, y toward 0°E, true scale at the pole; HUD: "South-pole terrain ±125 km, LOLA 240 m". Height range is known (height_min_m −5,237, height_max_m +7,018) but never shown.
- Why: the viewer cannot tell where the pole is, which way is which, or how big anything is.
- Fix: neutral pole cross labelled "S pole"; thin neutral latitude rings at 89°, 88°, 87°, 86°S with 11 px labels; compass labelled "0°E ↑ · 90°E →" (no "north" exists at the pole); scale bar that updates with zoom (km); height colour bar with real min/max; a gold Sun compass (arrow + "az 40.6° · el 1.4°") because Play moves the shadows with no indicator; a faint frame "edge of data (±125 km)"; visible title "Terrain · Connecting ridge".

### TR-4  [HIGH]  Detail: the mesh is 653 m while the HUD says "LOLA 240 m"; no close-up; the footprint is invisible
- Where: Terrain > 3D mesh and HUD.
- What is wrong: 384 x 384 vertices over 250 km is a 652.7 m spacing, 2.7x coarser than the 240 m product named in the HUD. Craters smaller than about 1.3 km vanish and the 50 m footprint is 0.04 % of the scene width.
- Evidence: scene-384.json (grid_size 384, half_extent_m 125000, vertex_spacing_m 652.74; evidence "resampled from LOLA LDEM_75S_240M for display"); terrain-scene.tsx:20-50 builds one uniform mesh. A 20 m DEM window is already read per site (14 x 14 px) and each site record links a 5 m tile (site.catalog.tile_url ".../LOLA_5mpp/Site01/Site01_final_adj_5mpp_surf.tif"), but only summary statistics reach the UI.
- Why: the page promises 240 m and shows 653 m; "more detailed" is possible with data the product already cites.
- Fix: HUD says "mesh 653 m · source 240 m". Add "Zoom to site": a ±2 km patch at 20 m with the 50 m ring drawn to scale and the 16 footprint cells outlined; later a 5 m tile. Deliver heights as binary 16-bit tiles with a coarse-to-fine level of detail instead of one 147,456-number JSON.

### IL-6  [MEDIUM]  No way to pick a date; "90 days" and "30 days" are always the first 90/30 days of 2027
- Where: Illumination and Terrain time controls.
- Evidence: controls.tsx offers Play, four rates and the window; windows.ts `START_2027` is fixed, so "90 days" and "30 days" silently mean 1 Jan onward (the buttons do not say so); at "1 d/s" the year takes 365 s; no scrub bar exists on these pages (the draggable cursor lives on the Overview lanes).
- Why: to see the sky on 15 August you must watch the dots crawl or go to the Overview.
- Fix: a scrub bar directly under the chart (the windows ribbon from IL-5 doubles as the scrubber, click or drag); jump chips "Next Sun window", "Next dark spell", "Next Earth rise" driven by the windows; replace "90 days / 30 days" by a month picker; pause while dragging.

### IL-7  [MEDIUM]  Weak encoding: Earth nearly invisible, Sun band close to ground, legend does not match, seam splits Earth
- Where: Illumination sky chart and legend.
- Evidence: pixel samples from illumination-crop-skyChart.png: Sun band average #3f351c vs plate #020305 = 1.7:1 (a single stroke about 2:1); Earth band #233d50 vs plate 1.8:1; Sun band vs ground fill #28231f 1.29:1 (needs 3:1 for graphics). Legend swatches are full #ffd166 and #6cc3ff (globals.css:237-239) while the chart shows 28 % versions. Malapert massif (sky-malapert-year.png): Earth lies near az 0°/360°, rises to +10.5°, and is cut into two slivers at the left and right edges.
- Why: the key does not match the picture; olive Sun and brown ground blur the "one hue, one meaning" rule; the Earth's wobble, the thing to see, is lost.
- Fix: draw tracks in full Sun gold and Earth blue as lines of at least 2 px with a dark halo; show "hidden" as hollow/dashed (shape, not opacity); give the panorama 30° of overscan each side and a "Centre on: N · E · S · W · Earth · Sun" control; replace the legend by direct labels on the marks.

### IL-8  [MEDIUM]  Dots and skyline unlabeled; no numeric readout for the cursor time
- Where: Illumination sky chart.
- Evidence: sky-chart.tsx:162-163: two r=5 circles, no text; the caption "dots: positions at 2027-01-01 00:00 UTC" is far away at the card's top right; the dashed 0° line is in no legend; skyline extremes are not marked (Connecting ridge: highest +1.29° at az 17.25°, lowest −3.36° at az 305.5°, above 0° on only 22.6 % of the compass). The Overview's "At cursor" panel has the numbers; this page does not.
- Fix: label dots "Sun" and "Earth" with leader lines; a readout chip under the chart: "Sun az 40.6° · el +1.4° · skyline here +0.6° → 0.8° clear · 100 % visible"; "Earth az 144.6° · el −6.7° · below the horizon". Label the dashed line "flat horizon (0°)". Mark the skyline high and low. Show the skyline value at the Sun's azimuth as a short tick under the Sun dot (field terrain_horizon_elevation_deg).

### TR-6  [MEDIUM]  Threshold flags show no values beside limits, no margin, and a percentage of only 16 cells
- Where: Terrain > "Your assumptions" results.
- Evidence: after typing 5 and 0.3 (terrain-thresholds.png): "95th-percentile slope vs 5° exceeds", "Footprint cells steeper than 5° 62.5 %", "Roughness vs 0.3 m exceeds". Measured 7.31° and 0.45 m sit in the other card; only red text signals; 62.5 % is 10 of 16 cells; the green "within" state is never previewed; nothing links to the 3D.
- Fix: bullet gauges on a 0-15° axis: ticks mean 5.42°, p95 7.31°, max 7.83°; the user's limit as a dashed orange line in the ASSUMED style; text "7.31° vs your 5° → exceeds by 2.31°". For cells: 16 small squares, 10 filled ("10 of 16 cells"). Roughness gauge likewise. Unit suffixes inside the fields ("°", "m") and a "Clear" link. Only after a limit is entered may cells above it be tinted critical red in the footprint figure and close-up.

### TR-7  [MEDIUM]  Phone: overlays cover 40 % of the scene and the selected pin; the scene traps swipes
- Where: Terrain phone fold.
- Evidence: measured at 390 x 844: scene 519 px tall (62 % of the viewport) with HUD 366 x 138 px and relief toggle 231 x 50 px stacked over its top 208 px (40 %); terrain-mobile-scene.png shows the toggle hiding the selected pin's head; the canvas wrapper has `touch-action: none` so one-finger swipes rotate the map instead of scrolling; only 5 pins are visible (terrain-mobile-fold.png).
- Fix: HUD becomes one chip line "Sun 1.42° · 100 % visible ⌄" that opens a sheet; relief toggle becomes a small icon menu bottom-right; cooperative gestures ("Use two fingers to move the map"); offer the 2D map (2D idea H) as the phone default with "3D view" as an option.

### IL-9  [MEDIUM]  Phone sky chart: tiny, 13x stretched, five-line legend with overlapping chips
- Where: Illumination phone.
- Evidence: 332 x 220 px, 360° in 278 px (0.77 px/°), ticks only "−10° −5° 0° 5°" (top 8° unlabelled) and "N E S W N"; legend stacks 5 lines and the Earth MODEL chip overlaps the Sun chip (illumination-mobile-fold.png); Play sits at y = 763 of 844.
- Fix: portrait "sky dial" (polar plot, N up, azimuth around, elevation outward with the stretch stated) or a horizontally scrollable panorama with the y-axis pinned; direct labels instead of the legend; keep Play and the scrub bar in a sticky mini-bar.

### TR-8  [MEDIUM]  3D has no usage hint, no reset or presets, jargon toggle
- Where: Terrain 3D controls.
- Evidence: terrain-scene.tsx:207 plain OrbitControls; no hint, no reset, no pointer-over feedback on pins; toggle reads "relief 1× | relief 2× | relief 4×" while its aria-label is "Vertical exaggeration"; 1x is not marked as true scale.
- Fix: a quiet hint "Drag = rotate · scroll/pinch = zoom · right-drag = pan"; buttons "Top view · Oblique · Look toward the Sun · Fly to site · Reset"; toggle text "Height exaggeration: true scale | 2× | 4×".

### IL-10  [MEDIUM]  Earth: the three-way line-of-sight split and the empty state are missing
- Where: Illumination Earth table and Earth window list.
- Evidence: the API returns earth.line_of_sight per hour ("clear", "terrain_obstructed", "below_geometric_horizon") but this page never uses it. Malapert massif: clear 50.7 %, terrain-obstructed 22.7 %, below the horizon 26.5 %. Shackleton rim: "Time with Earth in view 0.0 %", "Longest Earth outage ≥ 365.0 d", list "None in this period." with no reason (skyline up to +31.75°). Across all 27 sites exactly two never see Earth in 2027 (compare rows, earth_visible_fraction 0): Shackleton rim and Connecting ridge extension.
- Fix: one stacked bar "Earth: clear 50.7 | blocked by terrain 22.7 | below the horizon 26.5" (Earth blue, brown for blocked, grey for below); a 30-day Earth-wobble loop mini chart; empty state "Earth never clears this site's skyline in 2027 (highest Earth +x° vs skyline +y° there)", where x and y are filled from the hourly series (template, not a quoted result).

### IL-11  [LOW]  Jargon, missing axis titles, buried caveats, dev provenance in the reading flow (cross-cutting)
- Evidence: the chart has no axis titles (ticks only; "azimuth" appears only in the caption); legend "Sun, bar = disc height" uses a horizontal pill swatch for a vertical mark; "Terrain skyline (LOLA 240 m, 1440 azimuths, 200 km)"; "edges ± 1.0 h"; "≤/≥"; "baseline"; "bilinear"; "RMS about best-fit plane"; footnote "Published illumination values use other periods and DEMs, so they are not directly comparable. Earth visibility is geometric line of sight only and does not imply a radio link." sits in 12 px grey under the tables; the Terrain loading state is the paragraph "Reading a window of the PGDA 20 m DEM over HTTP byte ranges. The first read for a site takes about 10-15 s" (terrain.tsx:352-356; not observable live because the cache was warm, so the layout jump when the table arrives is inferred from the code); the chart's aria-label is one line and gives no data.
- Fix: axis titles "Compass direction (azimuth)" and "Height above the flat horizon (elevation)"; hover/tap definitions; plain rewrites ("Start and end times are accurate to ±1 h"); put "LOLA 240 m · 1,440 azimuths · 200 km · 2 m eye height · features under 240 m not resolved" in a "How this is computed" disclosure; make the radio-link caveat an icon callout beside the Earth numbers; skeleton rows with "Reading the 20 m elevation tile (about 10-15 s the first time)"; a text summary for the chart (skyline range, highest point).

---------------------------------------------------------------------------------------------------

## 4. Missing detail (real data that is not drawn, or data that needs adding)

| What | Why useful | Data |
|---|---|---|
| Pass-by-pass Sun visibility (12 full passes + 2 stubs, x azimuth) | Shows the two seasons and the blocked sector at a glance | Available: sun.azimuth_deg, sun.terrain_visible_fraction, epochs_utc. Example: the Mar-Jun passes are fully hidden across 0°-200° of azimuth; the 28 Aug, 26 Sep and 26 Oct passes are clear all round |
| Dark-gap list and "dark before" per window | "Longest darkness 19.7 d" needs dates; survival planning | Available: complement of sun.terrain.visible_windows |
| Sun and Earth together / neither, longest joint outage | Power plus comms planning in one number | Available: hourly arrays (43.4 % both, 15.7 % neither at Connecting ridge); better as an API summary with evidence |
| Earth three-way line of sight | Separates "behind terrain" from "below horizon" | Available: earth.line_of_sight (22.7 % obstructed at Malapert) |
| Sun clearance above the skyline over time | The one number that explains visibility | Available: sun.elevation_deg minus sun.terrain_horizon_elevation_deg |
| Earth libration loop | Why Earth comes and goes every 15 d | Available: earth.azimuth_deg/elevation_deg |
| Season structure ("continuous Sun from 30 Jul 2027, ≥ 154.5 d") | Plain-language year shape | Available: visible_windows |
| Skyline blocker distance and height per azimuth | "What blocks the Sun, and how far away" | Needs new data (ray-march already finds it, only elevation is returned) |
| Terrain profile along a bearing | Cross-section explaining a blocker | Needs new data (or a rough one from the 653 m grid, labelled regional) |
| Footprint window heights and per-cell slopes (14 x 14 at 20 m; 16 cells in footprint) | To-scale footprint figure, "10 of 16 cells" | Needs new data (API already reads the window) |
| Heights/slope for a ±2 km patch at 20 m, and the 5 m site tile | Close-up 3D and a hazard-scale picture | Needs new data (PGDA 20 m DEM read per site; site.catalog.tile_url) |
| Finer or tiled scene mesh (240 m source, now 653 m) | "More detailed" 3D | Needs new data (tiled 16-bit heights) |
| All-27 context per terrain metric | Dot strips and rank sentences | Available via compare rows (3 calls, 9 sites each): slope 0.71°-30.40° (median 5.06°), roughness 0.16-1.22 m (median 0.39 m), height −3,631 to +6,401 m. The same rows also carry sun_illuminated_fraction (3.8 % to 88.3 %), earth_visible_fraction (0 to 68.8 %), sun_longest_hidden_s and earth_longest_outage_s for all 27 sites |
| Computed Sun state of every pin at the cursor time | Colour pins honestly | Annual Sun % and Earth % per pin are already in the compare rows; only the state at the cursor time needs new data (a batch endpoint, since today only the selected site has an hourly series) |
| Local relief rank of the site within the ±125 km grid | "Higher than 95 % of the ±125 km region" (1,942 m against a −5,237 to +7,018 m range) | Derivable from scene-384 heights (95.2 % of the 147,456 cells are lower); label DERIVED, regional context |
| Observer eye height 2 m and surface height 1,942.16 m | Honest scale for the first-person view | Available: timeline.observer |
| Regional illumination / permanent-shadow map | The picture people expect of the pole | Needs new data (declared out of scope as "regional illumination maps (D4)") |

---------------------------------------------------------------------------------------------------

## 5. Redesign ideas, 2D

A. "At a glance" strip (fixes IL-3): four tiles (Sun above the skyline; longest dark spell with dates; Earth in view and longest gap; Sun and Earth together) with mini bars, plus one generated sentence. Sun gold and Earth blue only for their own tiles; the joint tile in neutral ink with two-tone gold/blue stripes.

B. Pass ribbons and pass raster (fixes IL-1, IL-2, IL-7): panorama with 12 labelled full-pass ribbons plus the two stubs (solid / half-tone / hollow by computed visibility), direction arrows, wrap-aware centre selector, "vertical ×5.6" printed. Compact companion for phones and for the "which sectors are blocked" question: one row per pass (labelled by its start date) x 72 columns (5° of azimuth), cell brightness = mean visible fraction in Sun gold, skyline profile under it. Real data for Connecting ridge, computed from sun.azimuth_deg and sun.terrain_visible_fraction (passes split where the azimuth wraps; 18 bins of 20°, first column = 0°-20°, left = 0° (N); digit = round(9 x mean visible fraction of that pass's hours in the bin), 0 = hidden, 9 = whole disc visible, dot = the pass does not cross that bin). Rows 1 and 14 are partial stubs; rows 2-13 are the 12 full passes (the Sun's azimuth decreases with time, so each row is travelled right to left):

```
 row  pass starts   azimuth bin: 0° .... 340°
  1   2027-01-01    999...............   (stub, 81 h)
  2   2027-01-04    018999999999999999
  3   2027-02-02    000017943499999996
  4   2027-03-04    000000000048999980
  5   2027-04-03    000000000025699960
  6   2027-05-02    000000000013699940
  7   2027-06-01    000000000037799950
  8   2027-06-30    001448820079999970
  9   2027-07-30    369999999999999993
 10   2027-08-28    999999999999999999
 11   2027-09-26    999999999999999999
 12   2027-10-26    999999999999999999
 13   2027-11-25    789999999999999999
 14   2027-12-24    .............99999   (stub, 176 h)
```

C. True-scale inset beside the chart: 20° x 20°, skyline at 1:1, Sun 0.54° and Earth 1.9° as circles at the cursor time (reuse the Overview disc-vs-horizon figure), with the readout from IL-8.

D. Windows ribbon (fixes IL-5, IL-6): 12 month columns; four rows Sun / Earth / Sun + Earth / Neither; duration labels on bars of 5 d or more; the three longest gaps called out; open-arrow end caps for edge-touching windows; click or drag to move the cursor; jump chips; table below as the exact version with "Dark before" and a length bar. Phone: two-line rows.

E. Dumbbell pairs for terrain vs flat (fixes IL-4): outline = Flat Moon, solid = with terrain, neutral delta chip, 0-365 d axis for durations, glyph key for whole/part/none, generated verdict line.

F. Earth block (fixes IL-10): three-way stacked bar, 30-day wobble loop, explained empty state.

G. Sky dial for phones (fixes IL-9): polar plot, N up, azimuth around, elevation outward, stated stretch, Sun and Earth tracks as ribbons, skyline as the dial's edge.

H. 2D polar locator map for Terrain (fixes TR-2, TR-3, TR-7): neutral hillshade of the ±125 km grid with latitude rings, 0°E/90°E compass, scale bar, labelled pins, off-map chips, and the 3D camera's footprint drawn as a wedge; the same selection state; phone default.

I. Terrain context kit (fixes TR-5, TR-6): dot strips of 27 sites per metric, plain phrases (9.5 m per 100 m; steeper than 16 of the other 26), slope mean/p95/max on one bar; to-scale footprint figure (100 m circle on the 14 x 14 grid of 20 m cells, 16 cells outlined); threshold bullet gauges with the user's limit in dashed orange (ASSUMED) and "10 of 16 cells".

J. Data-rich sidebar and 27-site scatter: under each site name two tiny bars (Sun %, Earth %) on Illumination and two dots (slope, roughness) on Terrain, so the list itself answers "which site?". All 27 values already exist in the compare rows (sun_illuminated_fraction, earth_visible_fraction, slope_at_site_deg, roughness_rms_m). Optional: a small scatter of Sun % (x) against Earth % (y) for the 27 sites with the selected site ringed (neutral dots; gold and blue only on the axis titles); it shows at once that two sites never see Earth in 2027 (Shackleton rim, Connecting ridge extension) and that Peak near Shackleton leads on Sun (88.3 %).

K. Section-wide reading aids: axis titles, one-line "How to read this" with a 5-second example ("Where a gold ribbon dips below the brown line, the Sun is behind terrain"), consistent vocabulary (Flat Moon, lunar day, pass), definitions on tap.

---------------------------------------------------------------------------------------------------

## 6. Redesign ideas, 3D

A. "Stand on the site" panorama (the one place 3D clearly beats 2D): first-person view at the 2 m eye height; the 1,440-azimuth skyline as a silhouette ring; Sun disc (0.54°) and Earth disc (1.9°) at true size at the cursor time; drag to look around; a height-exaggeration slider ×1-×5 with the factor on screen; a "snap to Sun" / "snap to Earth" button. Honest label: "Silhouette from the 240 m DEM; no surface detail drawn". Data: horizon azimuth/elevation, sun and earth az/el/angular_radius, observer.

B. Relief upgrade for the terrain scene (fixes TR-1, TR-3): "Relief" mode (fixed 40° lamp, ambient occlusion, brown height tint with colour bar, 1 km contours, latitude rings, compass, scale bar) and "Sun at cursor time" mode; named pins with leader lines; Sun compass in the corner.

C. Site close-up ("Zoom to site"): ±2 km at 20 m (later 5 m) with the 50 m ring and the 16 footprint cells to scale, slope shading (neutral ramp), cells above the user's limit tinted red only after a limit is typed.

D. Sun-ray and blocker mode: from the site draw the Sun's ray at its azimuth/elevation and highlight the ridge that blocks it; the 2D cross-section (height vs distance along that bearing) appears beside it. Needs blocker distance per azimuth; a rough illustrative version from the 653 m grid must be labelled "illustration".

E. Time-lapse terminator: scrub moves the shadow line; pins turn gold-filled (Sun visible) or hollow (hidden) from computed values, not from the shader. Needs the batch endpoint for all pins.

F. Sky dome (optional): the 12-13 pass ribbons and the Earth wobble loop on a hemisphere around the site, with a "flatten" button that morphs into the 2D panorama so the exaggeration is visible. Useful for orientation; the analysis stays in 2D.

G. Camera presets everywhere: Top view, Oblique, Look toward the Sun, From the site.

### Where 3D would not help
- Summary tables, window lists, dark gaps, "Sun and Earth together", threshold results, dot strips: these are comparisons and measurements; perspective and occlusion only get in the way. Keep them 2D.
- Reading when a Sun pass is blocked: the flat panorama / raster is more accurate than a dome.
- Dense reading on a phone: lead with 2D, offer 3D as a second view.
- A 3D version of the footprint figure beyond a tilted height mesh adds no information (16 cells).

---------------------------------------------------------------------------------------------------

## 7. Guardrails for the redesign

- Colour roles stay: Sun gold #ffd166, Earth blue #6cc3ff, terrain brown #b08968 (ground #2b2622), ok green and critical red only for within/exceeds against the user's own limits, orange for assumed/user limits, purple for model chips. A height tint must stay inside the brown family or neutral grey. Deltas ("+16.2 pts") in neutral ink.
- Everything illustrative says so on the picture: "Relief light (not the Sun)", "Silhouette only", "Marker not to scale", "Illustration" on rough profiles.
- No invented numbers: rank sentences and percentages come from the 27 returned sites or the hourly arrays; arithmetic on two returned series is labelled "from the two series" or moved to the API with evidence.
- Hidden or blocked is shown by shape (hollow, dashed, outline), not only by lower opacity; graphics at 3:1 against their background.

---------------------------------------------------------------------------------------------------

## 8. Evidence appendix

### Measured chart and scene facts
- Sky chart, 1440 px viewport: svg 1086 x 326 CSS px; range −10°…+8°; 2.87 px/° across, 16.1 px/° up = 5.6x. Phone: 332 x 220; 0.77 vs 10.22 px/° = 13.2x.
- Colours (pixel-sampled): plate #020305, Sun band average #3f351c, Earth band #233d50, ground #28231f. Contrast: Sun band vs plate 1.71, Earth band vs plate 1.82, Sun band vs ground 1.29, ground vs plate 1.33.
- 3D scene darkness: Connecting ridge view 65.6 % of pixels below 10/255 (median 6/255); Amundsen 1 wide view 80.1 % below 10/255. Background about 3/255.
- Scene grid: 384 x 384, half extent 125,000 m, spacing 652.74 m, heights −5,237…+7,018 m, 0 nodata. Pins 4 km tall (selected 7 km), heads radius 0.8 km (1.3 km).
- 22 of 27 sites are inside the ±125 km square; outside: Amundsen 1, Amundsen rim, Idel'son L crater 1, Malapert crater 1, Nobile rim 2.
- Phone 3D: scene 519 px high of 844; HUD 366 x 138 px, toggle 231 x 50 px; wrapper `touch-action: none`.
- Window table on phone: scrollWidth 360 vs clientWidth 332.

### Per-site timeline facts (2027, hourly, terrain horizon)
| Site | Skyline min / max | Sun dark / part / whole | Terrain vs flat (Sun, any light) | Sunlit windows | Longest dark | Earth clear / blocked / below | Sun + Earth / neither |
|---|---|---|---|---|---|---|---|
| Connecting ridge | −3.36° / +1.29° | 26.5 / 11.0 / 62.6 % | +16.2 pts (adds 19.9 % of hours, hides 3.7 %) | 13 | 19.7 d | 54.2 / 0 / 45.8 % | 43.4 / 15.7 % |
| Malapert massif | −4.83° / +4.60° | 53.6 / 9.8 / 36.6 % | −4.6 pts (Earth −22.7 pts) | 37 | 27.5 d | 50.7 / 22.7 / 26.5 % | 24.0 / 26.9 % |
| Peak near Shackleton | −3.14° / +0.01° | 11.7 / 8.9 / 79.3 % | +29.0 pts | 29 | 5.7 d | 60.6 / 0 / 39.4 % | 56.3 / 7.5 % |
| Shackleton rim | +0.06° / +31.75° | about 11.4 % lit | −44.8 pts (11.4 % vs 56.2 %) | 11 | 204.1 d | 0 % Earth | Earth never visible |

Connecting ridge details: Sun elevation −2.06°…+2.05°; Earth elevation −7.54°…+6.23°, azimuth 129.8°…145.1°; Sun continuously visible from 2027-07-30 12:00 to the end of the year (≥ 154.5 d); 13 passes; sunlit windows 13, Earth windows 14 (14.5-15.4 d, last one 2.8 d censored).

### Source references
- sky-chart.tsx:23-33 (bars), :136-147 (range), :162-163 (dots); globals.css:233-239 (legend), :301-314 (sky chart), :317-322 (terrain view, overlay).
- illumination.tsx:24-32 (row labels), :34-83 (summary tables), :85-140 (window lists, MAX_WINDOWS_SHOWN 40).
- terrain.tsx:76-133 (analysis table), :253-327 (HUD, toggle), :394-442 (flags); thresholds.ts (radius 20-2000 m, slope below 90°).
- terrain-scene.tsx:20-50 (mesh), :52-80 (Sun light), :82-153 (pins), :155-165 (camera rig), :198-209 (lighting, controls).
- controls.tsx (Play, rates, window), windows.ts (START_2027).

### My captures (/tmp/claude-0/s/394161030896/scratchpad/audit-illum-terrain/)
sky-malapert-year.png, sky-shackleton-year.png, sky-cr-90d.png, sky-cr-30d.png, illum-cr-30d-page.png, illum-shackleton-rim-full.png, terrain-thresholds.png, terrain-relief4x.png, terrain-amundsen1-loaded.png, terrain-mobile-scene.png, mobile-windows-crop.png, mobile-tables-crop.png, mobile-terrain-table-crop.png, mobile-terrain-form-crop.png.
