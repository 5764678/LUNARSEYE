# LENS: COLOUR & CONTRAST (COL) - LUNARSEYE

Reviewed 2026-12-13 against https://lunarseye.onrender.com (read-only, GET only) and `deployed-src`. Scratch + evidence: `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/`. Report: this file.

## Verdict (five lines)

1. **What is good:** the colour *system* is unusually disciplined. Every computed colour on 5 pages x 2 viewports is a token or an alpha-composite of one (only 14 non-token computed values, the only literal hex in source is the favicon); all 55 distinct text pairs (1691 text nodes) pass WCAG AA (min 5.57:1); chrome, selection and focus are neutral, gold means Sun and nothing else.
2. **What is worst:** the 3D scenes. On the Terrain page **76.5 % of canvas pixels are below L* 10** (19.2 % of them are the background plate itself; **57.3 % of the canvas, 71 % of the terrain pixels, is unlit ground, and 47.4 % of the canvas is one flat colour `#070605`**) and the shadow floor (L* 1.7) sits 0.9 L* above the background plate (L* 0.8); at a simulated 55 % screen brightness **71 % of the picture (52 % of the canvas excluding the plate) is within 2 L* of the background**. Gamma lifts cannot fix it (shadows carry no structure); the lighting model has to. *[verifier: plate split added, see Corrections]*
3. **Second worst:** half of all text is one grey. 844 of 1691 text nodes (50 %) use `--muted #8d97a6`, 614 of them at <= 12 px: WCAG 6.5:1 (a pass) but APCA |Lc| 45, and in the *modelled* 55 % brightness case 3.8:1 (control borders 2.45:1). The sky-chart Sun/Earth tracks are specified at 28 % alpha = 1.9:1 / 1.7:1 and the legend swatches do not match the marks. *[verifier: the Sun track is dim at every pixel ratio (median 1.9-2.6:1); the Earth track is only dim at device-pixel-ratio 2 (1.69:1) - at DPR 1 it renders bright (about 10:1) because 8 761 overlapping 1 px bars accumulate alpha; COL-3 downgraded to minor, see Corrections]*
4. **Semantic drift is small but real:** green `ok` does five jobs (incl. "best of three"), red marks "worst of three", orange `caution` also flags a "shaky" recommendation; the 3D terrain is grey while 2D terrain is brown; Earth/MODEL collapse for deuteranopes (dE00 1.5). No meaning is carried by hue alone in the live UI (verified on screenshots).
5. **Biggest lever:** fix the 3D lighting (COL-1, one `Canvas` prop block, prototype-validated floor L* 29 instead of 1.7), then lift `--muted` (COL-3). The light theme the owner likes is ready as a drop-in (`light-tokens.css`, 115 pair tests, 0 fail; proven on live renders of /, /illumination, /terrain, /compare) - keep the 3D stage dark inside it.

**Score: 7.0 / 10.** UI colour system 8.5, data-visualisation colour 6.0, 3D scene legibility 3.5, theming readiness 5.0 (single dark theme, no `prefers-*`, WebGL reads tokens once at mount). Weighted by how much of the product each part carries. *[verifier: the weights are not stated. 7.0 is reproducible only if the UI sub-score carries >= ~55 % (e.g. 0.55/0.20/0.15/0.10 = 6.9); at 0.50/0.20/0.20/0.10 it is 6.65, and an unweighted mean of the first three surfaces is 6.0. Two 3D-hero pages out of five argue for more than 15 % on the 3D score. Treat the score as 6.5-7.0.]*

## Measured

(Method for every row is in the "how" column. Machine was shared and software-GL; nothing below depends on frame rate.)

| # | measurement | value | how |
|---|---|---|---|
| M1 | Text contrast, dark, all pages x 2 viewports | 55 distinct pairs / 1691 text nodes: **0 fail AA, min 5.57:1** (muted on the compare 'best' cell tint); fg 15.9:1 on panel | Playwright DOM walk, effective bg = alpha-composite of ancestors (flags for gradient/canvas), `scripts/inventory.mjs`, `scripts/analyze_contrast.py` -> `data/contrast-dark.md` |
| M2 | Colours that are not tokens | 14 distinct computed values, all alpha composites of tokens (HUD over canvas `#070a0e` x50 nodes, best/worst tints `#112222` `#20171b`, chart opacities `#c2a152` `#4f8db9` `#493d20` `#20394b` `#282320`); literal hex in source: `icon.svg` only | same inventory + `grep -rn '#[0-9a-f]{3,8}'` over `src` (tokens.css excluded) |
| M3 | Where the ink goes | `#8d97a6` muted = 844 nodes (50 %), `#e6eaef` fg = 791 (47 %), every other text colour together < 3 %; 886 nodes (52 %) are <= 12 px | contrast-dark.json grouped by fg |
| M4 | APCA (secondary) | fg Lc -93.5 (good); muted Lc **-45.3** on panel; 852 nodes (50 %) below Lc 60; 888 (53 %) below the rough APCA size/weight minimum | `colorlib.apca` (SAPC 0.0.98G-4g); not normative |
| M5 | UI at 55 % brightness (simulated: linear light x0.55 + 0.7 % reflected veil) | muted on panel 6.51 -> **3.78**; control-line 3.88 -> **2.45**; hairline 1.22 -> 1.11; panel/bg 1.05 -> 1.02; Sun 13.3 -> 7.2; Earth 10.0 -> 5.5. Proposed `#a0aab8` muted = 4.62 at 55 % | script in this session (see COL-3); model is an approximation |
| M6 | Chart marks vs 3:1 | sky-track Sun **1.94:1**, Earth **1.72:1** (alpha .28, token-level, exact); ~~of 41 206 Sun-band / 5 882 Earth-band pixels, 78 % / 51 % are below 3:1 (median 2.24 / 2.19)~~ **[verifier: the 1x pixel sample is not valid for Earth - its 51 % is grid-line and AA contamination. Re-measured on fresh live renders: Sun band median 2.25 (DPR 1; 82 % < 3:1) and 1.91 (DPR 2; 98 % < 3:1). Earth band: DPR 2 = `#1f384a` 1.69:1, 100 % < 3:1, but DPR 1 = `#68bcfd` about 10:1, median 10.1, 1.9 % < 3:1, because the 8 761 overlapping 1 px bars composite on top of each other. So the Earth track is dim only on high-DPI screens.]** at 55 % brightness 1.46 / 1.35 (model). Sky grid 1.64, skyline stroke 6.51, flat-line 4.64 (4.58 by my composite), Sun area 7.79, Earth area 5.35, Earth/Sun dots 10.7 / 14.3 | `data/analysis2-dark.json`; verifier captures `/tmp/claude-0/s/394161030896/scratchpad/lens/colour-verify/shots/sky-dsf1.png`, `sky-dsf2.png` |
| M7 | Legend vs mark | lane Sun area renders `#c2a152` vs legend/token `#ffd166` (dE00 13.6); Earth `#4f8db9` vs `#6cc3ff` (dE00 16.2); sky-track vs token dE00 57 / 54 | inventory svg fills x CSS (globals.css:237-239, 272-273, 308-310) |
| M8 | Terrain canvas (live, HUD hidden) | **76.5 % px L*<10** [verifier: of the canvas, **19.2 % is the plate `#020305`**, 47.4 % is one flat floor colour `#070605`, so unlit ground is 57.3 % of the canvas = 70.9 % of terrain pixels; reproduced exactly on a fresh live render], 85.7 % Y<3 %, median L* 1.68 (this is the floor colour, not a terrain-only median), plate L* 0.80, shadow std 1.58 L*, only 14.6 % of shadow px have local gradient >= 0.5 L*/px, lit share 6.3 % (median L* 36.3); at 55 % display **71.2 % within 2 L* of plate** [verifier: 19.2 % of that is the plate itself; terrain pixels only = 64.4 % of terrain, 52.0 % of the canvas; floor vs plate at 55 % = 0.48 L*]; the unmodified model floor L* 1.75 vs measured 1.68 (cross-check; verifier reproduced the model analytically: sRGB 7/6/5 = pixel `#070605`) | `scripts/canvas_lum.py`, `data/canvas-luminance.json`; before-screenshot crop agrees (74.1 % <L*10) |
| M9 | Globe canvas (live, HUD hidden) | 32.8 % px L*<10, shadow median L* 5.1 (the whole marker cluster sits there), lit median L* 53; gamma 0.6 -> 2.0 % <L*10, night p25 L* 5.9 -> 22.5 | same script/JSON |
| M10 | Gamma-lift prototype on the live terrain screenshot | gamma 0.6: median L* 1.7 -> 9.9 (11.4 at 55 % display); gamma 0.5: 15.9. Floor lifts but stays **flat** (std 1.6 L*): post-processing cannot create structure that the lighting never rendered. (The '% <L*10' column is unreliable here: the lifted floor is a plateau at L* ~9.5) | `shots/lum-terrain-live-grid.png` (TL as rendered, TR 55 %, BL gamma .6, BR both) |
| M11 | Lighting prototypes on the real 384x384 DEM (three.js maths, Sun el 1.42 deg, 8 azimuths) | deployed ACES + ambient .09: **79.7 % cells < L*10** (72.7-87.2 over azimuths), floor sRGB 7/255; recommended 'Sun' mode I: **0.0 % < L*10, median L* 29.3, floor sRGB 63, p95 47.8** (23.6 at 55 % display); 'Relief' mode H: median 44.1, IQR 3.4 | `scripts/terrain_light_proto.py`; table below. [verifier: independently re-implemented on the same DEM (own normals, own ray-march shadows, own ACES): current 79.75 % < L*10 (72.7-87.2 over azimuths), median 1.75; mode I 0.00 %, median 29.3, p5 25.8, min 16.1; lit-cell median L* 40.4 vs unlit 28.6 (current 17.1 vs 1.75), 99.5 % of lit cells above the 95th percentile of unlit cells - the sun/shadow distinction survives the fill lamp. Script `/tmp/claude-0/s/394161030896/scratchpad/lens/colour-verify/dem_check.py`] |
| M12 | CVD, 7 data hues (Machado 2009, sev. 1.0, linear RGB; CIEDE2000) | **5 of 21 pairs fall below dE00 12 under protan/deutan/tritan**: Earth/MODEL 1.5 (deutan), brown/critical 3.6 (protan), Earth/ok 6.7 (tritan), Sun/caution 7.9 (deutan), critical/caution 9.8 (tritan); under achromatopsia 17 of 21 pairs are < 12 (lightness only) | `scripts/cvd_analysis.py` -> `data/cvd-palette.json`; independently matches audit XC-3's numbers |
| M13 | Surfaces and feedback | bg->panel 1.049, panel->raised 1.049, raised->hover 1.081; hairline `#1c232d` on panel 1.22 (1.11 at 55 %); primary rest->hover dE00 **2.9** (1.12:1), ->pressed 7.8; row/nav hover bg dE00 5.4 (text jump 6.5 -> 15.9 carries it) | `colorlib` on inventory `states` |
| M14 | Chrome tint | chrome greys sit at hue 262-269 deg with C* 3-10 (`muted` 9.1, `line-strong` 9.5) vs Earth data blue hue 256 deg C* 38.6; Obsidian `#0E0E11` is C* 1.6 | `colorlib.hex_to_lab` |
| M15 | Focus / states | 2 px `#e6eaef` ring, 2 px offset, never animated: 16.69:1 on bg, 15.91 on panel, 15.17 on raised; every nav/chip/field/button/summary state read via CDP forced pseudo-states keeps a neutral ring; selected = 1 px inset fg (neutral) | `data/analysis2-dark.json` states |
| M16 | Text over canvases | HUD (alpha .88 `#080b0f`) over the brightest globe pixel (`#c0c0bd`) -> bg `#1e2124`: fg 13.4, muted 5.49, MODEL 7.5, caution 7.7; terrain overlays >= 5.5 | `data/analysis2-dark.json` overlays (pixel sampled behind the HUD box) |
| M17 | Light theme (proposed), 115 pair tests | **0 fail**; muted `#66666b` 5.71 / 5.24 / 4.68 on white / panel / hover; hues 5.1-6.9:1 text; live render: 48 distinct pairs / 842 text nodes, 0 fail, min 4.53:1; dark-stage variant 37 pairs, 0 fail. The brief's muted `#6e6e73` **fails** on hover (4.15) and on the 'best' tint (4.02) | `light-tokens.json`, `data/contrast-light.md`, `data/contrast-lightdark3d.md` |
| M18 | Light theme HUD over the night-side globe | white HUD at alpha .82 -> muted text 4.16:1 (median), 3.7 worst; at alpha **.94** measured 5.19 (min 5.01), MODEL chip 5.09 | pixel sample of `shots/light-desktop-overview-globe.png` before/after |
| M19 | Ramps (dark, on #05070a) | RAMP-SUN dL* 8.3-8.8/step, min adjacent dE00 6.5 / 6.0 / 6.4 / 4.7 / 5.9 (normal / protan / deutan / tritan / achromat), monotone L* under all; RAMP-HEIGHT dL* 8.5-9.0, min dE00 6.2 / 6.1 / 6.2 / 5.9 / 5.5 | `scripts/ramps.py`, `ramps.json`, `ramps-preview.png` |
| M20 | Semantic uses per hue (CSS) | ok green: 6 rules / 3 jobs; critical: 8 rules; caution: 4 rules + 2 evidence kinds; model purple: 1; Sun/Earth: 7 rules each, all one meaning | `grep var(--token)` over `src` (table in 'Semantic discipline') |

### Contrast table - worst first (dark theme, DOM text, effective backgrounds; APCA is the secondary column)

| WCAG | APCA \|Lc\| | text on effective bg | size / wt | nodes | pages | flags |
|---|---|---|---|---|---|---|
| 5.57 | 43.7 | `#8d97a6` on `#112222` | 12 px / 400 | 6 | compare | bg-gradient@card |
| 5.93 | 44.4 | `#8d97a6` on `#20171b` | 12 px / 400 | 6 | compare | bg-gradient@card |
| 6.20 | 44.9 | `#8d97a6` on `#10151c` | 11 px / 500 | 9 | compare, illumination, overview, terrain |  |
| 6.51 | 45.3 | `#8d97a6` on `#0b0f14` | 13 px / 500 | 72 | compare, data, illumination, overview, terrain |  |
| 6.72 | 45.6 | `#8d97a6` on `#070a0e` | 12 px / 400 | 12 | overview, terrain |  |
| 6.83 | 45.6 | `#8d97a6` on `#05070a` | 13 px / 400 | 4 | compare, data |  |
| 6.99 | 45.7 | `#8d97a6` on `#020305` | 11 px / 400 | 28 | illumination |  |
| 8.92 | 59.6 | `#b9a3ff` on `#0b0f14` | 11 px / 600 | 4 | illumination |  |
| 9.15 | 61.1 | `#ff9a52` on `#0b0f14` | 11 px / 600 | 4 | compare, overview |  |
| 9.96 | 65.5 | `#46d19f` on `#0b0f14` | 11 px / 600 | 2 | compare |  |
| 9.96 | 65.4 | `#6cc3ff` on `#0b0f14` | 13 px / 600 | 2 | overview |  |
| 11.75 | 74.2 | `#c3cbd6` on `#0b0f14` | 11 px / 600 | 10 | illumination, overview, terrain |  |
| 13.33 | 82.0 | `#ffd166` on `#0b0f14` | 13 px / 600 | 2 | overview |  |

Non-text (3:1) in the live UI: operable boundaries `--control-line` 3.88:1 on panel (3.70 on raised, 3.42 on hover) - pass; decorative hairlines 1.22:1 (allowed); evidence-chip outlines = text colour (8.9-11.8:1); dashed ASSUMED outline 9.15:1; `span.tag` ("demo") border 1.45:1 (non-interactive, decorative); **sky-chart tracks 1.7-1.9:1 (fail for data marks)**; sky-now dots carry a plate-coloured 1.5 px halo (1.0:1 by design). Disabled `.btn` = opacity .5 -> `#7b8086` on `#10151c` 4.58:1 (reads like muted text; there were no disabled controls on the five pages to check). Placeholder text = `--muted` (6.83:1 on the field) so it is only 2.3x dimmer than typed text.

### Colour-vision deficiency (step 3)

| pair | normal | protan | deutan | tritan | achromat | min (3 CVD) | where colour alone would have to separate them |
|---|---|---|---|---|---|---|---|
| earth vs model | 23.4 | 5.8 | 1.5 | 23.7 | 2.7 | 1.5 | - |
| horizon vs critical | 20.0 | 3.6 | 6.4 | 15.0 | 1.0 | 3.6 | - |
| earth vs ok | 35.4 | 35.9 | 32.0 | 6.7 | 0.0 | 6.7 | 'clear' green vs Earth blue in the At-cursor 'Line of sight' row beside Earth-blue headings - text-labelled |
| sun vs caution | 20.3 | 11.8 | 7.9 | 14.5 | 9.1 | 7.9 | Sun gold vs assumption orange: separate contexts (lane vs chip) - low risk |
| critical vs caution | 19.7 | 15.5 | 10.0 | 9.8 | 9.4 | 9.8 | text-labelled (ASSUMED chip vs error text) - low risk |
| horizon vs caution | 16.4 | 13.3 | 15.9 | 12.5 | 10.4 | 12.5 | - |
| horizon vs ok | 38.3 | 16.3 | 12.8 | 50.0 | 12.5 | 12.8 | - |
| ok vs caution | 50.3 | 13.6 | 18.2 | 61.1 | 2.1 | 13.6 | - |
| sun vs ok | 35.7 | 14.2 | 21.1 | 46.7 | 7.0 | 14.2 | - |
| ok vs critical | 65.1 | 19.8 | 14.8 | 69.2 | 11.5 | 14.8 | compare table cell tint (10 %/9 %) + check/cross icons; confidence chips are text-labelled |
| sun vs critical | 38.9 | 26.4 | 17.3 | 23.8 | 18.4 | 17.3 | - |
| sun vs horizon | 24.4 | 23.6 | 22.6 | 18.1 | 19.4 | 18.1 | lane 'Sun elevation' and 'Sun disc': gold line vs brown line in ONE lane (direct labels absent) |
| sun vs model | 56.1 | 53.6 | 54.2 | 24.8 | 9.7 | 24.8 | - |
| ok vs model | 43.4 | 39.6 | 32.6 | 25.5 | 2.7 | 25.5 | - |

Strips I looked at (normal / protan / deutan / tritan / achromat or the 3-row version): `cvd/palette-swatches.png`, `cvd/strip-skychart.png`, `cvd/strip-lanes.png`, `cvd/strip-compare-table.png`, `cvd/strip-atcursor.png`, `cvd/strip-terrain3d.png`, `cvd/_globe_summary.png` (all under `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/`).
Readings: **(a) Lanes** - each lane has a text title in the matching hue, gold line vs brown skyline differ by L* 86 vs 60, Earth blue vs gold stay apart (dE 44-53) - fine. **(b) Compare table** - under protan/deutan the green/red cell tints collapse to near-identical dim olive/grey; the check/cross glyphs and the text carry the meaning (good, but the glyphs are ~10 px). **(c) Sky chart** - the Sun band and Earth band are told apart by geometry (wide flat band vs steep narrow band) and two same-shape dots; legend is colour swatches only; in achromatopsia dE 7.0. This is the nearest thing to hue-alone coding in the product. **(d) At-cursor tiles, summary headings, evidence chips, API dot** - always hue + text. **(e) 3D terrain/globe** - neutral greys, CVD is irrelevant; luminance is the whole story. Verdict: no meaning is carried by hue alone; two places lean on it (sky-chart legend; Earth next to the MODEL chip, which is 1.5 dE00 apart for a deuteranope but separated by chip outline, text and size).

### Semantic discipline - one hue, one meaning (step 4)

| hue | declared (tokens.css) | uses found in `globals.css` / `*.tsx` | verdict |
|---|---|---|---|
| Sun `#ffd166` | the Sun | `.sun-text` 34, swatch 238, `.line.sun` 267, `.area.sun` 272, disc 288, `.sky-track.sun` 309, `.sky-now.sun` 312; favicon dot (`icon.svg:6`) | clean; never used for selection/focus/primary |
| Earth `#6cc3ff` | the Earth | same seven rules (35, 239, 268, 273, 289, 310, 313) | clean |
| horizon `#b08968` | terrain, skyline, blocked by terrain | swatch 237, `.line.horizon` 269, `.ground` 287, `.los-terrain_obstructed` 298, `.sky-terrain` 307 | clean in 2D; **3D terrain is neutral grey `--scene-terrain #9a958d`** (dE00 14.0 from the brown, 40.1 from `--terrain-fill`): terrain has two colours across views |
| ok `#46d19f` | clear, within a threshold, API ready | health dot 64; `.flag.good` 240; `.los-clear` 297 (Earth-in-view says "clear" in green while Earth lanes are blue); `td.best` tint 345 + `.best-mark` 348 (**relative rank**, not a threshold); `.conf-clear` 366 ("Clear lead", a confidence) | three jobs: status, threshold, rank. Rank is not "within a threshold" |
| critical `#f0695d` | error, exceeds a threshold, API degraded | `.error` 32, `.health.bad` 65, invalid input 102/104, `.flag.bad` 241, `td.worst` tint 346 + `.worst-mark` 349 (**worst of three**), `.conf-none` 367 | "worst of three" is not an error or a breach; Compare shows a red cross on a site that may pass every hard limit |
| caution `#ff9a52` | not measured: assumed, placeholder, lower bound | `.caution-text` 36, `.sky-lower-bound` triangle 314, `.ev-assumption` (dashed) + `.ev-placeholder` (filled), **`.rec-robust.shaky` 373 ("pick flips under one-step priority changes")** | shaky = robustness, a fourth meaning |
| MODEL `#b9a3ff` | evidence kind | `.ev-model` 128 only | clean (1.5 dE00 from Earth for deutans; always with the word MODEL) |
| fg-press `#c3cbd6` | pressed fill / DERIVED chip / unselected 3D pin | tokens.css:33,55,63 | neutral multi-use; harmless but DERIVED = site-marker is accidental coupling |

Cross-page: Compare never uses Sun gold or Earth blue (audit XC-3, confirmed: only green/red marks, orange ASSUMED, green "Clear lead"); Overview/Illumination use gold/blue for the same measures. Gold is **not** used for selection, focus or "primary" anywhere - the rule holds.

### The dark 3D scene (step 5)

Live pipeline (source `viewport/terrain-scene.tsx:196-209`): `MeshStandardMaterial #9a958d`, `ambientLight 0.09`, one `directionalLight 3.2` with shadows, R3F default tone mapping (ACES filmic, exposure 1), background `--plate #020305`. With the Sun 1.42 deg above the site's horizon on 2027-01-01 most ground is in cast shadow by design, and the only light there is `0.09 x albedo/pi` squeezed through the ACES toe = sRGB 7/255 = **L* 1.75** (analytic) - measured 1.68 on the live pixels. The background is L* 0.8, so the data edge, crater floors and "no data" are one colour.

| candidate (real 384x384 DEM, three.js maths, Sun el 1.42 deg) | % cells L*<10 | % Y<3 % | median L* | p5 L* | p95 L* | floor sRGB (p5) |
|---|---|---|---|---|---|---|
| A  current: ACES, exposure 1, ambient 0.09 | 79.7 | 89.2 | 1.8 | 1.8 | 28.0 | 7.0 |
| C  NoToneMapping, exposure 1, ambient 0.09 | 72.0 | 81.6 | 7.8 | 7.8 | 31.8 | 24.0 |
| D  ACES kept, exposure 3.0, ambient 0.09 (one-line change) | 71.4 | 74.0 | 9.8 | 9.8 | 57.7 | 29.0 |
| E  Linear (no filmic), exposure 2.0, ambient 0.11 | 0.0 | 72.5 | 16.1 | 16.1 | 44.8 | 41.0 |
| F  = E + fill lamp I 0.9 @ 30deg opposite the Sun (no shadow) | 0.0 | 0.1 | 41.0 | 35.4 | 52.1 | 85.8 |
| G  'Relief light' hillshade: lamp az 315 el 40 I 3.0, ambient 0.12, li | 0.0 | 0.0 | 68.8 | 59.8 | 74.3 | 148.0 |
| H relief lamp az315 el35 I1.1, amb .10, linear exp 2 | 0.0 | 0.0 | 44.1 | 37.2 | 48.5 | 90.0 |
| I true shadow + fill lamp 0.35 @30deg opposite, linear exp 2, amb .11  <- recommended 'Sun' mode | 0.0 | 0.3 | 29.3 | 25.8 | 47.8 | 62.9 |

Perceived separation (current): lit facets median L* 36 vs shadow floor L* 1.7 (a wide gap) but shadow floor vs background only 0.9 L* (invisible; 0.5 L* at 55 % brightness because the display veil raises both). Proposed mode I: floor L* 29 vs background 0.8 (data edge unmistakable), lit facets to L* 66, and the fill lamp's N.L keeps form inside shadows. Candidate notes: **B (Khronos Neutral) is worse than ACES at the toe (85 % < L*10) - do not switch to it**; C (no tone map) and D (ACES x3 exposure) only reach median L* 7.8 / 9.8; E (linear, exposure 2, ambient .11) lifts the floor to L* 16 but flat; F (fill 0.9) is too bright and flat (median 41); G (relief 3.0) washes out (68.8).

### Data palettes (step 6)

Existing encodings: **elevation** - not colour-coded anywhere (single `#9a958d` mesh, relief only via shading, which fails in shadow; the 2D lane draws elevation as a line); **fraction of time in sunlight** - never colour-coded either (lane area is a fixed 75 % gold fill on a 0-100 % axis; the table is numbers; the globe's shading is Sun direction, not lit fraction - OV-1); **timelines** - gold/blue areas at 75 %/70 % opacity (render `#c2a152` / `#4f8db9`, 7.8 / 5.4:1 - fine for fills) but their legend swatches use the full token (M7). Two ramps are proposed (`ramps.css`, preview in `ramps-preview.png`):

**RAMP-SUN** (fraction of time with the Sun above the skyline, 0 -> 100 %, dark -> gold; top stop == `--sun`):
| step | hex | L* | dL* to next | ratio vs #020305 plate |
|---|---|---|---|---|
| 0 | `#2d2b19` | 17.3 | 8.3 | 1.45 |
| 1 | `#423d24` | 25.6 | 8.4 | 1.89 |
| 2 | `#58502f` | 34.0 | 8.8 | 2.56 |
| 3 | `#706539` | 42.8 | 8.6 | 3.55 |
| 4 | `#897a43` | 51.4 | 8.5 | 4.84 |
| 5 | `#a48f4c` | 59.9 | 8.8 | 6.50 |
| 6 | `#c1a555` | 68.7 | 8.5 | 8.63 |
| 7 | `#debb5d` | 77.2 | 8.7 | 11.17 |
| 8 | `#ffd166` | 85.9 | - | 14.31 |

**RAMP-HEIGHT** (height above the 1737.4 km reference sphere, cividis-like slate -> sand, chroma capped at OKLCH 0.062 so no step reads as Earth blue or Sun gold):
| step | hex | L* | dL* to next | ratio vs #020305 plate |
|---|---|---|---|---|
| 0 | `#193451` | 21.0 | 8.8 | 1.62 |
| 1 | `#32485f` | 29.8 | 9.0 | 2.19 |
| 2 | `#4d5d6e` | 38.8 | 8.5 | 3.05 |
| 3 | `#69717b` | 47.3 | 8.7 | 4.17 |
| 4 | `#878684` | 56.0 | 8.9 | 5.67 |
| 5 | `#a09e90` | 64.9 | 8.6 | 7.65 |
| 6 | `#bab59d` | 73.5 | 9.0 | 10.01 |
| 7 | `#d5ceaa` | 82.5 | 8.5 | 13.01 |
| 8 | `#f0e6b7` | 91.0 | - | 16.42 |

Validation: both are monotone in L* under normal, protan, deutan, tritan and achromat vision; min adjacent dE00 6.5 / 6.0 / 6.4 / 4.7 (SUN: tritan 4.7 at the top step) and 6.2 / 6.1 / 6.2 / 5.9 (HEIGHT). Step 0 of RAMP-SUN is 1.45:1 on the plate by design ("none" must still read as a cell: add a 1 px `--line-strong` outline). Do not place the sand end of RAMP-HEIGHT next to Sun-gold lanes (dE00 13.8, 2.3 under CVD) and never use it for the skyline (brown `--horizon` is reserved). Interpolate between stops in OKLab, not sRGB.

### Light theme - proof (step 7)

Files: `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/light-tokens.css` (drop-in `:root[data-theme="light"]`, all 35 colour tokens), `light-tokens.json` (every pair and ratio), `light-tokens-dark3d.css` (variant B), `ramps.css` (light ramps). Method: the override and `data-theme="light"` are injected into the HTML document response (GET only) so the attribute and the stylesheet exist before React and WebGL mount (a first attempt with `addInitScript` silently applied nothing - `documentElement` is still null at that point - and its "light" screenshots were dark; discarded). Verified by reading the tokens back at runtime (`--bg` = #ffffff, `--sun` = #896100).

| token | dark (now) | light (proposed) | ratio on #fff / #f5f5f7 / #e8e8ed | role |
|---|---|---|---|---|
| --bg | `#05070a` | `#ffffff` | - | page |
| --panel | `#0b0f14` | `#f5f5f7` | - | cards, side rail |
| --panel-raised | `#10151c` | `#ffffff` | - | popovers, selected row |
| --hover | `#161d27` | `#e8e8ed` | - | hover fill (hardest light surface) |
| --plate | `#020305` | `#ffffff` | - | chart/canvas plate |
| --hud | `rgb(8 11 15 / .88)` | `rgb(255 255 255 / 0.94)` | - | overlay on canvas (0.94 so muted stays >= 4.5 over a black night side) |
| --scrim | `rgb(2 3 5 / .64)` | `rgb(29 29 31 / 0.32)` | - | modal backdrop |
| --fg | `#e6eaef` | `#1d1d1f` | 16.8 / 15.5 / 13.8 | primary ink |
| --muted | `#8d97a6` | `#66666b` | 5.7 / 5.2 / 4.7 | secondary ink |
| --fg-hot | `#f4f7fa` | `#000000` | - | primary hover |
| --fg-press | `#c3cbd6` | `#48484a` | 9.1 / 8.4 / 7.5 | primary pressed, DERIVED chip |
| --on-fg | `#05070a` | `#ffffff` | - | text on --fg fill |
| --line | `#1c232d` | `rgb(0 0 0 / 0.06)` | - | decorative hairline |
| --line-strong | `#2a3441` | `rgb(0 0 0 / 0.12)` | - | decorative |
| --control-line | `#667180` | `#7d7d82` | 4.1 / 3.8 / 3.4 | operable boundary (3:1) |
| --control-line-hover | `#8d97a6` | `#4b4b50` | 8.7 / 8.0 / 7.1 | operable boundary hover |
| --focus | `#e6eaef` | `#1d1d1f` | 16.8 / 15.5 / 13.8 | 2 px ring |
| --sun | `#ffd166` | `#896100` | 5.6 / 5.1 / 4.6 | Sun (text 4.5:1 + mark) |
| --earth | `#6cc3ff` | `#066f99` | 5.6 / 5.2 / 4.6 | Earth |
| --horizon | `#b08968` | `#745532` | 6.8 / 6.2 / 5.6 | terrain / skyline / blocked |
| --terrain-fill | `#2b2622` | `#e9e1d7` | - | ground behind skyline |
| --ok | `#46d19f` | `#086857` | 6.7 / 6.2 / 5.5 | clear / within limit / API ready |
| --critical | `#f0695d` | `#b63840` | 5.8 / 5.3 / 4.7 | error / over limit |
| --caution | `#ff9a52` | `#894a06` | 6.9 / 6.3 / 5.6 | assumed / placeholder / lower bound |
| --on-caution | `#1a0e05` | `#ffffff` | - | text on caution fill |
| --ev-model | `#b9a3ff` | `#6b55c7` | 5.6 / 5.1 / 4.6 | MODEL chip |
| --scene-terrain | `#9a958d` | `#9a958d` | - | 3D mesh colour (unchanged) |
| --site-marker | `#c3cbd6` | `#48484a` | - | 3D pin |
| --site-marker-selected | `#f4f7fa` | `#000000` | - | 3D pin selected |
| --site-halo | `#020305` | `#ffffff` | - | 3D pin halo |

Hue pairs that get closer in light (CIEDE2000, normal / protan / deutan / tritan) - the cost of darkening yellow, orange and tan to 4.5:1:
| pair | light (normal / protan / deutan / tritan) | dark (same order) |
|---|---|---|
| sun vs caution | 11.3 / 6.4 / 4.8 / 7.2 | 20.3 / 11.8 / 7.9 / 14.5 |
| horizon vs critical | 24.3 / 6.0 / 6.8 / 16.4 | 20.0 / 3.6 / 6.4 / 15.0 |
| sun vs horizon | 11.3 / 10.2 / 10.4 / 6.1 | 24.4 / 23.6 / 22.6 / 18.1 |
| ok vs critical | 55.0 / 6.5 / 19.8 / 56.9 | 65.1 / 19.8 / 14.8 / 69.2 |
| earth vs ev-model | 20.9 / 9.8 / 7.3 / 15.5 | 23.4 / 5.8 / 1.5 / 23.7 |
| earth vs ok | 24.3 / 24.4 / 19.6 / 7.4 | 35.4 / 35.9 / 32.0 / 6.7 |
| sun vs critical | 32.8 / 15.6 / 7.5 / 12.9 | 38.9 / 26.4 / 17.3 / 23.8 |
| horizon vs caution | 9.6 / 7.6 / 7.7 / 8.5 | 16.4 / 13.3 / 15.9 / 12.5 |
| critical vs caution | 23.2 / 13.1 / 8.5 / 9.2 | 19.7 / 15.5 / 10.0 / 9.8 |

I also tested a lighter "mark tier" (`--sun-mark` etc. at 3.1:1 to keep the gold warm): the warm trio collapses (Sun/caution dE00 2.1, brown/critical 3.4, Sun/brown 3.9) - **rejected**, one token per hue is kept (`light-marks.json`). The price is that light-theme Sun reads as bronze/ochre rather than gold; that is the honest side of one-hue-one-meaning on white.

Screens (1440x900), all looked at: `shots/light-desktop-overview-fold.png`, `shots/light-desktop-illumination-fold.png`, `shots/light-desktop-compare-fold.png`, `shots/light-desktop-terrain-terrainview-nohud.png` (variant A: 3D follows the theme) and `shots/lightdark3d-desktop-overview-fold.png`, `shots/lightdark3d-desktop-terrain-terrainview.png` (variant B: dark 3D stage in a white page).
What works: Keynote-white chrome, black "Play" pill, compare table tints with check/cross, evidence chips, lanes (gold -> ochre, blue -> teal), sky chart on a white plate, all text >= 4.5:1.
**What breaks** (and the fix for each): (1) WebGL reads `--plate`, `--site-*`, `--scene-terrain` once inside `useMemo(..., [])` (`moon-globe.tsx:65-67,178`, `terrain-scene.tsx:108-110,196`), so a runtime theme switch leaves canvases in the old theme -> key the scenes on the theme. (2) Variant A: terrain shadows (L* 1.7) on a white plate become a solid black silhouette; the data edge appears (good) but all relief inside shadow is lost; the globe's night side is jet-black against white chrome -> use variant B for the 3D stage. (3) Variant B needs the dark tokens re-scoped on `.globe` and `.terrain-view` **and an explicit `color`**: `.hud` declares none and inherited the light body colour in my first render (dark-on-dark HUD text) - fixed in the generated CSS. (4) `.sky-chart`, `.disk-view .sky`, `.sky-now` read `--plate`, so they must be re-declared light in variant B (done). (5) `--hud` .82 white over the night-side globe gave muted text 4.16:1 -> .94 (5.19:1). (6) `color-scheme: dark` in tokens.css, no `<meta name="theme-color">`, no `prefers-color-scheme`, favicon `icon.svg` hard-coded to the dark tile. (7) Sky-chart tracks at alpha .28 are 1.49 / 1.51:1 in light (same defect as dark, COL-2). (8) Not covered: Data page, mobile and the evidence drawer in light (not run).

### Deep-space obsidian (step 8)

Fits: pure `#000` page, neutral elevated surfaces, alpha hairlines, a neutral top-edge specular on **chrome only**. Does not fit: cobalt/amber glows or accents - they would reintroduce hue into chrome, and in this product blue means Earth and amber means Sun/caution (tokens.css rules 1 and 2).

| token | current | proposed | L* now -> new | contrast effect |
|---|---|---|---|---|
| --bg | `#05070a` | `#000000` | 1.86 -> 0.0 |  |
| --panel | `#0b0f14` | `#0e0e11` | 4.18 -> 4.05 |  |
| --panel-raised | `#10151c` | `#151519` | 6.6 -> 6.92 |  |
| --hover | `#161d27` | `#1c1c21` | 10.53 -> 10.46 |  |
| --plate | `#020305` | `#000000` | 0.8 -> 0.0 |  |
| --line | `#1c232d` | `rgba(255,255,255,.09)` | composite on panel `#242426` | hairline vs panel 1.22 -> 1.24 (and adapts on raised 1.27 / hover 1.29) |
| --line-strong | `#2a3441` | `rgba(255,255,255,.16)` | composite on panel `#353537` | 1.53 -> 1.58 |
| specular (new) | - | `inset 0 1px 0 rgba(255,255,255,.06)` | - | 1.13:1 vs panel: decorative, chrome cards/HUD/drawer only, never on plates |
| step bg->panel | 1.049 | 1.090 | - | elevation steps: 1.049 / 1.049 / 1.081 -> 1.090 / 1.058 / 1.073 |
| fg / muted on bg | 16.69 / 6.83 | 17.38 / 7.11 | - | all text pairs gain 0-0.5 |
| cobalt `#0071E3` glow @6-10 % over #000 | - | REJECT as glow/accent | - | text safe (fg 16.4-16.8) but dE00 25.2 from Earth blue (hue 258 vs 256 deg) and 4.47:1 as link text on #000 |
| amber `#FF9F0A` glow @6-10 % | - | REJECT as glow/accent | - | dE00 15.2 from Sun gold, 10.0 from caution orange (tritan 1.4), 8.7 deutan vs Sun |

Placement rule if any glow is ever used: neutral white <= 4 % radial behind the page title/hero only; never inside `.globe`, `.terrain-view`, `.lane`, `.sky-chart`, `.card` that holds data. HUD alpha must not drop below .82 on Obsidian (muted 4.59:1; at .72 it is 3.51).

## Issues

### COL-1 [major] (effort S) - 3D terrain shadows are rendered at the background colour
- **Where:** Terrain > 3D scene (`.terrain-view`, `viewport/terrain-scene.tsx:196-209`: ACES tone map, ambient 0.09, one 3.2 Sun lamp); same cause on Overview > globe night side
- **What:** Shadowed ground is rendered at the background colour: shadow floor L* 1.7 (sRGB 7/255) against the `--plate` L* 0.8, so data edge, crater floors and "no data" are one black.
- **Evidence:** 76.5 % of live canvas pixels < L* 10 (incl. the 19.2 % that are the plate; unlit ground alone = 57.3 % of the canvas, 47.4 % being the single colour `#070605`), 85.7 % < 3 % Y, shadow std 1.58 L*; at a simulated 55 % screen brightness 71.2 % of pixels (52.0 % of the canvas excluding the plate) are within 2 L* of the plate. Model floor L* 1.75 reproduces the measured 1.68. Gamma 0.5-0.6 only lifts the flat floor to median L* 10-16 (no structure). Prototype on the real 384x384 DEM: Linear tone map x2 + ambient .11 + 0.35 fill lamp -> 0.0 % < L* 10, floor L* 29 (sRGB 63), p95 47.8, 23.6 median at 55 % brightness. `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/dark-desktop-terrain-terrainview-nohud.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/lum-terrain-live-grid.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/terrain-lighting-proto-sheet.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/data/canvas-luminance.json`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/data/terrain-lighting-proto.json`. Audit TR-1 found the symptom; this gives cause, numbers and a validated fix.
- **Why it matters:** A first-time visitor cannot read relief, depth or the footprint area, and on a laptop at 50-60 % brightness two thirds of the hero picture is indistinguishable from the page - it looks like a render bug.
- **Quick fix:** Canvas LinearToneMapping, exposure 2, ambient 0.11, add 0.35 no-shadow fill light 30 degrees opposite the Sun; offer a 'Relief light' hillshade mode.
- **[verifier: fix verified, with caveats]** `gl={{ toneMapping, toneMappingExposure }}` is honoured by R3F 9.8.2 (`events-*.esm.js:1751-1755` skips its ACES default when `gl.toneMapping` is given and `applyProps` applies the rest); markers are `toneMapped={false}` (`terrain-scene.tsx:109-130`), so pins are unchanged. Ambient 0.11 under Linear x2 alone already gives floor L* 16.1 (analytic), so the 0 % < L* 10 result does not depend on the fill lamp; the lamp (flat shadow L* 28.1) only adds form inside shadows. Cost: shadows are drawn mid-grey (L* 28.6 median) instead of near black - a display choice that must stay disclosed ("Illustration, not a measurement"); re-check HUD text (alpha .88) and pin halos over the brighter ground on a real GPU.

### COL-2 [major] (effort S) - Sky-chart Sun track is below 3:1 (Earth track only on high-DPI screens) and the legend does not match the marks
- **Where:** Illumination > sky chart (`svg.sky-chart`, `.sky-track` `globals.css:308-310`) and the legend swatches / lane areas (`globals.css:237-239, 272-273`)
- **What:** Sun and Earth tracks are 1 px strokes at 28 % opacity (1.94:1 and 1.72:1 on the plate, below the 3:1 needed for data marks), and the legend swatches show the full token colour, not what the chart draws.
- **Evidence:** ~~Pixel sample of the live chart: 78 % of Sun-band and 51 % of Earth-band pixels are below 3:1 (median 2.24 / 2.19)~~ [verifier: invalid for Earth, see M6. Corrected: token-level 1.94 / 1.72:1 exact; rendered Sun band median 2.25 (DPR 1) / 1.91 (DPR 2); rendered Earth band 10.1 (DPR 1) / 1.69 (DPR 2). The audit's DPR-2 crop `before/illumination-crop-skyChart.png` shows the dim Earth (`#1f384a`), the colour lens' 1x crop shows the bright one - both are real renders of the same CSS]; at 55 % brightness the tracks fall to 1.46 / 1.35:1 (model). Legend `#ffd166` vs track colour dE00 57; lane Sun area renders `#c2a152` (dE00 13.6 from the swatch), Earth area `#4f8db9` (16.2). `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/data/analysis2-dark.json`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/dark-desktop-illumination-skychart.png`. Same issue in light (1.49 / 1.51:1). Overlaps audit IL-7 (adds the numbers).
- **Why it matters:** The sky chart is the page's main picture and Earth's wobble is the thing to see; the key does not match the marks, so the picture has to be decoded.
- **Quick fix:** ~~Draw .sky-track at full --sun/--earth, 2 px, with plate halo; mark hidden spans dashed; make legend swatches match the rendered colour.~~ **[verifier: the original fix is harmful, replaced.]** Applied live (own browser, CSS injected, DPR 1 and 2): full-opacity 2 px bars turn the Sun band into one solid gold slab, which (a) hides the Sun "now" dot (gold on gold, only the dark halo ring remains), (b) hides the Earth track where it crosses the Sun band (Earth is painted first), and (c) erases the pass-by-pass comb. Tested replacement: `.sky-track{stroke-width:2;stroke-linejoin:round}` `.sky-track.sun{stroke:var(--sun);stroke-opacity:.55}` `.sky-track.earth{stroke:var(--earth);stroke-opacity:.9}` **and** swap the two `<path>` lines in `sky-chart.tsx:102-103` so Earth paints after Sun: measured Sun band `#8c743a` = 4.59:1 on the plate, Sun dot vs band 3.12:1, Earth `#61b0e6` = 8.7:1, identical at DPR 1 and 2 (captures `/tmp/claude-0/s/394161030896/scratchpad/lens/colour-verify/shots/sky-p3-dsf2.png` (harmful) and `sky-p3b-dsf2.png` (ok)). Make the legend swatches show the rendered colour.

### COL-3 [minor - verifier downgrade from major] (effort S) - Half of all text is one grey that is first to drop below 4.5:1 on a dimmed screen (modelled)
> **[verifier]** Severity changed major -> minor: the text passes WCAG AA everywhere (6.5:1, 0 of 55 pairs fail, reproduced on live /compare and /illumination: 0 of 633 nodes < 4.5, min 6.2), APCA is a non-normative draft, and the 3.78:1 figure is a model output (no-veil 4.15, backlight at 35 % of peak 2.80); no user-visible failure was observed. The direction (muted is the first to go) is robust, the magnitude is not. The proposed `#a0aab8` (Lc 55) still does not reach the APCA size/weight minima the issue cites (82-100 for 11-13 px), so justify it by dim-display margin only.
- **Where:** `--muted #8d97a6` in `tokens.css` - 844 of 1691 text nodes on all five pages (614 at <= 12 px); also `--control-line #667180`, hairlines
- **What:** Half of all text is one grey that passes WCAG (6.5:1) but is APCA |Lc| 45 and collapses on a dimmed screen; fg and muted are 97 % of all ink, so hierarchy is binary.
- **Evidence:** Simulated 55 % brightness: muted on panel 6.51 -> 3.78:1 (below 4.5), control-line 3.88 -> 2.45 (below 3), hairline 1.22 -> 1.11. Candidate `#a0aab8`: 8.18:1, Lc 55.3, 4.62 at 55 %; fg-vs-muted dE00 22.2 -> 16.6 (hierarchy kept). `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/data/contrast-dark.md`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/data/contrast-dark.json`.
- **Why it matters:** Notes, table meta, axis ticks and the 12 px provenance lines are the explanatory text the owner asked to be easy to read; they are the first to vanish on a dim or washed-out display.
- **Quick fix:** Set --muted #a0aab8 (8.2:1, Lc 55; 4.6:1 at 55% brightness) and --control-line #7a8797; keep fg unchanged. [verifier: safe, ratios reproduced (8.18 / 5.25). Side effects to expect: placeholder text (`--muted`) gets closer to typed text (muted/fg luminance step 2.4x -> 2.0x), `--ev-calculation: var(--muted)` (CALC chip) brightens toward DERIVED `#c3cbd6`, 36 `var(--muted)` uses incl. tick marks/chip borders change. Keep `--control-line-hover` >= `--muted` as proposed.]

### COL-4 [minor] (effort S) - Globe night side swallows the marker cluster
- **Where:** Overview > globe (`viewport/moon-globe.tsx:25` NIGHT_FLOOR 0.045; `moon-shader.ts:216-218`)
- **What:** The marker cluster sits in the globe's darkest region while the HUD/at-cursor numbers say the Sun disc is 100 % visible; 32.8 % of the globe pixels are below L* 10.
- **Evidence:** Shadow median L* 5.1, lit median L* 53; at 55 % brightness 29.7 % still < L* 10; gamma 0.6 lifts night-side p25 from L* 5.9 to 22.5 and cuts < L* 10 to 2.0 %. `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/lum-globe-live-grid.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/data/canvas-luminance.json`. Concept covered by audit OV-1; this adds the numbers and the lift.
- **Why it matters:** Dark reads as 'no sunlight' to any viewer, contradicting the sunlight percentages beside it.
- **Quick fix:** Raise moon-globe NIGHT_FLOOR from 0.045 to about 0.10 with a faint neutral earthshine; tune until night-side median L* >= 12.

### COL-5 [minor] (effort M) - Hue reuse: green/red/orange drift from their declared meanings
- **Where:** Compare (`globals.css:345-349, 365-367, 373`, `compare.tsx:152-192`), Overview at-cursor (`.los-clear` `globals.css:297`), 3D terrain (`--scene-terrain`)
- **What:** Hue reuse: green `ok` = status + threshold + relative rank ("best of three"); red = "worst of three" rather than a breach; orange `caution` also flags a "shaky" recommendation; Earth-in-view is green at-cursor but blue in lanes; terrain is brown in 2D, grey in 3D (dE00 14.0).
- **Evidence:** Usage table in the report; best/worst cell tints are only 1.17:1 / 1.10:1 over the panel in dark, so the check/cross glyph carries the meaning. Audit XC-3 / CP-3 cover Compare; the `.rec-robust.shaky`, `.los-clear` and 3D-terrain reuses are new.
- **Why it matters:** One hue, one meaning is the product's colour contract; a red cross on a site that passes every limit reads as failure.
- **Quick fix:** Make Compare best/worst neutral rank marks; keep green/red for threshold pass/fail only; give 'shaky' a neutral glyph, not caution orange.

### COL-6 [minor] (effort S) - Five hue pairs collapse under colour-vision deficiency; sky chart leans on hue + geometry
- **Where:** Illumination sky-chart legend (swatches only), Earth swatch next to the MODEL chip, light-theme hue set
- **What:** 5 of 21 data-hue pairs fall below dE00 12 under some colour-vision deficiency (Earth/MODEL 1.5 deutan, brown/critical 3.6 protan, Earth/ok 6.7 tritan, Sun/caution 7.9, critical/caution 9.8); the sky chart tells Sun from Earth by geometry plus hue only; in the light theme Sun/caution drops to 4.8 (deutan) and ok/critical to 6.5 (protan).
- **Evidence:** `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/data/cvd-palette.json`, strips `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/cvd/strip-skychart.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/cvd/strip-lanes.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/cvd/strip-compare-table.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/cvd/palette-swatches.png`. Matches the numbers in audit XC-3 (independent computation). Everywhere else text, outline style or a glyph is present, so impact is limited.
- **Why it matters:** About 8 % of men cannot rely on red/green or blue/purple differences; a legend made only of swatches is the one place they would have to guess.
- **Quick fix:** Give Sun and Earth different dot shapes (ring vs filled) in the sky chart and label the tracks directly instead of a swatch legend.

### COL-7 [minor] (effort M) - No light theme; the app is not theme-ready (Keynote white delivered as a drop-in)
- **Where:** `tokens.css:16` (`color-scheme: dark`), `viewport/moon-globe.tsx:65-67,178`, `viewport/terrain-scene.tsx:108-110,196`, `layout.tsx` (no theme-color), `icon.svg`
- **What:** There is one dark theme and the app is not theme-ready: no `data-theme`/`prefers-color-scheme`, WebGL reads tokens once inside `useMemo(..., [])`, favicon hard-coded dark. The owner's liked 'Keynote white' is feasible and is delivered as a validated drop-in.
- **Evidence:** `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/light-tokens.css` (35 tokens), `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/light-tokens.json` (115 pair tests, 0 fail), `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/light-tokens-dark3d.css`; live renders `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/light-desktop-overview-fold.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/light-desktop-illumination-fold.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/light-desktop-compare-fold.png`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/shots/lightdark3d-desktop-terrain-terrainview.png`; live light render 48 pairs, 0 fail, min 4.53:1. Breakages found: 3D plate follows theme (black silhouette on white), HUD needs explicit `color` + alpha .94, chart plates read `--plate`.
- **Why it matters:** Dark UI on a dim or sunlit display is where it fails first (M5); a light theme also matches the Apple Keynote look the owner asked for.
- **Quick fix:** Ship light-tokens-dark3d.css under [data-theme=light], key WebGL materials on theme, add color-scheme/theme-color meta and prefers-color-scheme default.

### COL-8 [minor] (effort M) - No colour scale for sunlight fraction or elevation
- **Where:** Overview site list + globe markers, Terrain mesh, Compare bars
- **What:** The two quantities users care about most have no colour scale: fraction of time in sunlight (numbers and one fixed-gold lane only) and elevation (one flat `#9a958d` mesh, relief by shading that fails in shadow).
- **Evidence:** Encodings review; two validated ramps: `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/ramps.css`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/ramps.json`, `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/ramps-preview.png` (dL* 8.3-8.8 and 8.5-9.0 per step, monotone under all CVD, min adjacent dE00 4.7-6.5).
- **Why it matters:** Colour is the fastest channel for 'which of the 27 sites are sunny' and 'how tall is this'; leaving it unused makes every comparison a reading task.
- **Quick fix:** Add --ramp-sun-0..8 and --ramp-height-0..8 (ramps.css); colour site dots by lit fraction, tint the 3D terrain by height with a legend. [verifier: ramp numbers reproduced (L* steps, ratios, min adjacent dE00 under all five vision types). Not stated in the report: RAMP-SUN steps 4-5 (`#897a43`, `#a48f4c`) sit only 14.4 / 12.3 dE00 from the terrain brown `--horizon`, and step 0 is 8.4 from `--terrain-fill`, so a Sun-fraction ramp next to a skyline or ground fill leans on the one-hue-one-meaning contract; keep the outline rule and do not use it inside the sky chart.]

### COL-9 [polish] (effort S) - Surface depth and hover feedback are nearly invisible (Obsidian trial)
- **Where:** `tokens.css` surfaces/lines; `.btn.primary` hover (`globals.css:109`)
- **What:** Depth is nearly invisible: surface steps 1.049 / 1.049 / 1.081:1, hairline 1.22:1 (1.11 at 55 % brightness), primary hover changes dE00 only 2.9.
- **Evidence:** Obsidian trial: `#000` / `#0e0e11` / `#151519`, hairline white 9 %: bg->panel 1.049 -> 1.090, hairline 1.24, specular 1.13; all text pairs gain 0-0.5. `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/data/obsidian.json`. Cobalt and amber glows tested and rejected (dE00 25.2 from Earth blue; 15.2 / 10.0 from Sun / caution).
- **Why it matters:** Studio-lit depth is what separates a keynote slide from a dashboard; cards currently merge with the page on a dim screen.
- **Quick fix:** Adopt Obsidian surfaces: bg #000, panel #0e0e11, raised #151519, hairline rgba(255,255,255,.09); add 1px 6% white top-edge highlight on chrome cards only. [verifier: numbers reproduced (1.090 / 1.058 / 1.073; hairline 1.244; cobalt vs Earth dE00 25.2; amber vs Sun 15.2, vs caution 10.0), but the gain is small: bg->panel 1.049 -> 1.090 is still near-invisible and the raised->hover step falls 1.081 -> 1.073. Do not expect Obsidian alone to fix "depth"; the alpha hairline (1.22 -> 1.24) and top-edge highlight carry it.]

### COL-10 [polish] (effort S) - Chrome greys are slate-blue, not neutral
- **Where:** `tokens.css` chrome greys (`--panel`, `--line*`, `--control-line`, `--muted`, `--fg-press`)
- **What:** tokens.css promises 'greys only' chrome, but the greys are slate-blue: hue 262-269 deg, C* 3-10, within 10 deg of Earth blue (hue 256, C* 38.6).
- **Evidence:** `colorlib.hex_to_lab` on the tokens: muted C* 9.1, line-strong 9.5, control-line 9.7; Obsidian `#0e0e11` is C* 1.6.
- **Why it matters:** A cool tint is harmless today, but it is the one place chrome shares a hue family with data, and it works against the neutral Keynote look.
- **Quick fix:** Replace slate-blue chrome greys with neutral ones (C* <= 3) so only data uses hues 250-270 degrees; start with the Obsidian set.

### COL-11 [polish] (effort S) - No prefers-color-scheme / prefers-contrast / forced-colors / ::selection hooks
- **Where:** `globals.css` (no `prefers-color-scheme`, `prefers-contrast`, `forced-colors`, `::selection`)
- **What:** No user-preference colour hooks; text selection uses the browser's default (blue) highlight, the only blue chrome in the product (unverified visually).
- **Evidence:** `grep -rn 'prefers-\|forced-colors\|::selection' src` returns nothing; only `@media (hover)`, `(pointer)`, `(max-width)` exist.
- **Why it matters:** Low-vision and high-contrast users get no stronger palette, and the first text selection introduces a hue that means 'Earth'.
- **Quick fix:** Add prefers-color-scheme and prefers-contrast:more token overrides, forced-colors tweaks, and ::selection { background: rgb(255 255 255 / .22) }.


## Strengths

- **Token purity**: 14 non-token computed colours in the whole site, all alpha composites; WebGL reads the same CSS variables (`shared/ui/tokens.ts`), no hex copies in TypeScript; theming is one file away.
- **Text contrast is excellent where it was designed**: 0 of 55 pairs fail AA; fg 15.9:1; Sun/Earth text 13.3 / 10.0:1; chips 8.9-11.8:1; text over canvases computed against sampled pixels still >= 5.5:1.
- **Chrome is neutral and one-meaning-per-hue is honoured**: selection, focus, primary button and 3D selection are greys; gold is never used as "selected"; model purple has exactly one use; the lower-bound marker is a shape (triangle) as well as a hue.
- **Evidence kinds are told apart by text, outline style and fill as well as hue** (dashed ASSUMED, filled PLACEHOLDER, solid others) - this is why 17 of 21 hue pairs collapsing under achromatopsia does no harm in the UI.
- **Focus and states**: 2 px neutral ring with 2 px offset (16.7:1), identical logic on every control; hover = text jump + a 5.4 dE fill, press darker; 3:1 control borders on interactive elements at full brightness.
- **Compare table second channel**: check/cross glyphs plus tint; survives protan/deutan/achromat.
- **Gold and blue marks are strong against the plate** (14.3 / 10.7:1 for the sky dots; 13.3 / 10.0 for lines), and the skyline stroke is 6.5:1.
- **Light theme is feasible without breaking the rules**: a validated token map with 0 failures and live renders that look Keynote-clean.

## Proposals / spec

All files are in `/tmp/claude-0/s/394161030896/scratchpad/lens/colour/` unless stated.

### P1 - 3D terrain lighting (COL-1). Paste into `viewport/terrain-scene.tsx`
```tsx
import { LinearToneMapping } from "three";
<Canvas shadows="percentage" gl={{ toneMapping: LinearToneMapping, toneMappingExposure: 2.0 }} ...>
  <color attach="background" args={[colors.background]} />   {/* plate: keep #020305 (or lift to #05070a so the floor sits further above it) */}
  <ambientLight intensity={0.11} />                          {/* was 0.09 */}
  <Sun ... />                                                  {/* unchanged: intensity 3.2, castShadow */}
  <directionalLight position={fillDir} intensity={0.35} />   {/* no shadow; fillDir = 30 deg elevation, azimuth opposite the Sun */}
```
Result on the real DEM: 79.7 % -> 0.0 % of cells below L* 10, floor L* 1.8 -> 29, sRGB floor 7 -> 63, still 23.6 median at 55 % brightness. Add a toolbar toggle "Relief light (not the Sun)": one lamp az 315 deg, el 35 deg, intensity 1.1, ambient 0.10, no cast shadow (median L* 44, IQR 3.4). Markers already use `toneMapped={false}`, so pins are unaffected. Keep the "illustration, not a measurement" note on both modes.
Globe: `NIGHT_FLOOR = 0.045` -> start at `0.10` and tune on a GPU until night-side median L* >= 12 (screenshot prototype: gamma 0.6 moves p25 from L* 5.9 to 22.5); keep the neutral tint.

### P2 - text ink and borders (COL-3), `tokens.css`
```css
--muted: #a0aab8;            /* 8.2:1 on panel, APCA Lc 55, 4.6:1 at 55 % brightness (was #8d97a6: 6.5 / 45 / 3.8) */
--control-line: #7a8797;     /* optional: 5.25:1, 3.15 at 55 % (was #667180: 3.88 / 2.45) */
--control-line-hover: #a0aab8;
```
`--fg #e6eaef` stays; fg-vs-muted dE00 falls 22 -> 16.6, hierarchy is kept. Tick labels may then stay 11 px.

### P3 - chart marks (COL-2), `globals.css`
> **[verifier: DO NOT paste the block below as written.** Rendered live it produces a solid gold Sun slab that hides the Sun "now" dot and the Earth track where they cross (screenshots in COL-2). Also `.sky-track.hidden` matches nothing (the path is 8 761 vertical bars, no hidden-segment class exists), `paint-order` has no effect on `fill:none`, and `stroke-dasharray` would restart on every bar. Use the tested block: Sun `stroke-width:2; stroke-opacity:.55`, Earth `stroke-opacity:.9`, and move the Earth `<path>` after the Sun `<path>` in `sky-chart.tsx:102-103` (Sun band 4.59:1, Sun dot vs band 3.12:1, Earth 8.7:1 at DPR 1 and 2).]
```css
.sky-track { fill: none; stroke-width: 2; stroke-opacity: 1; stroke-linejoin: round; }
.sky-track.sun   { stroke: var(--sun); }
.sky-track.earth { stroke: var(--earth); }
.sky-track.hidden { stroke-dasharray: 3 3; }              /* the part of the track below the skyline: shape, not opacity */
.sky-track { paint-order: stroke; filter: drop-shadow(0 0 1.5px var(--plate)); }
.swatch-sun { background: var(--sun); } /* keep the legend and make the area fills 1.0 opacity or 0.85 with the same value in the legend */
```
Use 8761 hourly points as one polyline per day or 1-px `shape-rendering: crispEdges` points aggregated to a daily band; this lifts the band from 1.94 / 1.72:1 to 13.3 / 10.0:1.

### P4 - light theme (COL-7). `light-tokens.css` is the drop-in for `:root[data-theme="light"]`; **recommended: `light-tokens-dark3d.css`** (white chrome, dark 3D stage, light chart plates)
Wiring: `<html data-theme>` set by a tiny inline script from `localStorage` / `prefers-color-scheme`; add `<meta name="theme-color">` per theme; `useMemo(..., [theme])` in `moon-globe.tsx` and `terrain-scene.tsx`; `icon.svg` gets `@media (prefers-color-scheme: dark)` for its tile. Full token map above; ratios in `light-tokens.json`.

### P5 - semantic hygiene (COL-5), `compare.tsx` / `globals.css`
- `td.best` / `td.worst`: neutral rank marks (filled / hollow dot) plus the existing check/cross only when a hard limit or threshold decides; keep green/red for *threshold* outcomes.
- `.rec-robust.shaky`: neutral glyph + text ("pick flips if you change one priority"), not `--caution`.
- Give Compare rows a 4 px Sun-gold / Earth-blue / horizon-brown stub so the same measure has the same hue on every page.
- `.los-clear`: text only, or Earth-blue ring - not green.

### P6 - ramps (COL-8). `ramps.css` (dark + light), usage: site-list micro-bar, globe marker fill at the cursor time (with a hollow outline for 0 %), Compare bars (RAMP-SUN); terrain mesh vertex colours + a legend bar (RAMP-HEIGHT). 3D terrain keeps `--scene-terrain` only for "no data".

### P7 - obsidian deltas (COL-9/10). Table above; CSS: `--bg:#000; --panel:#0e0e11; --panel-raised:#151519; --hover:#1c1c21; --line:rgb(255 255 255/.09); --line-strong:rgb(255 255 255/.16); .card,.hud,.drawer{box-shadow: inset 0 1px 0 rgb(255 255 255/.06)}`. Do not adopt cobalt or amber.

### P8 - a11y hooks (COL-11)
```css
@media (prefers-color-scheme: light) { :root:not([data-theme]) { /* light-tokens.css body */ } }
@media (prefers-contrast: more) { :root { --muted:#c3cbd6; --control-line:#8d97a6; --line:#2a3441; } }
@media (forced-colors: active) { .sky-track,.line,.area { forced-color-adjust: none; } }
::selection { background: rgb(255 255 255 / .22); color: var(--fg); }
```

## Caveats

- Machine shared, software GL (SwiftShader). Luminance numbers are of rendered pixels (deterministic shading), not frame rate; the globe/terrain shading on a real GPU may differ by a few L* in shadow filtering. The terrain lighting prototype re-implements three.js maths on the real 384x384 grid (653 m); it is a numerical proxy, not a render of the app, and was cross-checked only against the floor (model L* 1.75 vs live 1.68). Tune final exposure/fill on a real GPU.
- "55 % brightness" is a model (emitted light x0.55 + 0.7 % reflected veil), not a measurement of a particular laptop; APCA is a draft, non-normative metric - I rank on WCAG 2.x and use APCA as the secondary column only.
- ~~Sky-chart pixel sample is from a 1x screenshot (antialiased hairlines inflate the "below 3:1" share a little); the token-level figures (1.94 / 1.72:1) are exact.~~ [verifier: the token-level figures are exact, but the 1x pixel sample is not a small inflation - at DPR 1 the Earth band renders about 10:1 (overlapping 1 px bars accumulate alpha) and the 51 % was grid-line contamination; at DPR 2 the Earth band is 1.69:1. Rendering of this chart depends on device pixel ratio and on the rasterizer (software Chromium here); real GPU rasterisation was not tested.]
- [verifier] "55 % brightness" results depend on the veil term: muted 3.78:1 (model: x0.55 light + 0.7 % veil), 4.15 without veil, 2.80 at x0.35.
- CVD uses Machado et al. (2009) matrices at severity 1.0 in linear RGB; achromatopsia = Rec.709 luminance. These are simulations, not user tests.
- Light theme: renders cover /, /illumination, /terrain, /compare at 1440x900 only; /data, mobile, hover states and the evidence drawer in light were not rendered. The previous attempt's light screenshots were invalid (override never applied) and were overwritten.
- Inventory covered 5 pages x 2 viewports in dark; the compare table and tag-chip rows were sampled in the default state (3 demo sites), not with 10 sites or open drawers except the evidence drawer once (desktop).
- Not verified: `::selection` appearance (no rule in the CSS, so the UA default applies), Windows high-contrast behaviour, print.

## Corrections applied by verifier

Independent re-measurement (own colour library, own DEM lighting re-implementation, own live Playwright renders; GET only, 11 live page loads). Log: `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-colour-verify.md`.

1. **M8 / COL-1 headline** - 76.5 % < L* 10 is correct for the whole canvas but 19.2 % of the canvas is the plate (`#020305`). Unlit ground = 57.3 % of canvas (70.9 % of terrain pixels); one flat colour `#070605` = 47.4 %. "71 % within 2 L* of the plate at 55 %" = 52.0 % of the canvas once the plate is excluded. Conclusion (floor vs plate 0.9 L* as rendered, 0.48 L* at 55 %) stands. Verdict line 2, M8 row and COL-1 evidence edited.
2. **M6 / COL-2 pixel sample** - the 78 % / 51 % band statistics are not valid (Earth 51 % = grid lines). Real behaviour is DPI dependent: Earth track 1.69:1 at DPR 2, about 10:1 at DPR 1; Sun track dim at both (median 2.25 / 1.91). COL-2 title, evidence, M6 row, verdict line 3 and caveat edited. Token-level 1.94 / 1.72 are exact.
3. **COL-2 quick fix and P3 were harmful** - full-opacity 2 px bars give a solid gold slab that hides the Sun dot and the Earth crossing. Replaced by a tested block (Sun .55, Earth .9 and Earth painted last: 4.59 / 3.12 / 8.7:1).
4. **COL-3 severity** major -> minor (0 AA failures; dim-display figure is a model; fix cannot reach the APCA minima it cites). Side effects of the P2 token change listed.
5. **Score** - weights undisclosed; 7.0 needs UI weight >= ~55 %; verifier range 6.5-7.0.
6. **COL-9 / P7** - Obsidian gain is small (1.049 -> 1.090; raised->hover step decreases); noted.
7. **COL-1 fix** - verified (R3F honours `gl.toneMapping/Exposure`; markers unaffected; independent DEM re-run reproduces 79.75 % -> 0.00 %), with the disclosure/HUD caveats added.
8. **COL-8** - ramp-vs-terrain-brown proximity noted.
9. Not changed (reproduced as stated): M1-M4 text contrast / ink share / APCA counts; M5 model arithmetic; M7 legend dE00; M9-M10 (visually confirmed globe night side); M12 CVD (5 of 21, 17 achromat); M13 surface steps; M14-M15 hue/tint; M17 115 light tests (0 fail); M19 ramps; COL-5 usage lines (`globals.css:297,345-349,365-367,373`); COL-11 grep (no `prefers-*`/`::selection`/`forced-colors`).
