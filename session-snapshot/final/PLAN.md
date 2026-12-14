# LUNARSEYE — picture & infographic improvement plan

**Status: plan only.** No application code was changed. Every planned picture in this folder is a mock-up rendered from the app's real data
(LOLA terrain, computed Sun/Earth geometry, the saved API responses). Illustrative parts are labelled on the pictures.

* `00-overview.png` — the whole plan on one page: now → planned 2D → planned 3D for every picture.
* `01-planned-2D.png`, `02-planned-3D.png` — all planned 2D / 3D pictures, larger, with numbered notes.
* `unit-NN-<name>.png` — one detailed board per picture (what is wrong today, what changes, how to build it).
* `pictures/<name>/after-2d.png`, `after-3d.png` — the individual full-resolution mock-ups.

Colour is data in this product (gold = sunlight, blue = Earth in view, brown = terrain, green/red/orange only for limits and assumptions, purple = model).
The plan keeps that rule, keeps the evidence tags (OBS / DERIVED / MODEL / CALC / ASSUMED / PLACEHOLDER) on every number, and adds six rules every picture follows:
a plain-words headline computed from the data; labels on the picture instead of a legend; a "how to read this" box; trust tags on numbers; one colour = one meaning; 2D to read and 3D to explore, carrying the same numbers.

## 1. Where are the 27 sites? The Overview Moon picture, redesigned

*A pole-centred south-pole map and a lit 3D Moon cap, both showing all 27 sites ranked by sunlight with Connecting ridge selected.*

**What is hard to read today**
- The globe is zoomed so tightly that it reads as a flat grey crop: you cannot tell it is a sphere, where the pole is, or that it is the south pole.
- The 27 sites are identical unlabelled white dots: no names, no ranking, no size or colour meaning, and Connecting ridge (the selected site) is not marked.
- No graticule, no 80/85 degree S rings, no 0/90 degree E compass, no scale bar and no legend, so nobody can read distance or direction.
- The markers sit in the darkest part of the picture even when the numbers beside it say the site is sunlit, so the hero picture contradicts the numbers.
- The day/night line and the Sun and Earth directions are not shown or explained, and there is no 'where on the Moon is this' context.
- The Terrain page tile (+-125 km) misses 5 of the 27 sites; the Overview has no map that shows all 27 at once.

**Planned — 2D**
1. **Pole-centred map with graticule** — A polar stereographic map of the cap south of 80 degrees S with the 85 and 80 degree S rings, spokes every 30 degrees labelled 0 to 330 degrees E, a pole marker, a compass and a 50 km scale bar; the relief carries a visible umber height tint (LOLA) under a labelled synthetic light.
2. **All 27 sites as ranked, coloured dots** — Every candidate tile is a numbered dot whose number is its sunlight rank and whose gold shade is its share of 2027 with the Sun above the skyline; identical coordinates (8 and 9) merge into one marker flagged '2 sites'.
3. **Connecting ridge is selected everywhere** — The app's default site carries a dashed white ring, a 'SELECTED' card, a highlighted row in the ranked list, a ringed dot in the share strip and its tile-centre coordinates (89.463 degrees S, 222.510 degrees E) in the sub-headline.
4. **x2.2 lens on the crowded centre** — A magnifier over the empty lower map shows the central 46.5 km (8 sites) at x2.2 with 89 degree S ring, 20 km scale and numbered dots, so the selected site and its neighbour #25 no longer touch and nothing is hidden.
5. **Collision-free direct labels** — Names with sunlit share and distance sit beside the key sites (Connecting ridge, Peak near Shackleton, Shackleton rim, Malapert massif, de Gerlache-Kocher massif, Amundsen 1) with leader lines that never cross, keep a 6 px gap and never graze the 80 degree S rim.
6. **Real Sun, Earth and day/night line** — Gold Sun arrow, blue Earth arrow and the dashed day/night line are drawn for 2027-01-01 00:00 UTC; the Sun card also gives the sub-solar point (1.01 degrees S, 263.12 degrees E) and the Earth card says 'below the horizon, not in view now'.
7. **'Where on the Moon' thumbnail** — A lit Moon disc (south up, the same view as the 3D inset) shows the 80 degree S region (0.76 % of the surface) and the 6.1 degree cap that holds all 27 tiles.
8. **Ranked list tied to the dots** — The 27 sites ranked by sunlit share with a bar, the sunlit and Earth-in-view percentages (Earth column carries a CALC chip) and a dot-strip of the whole range with its median.
9. **Insight headline from the data** — One sentence states the takeaway with computed numbers at 28 px (all within 185 km, 23-fold range, 88.3 % down to 3.8 %) and a CALC evidence chip.
10. **How to read and honesty note** — A dashed 'how to read this' box and a note that tiles are DEM centres, shading is illustration, the thumbnail is the NASA SVS colour map (visualization only), Earth means geometric line of sight and ranks are not a recommendation, all at 13 px.
11. **Earth column says when Earth is never in view** — Sites where Earth is never above the horizon in 2027 (#11 and #25, a 365-day outage) show a slashed-circle mark before 0.0 %, explained in the footnote.

**Planned — 3D**
1. **Real relief and real cast shadows** — The LOLA 480 m relief (x3 exaggerated, labelled) sits on a sphere textured with the NASA SVS colour map and is lit by the real Sun with terrain shadows; the fill light is low and neutral so the night half is about half as bright as the lit half.
2. **Pin height and colour = sunlit share** — Each of the 27 sites is a thin pin whose length and gold shade encode its share of 2027 in sunlight, with the same numbers as the 2D map; heads keep a 6 px gap and the sub-headline says colour is the annual share, not the light now.
3. **Selected site and top-ranked labels** — Connecting ridge has the largest pin, a dashed ring and a SELECTED card; ranks 1, 2, 4, 5 and the darkest site are labelled with collision-free cards whose leaders are at most 131 px long and never cross a pin stem.
4. **Sun ray and a short Earth stub** — A gold ray leaves Connecting ridge along the real Sun azimuth and elevation; the Earth direction is a short hollow-headed stub that the terrain hides where it runs under the ground, because Earth is 6.7 degrees below the horizon at this instant.
5. **Day/night line** — The terminator is drawn as a dashed line and labelled DAY | NIGHT; the headline says it passes 31 km from the pole and the night half is visibly darker.
6. **Whole-Moon inset** — A small lit Moon seen from the same viewpoint (south up, same as the 2D thumbnail) shows where the cap sits on the Moon, with the 80 and 75 degree S rings.
7. **Same ranked list as the 2D map** — The right panel repeats the ranking with the same numbers, highlights Connecting ridge and gives its tile-centre coordinates (89.463 degrees S, 222.510 degrees E).
8. **Rings, meridians and furniture** — 80 and 85 degree S rings, 0/90/180/270 degree E meridian tags, a pole marker, and a compass, view note and 50 km scale on a dark plate clear of the limb.
9. **How to read and legend** — A dashed-outline how-to box (including 'up the screen means farther, not higher in the sky') and a gold legend (3.8 % short to 88.3 % tall) explain the pins; pin length is marked as an illustration scale.
10. **Earth direction key card** — A blue key card with a hollow arrow reads 'Earth direction, 6.7 degrees below the horizon, not in view now, at Connecting ridge' (MODEL), so the short stub is never mistaken for a visible Earth.

**Real data behind it**
- sites.json: id, name, latitude_deg, longitude_deg (27 sites; demo flags); coordinates are DEM tile centres; the selected tile centre 89.463 S / 222.510 E is printed in both pictures
- compare-all-0/1/2.json (via loadSiteStats): cells.sun_illuminated_fraction, earth_visible_fraction, earth_longest_outage_s (365 d = never in view -> slashed-circle mark) (+ evidence.kind = calculation)
- timeline-connecting-ridge-30d.json (and shackleton, malapert): sun/earth azimuth_deg, elevation_deg, terrain horizon elevation, terrain_visible_fraction, line_of_sight at 2027-01-01 00:00 UTC; Earth direction evidence kind = model
- sun-year.json: Sun direction in MOON_ME and sub-solar point (1.01 S, 263.12 E) at the stated instant (JPL DE440 via SPICE, evidence kind = model); terminator great circle
- ldem-wide-480m.json/.i16: LOLA 480 m polar DEM, 75 S to 90 S (hillshade, height tint, height range, 3D relief mesh and cast shadows)
- tex/moon-color.jpg + tex/manifest.json: NASA SVS colour map (thumbnail, 3D whole-Moon inset and 3D sphere texture; visualization only)

**Honest labels**
- Hillshade in the 2D map uses a synthetic north-west light and is an illustration, not a measurement (chip 'SHADING: ILLUSTRATION'); the umber tint is the real LOLA height, mixed 40 % with the shading.
- Night side in the 2D map is a lit smooth sphere dimmed by the real Sun's smooth-sphere elevation; in 3D the neutral fill light is low (night half about half as bright as the lit half) and only the polar cap carries real terrain-cast shadows from the real Sun.
- 3D relief is exaggerated x3 (fading out beyond 437 km) and pin length is an illustration scale, not altitude; both are labelled.
- Dots are nudged by at most 10 px in the 2D map and the 3D heads are relaxed apart (at most 30 px); true centres are joined by thin connectors.
- Per-site 'lit now' is only known for the 3 demo sites; the pictures show the annual share for all 27 and the instant only for Connecting ridge.
- The Earth arrow is geometric line of sight only (not a radio link); at the stated instant Earth is 6.7 degrees below the horizon at Connecting ridge. In 3D the Earth direction is a short stub with a hollow head; where it runs under the ground it is drawn faint (x-ray).
- In the oblique 3D view up the screen means farther away, not higher in the sky; the how-to box says so.
- Ranks describe sunlight only; they are not a recommendation (that stays on Compare). Tiles are DEM centres, not landing points.
- Sun and Earth directions come from the three saved demo-site timelines (Sun cross-check vs sun-year.json 0.01 degrees; Earth spread 0.004 degrees).

**How to build it**
- Effort: L
- Files to change: `apps/web/src/viewport/moon-globe.tsx`, `apps/web/src/features/overview/overview.tsx`, `apps/web/src/shared/lib/globe/sun.ts`, `apps/web/src/app/globals.css`
- New components: PolarSiteMap (SVG/canvas polar stereographic map with graticule, rings, scale, compass), SiteDot with rank number and gold ramp, CentreLens (x2 magnifier), LabelLayout (collision-free label placer, ported from units/globe/layout.js), RankedSiteList with dot-strip, MoonLocatorThumb, three.js PolarCapScene (SVS texture + LOLA relief + shadow map + pins) behind a 2D | 3D toggle, EarthNeverInViewMark (slashed circle when the longest Earth outage equals the whole year)
- New data needed: LOLA 480 m polar tile covering 75 S to 90 S (ldem-wide-480m) so all 27 sites fit (the live +-125 km tile misses 5), Per-site sunlit share for all 27 already exists in compare-all; per-site 'lit now' would need a 27-site timeline (optional)
- Risks: Software WebGL shadow map of a 900x900 mesh is heavy on phones: use the 2D map by default and lazy-load the 3D view.; Label placement must run on resize and with the real site list; ported placer needs tests.; Relief exaggeration and illustration shading must stay labelled so they are never read as measurements.

## 2. Terrain: why Connecting ridge loses the Sun for 19.7 days (relief map + cross-section + 3D)

*The ground around Connecting ridge, coloured by height, lit by the real Sun at a mid-spell instant, with the Sun's line of sight drawn on it and cut into a profile that shows what blocks it.*

**What is hard to read today**
- The 3D scene is 66-80 % near-black (shadow floor ~6/255 on a 3/255 plate): craters, rims and the data edge dissolve into the background.
- All pins are identical white lollipops with no names; 5 of the 27 sites lie outside the +-125 km square and silently have no pin; coincident sites hide each other.
- No pole mark, latitude rings, compass, scale bar, height colour key or visible title; the HUD says 'LOLA 240 m' but the mesh is 653 m.
- Nothing explains WHY a site sees or loses the Sun: no Sun direction on the ground, no blocking ridge, no cross-section.
- The terrain-analysis numbers (5.45 deg, 7.31 deg, 0.45 m) sit in a table far from the picture with no scale, no plain words and no comparison with the other 26 sites.

**Planned — 2D**
1. **Insight headline** — One computed sentence gives the takeaway: Connecting ridge loses the Sun for up to 19.7 days (15 Apr to 4 May 2027) against 137.5 days on a flat Moon; the sub-line says the Sun sits 1.0 to 2.0 deg under the skyline and carries a CALC chip for the 6.9 % lit share.
2. **Relief map with a key for lit and shadow** — Height-tinted relief (grey-brown ramp, never cream) with 500 m / 1,000 m contours. Ground reached by the real Sun at 25 Apr 00:00 UTC (6.9 %) gets a gold tint AND a gold edge line, so lit is not confused with high; the key under the map names sunlit, in shadow, lit and shadow site pins and the latitude rings.
3. **Zoom inset tied to the map** — A dashed frame on the map and two hairlines lead to the x4.3 inset; the gold line is ticked every 5 km and labelled 'toward the Sun, bearing 92.7 deg (= 315.2 deg E on this map)', so the compass bearing and the map longitude are connected. Edge sites (Malapert massif) get half-markers.
4. **DEM sources stated, numbers reconciled** — The gauge header says heights and ranks come from the 240 m LOLA DEM and slope and roughness from the 20 m DEM, and that the live page shows 1,944.8 m (20 m) while this picture shows 1,942 m (240 m); 1,940 to 1,947 m inside the 50 m circle is written next to the height.
5. **Terrain numbers in plain words, 27-site context** — Height, slope, footprint slope, roughness and skyline are each a dot strip of the 27 catalogue sites with a rank sentence and a plain-words translation (5.45 deg = 9.5 m rise per 100 m); body text is 13 px, tick labels 11 px, map labels 12 px.
6. **Footprint to scale with an example limit** — The real 20 m cells inside the 50 m circle (16 cells) are drawn to scale, coloured by their own slope (3.1 to 7.8 deg), next to the outline of ONE 240 m cell (one height value, 2.4x wider, 144 of the 20 m cells). An ASSUMED example input 'max slope 8 deg' shows the verdict: p95 7.31 deg is within by 0.69 deg.
7. **Cross-section with A, B, C defined** — Profile along bearing 92.7 deg with the real ray, the Sun-disc band (+-0.26 deg), the flat horizon and the skyline. A = ridge top 0.2 km, 1,943 m, only 5.2 m above the ray (sets the skyline); B = ray next blocked at 35.0 km (ground 1,388 m, 50 m above the ray, 2.5 km from de Gerlache rim); C = highest crest 37.9 km, 1,798 m. The ladder is written out: Sun -1.57 < far crest C -0.85 < ridge top A -0.34 deg.
8. **Why 19.7 days** — The skyline against the Sun's whole path during the spell: the Sun stays 0.3 to 2.3 deg under the skyline from 15 Apr 05:00 to 4 May 21:00, with the shown instant marked (CALC and MODEL chips).

**Planned — 3D**
1. **Readable lighting, measured** — Real Sun with cast shadows plus a soft neutral fill and a faint fixed lamp (labelled 'not the Sun'). Terrain pixels measured on a bare render: 10th percentile luminance 37/255 (was 20), median 50 (was 44), share under 20/255 0.1 % (was 13 %). Height ramp is the same grey-brown ramp as the 2D map; background lifted to #0b0f14 so the data edge reads.
2. **The ray, A, B and C** — The gold ray with a clear-air curtain down to the ground ends inside the far rim (dashed). Callouts: A ridge top 0.2 km, 1,943 m, 5.2 m above the ray; B ray next blocked 35.0 km, ground 1,388 m, 50 m above the ray, 2.5 km from de Gerlache rim; C highest crest 37.9 km, 1,798 m, at -0.85 deg above the Sun's -1.57 deg. The how-to states the ladder and that A sets the skyline.
3. **Named pins, ring labels** — Collision-avoided pin names with leaders that avoid other labels; latitude rings are brighter dashed lines (legend row) with 12 px labels kept at least 12 px clear of site labels.
4. **Edge arrows that point the right way** — Sites outside the square get a real arrow on the frame edge they project to (top edge for Malapert crater 1, Nobile rim 2, Amundsen rim; right edge for Amundsen 1 and Idel'son L crater 1), in the same order as the sites, with 'distance from the pole, toward N deg E' on the label.
5. **Planned view controls** — Product-style segmented toolbar (Light: Real Sun / Relief lamp, Height: True / x2 / x3, View: Oblique / Top / To Sun / From site / Reset) with the active state set for each picture and the hint 'Drag = rotate, scroll = zoom'; marked by the Planned design chip.
6. **Legend, locator, compass** — Height colour bar with real min/max, sunlit/shadow share (CALC), pin and ray keys, light note, mesh note (480 m from the 240 m DEM, live app 653 m), scale bar, 'Where is this view?' locator and a compass with no north.
7. **Extra: along the ray (To Sun preset)** — extra-3d-along-ray.png: low oblique camera beside the site looking along the Sun track, height x3, km ticks at 10/20/30 km, the gold curtain over the valley and the far rim rising to meet the ray at B and C.

**Real data behind it**
- data/raw/ldem_75s_240m.img: native LOLA 240 m heights (scene crop 1042x1042, profile along the Sun azimuth, cast-shadow ray march, crater floor)
- timeline-connecting-ridge-year.json: sun.visible fraction/azimuth/elevation/terrain_horizon_elevation_deg/astronomical summary, horizon min/max, earth az/el/line_of_sight
- sun-year.json: direction_moon_me, subsolar longitude (Sun compass, shadow instant)
- sites.json: 27 sites lat/lon (in/out of the +-125 km square, names, distance from the pole)
- compare-all-{0,1,2}.json: surface_height_m, slope_at_site_deg, slope_p95_deg, roughness_rms_m, horizon_min/max_deg for all 27 sites (dot strips and ranks)
- timeline-{shackleton,malapert}-year.json: Sun visibility of the other two demo sites at the same instant
- terrain-connecting-ridge.json: height_m, slope_at_site, footprint slope mean/p95/max, roughness_rms_m, cell_count, radius_m (used to verify the footprint figure: 16 cells, mean 5.42, p95 7.31, max 7.83, roughness 0.45)
- assets/terrain-dem20-connecting-ridge.f32/.json: the real 20 m PGDA window (400x400, copied from the summary DEM asset) for the footprint figure; the same cells reproduce the API footprint exactly
- compare-all-*.json surface_height_m = LDEM_75S_240M (240 m); slope and roughness = 20 m PGDA (stated on the picture)

**Honest labels**
- Relief shading (hillshade, height tint, relief lamp mode) is an illustration, labelled on the pictures; only the gold-tinted lit ground and cast shadows come from the real Sun.
- Cast shadows treat the Sun as a point (centre of the disc, which has radius 0.264 deg) on the 240 m LOLA raster; 6.9 % lit and the per-site lit/shadow colours are computed this way, not API values.
- A rests on one 240 m DEM sample: the code gives a 5.2 m rise (ground 1,942.8 m vs ray 1,937.6 m), not the 2.8 m of the earlier note; a finer DEM could move it. B has a 50 m margin; the 3D x2 picture cannot show 50 m. The skyline -0.34 deg is the API's terrain_horizon_elevation_deg.
- The footprint figure is computed from the real 20 m window and checked against the API (16 cells, mean 5.42, p95 7.31, max 7.83 deg). The example limit 'max slope 8 deg' is ASSUMED: the app ships no limit.
- The 3D mesh is 480 m (every 2nd cell) with height x2 (x3 in the along-ray extra); the ray and curtain use the same factor, so slopes look steeper than reality. Pins are not to scale; the toolbar is a planned design, not a working control.
- The 2D cross-section is exaggerated x4.9 vertically (stated on the chart). Coordinates are DEM tile centres, not landing points. Earth is only a geometric az/el, no radio-link claim.

**How to build it**
- Effort: L
- Files to change: `apps/web/src/viewport/terrain-scene.tsx`, `apps/web/src/features/terrain/terrain.tsx`, `apps/web/src/shared/lib/terrain/polar.ts`, `apps/web/src/features/terrain/terrain-analysis.tsx (new gauges)`, `apps/web/src/app/app.css (HUD, legend)`
- New components: ReliefMap2D (relief + contours + shadow veil + site labels), SunProfile (cross-section toward the Sun), SkylineVsSunPath, SiteDotStrip / MetricGauge (27-site context), TerrainLegend (colour bar, light note, scale bar), CameraLocator, PinLabel with collision avoidance + edge arrows, FootprintToScale (20 m cells, 240 m cell outline, 50 m ring, limit gauge), RayFence3D (curtain + A/B/C callouts, km ticks), ViewToolbar (segmented Light / Height / View presets), EdgeArrows with map direction
- New data needed: Profile along the Sun azimuth and the first/second blocker distances: compute client-side from the served scene grid (653 m, coarse) or, better, a new endpoint /terrain/profile?site&azimuth on the 240 m DEM, A binary 16-bit height tile for the 480 m (or 240 m) mesh instead of the 384x384 JSON, so the 3D and the cast shadows are no coarser than the product named in the HUD, The 20 m height window around the site (already in the summary DEM asset) served to the client for the footprint figure
- Risks: Client-side cast shadows over a 1042x1042 grid cost about 1.5 s in a desktop browser: precompute per frame range or run in a worker/GPU shadow map; Label collision avoidance must run on camera change in the interactive 3D; The 2D page is 1,040 px tall at 1,152 px wide: needs a responsive stack for phones

## 3. Sky from the site: when the ridge hides the Sun, and what the Earth does

*Stand on Connecting ridge and see the real 360-degree skyline, the Sun's 30-day track and the Earth's loop, with the longest dark spell (19.7 days) and the exact visible share of each disc at the cursor, all computed from the hourly 2027 timeline.*

**What is hard to read today**
- The sky chart shows only a squeezed +/-8 degree azimuth strip, so nothing reads as a sky: you cannot tell where north is or how far round the compass the Sun travels.
- The Sun is a hatched band and the Earth a vertical blue band, so there is no sense of a moving disc, no days, and no direction of travel.
- The legend sits below the chart and nothing is labelled directly; the skyline silhouette is unlabelled, so a reader does not know that the brown shape is the real ground edge.
- There is no 'when' axis: you cannot see when the Sun is hidden for weeks, and 'partly hidden' is never explained.
- The Sun and Earth discs are not shown at true size next to the ridge, and there is no takeaway headline that says what the picture means.
- The vertical exaggeration is not stated anywhere, so the +/-2 degree Sun swing looks like a big climb.

**Planned — 2D**
1. **Computed takeaway headline** — The headline is written from the data: the Sun never climbs above 2.05 degrees and the terrain skyline hides it for up to 19.7 days in a row (15 Apr to 4 May 2027). Hero site is Connecting ridge, with the cursor inside that dark spell. Every key number is large and coloured by what it measures.
2. **Full 360 degree panorama with a compass axis** — The strip becomes a full-circle panorama (N, NE, E ... NW) with the real skyline as a filled brown ground shape, so the dark spell can be read as the Sun sinking behind it.
3. **Printed vertical stretch** — Heights are drawn x7 (computed from the plot scale, not typed) and 'elevation, stretched x7' runs up the axis and again in the how-to, so the small Sun swing is readable and nobody mistakes it for true scale. A dashed 0 degree line is labelled 'level horizon (a flat Moon)'.
4. **Skyline extremes labelled** — The highest (+1.29 deg at az 17 deg) and the lowest (-3.36 deg at az 306 deg) points of the real skyline carry value labels with a dot on the skyline, so the brown shape is anchored to numbers.
5. **Sun track with day dots, dates and direction** — One dot per day, dates placed by the collision-free label placer (no label touches a dot, a line, the dashed Earth box or the plot edge; labels with no free spot are dropped, not overprinted), chevrons for the direction of travel. Hidden days are dashed and hatched, whole discs solid gold. The label says 'bright trail 13 Apr to 13 May'.
6. **Earth's own loop, with both ranges named** — The Earth stays in a narrow band (az 130 to 145 deg) and loops up and down. The label states both ranges so they cannot be confused: 'this loop: +5.9 deg (6 May) to -7.3 deg (22 Apr)' for the 30 days drawn, and 'dashed box: all 2027, +6.2 to -7.5 deg' for the year. It is blue and hatched when cut by the ridge.
7. **Key-event callout and dark-spell bracket** — A callout at the cursor states 'Sun behind the ridge: 0 % visible'. A bracket under the panorama spans the 239 degrees of azimuth the Sun crosses while hidden (15 Apr 05:00 to 4 May 21:00 UTC).
8. **Other passes as faint ribbons, pass list by height** — The other 11 passes of the year are faint gold lines. The list at the right edge gives the month each pass starts, ordered by height (not by date) with the pass of the cursor in bold white; the how-to explains this. Bright = the 30 days around the cursor (the dashed box on the year strip), faint = the other 11 passes.
9. **How-to box outside the plot** — A 'How to read this' box with the legend lives under the plot, never over it, so nothing in the plot is overprinted at the right edge. It explains the stretch, the right-to-left time direction, the bold pass and the bright/faint rule.
10. **Readout table at the cursor** — A small table (azimuth, elevation, skyline height, visible share) for the Sun and the Earth at the cursor, with a one-line plain-words caption: 'skyline = the ground's edge in that compass direction; a body below it is hidden, a body across it is partly hidden'.
11. **2027 time strip** — A year strip puts the 13 sunlit windows, the longest dark spell and the Earth's longest outage (12.7 days, 24 Jan to 6 Feb) on one 'when' axis. The dashed box is labelled 'plot window 13 Apr to 13 May' so it is clear which 30 days the panorama shows.
12. **True-size disc panels** — Two panels draw the Sun (0.53 deg) and the Earth (1.97 deg) at true size against the ridge: the Sun is fully hidden 0.57 deg under the skyline; the Earth is 56 % visible with the hidden 44 % hatched. Text is 13 px or more.
13. **Share bars and three-way line-of-sight split** — Bars show whole / partly hidden / hidden shares of 2027 for the Sun, and whole / cut by ridge / blocked by terrain / below horizon for the Earth, so 'partly hidden' is explained with a number. The Sun note says the longest sunlit window lasts at least 154.5 days (it is still going when the data ends).

**Planned — 3D**
1. **Stand on the site: the real skyline as a horizon ring** — First-person three.js view from the ridge (eye 2 m), looking south with a 104 degree field of view and the camera pitched a little down so the whole Earth loop clears the header. The brown ground is the real 1440-sample horizon mask from the 240 m DEM, not an invention.
2. **Sun track as an arc with day dots** — The Sun's 30-day track is a gold arc with one dot per day and dates; solid when the whole disc is above the ridge, dashed and hatched when hidden. It runs right to left, 12.2 degrees of azimuth a day. The label says 'trail 13 Apr to 13 May'.
3. **Earth's loop as its own arc, fully in view** — The Earth's 30-day loop is a blue arc with day dots, swinging +5.9 deg (6 May) to -7.3 deg (22 Apr); the top of the loop now sits well below the header, and the Earth at the cursor is 56 % visible with the ridge-cut part hatched.
4. **Discs at the cursor, exactly x3 and labelled so** — Sun and Earth are drawn at the cursor with the visible part solid and the hidden part hatched (dashed outline if fully hidden). Every disc is exactly 3 times its true angular size (the same factor as the height stretch), so the ridge cuts it in the true proportion; the labels say 'drawn x3', and a dashed ring inside the Earth shows its true size. Day dots are fixed 6 px markers.
5. **Key event callout with the Sun's numbers** — 'Sun behind the ridge: 0 % visible', hidden since 15 Apr 05:00 UTC, plus 'disc 0.53 deg wide, drawn x3, ridge line 0.57 deg above its top' in the same box (the separate Sun label is gone). Spell start and end (4 May 21:00 UTC) are named next to the track.
6. **Ruler, scale and highest point** — An azimuth ruler along the bottom, a +/-2 degree elevation scale with the 0 degree level horizon, and a dashed line for the highest the Sun ever gets in 2027 (+2.05 deg, 26 Oct). The scale is stated in the foot note: 'true degrees drawn x3 taller, discs x3 larger'.
7. **Skyline named on the picture** — A white label 'Skyline = edge of the ground, real mask, 240 m LOLA DEM, rays to 200 km' points at the brown rim, so nobody has to guess what the brown shape is.
8. **Sky dial and a readable how-to** — A larger sky dial (north up) shows where you are looking with a view wedge; its elevation ring labels now step around the rings so they never sit on a dot or on the skyline marks. The how-to has a two-column legend and states that other pictures use other stretches (2D x7, phone x5): angles differ, the numbers do not.
9. **Readout and share bars** — The HUD readout repeats the cursor numbers (azimuth, elevation, skyline, visible) and shares of 2027 (Sun up 73.5 %, Earth up 54.2 %, both 43.4 %, neither 15.7 %), so the 3D and 2D agree to the digit; all text is 13 px or more.
10. **Whole sky from outside (extra view)** — An extra dome view (extra-dome.png) shows the whole horizon ring at once: the Sun's lap, the thin dashed 239 degree arc of it that is hidden (with 'hidden from 15 Apr 05:00' and 'back 4 May 21:00' at its ends), the Earth's loop and your first-person field of view. It shows that the Sun circles the whole horizon every 29.5 days but never climbs above 2.05 degrees.
11. **Phone version (IL-9)** — A 390 px layout (extra-phone.png) with the sky dial first (stretched x5, computed), then the how-to, the cursor readout and the Sun / Earth cards with true-size disc panels; the headline now says 2.05 degrees like the other pictures.

**Real data behind it**
- data/timeline-connecting-ridge-year.json (8761 hourly samples, 2027): horizon.azimuth_deg / elevation_deg; sun and earth azimuth_deg, elevation_deg, angular_radius_deg, terrain_visible_fraction, astronomical_visible_fraction, terrain_horizon_elevation_deg, line_of_sight
- data/timeline-connecting-ridge-90d and 30d: summaries and windows via loadSky()
- Hero cursor: 2027-04-15T18:00Z at Connecting ridge (89.463 S, 222.510 E)

**Honest labels**
- Earth visibility is geometric line of sight only, not a radio link.
- Coordinates are DEM tile centres, not landing points.
- The vertical stretch is printed on each picture (x7 in the 2D, x3 in the 3D and the dome, x5 in the phone dial, all computed); the 3D how-to also says the other pictures use other stretches. In the 3D the discs are exactly x3 larger than life (same factor as the height stretch) and a dashed ring shows the Earth's true size; the true-size panels in the 2D and phone are the reference.
- The dome shading and the wall extrusion are schematic and marked ILLUSTRATION.
- Every position, date, percentage, duration and stretch factor is computed from the real timeline in code; nothing result-like is hard-coded.
- The skyline is the 240 m LOLA DEM mask: 1440 azimuths, rays to 200 km, eye height 2 m.
- Sun and Earth positions come from JPL DE440 ephemerides as stated in the 2D footer.
- Rendered with software WebGL in the harness; on a real GPU the shading will look the same or smoother.

**How to build it**
- Effort: M for the 2D panorama, dial and disc panels; L for the 3D views.
- Files to change: `apps/web/src/features/illumination/sky-chart.tsx`, `apps/web/src/features/illumination/illumination.tsx`, `apps/web/src/features/timeline/disk-view.tsx`
- New components: SkyPanorama (360 degree skyline + tracks), SkyDial (polar compass view), DiscCloseup (true-size disc vs ridge), ShareBar (whole / partly hidden / hidden), SkyDome3D and SkyFirstPerson3D (three.js), LabelPlacer (collision-free label layout)
- New data needed: N, o, n, e, :,  , e, v, e, r, y, t, h, i, n, g,  , i, s,  , c, o, m, p, u, t, e, d,  , f, r, o, m,  , t, h, e,  , e, x, i, s, t, i, n, g,  , t, i, m, e, l, i, n, e,  , a, n, d,  , h, o, r, i, z, o, n,  , a, r, r, a, y, s, .
- Risks: L; a; b; e; l;  ; p; l; a; c; e; m; e; n; t;  ; o; n;  ; n; a; r; r; o; w;  ; s; c; r; e; e; n; s;  ; (; l; a; b; e; l; s;  ; t; h; a; t;  ; f; i; n; d;  ; n; o;  ; f; r; e; e;  ; s; p; o; t;  ; a; r; e;  ; d; r; o; p; p; e; d;  ; o; n;  ; p; u; r; p; o; s; e; ); ,;  ; t; h; r; e; e; .; j; s;  ; p; e; r; f; o; r; m; a; n; c; e;  ; o; n;  ; l; o; w; -; e; n; d;  ; G; P; U; s; ,;  ; k; e; e; p; i; n; g;  ; t; h; e;  ; s; t; r; e; t; c; h;  ; f; a; c; t; o; r; s;  ; a; n; d;  ; t; h; e;  ; p; r; i; n; t; e; d;  ; n; o; t; e; s;  ; i; n;  ; s; y; n; c; ,;  ; d; i; s; c; s;  ; d; r; a; w; n;  ; l; a; r; g; e; r;  ; t; h; a; n;  ; l; i; f; e;  ; i; n;  ; 3; D;  ; b; e; i; n; g;  ; m; i; s; t; a; k; e; n;  ; f; o; r;  ; t; r; u; e;  ; s; i; z; e;  ; (; m; i; t; i; g; a; t; e; d;  ; b; y;  ; '; d; r; a; w; n;  ; x; 3; ';  ; l; a; b; e; l; s;  ; a; n; d;  ; t; h; e;  ; d; a; s; h; e; d;  ; t; r; u; e; -; s; i; z; e;  ; r; i; n; g; ); .

## 4. When is the Sun / the Earth available? Sun & Earth calendar (Connecting ridge, 2027)

*A 365-day calendar plus a 3D skyline landscape that answer in ten seconds: the Sun is up 73.5 % of 2027, the longest dark spell is 19.7 days (15 Apr to 4 May), Earth is in line of sight 54.2 % of the time and never longer than 15.4 days.*

**What is hard to read today**
- The Sun lanes (yellow vs brown squiggles and a filled step area with black gaps) are expert-only: you cannot tell how long the longest dark spell is or when it happens.
- The Earth lanes (blue sinusoid and trapezoids) have no takeaway: nothing says Earth is gone for up to 12.7 days or comes back every 27 days.
- There is no calendar structure (months, hour of day) and the longest bright and dark spells are not marked or dated.
- The 'at cursor' read-out is a wall of values with no plain-language summary, no jump controls and '90 days / 30 days' always mean the first days of January.
- The Earth disc view is an empty dark-brown box with a dashed circle when Earth is below the horizon, which looks like a bug.
- There is no headline sentence and no Sun-and-Earth-together number, although both come straight from the two returned series.

**Planned — 2D**
1. **Plain-language headline** — One generated sentence states the takeaway with real numbers (Sun above the skyline about three-quarters of 2027 = 73.5 %, dark spells up to 19.7 days, Earth in view 54.2 %, never more than 15.4 days in a row) plus its CALC chip.
2. **Four answer tiles** — Sun above skyline 73.5 % (flat Moon 57.3 %, terrain adds 16.2 points), longest dark spell 19.7 d with dates, Earth in line of sight 54.2 %, Sun and Earth together 43.4 % labelled 'from the two series'.
3. **Hours-lit-per-day strip with durations** — A strip above the heat grid shows hours lit per day; every bar of 5 days or more carries its length, and the last sunlit window gets an open arrow: 154.5 d from 30 Jul 12:00, still lit at year end.
4. **Longest dark spell outlined and dated** — A white outline in the strip and in the grid plus a pill say '19.7 days, 15 Apr 05:00 to 4 May 21:00 UTC'; the other three spells (19.0 to 19.6 d, one every 29.4 d) are labelled too.
5. **Flat-Moon comparison** — A dotted-outline bar (no fill, no hatch) sits under the Sun strip and shows what the same year would be without terrain: a 137.5 d dark spell (7 Mar to 23 Jul), so the skyline's effect is visible, not just stated. The cursor line stops short of it so the label stays clear.
6. **Earth lane with a three-state key** — Blue = in line of sight, grey outline = below the horizon (4 014 h), brown hatch = blocked by terrain (0 h); the longest gap (12.7 d, 24 Jan to 6 Feb) and longest pass (15.4 d, 11 to 27 Sep) are named on the lane.
7. **Both / neither lanes** — Two neutral lanes (no new hue; 'both' is solid light grey with dark durations, 'neither' is an outline) show Sun and Earth together 43.4 % of hours (longest 15.4 d) and neither 15.7 % (longest 12.3 d from 20 Mar), labelled as arithmetic on the two series.
8. **Scrub bar and jump chips** — A cursor thumb sits directly under the chart ('drag the thumb or click any bar') with Jump to -1 d / +1 d / Next Sun window / Next dark spell / Next Earth rise, each showing its UTC date, plus a Play button and a speed control (1h/s, 6h/s, 1d/s, 5d/s) drawn static (planned interaction).
9. **One compact read-out with side-view discs** — The wall of values becomes one card per body; when a body is below the skyline a small side-view diagram shows the degrees below (Sun 1.8 deg below), not an empty box. Both discs use one common scale (1 deg bar) so Sun and Earth sizes compare honestly.
10. **How to read this and Honest by design** — A dashed key explains column, row, number, open arrow and outline in two lines; the honesty note says line of sight is geometric, the skyline is the 240 m LOLA horizon, coordinates are tile centres.
11. **Window control with a month picker** — Year 2027 / 90 days / 30 days is drawn as the product's segmented control, and a 'Starts' month picker fixes today's confusion that 90 and 30 days always mean the first days of January (planned).

**Planned — 3D**
1. **Headline: an outage is a trench** — The same generated sentence and the same numbers as the 2D calendar, told as a landscape: the Sun's wall has a notch every lunar day, Earth stands as 14 separate blocks.
2. **Same four answer tiles** — 73.5 % / 19.7 d / 54.2 % / 43.4 %, identical to the 2D tiles.
3. **Longest bright spell as an open arrow** — A gold dimension arrow along the Sun wall, with its own card: 154.5 days from 30 Jul 12:00, still lit at year end (open arrow).
4. **Longest dark spell as a white glass trench** — The missing stretch of the Sun's wall is filled with white glass in its exact stair-step shape and measured with a dimension line along the front: 19.7 days, 15 Apr 05:00 to 4 May 21:00 UTC. The other trenches (19.2, 19.6, 19.0 and 6.7 d) each carry a pill with a stem and a dot on its own trench centre, at alternating depths, so no tag is ambiguous.
5. **Flat-Moon outlined box** — A solid grey 2.5 px outlined box with a faint fill and a hatched strip on the floor in front marks the 137.5 d dark spell (7 Mar to 23 Jul) a flat Moon would give; its card leader ends on a diamond marker at the box's front-left corner (7 Mar), away from the other tags. With terrain 40 % of those hours are lit.
6. **Earth walls: gap and longest pass** — A glass trench in the blue wall marks the 12.7 d gap (24 Jan to 6 Feb) and a blue dimension line the 15.4 d pass (11 to 27 Sep); each has its own card with a leader.
7. **Grey ribbon: both available** — A neutral light-grey ribbon in front of both walls shows Sun and Earth together 43.4 % of hours (same solid grey as the 2D both lane), with the neither numbers (15.7 %, up to 12.3 d) in its caption; its leader runs clear of the month labels.
8. **Cursor frame through both walls** — A white outline frame with a light vertical hatch cuts through both walls at 29 Apr 11:00 UTC, two outlined cells mark the 11:00 hour on the Sun and Earth walls, and a white '11' tick sits on both hour axes, so Sun and Earth are read at the same instant. White is used only for the cursor and the longest-outage glass is a separate, filled shape.
9. **Cursor card** — Sun hidden, 1.8 deg below the skyline; Earth 62 % in view: the same read-out as the 2D card in two lines; its leader ends on the top edge of the cursor frame and does not share a line with the dark-spell leader (128 px apart).
10. **How to read this** — One bar = one hour of one day, height = visible share of the disc, a gap in the wall is a trench whose length along the front is the number of days. New: 'Depth = UTC hour; near the pole it hardly changes within a day, so each day stands as a slab.' and 'the white frame is the cursor, shared by both walls'.
12. **Orbit hint (planned)** — Drag to orbit, scroll to zoom, click a bar to move the cursor, labelled PLANNED; extra-3d-orbit.png shows the same scene after an orbit (az -32, el 27).

**Real data behind it**
- timeline-connecting-ridge-year.json: sun.terrain_visible_fraction, sun.astronomical_visible_fraction (flat Moon), sun.azimuth_deg/elevation_deg/terrain_horizon_elevation_deg, sun.terrain.{visible_time_fraction,longest_hidden_s,longest_visible_s,longest_visible_censored}, earth.terrain_visible_fraction, earth.line_of_sight, earth.azimuth_deg/elevation_deg/terrain_horizon_elevation_deg, site, start_utc
- timeline-shackleton-year.json and timeline-malapert-year.json: the same fields (extra-sites.png only)
- all runs (dark spells, bright windows, Earth passes and gaps, both, neither) are computed in code from the 8 761 hourly samples with runsOf/longest

**Honest labels**
- Earth visibility is geometric line of sight only, not a radio link; stated in bold on every picture: the 2D footer, the 3D footer (after-3d.png, extra-3d-orbit.png) and the sites page.
- Skyline = terrain horizon from the 240 m LOLA model; smaller features are not resolved; stated on the 2D, 3D and sites pictures.
- Sun-and-Earth-together and neither are arithmetic on the two returned series and are labelled 'from the two series'.
- Coordinates are DEM tile centres, not landing points.
- Interactions (scrub, jump chips, month picker, click-a-bar, drag to orbit) are PLANNED and are drawn static; the pictures carry a PLANNED DESIGN chip.
- The 3D scene is a data landscape, not a rendering of the Moon; its camera, light and glass are illustration. The cursor instant (29 Apr 11:00 UTC) was picked inside the longest dark spell to show a hidden Sun.
- Elevation-versus-skyline curves are not drawn: they are replaced by the numeric clearance read-out in the cursor card (centre minus skyline, in degrees). An optional clearance sparkline under the Sun grid is planned, not drawn.
- Play and the speed control (1h/s, 6h/s, 1d/s, 5d/s) are drawn static as part of the planned scrub bar; they do not animate in the picture.

**How to build it**
- Effort: L
- Files to change: `apps/web/src/features/timeline/lanes.tsx`, `apps/web/src/features/timeline/timeline-panel.tsx`, `apps/web/src/features/timeline/disk-view.tsx`, `apps/web/src/features/timeline/summary.tsx`, `apps/web/src/app/app.css (calendar, tiles, jump chips)`
- New components: CalendarHeatGrid (canvas, day x UTC hour, gold and blue ramps), SpellStrip (hours lit per day with durations, open arrows), SpellOutline and callout pills, BothNeitherLanes, ScrubBar with JumpChips, PlayControl, SpeedSegmented (1h/s, 6h/s, 1d/s, 5d/s) and month picker, CursorReadout with SideViewDisc (one shared degrees-per-pixel scale for Sun and Earth, discScale), InsightHeadline generator (fraction to words), Timeline3D (three.js InstancedMesh, 2 x 8 760 bars, glass trench, camera presets), CursorFrame3D (hatched white outline frame + outlined hour cells, drawn as SVG hull of projected box corners because WebGL lines are 1 px)
- New data needed: none - everything is derived client-side from the existing hourly timeline response; a month picker can slice the year response or reuse the window start parameter
- Risks: Two InstancedMesh walls of 8 760 bars each are heavy on low-end phones: ship 2D by default and make 3D opt-in with a 2D fallback.; Hatch and outline encodings must stay colour-blind safe and be checked at 50 % zoom.; Text widths are measured in code, so fonts must be loaded before layout.; Both and neither are derived numbers and must always carry the 'from the two series' label.; At polar sites the hour-of-day axis carries little information (the bands are vertical); the grid must not imply a daily cycle.

## 5. At-a-glance side panel: Connecting ridge selected-site summary and terrain analysis

*A verdict sentence, four ranked hero metrics, Terrain-vs-Flat dumbbells, a skyline chart and a terrain-context kit replace the dense text tables, and a round relief model of the real 20 m terrain (unlit slope greys, a separate shadow layer of the real Sun, a 782 m drop arrow) shows where the site sits.*

**What is hard to read today**
- Dense two-column text tables: every number has the same weight and the eye has nowhere to start (overview side card).
- 'Terrain' and 'Flat' are never defined, and terrain giving MORE sun (73.5 % vs 57.3 %, 19.7 d vs 137.5 d of darkness) looks like an error.
- No plain-language verdict and no comparison with the other 26 sites, so 73.5 % cannot be judged.
- Longest sunlit run shows a bare '>=' with a cryptic note about bounds and no explanation of the year-end cut.
- Terrain analysis (slope, roughness, height) is a table of bare numbers with no picture, no scale and no meaning in plain words.
- The horizon is a two-row table (-3.36 to +1.29 deg) instead of a skyline you can see.

**Planned — 2D**
1. **Plain-language verdict** — One generated sentence names Connecting ridge's rank among the 27 sites for sunlight, Earth view and gentleness, with the rule for the words printed in the footer.
2. **Hero gauges with the flat-Moon tick** — 73.5 % sunlit and 54.2 % Earth-in-view are big mono numbers in ring gauges, each with a white tick for the flat-Moon value (57.3 % / 49.8 %), the change chip (+16.2 pts / +4.4 pts) and a rank pill (3rd / 6th of 27). Under the gauges, on the first screen: 'Any hour with part of the Sun's disc up counts as sunlit' and 'Geometric line of sight only, not a radio link'.
3. **Year barcode with the longest spells outlined** — Two one-line barcodes of every hour of 2027 show the longest dark spell (19.7 d, 15 Apr to 4 May) and the longest Earth outage (12.7 d, 24 Jan to 6 Feb) boxed and dated.
4. **Dot strip: this site against the other 26** — Every hero metric has a 27-dot strip with this site as the white-ringed dot and the median dashed, so '73.5 %' is no longer a number without context. The two longest-spell strips use a log axis and say 'log scale'.
5. **Terrain vs Flat Moon defined and drawn as dumbbells** — The live panel's ten Terrain/Flat numbers keep their values but each row gets a hollow-tick-to-dot dumbbell, a change chip (+16.2 pts, -117.8 d) and a rank, with a flipping sentence that explains why terrain helps here. The Terrain and Flat Moon stacked bars are computed from the hourly series and sum to 100 % (62.6 / 10.9 / 26.5 and 46.8 / 10.5 / 42.7); the hatched share is printed in a caption row under the bar.
6. **The sky from the site** — A 360 degree skyline chart with one dot per day for the Sun and the Earth shows the skyline (-3.36 to +1.29 deg), the sky a flat Moon would hide (hatched) and the cursor instant. Hidden Earth days are small and faint, so the note 'filled = in view, hollow = hidden' reads for both bodies. Replaces the horizon table; the Shackleton example says 99.9 % of directions below 0 deg.
7. **Terrain context kit with the footprint map** — Slope 5.5 deg = 9.5 m per 100 m, mean/p95/max ticks, bumpiness drawn against its 100 m ruler and height against all 27 sites, next to a map of the 16 cells of 20 m inside the 50 m ring. On the phone the map sits beside the slope number and rank, so no dead space is left.
8. **Dark spells and the next 30 days** — All dark spells longer than a day are listed with bars, and the next 30 days show the Sun and Earth visible windows with the cut ends marked.
9. **Rank rule, honesty and evidence legend** — The footer prints the rank rule (descriptive, no overall score), the geometric-line-of-sight warning, the DEM-tile-centre warning and the evidence chip meanings.
10. **Sun and Earth together** — One 100 % bar, computed from the two hourly series, splits the year into both (43.4 %), Sun only (30.1 %), Earth only (10.8 %) and neither (15.7 %).

**Planned — 3D**
11. **The site as a round relief model of the real 20 m terrain** — A 6 km round cut of the real 20 m LOLA height map at true scale (no vertical exaggeration). The surface colour is ONE thing only: slope in unlit greys (lighter = steeper, 0 to 25 deg) with brown height contours every 50 m. The real Sun's cast shadows are a separate neutral-dark layer (every shadowed texel is darker than any lit texel), so brightness no longer carries two meanings.
2. **Real Sun direction at the cursor instant** — A gold ray and marker give the Sun's real azimuth and elevation (40.6 deg, +1.4 deg) with the skyline there (+0.6 deg) and the verdict 'in view' in Sun gold. The shadow layer is cast from the same direction with the Sun's real angular radius (penumbra).
12. **Earth ray that dips below the horizon** — A dashed blue ray shows the Earth 6.7 deg below the horizon at the same instant, with the skyline there (-0.8 deg) and the verdict 'hidden'.
6. **The skyline as a thin ring with compass letters** — The real 1,440-direction skyline is drawn as a brown ring around the model with N/E/S/W marks (the ring is clipped around the close-up) and labels for the highest (+1.29 deg, NNE) and lowest (-3.36 deg, NW) ground.
5. **Flat-Moon horizon (dashed) and the hatched band** — A dashed ring marks 0 deg; where the brown ring dips under it (77 % of directions) the band is hatched: sky a flat Moon would hide but this terrain shows.
7. **Close-up of the 50 m footprint** — A x25 close-up shows the 50 m ring on the ground with the 16 DEM cells of 20 m that the slope and bumpiness figures use, and a 100 m scale bar. A caption says that at 20 m this ground is in shadow while the app's 240 m skyline counts the Sun as in view.
13. **The perch: an arrow 782 m down from the site's level** — A vertical arrow runs from the site-level plane to the lowest point of the 6 km window, labelled '782 m lower' (average drop 270 m). The headline gives the same reason as the 2D panel: higher than 95 % of the 250 km square, so the skyline dips below the flat horizon in 77 % of directions.
14. **1 km scale bar on the model** — A 1 km bar drawn with the model's own scale gives the true size of the 6 km disc (computed from the camera projection, 105 px = 1 km).
15. **Legend that keys slope, shadow, contours and rings** — One row keys the slope ramp (0 to 25 deg and more), the shadow of the real Sun, the 50 m height contours, the skyline / flat-Moon rings and the 50 m footprint ring. 'How to read this' states that shadows come from this 20 m terrain only.
4. **Rank badges against the other 26 sites** — Slope (17th of 27), bumpiness (18th of 27) and height (6th highest of 27) each get a number, a plain sentence and the same 27-dot strip as the 2D panel, in three cards of equal height. A key line explains the white ring, the dashed median and hollow dots beyond the axis ('5 sites > 10 deg').
9. **Labelled illustration and data sources** — The ring's radius is marked ILLUSTRATION (its heights are the real angles) and a two-line source note names the 20 m DEM (terrain model, shadows, slope, bumpiness) and the 240 m DEM (skyline, in view / hidden, ranks, height) plus the DEM-tile-centre caveat.

**Real data behind it**
- timeline-connecting-ridge-year.json: sun/earth azimuth_deg, elevation_deg, terrain_visible_fraction (8,761 hourly samples; the Terrain and Flat Moon stacked bars and the Sun-and-Earth-together bar are recounted from these), sun angular radius (penumbra of the 3D shadows), horizon.azimuth_deg/elevation_deg (1,440 directions), terrain/astronomical summaries (mean_visible_disk_fraction, visible_time_fraction, longest_hidden_s, longest_visible_s, visible_windows), line_of_sight
- timeline-connecting-ridge-30d.json: visible_windows for the next-30-days list
- timeline-shackleton-year.json, timeline-malapert-year.json: skyline of the two other demo sites (Shackleton 99.9 % below 0 deg is 1,438 of 1,440 directions)
- compare-all-0/1/2.json: sun_illuminated_fraction, sun_mean_visible_disk_fraction, sun_longest_hidden_s, earth_visible_fraction, earth_longest_outage_s, slope_at_site_deg, roughness_rms_m, surface_height_m for all 27 sites (dot strips, ranks, medians)
- terrain-connecting-ridge.json: slope_at_site, footprint (radius_m, cell_count, slope_mean/p95/max, roughness_rms_m, height_*), height_m
- scene-384.json: share of the 250 km square lower than the site (95 %), the reason sentence shared by the 2D and the 3D headline
- sites.json: name, latitude, longitude, region; sun-year.json: cross-check of the Sun's azimuth/elevation at the cursor
- assets/summary-dem20-connecting-ridge.f32 (+ .json): 400 x 400 window of 20 m LOLA heights (PGDA LDEM_80S_20MPP_ADJ.TIF, fetched by HTTP byte range with _work/fetch_dem20.py), used for the footprint map, the 3D relief, its slope colours, its 50 m contours, the 782 m / 270 m drop figures and the cast-shadow sweep

**Honest labels**
- 3D relief: heights are the real 20 m LOLA DEM (not upsampled, true scale, no vertical exaggeration). Surface colour is slope only (unlit); the shadow layer is the real Sun of 1 Jan 2027 00:00 UTC (az 40.6, el +1.4 deg, angular radius 0.27 deg) cast only by this 8 km, 400 x 400 window of 20 m terrain, so shadows from ground outside it are missing. The How-to box says 'cast by this 20 m terrain only'. About 52 % of the 6 km disc is shadowed at that instant.
- At 20 m the site cell itself is in shadow at the cursor instant (a 2.6 deg rise 100 m to the north-east), while the app's 240 m skyline (+0.6 deg) says the Sun is in view. This is a resolution effect, not an error; it is printed under the close-up instead of being hidden.
- 3D skyline ring: the radius (3.36 km) is a drawing choice and is labelled ILLUSTRATION; its heights are the real skyline angles (tan of the angle times the radius). Sun and Earth markers use their real azimuth and elevation on the same ring. The 782 m arrow and the 1 km bar are true to the model scale.
- The 20 m DEM window is NOT in the app's saved API data: it was downloaded once from PGDA. The live app already uses the same product for slope and roughness, so a new component would read it from the existing API, not from this file.
- Footprint figures (5.5 deg, 0.45 m, mean 5.4 / p95 7.3 / max 7.8 deg) come from the 20 m DEM; the skyline and the 1,942 m height from the 240 m one (the 20 m DEM says 1,945 m); both are printed on the pictures.
- Ranks are descriptive, rule printed (ties share a rank, 1st = most sunlight / gentlest / highest); there is no overall quality score. The 3D slope ramp saturates at 25 deg (the 2D footprint map at 10 deg) and each legend says so.
- Earth visibility is geometric line of sight only, not a radio link (now stated on the first screen too); coordinates are DEM tile centres, not landing points. 'Sun and Earth together / neither' and the Terrain / Flat Moon split bars are computed from the hourly series (shares sum to 100 %, largest-remainder rounding).
- The 3D headline uses the same reason as the 2D (95 % of the 250 km square), plus the 6 km window fact (98 %, 782 m lower, 270 m on average) which is a different, labelled quantity.

**How to build it**
- Effort: L
- Files to change: `apps/web/src/features/timeline/summary.tsx`, `apps/web/src/features/terrain/terrain.tsx`, `apps/web/src/features/sites/site-list.tsx`, `apps/web/src/app/app.css`
- New components: SummaryVerdict (rank-word rule + sentence), HeroGauge (ring gauge + flat-Moon tick + change chip), SiteDotStrip (27 dots, median, selected ring), YearBarcode (hourly canvas, longest run outline), TerrainFlatDumbbell row, SkylineSkyChart (360 deg skyline + daily Sun/Earth dots), FootprintMap (20 m cells, 50 m ring), Optional: SiteReliefModel (three.js, 6 km round DEM cut, unlit slope texture + separate cast-shadow layer of the real Sun)
- New data needed: none for the 2D panel (everything comes from the timeline, compare and terrain responses already fetched), 3D relief model: a 6 km window of the 20 m DEM per site (about 0.64 MB float32 or 0.16 MB int16) from the existing terrain service
- Risks: The panel is long (about 4,000 px at 520 px wide): fold the lower cards behind expanders on desktop, keep the first screen to verdict + hero gauges.; Rank words must stay descriptive; the footer rule must ship with the sentence.; Canvas barcodes and dot strips need a text alternative for screen readers.; The 3D model needs WebGL, a 20 m DEM fetch and a cast-shadow sweep (about 0.7 s for 400 x 400 cells in the browser; do it in a worker or precompute); keep it behind a 'Show relief model' toggle.; At 20 m the site can be shaded while the 240 m skyline says in view: keep the caption or use one resolution for both.

## 6. Compare sites: who wins, why, and what it costs

*Three candidate sites ranked on one 0-100 mission-fit scale, with the gap explained measure by measure, a robustness check, and what the winner gives up.*

**What is hard to read today**
- The recommendation is paragraphs plus a matrix of raw numbers: no picture shows how close the sites are.
- You cannot see why #1 beats #2: the points per measure are buried in text.
- Robustness (6 of 6 priority changes hold) and trade-offs are text only.
- No map shows where the compared sites are on the pole.
- Sun and Earth availability over the year is not drawn, only summarised as one number.
- The 27-site catalogue is hard to scan against the three chosen.

**Planned — 2D**
1. **Plain-language headline** — Headline computed from the data: who wins, the share of 2027 in sunlight, and the one trade-off that matters.
2. **Mission-fit ladder** — Each site's 0-100 score is drawn as a bar split into its 8 weighted measures (gold sunlight, blue Earth, grey landing safety), with the % share of the 100 points printed under each measure name.
3. **Year strips under each bar** — One cell is one UTC day of Sun and of Earth in view, with the longest dark spell and longest Earth gap boxed and dated.
4. **Why #1 beats #2** — A waterfall of the 13.2-point gap, one row per measure, headed 'values: Peak near Shackleton vs Connecting ridge' and 'points'.
5. **Does the pick hold** — 6 of 6 one-step priority changes keep the same winner; a caution-style note shows that another 9-site batch holds in only 4 of 6 and names the changes that flip it.
6. **What it gives up** — The real trade-offs of the pick, with numbers and lower bounds marked.
7. **Measures table with neutral best/worst marks** — Best of the three is a filled up-triangle and worst an outlined down-triangle in neutral grey (a rank, not a pass or fail; red and green stay reserved for limits); lower bounds are orange.
8. **Strips placing the 3 sites among all 27** — Rank badges sit on the strip, are spread sideways when values coincide and are tied to their true value by a thin leader, so no badge spills into the next row or onto the end labels.
9. **South-pole map** — Where the 3 sites sit with distance from the pole, plus direct labels for the #2, #3 and #4 sites of all 27; graticule labels dodge the dots.
10. **All 27 sites ranked** — Every catalogue site on the same fixed scale with each score split by need.
11. **Caveats kept on the page** — Assumed weights, geometric-only Earth visibility, DEM tile centres and what is not modelled stay visible.

**Planned — 3D**
1. **Headline** — The tallest pillar is the winner, 71.3 points, 13.2 ahead of the runner-up; and it really is the highest pillar on screen.
2. **Stacked pillars** — Pillar height is the score; blocks are the points per need (gold sunlight, blue Earth, grey landing safety) and each block carries its need score /100; the camera angle is searched in code so the top score is also the highest pillar top on screen.
4. **Gap bracket** — The winner's pillar with a ring at the runner-up's level and a bracket for the +13.2 gap.
5. **Does the pick hold** — 6 of 6 priority changes keep the same winner.
6. **What it gives up** — Landing safety, roughness and the lower-bound sunlit stretch, with numbers; the minus icon on the winner's grey block marks the give-up.
9. **Real south-pole terrain** — LOLA terrain with latitude rings and compass labels as the map under the pillars.
10. **Dim pillars with value tags** — The other 24 catalogue sites on the same scale, each with its score on top; three of them out-score Connecting ridge and are named.
11. **Caveat strip** — Assumed weights, tile-centre coordinates and geometric Earth visibility.
12. **White rings = the winner's height** — Every compared pillar carries a ring and a translucent ghost up to the winner's level, and its card says how many points it falls short.

**Real data behind it**
- compare-demo-trio.json: summary.recommendation (ranking, needs, scales, robustness, tradeoffs, margin, confidence), site values
- compare-all-0.json, compare-all-1.json, compare-all-2.json: 9 sites each, pooled to 27 on identical fixed scales
- sites.json: names and coordinates
- timeline-shackleton-year.json, timeline-malapert-year.json, timeline-connecting-ridge-year.json: daily sun/Earth runs
- ldem-wide-480m.json/.i16: real LOLA terrain for the 3D map

**Honest labels**
- Weights and reference scales are ASSUMED, not mission requirements.
- Earth visibility is geometric line of sight only, not a radio link.
- Coordinates are DEM tile centres, not landing points.
- Terrain hill-shading and the 3D relief x2 are illustrations, not measurements; both carry an ILLUSTRATION chip.
- 3D pillar height is mission-fit points, not terrain height; every pillar stands on one flat base with a thin stem to its real ground point, so equal scores are equal heights.
- 3D view angle (azimuth 152 deg) and elevation 14 deg orthographic are presentation choices: the azimuth is found by a search over the data so that no other site's pillar top is drawn higher on screen than the winner's.
- The 27-site ranking pools three 9-site batches; the code checks that all four responses share identical needs, weights and scales.
- The 'for contrast' robustness note is taken from compare-all-2.json (4 of 6 tests hold, two named flips).

**How to build it**
- Effort: L
- Files to change: `apps/web/src/features/compare/compare.tsx`
- New components: MissionFitLadder, YearStrips, GapWaterfall, MeasureMatrix with 27-site strips, PoleMiniMap, RankingList27, DecisionLandscape3D (three.js)
- New data needed: none for the 3 sites; a 27-site ranking needs the three 9-site compare calls pooled client-side or one 27-site call
- Risks: 27-site ranking is new beyond the live page; 3D terrain performance on weak GPUs; scales are assumptions and must stay labelled

## 7. Data & provenance: from raw NASA files to the numbers you see

*Every number comes from one of four published datasets (8 of 9 files SHA-256-pinned); the picture shows what each file covers, what LUNARSEYE derives from it, which tag says how far to trust it, and how to verify it yourself.*

**What is hard to read today**
- Four long text cards with no picture at all: the page meant to build trust cannot be scanned (top of the Data page, all four cards).
- Nothing shows how raw data becomes the numbers on the other pages; 'required_by' is only in a collapsed section.
- Sizes, resolution and the 64-character SHA-256 strings sit inside the collapsed 'Files, SHA-256 hashes, citation and notes' line of each card.
- The PGDA card (bottom) shows 'Read over HTTP byte ranges (not stored whole)' in the same green as the verified cards although it has no hash, so the least-verified dataset looks verified.
- The six evidence tags appear nowhere on this page: no ladder, no definitions, no counts of how many numbers carry each tag.
- No picture of what each file covers (75 S vs 80 S, the 3D scene, the 27 sites), and developer text leaks into the copy (docs/DATA_SOURCES.md, 'LUNARIS uses it ONLY ...').

**Planned — 2D**
1. **A headline that states the takeaway** — One sentence with computed counts: 4 datasets, 8 of 9 files hash-pinned, none a raw measurement.
2. **A lineage diagram instead of four text cards** — NASA files, what LUNARSEYE makes from them, and the pages that show it; each line says what was done, using only what the evidence blocks state.
3. **Source cards that show everything at a glance** — Resolution, size, short SHA-256 with a copy button, provider and licence sit on the card instead of inside a collapsed section.
4. **Follow one number** — The gold line traces 73.5 % sunlit at Connecting ridge (6,441 of 8,760 hours) back to its two inputs: the horizon mask from LDEM and the Sun direction from SPICE.
5. **The one unhashed file is called out** — The 2.70 GB PGDA file has no SHA-256, so the card shows its ETag and says it is never stored whole.
6. **A source the registry does not list** — Site coordinates come from PGDA product 78 tiles plus 3 references cited in sites.json but missing from the four-dataset registry.
7. **An evidence ladder with real counts** — The six tags and N/C, ordered by trust, with the product's own definitions, what the code requires, and how many saved values carry each.
8. **A coverage map** — Shows what each file covers on the pole, where the 27 sites sit, and how much of that the 3D scene holds.
9. **Verify it yourself** — The real commands, the pinned hash next to the hash computed live from the saved LDEM file.

**Planned — 3D**
1. **A headline that states the takeaway** — The same computed sentence as the 2D picture: 4 datasets, 8 of 9 files hash-pinned, none a raw measurement.
2. **The data stack: one plane per file or product** — Three glass layers: NASA files at the bottom, what LUNARSEYE calculates in the middle, the numbers on the pages on top. Every plane is textured from the real data.
3. **Source planes with size, hash and licence on the card** — Name, resolution, size, short SHA-256 with a copy button and a verified flag sit under each file, so nothing hides in a collapsed section.
4. **Follow one number up the stack** — The gold path carries 73.5 % sunlit at Connecting ridge (6,441 of 8,760 hours) from the LOLA terrain and SPICE directions, through the visibility calendar, to the three pages that show it.
5. **The one unhashed file is called out** — The 2.70 GB PGDA file is a hatched ghost plane: never stored whole, so the card shows its ETag instead of a SHA-256.
6. **A source the registry does not list** — The site catalogue is a dashed plane: PGDA product 78 tile centres plus 3 references cited in sites.json but missing from the four-dataset registry.
7. **Trust tags on every layer** — Each layer states what it is made of and which tags it carries, with real counts; the evidence ladder itself is the 2D picture.
8. **Window beams show how much was kept** — The white beams link the 250 km square on the raw 915 km LOLA tile to the terrain grid built from it (the grid is only 7.5 % of the tile's area).
9. **Verify it yourself** — The real commands, the pinned hash next to the hash computed live from the saved LOLA file.

**Real data behind it**
- datasets.json: datasets[] id/title/evidence_kind/provider/citation/usage/files[] (name, size_bytes, sha256, role, present)/local.bytes_on_disk/acquire_command/notes (resolution, samples)
- health.json, tex/manifest.json: width, height, source/credit of the SVS colour map
- raw/ldem_75s_240m.img (the saved LOLA file): SHA-256 and byte length computed in the page with Web Crypto; 3,812 x 3,812 int16 painted as the raw-tile texture (3D)
- scene-384.json: grid_size, vertex_spacing_m, half_extent_m, heights_m (terrain grid and slope textures)
- sites.json: 27 sites (lat/lon), coordinate_evidence.sources; geo.js map coordinates for the coverage map and the pins plate
- terrain-<site>.json: dem (window_col_row_width_height, bytes_requested, etag), footprint, slope_at_site (Connecting ridge slope 5.5 deg, 40 m baseline)
- timeline-connecting-ridge-year.json: sun/earth azimuth_deg, elevation_deg, terrain_visible_fraction, line_of_sight, horizon azimuth/elevation (1,440), summaries (visible_time_fraction, longest_hidden_s)
- sun-year.json: sample_count (8,761 hourly directions)
- compare-all-0/1/2.json: 27 sites x 13 columns of cells with evidence kind, summary.recommendation ranking/score/evidence.assumptions (fit score 58.2, 11 weights and scales), sun_illuminated_fraction for the Compare thumbnail

**Honest labels**
- Hillshade textures use a synthetic light and are illustrations (chips 'SHADING = ILLUSTRATION' / 'HILLSHADE = ILLUSTRATION').
- 3D: layer spacing, glass shelves, beams and tile sizes are schematic, not to scale; each caption gives the real extent (915 km raw tile, 250 km scene window).
- 3D: the NAIF tile is a list of the five registry files with bar length = file size, not the kernel content; the site-catalogue tile draws one row per site (bar = name length, dot = latitude); the PGDA tile is a hatched ghost (80 S circle, the three demo windows at true positions, markers exaggerated because each window is 14 x 14 px).
- 3D: horizon and Sun/Earth plates are polar plots (north at the back, elevation exaggerated, rings every 2 deg); the Illumination, Compare and Overview tiles are thumbnails built from the real numbers, not the real page layouts.
- The SHA-256 'computed' value is calculated live in the mock-up from the saved LOLA file; in the real page it would come from the server's verification record.
- ASSUMED x27 counts the 27 fit scores (ranking entries) of the three saved compare batches; the API attaches one ASSUMED evidence block to each batch recommendation.
- Coordinates are DEM tile centres, not landing points; Earth visibility is geometric line of sight only, not a radio link.

**How to build it**
- Effort: 2D: M (diagram and ladder are plain SVG/HTML); 3D: L
- Files to change: `apps/web/src/features/data/datasets.tsx (replace four text cards with lineage diagram, ladder, coverage map, verify strip)`, `apps/web/src/shared/ui/evidence.tsx (export the tag glossary and per-page counts)`, `apps/web/src/app/globals.css (lineage node, ladder row, verify strip styles using existing tokens)`, `apps/web/src/features/data/ (new lazy-loaded 3D 'data stack' view using the existing three.js setup)`
- New components: LineageDiagram (SVG, three columns, gold trace path), EvidenceLadder (7 rows, counts from loaded responses), CoverageMap (polar, from geo helpers), VerifyStrip (copyable commands, pinned vs computed hash), DataStack3D (lazy three.js, 3 glass layers, textured planes, beams)
- New data needed: Evidence counts per tag: can be counted client-side from loaded responses, or a small /v1/evidence/summary endpoint, A 768 x 768 preview image of the LOLA tile (like build-web-texture) so the 3D view does not download the 29 MB raw file, Raster width/height of the PGDA file in the registry (to draw its true footprint), The site catalogue (PGDA product 78 + 3 references) listed in the dataset registry instead of only in sites.json
- Risks: The lineage edges must stay in sync with the evidence 'method' fields; keep them generated from the registry rather than hand-drawn; Counts in the ladder depend on which responses are loaded on the page; 3D adds a WebGL view to the Data page; keep it lazy-loaded with the 2D diagram as default

## 8. Brand: logo, favicon and share image

*One vector mark drawn from the real polar map, cut three ways so it still reads in a 16 px tab, plus a branded share image and a first-person hero of the same horizon.*

**What is hard to read today**
- A light tile in a dark UI: logo.png sits on a --fg-hot square, 17.9 : 1 against the top bar, the brightest object on the page.
- Flat raster, one size: a single 512 x 512 PNG (70.2 KB); every smaller size is a blur-down of the same art.
- The favicon is a white tile: 80 % of the opaque pixels in icon.png (256 x 256, 24.4 KB) are near-white.
- Navy and amber ink in the mark are not design tokens.
- Two spellings of the name: the live site says LUNARSEYE, the newest code constant says LUNAREYES.
- No share image: the page metadata has a title and a description only, so a pasted link shows nothing branded.

**Planned — 2D**
1. **Dark-native vector mark** — The mark is inline SVG in the app's own colours, so it sits straight on the top bar with no white tile.
2. **Mark drawn from the real polar map** — The iris reaches 80 degrees S, the ring is 85 degrees S, the pupil is everything poleward of 88 degrees S, the 27 dots are the cited sites and the lower lid is the real horizon of the Peak near Shackleton.
3. **Neutral chrome, the Sun's gold as the only brand colour** — Dark, light and one-colour versions with a short list of don'ts: no blue crescent, no stretching, not on gold.
4. **Three optical cuts and an icon ladder at real pixels** — Tiny, mid and full cuts are shown at 16, 32, 48, 180 and 512 px, today against planned, so a tab shows a readable eye instead of mush.
5. **Favicon in real browser tabs** — Dark and light browser tabs, today and planned, carry the page title from brand.ts.
6. **Wordmark lockups, clear space and minimum sizes** — The same IBM Plex wordmark and the app's own tagline; clear space is one iris radius and below 16 px wide the wordmark is used alone.
7. **A share image for pasted links** — A 1200 x 630 image with the polar Moon, the 27 sites as gold dots, the wordmark and the tagline, tested down to 120 px wide.

**Planned — 3D**
1. **The same mark and wordmark in the corner** — The hero carries the planned eye and wordmark from the same SVG, discreetly top left.
2. **The horizon strip is the mark's lower lid** — The strip draws the real horizon of the Peak near Shackleton all the way round (height x8) and marks the field of view, the Earth and the Sun on it.
8. **First-person view from the site on real terrain** — LRO LOLA terrain with a 20 m near field, lit by the real Sun with cast shadows, seen from 250 m above the Peak near Shackleton.
9. **The Earth at its true angular size above the real skyline** — The Earth is 1.97 degrees wide, 48 % lit and 2.7 degrees above the terrain skyline on 2027-10-22 13:00 UTC.
10. **Direction to the Sun** — The Sun is 78 degrees to the left of the view and 0.51 degrees above the horizon: grazing light and long shadows.

**Real data behind it**
- sites (loadSites): id, name, lat, lon of the 27 sites -> dot positions and the 83.9 to 89.8 degrees S range
- site timeline Peak near Shackleton, 30 d (loadTimeline): horizon az/el (1440 azimuths, -3.14 to +0.01 degrees) -> the mark's lower lid and the strip; Earth and Sun az/el/radius, Earth illuminated fraction -> the 3D numbers
- site stats for all sites (loadSiteStats): sun_illuminated_fraction -> dot colours and '4 to 88 %'
- Sun year (loadSun, sun-year.json): sub-solar point 263.1 degrees E at 2027-01-01 00:00 UTC -> the light in the share image; Sun direction check in 3D (0.001 degrees)
- LRO LOLA 480 m south-polar grid (loadWide) and the NASA SVS colour map (polarFromEquirect) -> the Moon in the share image and the coarse 3D terrain
- PGDA LOLA 20 m Shackleton tile, 400 x 400 (assets/brand-dem20-shackleton-4km.f32) -> the 3D near field
- repo files: apps/web/src/shared/brand.ts (BRAND, TAGLINE), app/layout.tsx (description), app/icon.png, app/apple-icon.png, public/logo.png -> the before picture and the page strings

**Honest labels**
- ILLUSTRATION: stars, surface grain, albedo mottling, the Earth's blue-only texture and a faint non-physical fill light in shadows; the 3D legend says so.
- The 3D camera is 250 m above the site (an illustration); timeline numbers are for a 2 m eye, so the rendered Earth-to-skyline gap is 2.81 degrees against 2.68 degrees in the timeline.
- The horizon strip is stretched x8 vertically and the skyline inside the 2D mark has a stylised height; azimuth spacing is real.
- Site dots are DEM tile centres, not landing points. Earth visibility is geometric line of sight only, not a radio link.
- The share image exposure is boosted (labelled in the image); the Moon colour is the NASA SVS colour map shaded with the real Sun of 2027-01-01 00:00 UTC.
- Browser tabs and the chat link card in the 2D sheet are generic ILLUSTRATION. The PLANNED DESIGN chip is plan-only and is not part of the shipped share image.
- The 20 m near-field tile covers only 4 km around the site (a larger PGDA download was refused by the proxy); beyond it the terrain is the 480 m LOLA grid.
- Name: the plan follows the BRAND constant LUNAREYES from the newest code; the live snapshot still says LUNARSEYE.

**How to build it**
- Effort: M
- Files to change: `apps/web/src/shared/brand.ts (the one name constant)`, `apps/web/src/app/layout.tsx (metadata: openGraph and twitter image)`, `apps/web/src/app/icon.png and apple-icon.png (planned cuts, or an SVG icon)`, `apps/web/public/logo.png (remove)`, `apps/web/src/app/shell.tsx and globals.css (drop the light brand tile, use the inline mark)`
- New components: BrandMark inline SVG (props: size, theme, detail tiny/mid/full, optional horizon profile and site dots), app/opengraph-image.png and twitter-image.png, optional pre-rendered hero image (not live WebGL)
- New data needed: none
- Risks: Decide the name spelling (LUNARSEYE live, LUNAREYES in code) before the share image ships.; Check the 16 px cut in real tabs at 100 % and 200 % zoom.; The hero is a pre-rendered picture: live WebGL would need the 20 m tile and cascaded shadow maps.
