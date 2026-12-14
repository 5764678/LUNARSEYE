# LUNARSEYE redesign mock-ups — builder brief (read this first, every time)

You are one builder in a team producing a **picture of the improvement plan** for the LUNARSEYE web app. The owner's words:
"we want to make the app a lot better; make the pictures more detailed; make all of the infographics more detailed and easier to understand;
send me a picture of how you are planning to improve them, in 3D and 2D."

Your unit is **one picture/infographic family**. You will render **real, data-driven mock-ups** of how it will look after the redesign
(a 2D version and, where it genuinely helps, a 3D version), so the owner can SEE the plan. Final boards are composed from your PNGs.

## 0. Ground rules
* Do NOT edit anything under /home/user/LUNARSEYE or the deployed-src snapshot. Work only inside `PROTO/units/<your-unit>/` and `PROTO/out/<your-unit>/`
  (PROTO = /tmp/claude-0/s/394161030896/scratchpad/proto). You may add files under `PROTO/assets/` (downloads) with a unit prefix.
* The product is honest: **never invent a number**. Every number on your mock-up must come from the real data files (or be computed from them in your code).
  Anything illustrative (a schematic, a cartoon horizon, a synthetic light) must be visibly labelled, e.g. a small "ILLUSTRATION" chip.
  Mock-ups show the PLANNED design: mark each output with a small "PLANNED DESIGN" corner chip so nobody mistakes it for the live app.
* Obey the design system (section 3). Colour is data; each hue has exactly one meaning.
* Quality bar: you must LOOK at every PNG you render (Read tool) and fix what is wrong: clipped/overlapping text, unreadable sizes, muddy colours,
  wrong geometry, empty dead space. Do at least two render-and-look passes. Text in the final image must be readable when the board is viewed at about 50 % zoom:
  body text >= 13 px CSS, key numbers 24-44 px, chart tick labels >= 11 px.

## 1. The harness (already built and tested)
```
PROTO=/tmp/claude-0/s/394161030896/scratchpad/proto
node $PROTO/render.mjs units/<unit>/<page>.html out/<unit>/<name>.png --w 1400 --h 900 --dsf 2 [--logs] [--selector "#stage"] [--full] [--timeout 240000]
```
* Headless Chromium with software WebGL (SwiftShader) - 3D works (a 147k-vertex terrain with a 4096 shadow map renders in about 2 s).
* The page MUST set `window.__READY__ = true` when finished drawing. For three.js use `renderStill(renderer, scene, camera)` from three-kit.
* Console errors/failed requests are printed. `--logs` also prints console.log (handy for numbers you want to check).
* Server mounts: `/` = PROTO, `/data/` = real API data, `/before/` = screenshots of the current live site, `/vendor/three/` = three.js 0.187, `/vendor/d3/` = d3 v7 (UMD global `d3`).
* Minimal page skeleton (copy `units/_template/2d.html` or `3d.html`): fonts.css -> tokens.css -> app.css (the product's real CSS: `.ev` evidence chips, `.card`, `table.data`, `.segmented`, `.btn`, `.sun-text`, `.earth-text` ...), then your own CSS.
  Use the product's class names and tokens so mock-ups look native. Do not write raw hex colours when a token exists (`var(--sun)`, `var(--earth)`, `var(--horizon)`, ...). You may add derived tints with `color-mix()`.
* Import map for three.js (in `<head>`): `{"imports":{"three":"/vendor/three/build/three.module.js","three/addons/":"/vendor/three/examples/jsm/"}}`.
* Network is open (NASA, npm, PyPI work): you may download public NASA imagery into `PROTO/assets/` (credit "NASA / LRO / SVS" in the corner of a picture that uses it).
  `npm install <pkg>` inside PROTO is allowed if you truly need a library (d3 and three are already there).

### Shared libraries (ES modules in PROTO/shared/, import with absolute URLs like `import {...} from "/shared/data.js"`)
* `geo.js` - the app's exact geometry: `latLonToMap(lat,lon)->[x,y] m`, `mapToLatLon`, `mapToMoonMe`, `moonMeToMap`, `mapToLocalKm(x,y,h)`, `dirToLocal(dirME)`, `latLonToVec`, `vecToGlobeScene`, `fmtLat/fmtLon`, `R`, `RAD`.
  South polar stereographic map plane: x toward 90 deg E, y toward 0 deg E, true scale at the pole. three.js LOCAL frame (km, Y up, pole at origin): +X toward 0 E (map up), +Z toward 90 E (map right).
* `data.js` - `loadSites()` (27 sites with lat/lon/map x,y, `.demo` = the three demo sites), `loadSiteStats()` (Map siteId -> headline numbers for all 27, year 2027), `loadTimeline(key, win)` (key: shackleton | malapert | connecting-ridge; win: year | 90d | 30d; typed arrays for az/el/radius/visible fractions of Sun and Earth, horizon mask, summaries),
  `runsOf(tl,test)`, `longest(runs)`, `dailyBins(tl, body)`, `loadSun(win)` (`.at(ms)` -> direction in MOON_ME + sub-solar point), `getJSON(name)`, formatters `fmtDate/fmtDays/pct/deg`.
  Site names: shackleton = "Peak near Shackleton", malapert = "Malapert massif", connecting-ridge = "Connecting ridge".
* `terrain.js` - `loadScene()` (384x384 LOLA 240 m grid, +-125 km, 653 m spacing), `loadWide({cropKm})` (LOLA 480 m, 75 S..90 S, all 27 sites fit), class `Grid` with `heightAtMap`, `slope()` (Horn, degrees), `hillshade({azDeg,altDeg,exag})` (cartographic, synthetic light - illustration),
  `illuminate(sunME)` (REAL sun, true spherical geometry, CAST SHADOWS from the grid -> {lambert, lit, sunElevDeg}), `contourPaths(levels, toPx)` (needs global d3), `RAMPS` (umber / grey / gold / blue), `paintGrid(grid, colorFn, scale)` -> canvas, `polarFromEquirect()` (NASA SVS colour map re-projected to polar stereographic).
* `three-kit.js` - `THREE`, `makeRenderer`, `renderStill`, `terrainGeometry(grid,{exag,colorFn})` (local-km mesh with curvature), `sitePosition`, `addSun` (real-sun directional light + shadow map), `labelSprite` (text labels; await `document.fonts.load('600 28px "IBM Plex Sans"')` first), `pin`, `polyline`.
* Verified facts: scene height at the demo sites matches the API surface height within 20 m; the longest-dark-run computed from the timeline matches the API's `longest_hidden_s`; the wide LOLA grid matches the scene grid (rms 4.5 m).

### Real data in PROTO/../data (served at /data/)
`sites.json` (27 sites) - `timeline-<shackleton|malapert|connecting-ridge>-<year|90d|30d>.json` (hourly; fields: site, observer, horizon{azimuth_deg[1440], elevation_deg[1440], truncated[], min/max}, sun & earth {azimuth_deg, elevation_deg, angular_radius_deg, terrain_visible_fraction, astronomical_visible_fraction, terrain_horizon_elevation_deg, line_of_sight (Earth), terrain{...summary, visible_windows[]}, astronomical{...}, evidence})
`scene-384.json`, `ldem-wide-480m.{json,i16}`, `terrain-<site>.json` (height, slope_at_site, footprint{slope_mean/p95/max, roughness_rms, height range}, dem info, evidence), `compare-demo-trio.json` and `compare-all-{0,1,2}.json` (columns, rows[cells], summary{leaders, verdict, recommendation{score, ranking, needs, scales, robustness, reasons, tradeoffs}}),
`sun-<year|90d|30d>.json`, `datasets.json` (4 datasets + files + SHA-256), `tex/moon-color.jpg` (NASA SVS 4096x2048 colour map) + `tex/manifest.json`, `health.json`.
Read the JSON (python3 -c ... or node) to learn exact shapes before you code. Evidence objects (`evidence`, `geometry_evidence`) carry kind (calculation / derived_product / model / ...), statement, sources, method, assumptions, limitations.

## 2. What "better" means here (apply to every unit)
1. **More detail** - show real information the live app has but does not draw (e.g. labelled features, dates of the longest dark spell, hidden-by-terrain parts, per-site values on a map, slope/height ramps, graticules, scale furniture).
2. **Easier to understand in 10 seconds** - a headline that states the takeaway in plain words computed from real values; direct labels instead of legend lookups; one annotated key event; a small "How to read this" key; units and meaning always visible; sensible visual hierarchy; progressive disclosure (details behind the evidence tags).
3. **2D and 3D** - give the 2D version (fast to read, default) and a 3D version (explore) when 3D adds understanding; say plainly in notes.json when 3D would not help and what you did instead.
4. **Keep the product's honesty**: evidence chips (CALC / DERIVED / MODEL / ASSUMED / PLACEHOLDER / N/C) stay on numbers; "Earth visibility is geometric line of sight only, not a radio link"; "coordinates are DEM tile centres, not landing points"; terrain shading is an illustration, not a measurement.

## 3. Design system (apps/web/src/app/tokens.css - already in shared/tokens.css)
* Dark theme: `--bg #05070a`, `--panel #0b0f14`, `--panel-raised #10151c`, `--plate #020305` (chart/canvas background), ink `--fg #e6eaef`, `--muted #8d97a6`, lines `--line #1c232d`, `--line-strong #2a3441`, `--control-line #667180`.
* Chrome is neutral grey; **colour is data** and every hue means exactly one thing:
  Sun gold `--sun #ffd166` (anything about sunlight) - Earth blue `--earth #6cc3ff` (anything about Earth line of sight) - terrain/horizon brown `--horizon #b08968`, ground fill `--terrain-fill #2b2622` (terrain, skyline, "blocked by terrain") -
  ok green `--ok #46d19f` (clear, within a limit) - critical red `--critical #f0695d` (error, exceeds a limit, excluded) - caution orange `--caution #ff9a52` (assumed, placeholder, lower bound) - model purple `--ev-model #b9a3ff` (MODEL evidence chip only).
  Never use gold/blue/brown/green/red/orange/purple for anything else. A sequential ramp for a quantity stays in the hue family of what it measures (sunlit amounts: dark-to-gold; Earth-visible amounts: dark-to-blue; terrain height: umber; neutral things such as slope, shade, rank: greys).
  Shadow is NEUTRAL dark (never blue - blue means Earth). Selected/active = white/grey outline, never a data hue.
* Fonts: IBM Plex Sans for text, IBM Plex Mono for numbers, coordinates, times, chips. Colour-blind safe: never rely on hue alone (add labels, shape, pattern or position).
* Contrast: text >= 4.5:1, chart marks and operable boundaries >= 3:1.
* Recurring pieces so the whole plan looks like one system:
  - **Insight headline** above a chart: one sentence, plain words, numbers computed from real data (e.g. "Sunlit 88.3 % of 2027; the longest dark spell is 5.7 days (23 Apr -> 29 Apr)"), with its evidence chip.
  - **How to read this**: a small dashed-outline box (info icon + 1-2 lines) in the chart corner.
  - **Direct labels with leader lines** on the chart itself; legends only for what cannot be labelled.
  - **Evidence chips** (`<span class="ev ev-calculation">CALC</span>`, `ev-derived_product` DERIVED, `ev-model` MODEL, `ev-assumption` ASSUMED ...), copy markup from app.css.
  - **Numbered pins** (white circle with dark number, 22 px) placed on your render where an improvement happened; list them in notes.json (the board composer draws the legend). Pin coordinates are fractions (0..1) of the image width/height.
* 3D scenes: dark plate background `#020305`; fill light so shadow is dark-grey not black; markers with dark halos; labels as sprites with a dark pill background; add scale bar / north-or-0°E arrow / Sun-direction arrow as helpful furniture. Terrain tint stays umber/grey; lit-by-the-real-Sun areas may take a gentle warm gold lift (gold = sunlight).

## 4. Deliverables (all inside PROTO)
```
units/<unit>/2d.html (+ 3d.html, + shared css/js you split out)      <- sources, kept so engineers can port them
out/<unit>/after-2d.png         at --dsf 2, width as stated in your assignment
out/<unit>/after-3d.png         (if applicable)
out/<unit>/extra-*.png          optional close-ups, alternative states (e.g. phone width 390), hover states
out/<unit>/notes.json           see schema below
```
notes.json: { "unit", "title", "one_line", "before": ["/before/<files used as the 'now' picture>"], "problems_in_current": [3-6 short strings, each pinned to the live screenshot],
  "improvements_2d": [{ "n":1, "title":"...", "text":"one plain sentence", "pin":{"x":0.42,"y":0.18} }], "improvements_3d": [same], "data_used": ["file: fields"], "honesty": ["what is illustrative / assumed"],
  "implementation": { "files_to_change": ["apps/web/src/..."], "new_components": ["..."], "new_data_needed": ["none" | "..."], "effort": "S|M|L", "risks": ["..."] }, "notes_for_composer": "anything the board maker must know" }
Return the same notes object as your structured result (plus the list of PNG paths you produced).
