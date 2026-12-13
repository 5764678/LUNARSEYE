# Lens report: Information display and readability (INF)

Product: https://lunarseye.onrender.com (pages `/`, `/illumination`, `/terrain`, `/compare`, `/data`) · reviewed 2026-12-13 · desktop 1440x900 and phone 390x844 · read-only, 10 live page loads, one at a time.
Evidence folder: `/tmp/claude-0/s/394161030896/scratchpad/lens/info/` (called `info/` below). Mock of the proposed fixes: `info/mock-info.png`.
Yardstick from the owner's brief: "Apple-launch-page good" (one idea per screen, keynote-scale stats, negative space), applied to an honest science product. Page-level defects already logged in `audit-overview.md` (OV-n) and `audit-illumination-and-terrain.md` (IL-n, TR-n) are cited by id, not repeated.

## Verdict

1. **Score 4 / 10 on this lens.** The data layer is honest and tidy: one "73.5 %" style (46 uses), true minus signs, tabular figures, "≥" on cut-off runs, UTC on times. Prose reads at grade 7.3, and the Compare page already speaks plainly (its recommendation and matrix score 16 and 14 out of 18).
2. **Worst: the pictures say nothing by themselves and no analysis page states its answer.** Globe 1/18, 3D scene 1/18, sky chart 3/18. The findings sit in 13 px table cells, third in visual weight behind a Moon photo (66 % of the Overview fold's light) and two white buttons.
3. **Words, not sentences, are the barrier.** 28 of 58 inventoried terms are never defined in the UI and 14 only in hover titles (invisible on touch). 14 distinct acronyms sit above the Overview fold, one measure carries up to three names, and the Data page reads at grade 14.6.
4. **Five-second test: 3.2/5 on desktop, 2.4/5 on phone.** Compare and Data pass (4/5 desktop); the three analysis pages do not (2-3/5). The phone Overview fold has 11 numerals and no finding.
5. **Biggest lever:** one generated answer line plus three keynote stats (48-60 px, real numbers) above each page's fold, reusing Compare's sentence generator. Then one visible glossary with one vocabulary, and one provenance glyph with a legend. Rendered proof with real Connecting-ridge numbers: `info/mock-info.png`.

## Measured

Every figure below was computed by me (scripts in `info/`); "how" says with what. FK = Flesch-Kincaid with a heuristic syllable counter (about ±0.3 grade).

| # | Metric | Value | How measured |
|---|---|---|---|
| 1 | Reading level, UI prose (Overview, Illumination, Terrain, Compare) | FK grade **7.3**; 12.2 words per sentence; Flesch ease 64.5; 986 words, 81 sentences; 12.7 % complex words | `analyze_text.py` on visible sentence-like text from the extracted DOM |
| 2 | FK grade by page | Overview 7.7 · Illumination 8.3 · Terrain 9.2 · Compare 6.7 · **Data 14.6** (29.7 % complex words) | same |
| 3 | Evidence-drawer prose | FK **13.5**; 20.2 words per sentence; Flesch 34.1; 21.4 % complex; 33 unique strings from 11 evidence objects | same, on statement, method and limit strings |
| 4 | UI lines at grade 12 or above | 8.7 % of lines (median line grade 8.0) | per-line FK |
| 5 | Characters set at 12-13 px (desktop) | Overview 95 % · Illumination 95 % · Terrain 96 % · Compare 90 % · Data 97 % | computed font-size histogram over all text nodes |
| 6 | Largest visible text | 18 px on every page; 22 px on Compare (recommended site name) | same |
| 7 | Size of the key stats ("73.5 %", "19.7 d", "54.2 %", "1942 m") | 13 px (weight 600 on Overview, 400 elsewhere) | computed style |
| 8 | Fold content, desktop: words / numerals / controls | Overview 521 / 90 / 52 · Illumination 399 / 98 / 51 · Terrain 339 / 72 / 39 · Compare 455 / 43 / 25 | text nodes inside 1440x900; Data excluded (closed `<details>` inflate it; about 390 words by `innerText`) |
| 9 | Fold content, phone Overview | 183 words, **11 numerals**, 13 controls | same at 390x844 |
| 10 | Acronyms above the Overview fold | 14 distinct (29 tokens) desktop, 12 distinct phone; 33 distinct acronym-like tokens site-wide | regex over fold text |
| 11 | Term inventory (`info/term-inventory.md`) | 58 terms: 7 defined inline, 14 hover-only, 9 elsewhere only, **28 never** | `inventory.py` over live DOM text plus `title` and `aria-label`; the coding is my reading |
| 12 | Visible uses of "DEM" / "SPICE" | 17 / 9 across the five pages; neither is expanded anywhere ("digital elevation": 0 hits) | regex on `innerText` |
| 13 | Evidence chips (all 11 px) | Overview 12 (DERIVED 4, CALC 6, ASSUMED 1, MODEL 1) · Illumination 8 · Terrain 2 · Compare 1 · Data 0; OBS and PLACEHOLDER appear **nowhere** | DOM |
| 14 | Inspectable numbers (dotted-underline buttons) | Overview 24 · Illumination 20 · Terrain 7 · Compare 39 | DOM |
| 15 | Chunks above the fold (target 5-7) | Overview about 11-12 · Illumination 9-10 · Terrain about 8 · Compare 5-6 · Data 5-6 | my manual segmentation of the fold screenshots |
| 16 | Visual weight, Overview fold (area / emitted light / contrast energy) | globe + HUD 31.9 / **65.7** / 22.7 % · intro + buttons 11.2 / 8.1 / 19.5 · lanes 11.0 / 10.5 / 17.5 · **summary tables 17.0 / 5.3 / 15.8** · site list 19.0 / 5.9 / 14.1 | `saliency.py`: difference-of-Gaussians (sigma 2 and 16 px) on linear luminance; per-block shares |
| 17 | Visual weight, Illumination fold | site list 19.0 / 22.6 / **27.2** · tables 28.1 / 20.8 / 24.1 · sky chart 32.4 / 27.3 / **14.0** | same |
| 18 | Luminance contrast between data hues | Sun gold vs Earth blue 1.34:1 · Sun vs horizon brown 2.20:1 · red vs green 1.58:1 · model purple vs Earth blue 1.12:1 | WCAG relative luminance from `tokens.css` |
| 19 | Number-format counts | "73.5 %" 46 uses, 0 without the space, **0 non-breaking spaces** on any page · Unicode minus 16, ASCII hyphen-minus 0 · "5.45 °" 4 vs "1.42°" · "71.3/100" 6 vs "71.3 / 100" 1 | regex on `innerText` |
| 20 | Tables on a phone | window tables overflow 360 vs 332 px and 338 vs 332 px · Compare score table 368 vs 332 · Compare matrix scroll width 631 vs 364 px (**267 px = 42 % hidden**) · Overview stat tables fit (358 px) | DOM geometry at 390 px |
| 21 | Row heights desktop / phone | Overview stat 29 px · Illumination stat 32 / 34 · window rows 26 · Terrain 36 / 52 · Compare matrix 37 / 53 | DOM |
| 22 | Sidebar row notes that only repeat the site name | 11 of 14 (79 %) | DOM |
| 23 | Five-second test | desktop 3.2 / 5, phone 2.4 / 5 (per page in Appendix A) | my scoring against the stated rubric, image only |
| 24 | Infographic score (17 items x 6 criteria, max 18) | mean 6.8 · pictures 3.3 (7 items) · tables, lists, cards 7.9 (8) · Compare 15.0 (2). Per-criterion mean (0-3): headline 0.65 · axes/units 1.29 · direct labels 1.76 · **key insight annotated 0.41** · comparison 0.94 · CVD/mobile 1.76 | my rubric, Appendix D |
| 25 | Longest dark spell, recomputed | 472 h = 19.67 d, 15 Apr 05:00 to 4 May 21:00 UTC; 12 hidden runs and 13 sunlit windows in 2027 | `mock.py` on `data/timeline-connecting-ridge-year.json`; matches the page's 19.7 d |

## Issues

Ordered by severity, then by size of effect. Effort: S under a day, M one to three days, L more.

### INF-1 · blocker · No answer line and no keynote numbers on any analysis page
- **Where:** Overview, Illumination and Terrain first viewports, desktop and phone.
- **What:** The findings (73.5 %, 19.7 d, 54.2 %) are 13 px table cells. The largest text on every page except Compare is 18 px. Overview and Terrain have no visible title (the `h1` is screen-reader only; the first visible headings are 15 px "Candidate sites" and "Connecting ridge"). No sentence says what the numbers mean. Compare proves the product can do it: a 22 px result and a generated sentence.
- **Evidence:** Measured 5-7: 90-97 % of characters at 12-13 px; five-second clarity Overview 3/5 desktop and 2/5 phone, Illumination 2/5 on both; the phone Overview fold has 11 numerals and no finding. Target rendered in `info/mock-mockA.png` and `info/mock-mockC.png`.
- **Why it matters:** A launch page lets you state the point in five seconds. Here a newcomer must read a table to learn the answer, and on a phone never sees it without scrolling.
- **Quick fix:** Add one generated answer line and three 48-60 px stats above each page's fold, reusing the Compare sentence generator; demote the white buttons.
- **Effort:** M

### INF-2 · blocker · The first viewport is written in specialist vocabulary and most terms are never defined where a visitor can see them
- **Where:** Overview top bar, intro, sidebar, HUD and summary tables; Terrain table; Data page.
- **What:** 14 distinct acronyms above the Overview fold (SPICE, DEM, PGDA, LOLA, SVS, UTC, API, CALC, DERIVED, MODEL, ASSUMED, NASA, III and one more). Of 58 inventoried terms, 28 are never defined in the UI, 14 only in hover `title` text (not on touch), 9 only on another page or in the drawer, 7 inline. "DEM" is used 17 times and never expanded; "SPICE" 9 times; "Flat", "elevation", "UTC" and "sub-solar" are never defined. The best plain-language definitions (about 14 hover titles on `/compare`, such as "Shorter darkness is easier to survive on batteries") are never reused on the other pages.
- **Evidence:** Measured 10-12; `info/term-inventory.md`; the UI prose is grade 7.3, the drawer grade 13.5, so vocabulary, not sentence length, is the barrier.
- **Why it matters:** People do not argue with numbers they cannot read; they leave. The honesty machinery (evidence on every number) is wasted if the labels need a glossary nobody can see.
- **Quick fix:** Ship the 30-term glossary as visible first-use popovers, plain words first; stop relying on title tooltips; define DEM, SPICE, UTC, Flat inline once.
- **Effort:** M

### INF-3 · major · One measure, several names; the central comparison is undefined and reads backwards
- **Where:** Overview summary tables, Illumination, Compare, Terrain.
- **What:** The Overview columns "Terrain | Flat" are "No hills (0°)" on Illumination and "astronomical" in the data; "Flat" appears 8 times on Overview and is never defined. At the default site the real skyline helps: it runs from −3.36° to +1.29°, mostly below level, so "Terrain 73.5 % vs Flat 57.3 %" reads backwards to anyone who assumes hills block light. Lit time has three labels ("Time with direct sunlight", "Sun: illuminated", "sunlit … of the time"); "longest sunlit run" (Overview) is "longest sunlit period" (Compare); "disc" (8 uses on Overview) is "disk" on Compare and in the dataset text; the skyline is "horizon", "skyline" and "mask"; height is "Surface height at site", "Height at site" and "Height".
- **Evidence:** Live DOM text; term inventory; timeline JSON `horizon.min_elevation_deg −3.3646`, `max_elevation_deg 1.2929`.
- **Why it matters:** A number cannot be carried from one page to the next if its name changes, and the first comparison a visitor meets is the undefined one.
- **Quick fix:** Pick one name per measure (rewrite sheet 8-12), head the columns "Real skyline | Flat horizon (0°)", and put the one-sentence definition under the table.
- **Effort:** S

### INF-4 · major · The pictures say nothing on their own
- **Where:** Overview globe, elevation lanes and At-cursor tiles; Illumination sky chart; Terrain 3D scene.
- **What:** Of 17 infographics scored 0-3 on six criteria (max 18), pictures average 3.3, tables, lists and cards 7.9, and Compare's generated sentences and matrix 15.0. "Key insight annotated" averages 0.41 of 3: only the Compare result, the Compare matrix and, in part, the Data cards annotate their own point; none of the other 14 does. The elevation lane never marks the 19.7-day dark spell that decides battery size (Mock A does). Globe pins are unnamed. The sky chart's Sun (gold) and Earth (blue) tracks merge in grayscale (1.34:1). The 3D scene is two-thirds black with unlabelled pins (see TR-n in the terrain audit).
- **Evidence:** Appendix D score table; `info/cvd-sky-3.png`; `info/cvd-lanes.png` (lanes survive CVD because their labels are words); `info/mock-mockA.png`.
- **Why it matters:** Pictures are what people look at first; a picture without its sentence is decoration, and the animation the owner asks about has no story to tell.
- **Quick fix:** Give each picture a one-line headline and one annotation of its key insight (dark-spell bracket, named pins, direct labels on tracks); never legend-only.
- **Effort:** M

### INF-5 · major · Visual weight is spent on decoration and buttons; the findings are the quietest thing on the fold
- **Where:** Overview fold; Illumination fold.
- **What:** On the Overview fold the globe and HUD hold 31.9 % of the area, 65.7 % of the emitted light and 22.7 % of the contrast energy, while the Sunlight and Earth tables hold 17.0 %, 5.3 % and 15.8 %. The two white primary buttons ("Compare the demo trio", "Play") are the brightest small objects in the saliency map. The Moon photo carries no data (a NASA colour map, "visualization only"). On Illumination the site list (27.2 % of contrast energy) outshouts the sky chart (14.0 %).
- **Evidence:** `info/saliency.json`; heatmaps `info/saliency-overview.png` and `info/saliency-illumination.png`.
- **Why it matters:** The eye lands on the photo, then a button; the answer comes third.
- **Quick fix:** Make the answer strip the brightest block: dim the Moon photo, keep one white button (Play), restyle "Compare" as an outline button.
- **Effort:** M

### INF-6 · major · Too many chunks above the fold, and no finding on the phone fold
- **Where:** Overview (about 11-12 chunks), Illumination (9-10), Terrain (about 8) against a target of 5-7.
- **What:** The Overview fold carries 521 words, 90 numerals and 52 controls; Illumination 399, 98 and 51. The phone Overview fold has 183 words, 13 controls and 11 numerals, none of them a finding. Fourteen look-alike sidebar rows take 19-23 % of the fold area.
- **Evidence:** Measured 8, 9, 15; `info/five-second-notes.md`; folds in `before/*-fold.png`.
- **Why it matters:** The five-second test scores Illumination 2/5 because nothing says where to look first.
- **Quick fix:** Fold to six chunks: answer strip, three stats, one picture, site picker, time control; move the rest below or behind "Details".
- **Effort:** L

### INF-7 · major · Provenance display is a tooltip puzzle
- **Where:** Overview (12 chips, 24 inspectable numbers), Illumination (8, 20), Terrain (2, 7), Compare (1, 39).
- **What:** Chips are 11 px mono. Tag meanings ("Derived data product: show source, method and limits") exist only in `title` attributes and the drawer; the intro names 3 of the 6 kinds; OBS and PLACEHOLDER never appear on any page; "N/C" (not computed) is shown while Terrain data loads ("Light computing the SPICE Sun direction… N/C"). The code comment says "say it once, in the heading", yet the Overview shows six CALC chips, and about 10 of its 12 chips sit above the fold.
- **Evidence:** `shared/ui/evidence.tsx`; Measured 13, 14; Terrain extraction (loading state, so transient).
- **Why it matters:** Provenance is the product's trust promise, and today it is a six-word code in 11 px that a touch user cannot decode.
- **Quick fix:** Collapse the six tags into three glyphs (data, computed, assumed) with a visible legend row per page and a basis line; spec in Proposals.
- **Effort:** M

### INF-8 · major · Numbers lack their basis, and one site shows two heights
- **Where:** Overview "Surface height at site", Terrain "Height at site", Compare "Height"; Overview summary tables.
- **What:** Height is 1942 m on Overview and Compare (240 m map) and 1944.8 m on Terrain (20 m map); neither page says why. "73.5 %" does not say of what; the basis ("2027-01-01 → 2028-01-01 · every 1 h · 8761 samples") sits in a caption elsewhere. Roughness is 0.45 m on Terrain and 0.448 m on Compare.
- **Evidence:** Timeline JSON `surface_height_m 1942.16`; live strings "Height at site 1944.8 m above the 1737.4 km sphere, bilinear" and Compare "Height — 1942 m".
- **Why it matters:** Two numbers for one thing erode trust faster than one wrong number.
- **Quick fix:** Add a basis line under each stat group ("all of 2027, hourly, 240 m map") and say why Terrain's 20 m map gives 1944.8 m.
- **Effort:** S

### INF-9 · major · The Data page and the Terrain footnote read like developer notes
- **Where:** `/data` (FK grade 14.6, 29.7 % complex words); the Terrain DEM footnote; the drawer.
- **What:** Visible copy contains the old product name ("LUNARIS uses it ONLY as the visual surface of the 3D globe"), `docs/DATA_SOURCES.md`, `docs/DECISIONS.md D3`, "Milestone 02", internal slugs ("naif-generic-kernels-lunar"), "SHA-256 checked", "ingestion development", "binary PCK", and on Terrain `ETag W/"a0b2f283-189327867b8"` in the reading flow. Card titles are product names ("LOLA GDR south-polar stereographic DEM, 75°S–90°S, 240 m/pixel"), not what each gives.
- **Evidence:** Live DOM text for `/data` and `/terrain`.
- **Why it matters:** This is the page that is meant to build trust; it shows the wrong brand and repository paths.
- **Quick fix:** Lead each card with what it provides in plain words; remove LUNARIS, docs paths, ETag and Milestone text from visitor copy.
- **Effort:** S

### INF-10 · major · Window lists: ISO timestamps, mixed units in one column, phone clipping
- **Where:** Illumination Sun and Earth window tables; the Overview window lists.
- **What:** Rows read `2027-02-26 07:00`; one Duration column mixes "23.1 d" with "27.0 h", "46.0 h" and "42.0 h"; the start column is left-aligned mono; on a phone the tables overflow (360 vs 332 px and 338 vs 332 px) and the header clips to "Duratio". Durations show a tenth of a day (2.4 h) although the data are hourly.
- **Evidence:** Measured 20, 21; `before/illumination-mobile-full.png`.
- **Why it matters:** These lists are scanned for "when"; ISO strings force parsing and mixed units force arithmetic.
- **Quick fix:** Show "26 Feb, 07:00" dates and one duration format "23 d 3 h"; right-align durations; let the table shrink on phones.
- **Effort:** S

### INF-11 · minor · Compare matrix: left-aligned numbers, 42 % hidden on a phone, no sticky header row
- **Where:** Compare Measures matrix.
- **What:** Numbers are left-aligned in columns about 330 px wide (mono, "≥" shifts the digits), "baseline 40 m / 100 m" repeats in cells, the phone scroll width is 631 vs 364 px, the first column is sticky but there is no header row, and rows are 37 px (53 px on a phone). The ✓/✕ glyph plus tint is a good CVD-safe cue.
- **Why it matters:** A matrix exists so digits can be compared down a column; left-aligned digits cannot be.
- **Quick fix:** Right-align or decimal-align numeric columns, move repeated "baseline" text into the row label, make the header row sticky.
- **Effort:** S

### INF-12 · minor · Number-format drift
- **Where:** Terrain table, Compare, Overview, Illumination.
- **What:** "5.45 °" with a space (Terrain, 4 times) vs "1.42°" elsewhere; coordinates "89.463°S · 222.510°E" vs "−89.46° / 222.51°E" in the Compare header; "71.3 / 100" (1) vs "71.3/100" (6) in one card; "d" vs "days" vs "d/s"; "73.5 %" uses a normal space (0 non-breaking spaces on any page) so number and sign can split across lines; "1 737 400 m" in a Compare tooltip vs "1737.4 km"; ISO dates in tables, "UTC" strings on the cursor, bare "Jan … Dec" ticks with no year.
- **Evidence:** Measured 19; `info/analysis-text.json`.
- **Why it matters:** Each slip is small; together they say nobody owns the numbers.
- **Quick fix:** Adopt the number-format spec in `format.ts` (NBSP before %, no space before °, one coordinate style) with a unit test.
- **Effort:** S

### INF-13 · minor · False precision on assumption-driven scores
- **Where:** Compare "71.3/100", "83.6/100", "Mission fit".
- **What:** Scores carry one decimal but rest on ASSUMED weights (every need "Important", 33 % each, which sums to 99 %) and fixed scales; a 0.1 difference means nothing, and "Clear lead" is a rule of thumb. Slope at 0.01° and roughness at 0.001 m are also finer than a 20 m DEM likely supports (physical accuracy not verified by me).
- **Why it matters:** Decimals read as certainty; the product's own limits text says the weights are assumptions.
- **Quick fix:** Show scores as whole numbers ("71 out of 100"), keep the decimal in the drawer, and show the weights as thirds.
- **Effort:** S

### INF-14 · minor · Compare's method text uses specialist words
- **Where:** Compare "What it gives up", the method paragraph, the matrix footer.
- **What:** "directed metric" (three times), "Pareto dominance", "best non-null value", "ties within a relative tolerance", "all 6 one-step changes to the priorities". The generated sentences above them are the best copy in the product.
- **Quick fix:** Use the plain sentences in rewrite sheet 23-24 and move the method text into the drawer.
- **Effort:** S

### INF-15 · minor · The evidence drawer is expert-only
- **Where:** Drawer text for 11 evidence objects (33 unique strings).
- **What:** FK 13.5, 20.2 words per sentence, Flesch 34.1, 21.4 % complex words; each block opens with an API-style statement and has no plain meaning.
- **Quick fix:** Add a two-sentence "in plain words" block above Method, Sources and Limits (Mock D); keep the technical text below it.
- **Effort:** M

### INF-16 · minor · The site list repeats itself on every page
- **Where:** Sidebar, all pages.
- **What:** 14 rows carry "Artemis III region (2022)…" notes and 11 of 14 notes repeat the row's own name (79 %); the list takes 19-23 % of the fold area and is the loudest block on Illumination.
- **Quick fix:** Show "Artemis III region" once as a tag or filter, drop notes that only repeat the name, and shrink the list to name plus one line.
- **Effort:** S

### INF-17 · polish · Status and control labels leak implementation
- **Where:** Top-bar chip, Terrain HUD, time controls.
- **What:** "API ready · SPICE kernels and DEM verified", "Light computing the SPICE Sun direction… N/C", "1 h/s … 5 d/s", "demo" badges, and window buttons whose accessible names read like "Jan 1–Mar 31".
- **Quick fix:** Use "Data ready", a spinner with "Working it out…", "Speed: 1 hour per second", "Time span: all 2027 / first 90 days / first 30 days", "example".
- **Effort:** S

## Strengths

- **The Compare page is the model for the rest.** It turns numbers into generated sentences ("Peak near Shackleton is the best fit for this mission: 71.3/100 against 58.2/100 for Connecting ridge (a clear lead)"), sets its result at 22 px, and scores 16/18 (recommendation) and 14/18 (matrix) in my infographic rubric. It also has the lowest reading level (FK 6.7) and about 14 plain hover definitions that deserve to be visible everywhere.
- **Number hygiene is better than most science dashboards.** One "73.5 %" pattern (46 uses), true minus signs (16 of 16, no ASCII hyphen), tabular figures, right-aligned stat columns, "≥" on cut-off runs, UTC stated on timestamps, bare 4-digit numbers.
- **Evidence on every number is a real differentiator.** 24 inspectable numbers on Overview, 20 on Illumination, 39 on Compare, and a drawer with sources, method and limits. The code's own rule ("say it once, in the heading") is the right one.
- **Caveats are honest and well placed.** "Not selected landing points", "geometric line of sight only", "Illustration, not a measurement", "ships no default safe slope or roughness", "Run lengths are ± 1.0 h", and "Published illumination values use other periods and DEMs, so they are not directly comparable" are exactly what a scientist wants to see.
- **The paired Terrain / Flat columns are a strong comparison device.** The design (real skyline beside level horizon, same rows) answers "what does terrain change?" once the columns are named and defined (INF-3).
- **Colour roles are consistent** (Sun gold, Earth blue, skyline brown), lane labels are words so the lanes survive colour-vision simulation (`info/cvd-lanes.png`), and Compare marks best and worst with ✓ / ✕ glyphs as well as tint.
- **Prose is short and plain where it exists.** UI prose reads at grade 7.3 with 12.2 words per sentence; the Overview stat tables fit a 390 px phone without overflow (358 px).
- **Resolution is stated, not hidden.** The hourly step, the ± 1 h run lengths and the "at least" convention are all in the product; they only need plain words (rewrite sheet 14).

## Proposals / spec

All five changes are drawn with real Connecting-ridge numbers in `info/mock-info.png` (parts: `info/mock-mockA.png` answer strip and annotated lane, `info/mock-mockB.png` Real vs Flat table, `info/mock-mockC.png` phone first screen, `info/mock-mockD.png` provenance). Source of the mocks: `info/mock.py` / `info/mock-info.html` (numbers come from the timeline JSON, not typed). The mocks are proposals; they are not the shipped UI and were not tested with users.

### P1. The five most-improving changes, rank-ordered

**1. One answer line and three keynote stats on every analysis page** (fixes INF-1, INF-5, INF-6, INF-8; effort M; Mock A and C)

Before, Overview, Connecting ridge:
```
Which lunar south-pole sites get sunlight, and can see Earth? LUNARSEYE answers with SPICE geometry and the LOLA terrain …
1 Pick a cited site (list or globe marker) · 2 press Play or drag the timeline · 3 open the other pages …
[Compare the demo trio]  [Play]
   …globe…
Time with direct sunlight   73.5 %   57.3 %        <- 13 px, third in visual weight
```
After:
```
Connecting ridge · 89.46°S 222.51°E · all of 2027, hourly · 240 m terrain map        ● data  ◐ computed  ○ assumption
In sunlight 73.5 % of 2027                                                      <- 46 px
That is 16 points more than a flat horizon would give (57.3 %). The longest dark spell lasts 19.7 days, 15 Apr to 4 May.
 ◐ Sunlit time          ◐ Longest dark spell                    ◐ Earth in view            <- 62 px numerals
 73.5 %                 19.7 days                               54.2 %
 flat horizon 57.3 %    15 Apr 05:00 to 4 May 21:00 UTC         longest gap 12.7 days
                        flat horizon 137.5 days
```
Answer-line template (reuse the Compare sentence helpers; every value already exists in the timeline response):
`{site} is in sunlight {sunlit} of {period}, {n} points {more|fewer} than a flat horizon would give ({flat}). The longest dark spell lasts {dark} days, {start} to {end}.`
Edge cases to write once: no dark spell ("The Sun never sets here in 2027"), a cut-off spell ("at least {d} days"), and Earth never in view ("Earth is never in view from {site} in 2027", as for Shackleton rim and Connecting ridge extension, 0 % in 2027).
Same pattern for the other two pages, with real default-site values:
- Illumination: "The Sun clears the skyline in 13 stretches; the longest lasts at least 154.5 days. Earth is in view in 14 stretches; the longest lasts 15.4 days."
- Terrain: "The ground at the site tilts 5.5°; 95 % of the area within 50 m is flatter than 7.3°, and heights vary by 7.2 m across it. No safe or unsafe line is drawn: set your own below."
Type tokens (from the mock; desktop / phone):
```css
--fs-answer: clamp(32px, 3.2vw, 46px);  /* weight 600, tracking -0.022em, line-height 1.08 */
--fs-stat:   clamp(46px, 4.3vw, 62px);  /* weight 600, tabular-nums; unit 20-24px / 500 / muted #8d97a6 */
--fs-sub:    18px;                      /* line-height 1.45, colour #b9c1cc */
--fs-label:  14px;                      /* tile label, weight 500; context line 14px muted */
```
Prediction (untested): the five-second score for Overview moves from 3/5 to 4-5 on desktop and from 2/5 to about 4/5 on phone, because the finding is the first thing read.

**2. One vocabulary and a visible glossary** (fixes INF-2, INF-3, INF-14, INF-17; effort M)

Before: columns "Terrain / Flat"; "Time with direct sunlight" next to "Sun: illuminated"; "disc" and "disk"; "DEM" used 17 times and never expanded; the only plain definitions are hover titles on `/compare`.
After: columns "Real skyline / Flat horizon (0°)"; "Sunlit time" everywhere; each term's first use on a page is a dotted-underline button that opens a popover with its plain-words line, for example *Sunlit time: the share of the year when any part of the Sun's face is above the skyline, counted hour by hour.*
Implementation sketch: one file `shared/copy/glossary.ts` holding the 30 entries below (`id`, `say`, `definition`), a `<Term id="sunlit">` component that reads it, and the same entries feeding the Compare row tooltips. Lint rule: no `title=` on non-interactive text; a definition that is only in a tooltip does not count.
Result on the inventory: the 28 "never" and 14 "hover only" rows for these terms drop to 0.

**3. Annotate the pictures** (fixes INF-4; effort M; Mock A)

Before: elevation lane = gold curve over a brown fill, label "Sun elevation vs terrain horizon at its azimuth"; At-cursor tiles show "Sun azimuth 40.61° elevation 1.42° skyline 0.61° 100 %"; globe pins unnamed.
After:
- Lane: bracket "Longest dark spell: 19.7 days (15 Apr to 4 May)" over the shaded stretch; direct labels "Sun", "Skyline toward the Sun", "Flat horizon (0°)"; dashed grey where the Sun is hidden, so colour is not the only cue (drawn from the real JSON in Mock A; the bracket position is computed, 472 h from 15 Apr 05:00).
- At-cursor sentence for 1 Jan 2027, 00:00 UTC: "Sun: north-east (41°), 1.4° up. The skyline there is 0.6° up, so the Sun is fully visible with 0.8° to spare. Earth: south-east (145°), 6.7° below the horizon, so the Moon itself hides it."
- Globe: headline "27 sites within 185 km of the pole", the selected pin labelled with its name, a two-item key (site, selected).
- Sky chart: direct labels on the Sun and Earth tracks and a pattern difference (solid vs hatched) so grayscale works (gold vs blue is 1.34:1); the caption states the vertical stretch (about 5.6 times, my estimate, to be confirmed in code).
- Window lists: headline "13 sunny stretches; the longest is at least 154.5 days (30 Jul to the end of 2027)".

**4. Provenance as one glyph, one legend, one basis line** (fixes INF-7, INF-15; effort M; Mock D)

Before: `Sunlight  CALC  DERIVED` chips at 11 px, meanings in `title` only, "N/C" shown while loading, drawer opens on an API-style statement.
After:
```
● From published data   ◐ Computed here   ○ Our assumption   · Tap any number to see where it comes from      <- once, in the page header
Sun and skyline ◐   All of 2027 · hourly · 240 m terrain map · eye height 2 m                            <- glyph + basis in each block heading
  [drawer]  Sunlit time · 73.5 % · where this comes from
            We worked this out from NASA's Sun and Moon position tables and a NASA height map of the Moon. A reading counts as sunlit if
            any part of the Sun's face is above the skyline. One reading an hour, so times are good to about an hour.
            Method ▸   Sources (6) ▸   Limits (2) ▸
```
Mapping: OBS and DERIVED become ● (filled disc); CALC and MODEL become ◐ (half ring); ASSUMED becomes ○ (dashed ring); PLACEHOLDER keeps its own "Stand-in picture, not data" caption. The glyph is an `<svg role="img" aria-label="Computed here">`; the legend row is visible text, never a tooltip. "N/C" is reserved for "not computed"; loading is a skeleton, not a chip. The six-kind detail stays in the drawer for experts. (Counts in Mock D, "Sources (6)", "Limits (2)", are read from the real evidence object.)

**5. One number style** (fixes INF-10, INF-11, INF-12, INF-13; effort S; Mock B)

Before: `5.45 °` · `71.3 / 100` · `2027-02-26 07:00` · `23.1 d` beside `27.0 h` · `−89.46° / 222.51°E` · left-aligned matrix digits.
After: `5.5°` · `71 out of 100` · `26 Feb, 07:00` · `23 d 3 h` · `89.46°S 222.51°E` · right-aligned digits. Rules and a `format.ts` sketch are in P5.

Why this order: 1 changes what a visitor learns in five seconds; 2 removes the reason they stop reading; 3 makes the animation and charts tell their story; 4 makes the trust promise visible; 5 is cheap polish that stops small inconsistencies from undermining 1-4.

### P2. Rewrite sheet (25 before / after strings)

Before-strings are exact live text from the DOM unless marked (paraphrase). Table cells use commas where the live text had column separators.

| # | Where | Before | After | Reason |
|---|---|---|---|---|
| 1 | Overview intro | "Which lunar south-pole sites get sunlight, and can see Earth? LUNARSEYE answers with SPICE geometry and the LOLA terrain, and shows the source, method and limits behind every …" | "Which sites near the Moon's south pole stay sunny, and can see Earth? Pick a site to find out. Tap any number to see where it comes from." | Question first, then the one action; SPICE and LOLA leave the first sentence; the traceability promise becomes an instruction. |
| 2 | Overview steps | "1 Pick a cited site (list or globe marker) · 2 press Play or drag the timeline · 3 open the other pages for the horizon, the terrain and a side-by-side." | "1 Pick a site. 2 Press Play to watch 2027 go by. 3 Open Illumination, Terrain or Compare to go deeper." | Grade 11.8 down to about 3; "cited", "marker", "side-by-side" gone; real tab names. |
| 3 | Primary button and badge | "Compare the demo trio", badge "demo" | "Compare 3 example sites", badge "example" | "Demo trio" is internal shorthand; the label should say what the button does. |
| 4 | Overview block title | "Sky and horizon at this site" | "Sun and Earth in this site's sky" | Names the two bodies the visitor came for; "horizon" means three things on the page. |
| 5 | Sidebar caveat | "Coordinates are DEM tile centres from PGDA product 78, not selected landing points." | "These sites are map-tile centres from NASA's terrain archive. None is a chosen landing spot." | Keeps the one caveat that matters; drops DEM, PGDA and "product 78". |
| 6 | Sidebar heading and row notes | "27 cited"; row note "Artemis III region (2022): …" (paraphrase; 11 of 14 notes repeat the row name) | "27 sites"; one "Artemis III region" tag on rows inside a region; no note that repeats the name | "Cited" is unexplained; 79 % of the notes add nothing. |
| 7 | Top-bar status chip | "API ready · SPICE kernels and DEM verified" | "Data ready" (tap: "Orbit tables and terrain map checked") | A status chip answers "can I use it?"; the detail is the same on every visit. |
| 8 | Summary table column heads | "Terrain", "Flat" | "Real skyline", "Flat horizon (0°)" | At this ridge the real skyline helps (it dips to −3.36°), so "with hills" would mislead; "Flat" is never defined. |
| 9 | Summary row | "Time with direct sunlight 73.5 % 57.3 %" | "Sunlit time 73.5 % of 2027 (flat horizon: 57.3 %)" | One name for the measure (the app also says "Sun: illuminated"); the basis travels with the number. |
| 10 | Summary row | "Longest darkness 19.7 d 137.5 d" | "Longest dark spell 19.7 days (15 Apr 05:00 to 4 May 21:00 UTC); flat horizon: 137.5 days" | Dates turn a duration into a plan; "dark spell" is how people say it. |
| 11 | Summary row | "Longest sunlit run ≥ 154.5 d ≥ 139.8 d" | "Longest sunny stretch: at least 154.5 days (30 Jul to the end of 2027)" | "≥" is only explained in a caption; words say it in place. |
| 12 | Summary row | "Longest Earth outage 12.7 d" | "Longest gap without Earth: 12.7 days" | "Outage" suggests a fault; this is geometry. |
| 13 | Compare footer (Overview carries the same idea) | "Sun and Earth numbers use the terrain horizon only; Earth visibility is geometric line of sight, not a radio link." | "Earth counts as in view when nothing blocks a straight line to it. This says nothing about radio signal strength." | Keeps the one caveat that matters; drops "geometric". |
| 14 | Overview period caption | "2027-01-01 → 2028-01-01 · every 1 h · 8761 samples. Run lengths are ± 1.0 h; ≤ and ≥ mark bounds." | "All of 2027, one reading per hour, so times are good to about an hour. 'At least' means it was still going when the year ended." | Removes "samples", "±", "bounds"; keeps the resolution honesty. |
| 15 | Overview skyline row | "Horizon elevation, min … max" with "−3.36° … 1.29°" | "Skyline height: from 3.36° below to 1.29° above flat ground" | "Elevation" means three things on the page (Sun, skyline, ground); a sentence beats "min … max" with repeated units. |
| 16 | Height rows | Overview "Surface height at site 1942 m"; Terrain "Height at site 1944.8 m above the 1737.4 km sphere, bilinear" | "Ground height 1942 m (240 m map)"; "Ground height 1944.8 m (sharper 20 m map)" | One label for one fact; the two values are explained where they appear; "sphere" and "bilinear" go to the drawer. |
| 17 | Overview lane label | "Sun elevation vs terrain horizon at its azimuth" | "Sun height vs skyline in the Sun's direction" | "Azimuth" and "terrain horizon" leave a label; matches the skyline wording. |
| 18 | At-cursor header | "At 2027-01-01 00:00 UTC" with "computed sample values (not interpolated)" | "1 Jan 2027, 00:00 UTC" with "Hourly reading, not an estimate" | ISO to friendly; "interpolated" is jargon. |
| 19 | Illumination sky-chart caption | "Azimuth runs clockwise from local north. The two axes have different scales, so a disc appears as a bar. Where a bar dips under the skyline, that part of the disc is hidden by …" | "Compass direction counts clockwise from north. Height is stretched about 5.6 times, so the round Sun looks like a bar. Where a bar dips below the skyline band, that part of the Sun is hidden." | The live caption admits the scales differ but not by how much (5.6 times is my estimate; confirm in code). |
| 20 | Illumination window tables | Heads "Start (UTC)", "End (UTC)", "Duration"; rows "2027-02-26 07:00", durations "23.1 d" and "27.0 h" in one column | Heads "Starts", "Ends", "Lasts"; rows "26 Feb, 07:00"; "23 d 3 h"; "(all times UTC)" once in the caption | One duration format that matches the hourly data; no ISO parsing. |
| 21 | Terrain table | "Slope at site 5.45 ° baseline 40 m"; "Footprint slope, 95th percentile 7.31 °"; "Roughness (RMS about best-fit plane) 0.45 m baseline 100 m" | "Steepness at the site 5.5° (over 40 m)"; "Landing area: 95 % is flatter than 7.3°"; "Bumpiness 0.45 m (over 100 m)" | Plain nouns; the measuring distance sits in the label and the "baseline" column stops repeating. |
| 22 | Terrain footnote | `DEM window: PGDA LOLA south-pole DEM, 80°S–90°S, 20 m/pixel (LDEM_80S_20MPP_ADJ), 20 m, 14×14 px, served from the local window cache. ETag W/"a0b2f283-189327867b8".` | "Terrain map: NASA LOLA laser data, 20 m detail, 14 by 14 cells around the site. File details are in the evidence drawer." | "20 m" is said twice; the ETag is cache bookkeeping; the file id belongs in the drawer. |
| 23 | Compare hero | "Peak near Shackleton is the best fit for this mission: 71.3/100 against 58.2/100 for Connecting ridge (a clear lead)." | "Best match: Peak near Shackleton, 71 out of 100, clearly ahead of Connecting ridge (58)." | Verdict first; whole numbers match the precision of ASSUMED weights; the slash is spoken. |
| 24 | Compare trade-off and method | "No single site is best on every directed metric. Peak near Shackleton leads on slope, sunlight and darkness and Earth visibility; trade-off: worst on roughness." and "Built only from per-measure leads, trails and Pareto dominance. No weights are involved." | "No site wins everything. Peak near Shackleton leads on steepness, sunlight, darkness and Earth view; its trade-off is the roughest ground of the three." and "This view uses no weights; it only shows who leads and who trails on each measure." | "Directed metric", "Pareto dominance" and "worst on" become sentences a visitor can repeat. |
| 25 | Data card | Title "LOLA GDR south-polar stereographic DEM, 75°S–90°S, 240 m/pixel"; "LUNARIS uses it ONLY as the visual surface of the 3D globe." (SVS card) | "Moon height map for 75°S–90°S, 240 m detail (NASA LOLA laser altimeter)"; "LUNARSEYE uses it only to colour the 3D globe. No number comes from it." | Leads with what the dataset gives; the old brand name goes; no shouting. |

Also in the same spirit (not counted above): unify "disc" and "disk"; speed buttons read "Speed: 1 hour per second"; window buttons read "Time span: all 2027, first 90 days, first 30 days".

### P3. Glossary (30 terms, definitions 15-20 words; full 58-term inventory in `info/term-inventory.md`)

| # | Term | Say instead | Definition |
|---|---|---|---|
| 1 | Sunlit time | Sunlit time | The share of the year when any part of the Sun's face is above the skyline, counted hour by hour. |
| 2 | Longest dark spell | Dark spell | The longest unbroken stretch when the Sun's face is entirely hidden below the skyline; shorter means smaller battery needs. |
| 3 | Longest sunny stretch | Sunny stretch | The longest unbroken time with any Sun above the skyline; 'at least' means it was still going at year end. |
| 4 | Average Sun showing | Average sunlight | Average share of the Sun's face above the skyline over the year: 0 % when hidden, 100 % when whole. |
| 5 | Skyline | Skyline | The outline of hills and crater rims against the sky: its angle above level ground in each compass direction. |
| 6 | Flat horizon | Level horizon | A pretend smooth Moon: the horizon sits at zero degrees all round, so no hill or crater blocks the view. |
| 7 | Sun's face (disc) | Sun's face | The Sun's round face as seen from the site; 'visible' means the part of it above the skyline. |
| 8 | Compass direction (azimuth) | Compass direction | Direction around the horizon, counted clockwise from north: 0° is north, 90° east, 180° south, 270° west. |
| 9 | Height in the sky (elevation) | Angle up | How high something sits in the sky, as an angle: 0° on the flat horizon, 90° straight overhead. |
| 10 | Earth in view | Earth up | Share of the year when Earth's centre is above the skyline, giving a clear straight line to it. |
| 11 | Earth gap (outage) | Earth gap | A stretch when Earth is out of view, either hidden by a hill or below the Moon's own horizon. |
| 12 | Straight-line view | Clear line | Only geometry is checked: does anything block a straight line to Earth? Radio strength and antennas are not modelled. |
| 13 | Window | Sunny period | One unbroken period when the Sun (or Earth) is visible, listed with its start, end and length. |
| 14 | At least (≥) | At least | A stretch touching the start or end of the period is cut off, so it may really be longer. |
| 15 | UTC | Universal time | Coordinated Universal Time, the world's standard clock; every time on this site is UTC, never local time. |
| 16 | Hourly reading (sample) | Hourly reading | Sun and Earth positions are computed once an hour through 2027 (8761 readings), so times are good to an hour. |
| 17 | DEM | Height map | Digital elevation model: a grid of ground heights, one number per cell, describing the Moon's surface. |
| 18 | LOLA | Laser height map | Lunar Orbiter Laser Altimeter, an instrument on NASA's LRO spacecraft that measured the Moon's surface heights with laser pulses. |
| 19 | SPICE | NASA orbit maths | NASA's toolkit that computes where the Sun, Earth and Moon are, and how the Moon is turned, at any moment. |
| 20 | PGDA | NASA terrain archive | NASA Goddard's Planetary Geodesy Data Archive, a public library of lunar height maps and the source of the site list. |
| 21 | Steepness (slope) | Steepness | Ground tilt in degrees, measured over a set distance: 0° is level and 45° rises one metre per metre. |
| 22 | 95th percentile | Steepest 5 % | 95 % of the landing area is flatter than this value, so it shows near-worst-case tilt without single-cell outliers. |
| 23 | Bumpiness (roughness) | Bumpiness | How far the ground bumps above and below a flat tilted plane fitted to it, in metres. |
| 24 | Measuring distance (baseline) | Measuring distance | The distance over which slope or roughness is measured: 40 m for slope and 100 m for roughness by default. |
| 25 | Landing area (footprint) | Landing area | The circle around the site, 50 m in radius by default, over which slope and roughness are summarised. |
| 26 | Ground height | Height above sphere | Ground height above a perfectly round Moon of radius 1737.4 km; a negative number means below that sphere. |
| 27 | Height exaggeration (relief) | Stretch heights | Stretches heights in the 3D scene so features are easier to see; 1× is true scale. |
| 28 | Mission fit | Match score | A 0–100 score of how well a site meets your answers; weights are assumptions, so treat it as a guide. |
| 29 | Hard limits | Must-meet limits | A site that breaks a limit you set is dropped from the ranking and listed with the reason. |
| 30 | Evidence glyphs | Source marks | Each number carries its origin: published data, computed here from data, or our assumption; tap it for method and limits. |

### P4. Provenance display, summary spec

- Three classes, three glyphs, one visible legend row per page header (never a tooltip), one glyph in each block heading, one basis line under it: "of what, over which period, with which map".
- Basis-line pattern: `{period} · {step} · {terrain map} · eye height {h}`, for example "All of 2027 · hourly · 240 m terrain map · eye height 2 m". It also resolves the two-heights problem (INF-8) by naming the map.
- Drawer order: plain words (2 sentences), then Method, Sources (n), Limits (n); technical statement last.
- The code comment "say it once, in the heading" is kept: the glyph goes on the heading, not on every cell; per-number inspection stays as the dotted underline, which also works on touch.
- Accessibility: glyph `role="img"` with a text name; the legend is plain text; tag colour is not used.

### P5. Number-format spec (put in `shared/lib/format.ts`, with a unit test)

| Case | Rule | Example (real value) |
|---|---|---|
| Percent | one decimal for measured shares, whole for weights; **non-breaking** space (U+00A0) before % | `73.5 %`, `33 %` |
| Degrees | no space before °, Unicode minus, one decimal in prose, two in the drawer | `5.5°`, `−3.4°` (drawer `−3.36°`) |
| Coordinates | hemisphere letters, two decimals, space, never "/" or signed latitude | `89.46°S 222.51°E` |
| Duration, headline | days with one decimal | `19.7 days` |
| Duration, tables | days and hours (the data are hourly) | `23 d 3 h`, `1 d 3 h` |
| Cut-off run | "at least" in prose, "≥" only in dense tables with a legend | `at least 154.5 days` |
| Dates | "d Mon, HH:MM", UTC stated once per block, year when the range crosses it; never ISO | `26 Feb, 07:00`, `1 Jan 2027, 00:00 UTC` |
| Score | whole number, "out of 100" in prose, header "/100" in matrices | `71 out of 100` |
| Height | metres, one decimal only if the map is the 20 m one; always with the map | `1942 m (240 m map)` |
| Range | a sentence in prose; unit on both ends in dense tables | `from 3.4° below to 1.3° above`; `−3.4° … +1.3°` |
| Large numbers | no separator up to 4 digits, thin NBSP from 5 digits | `8761`, `12 000` |
| Alignment | numeric columns right-aligned (decimal-aligned in matrices), tabular figures | |

```ts
// shared/lib/format.ts (sketch, not a patch)
export const NBSP = " ";
export const pct = (x: number, nd = 1) => `${(x * 100).toFixed(nd)}${NBSP}%`;
export const deg = (x: number, nd = 1) => `${x.toFixed(nd).replace("-", "−")}°`;          // no space before the degree sign
export const coord = (lat: number, lon: number, nd = 2) =>
  `${Math.abs(lat).toFixed(nd)}°${lat < 0 ? "S" : "N"} ${lon.toFixed(nd)}°E`;
export const dayHour = (hours: number) => { const d = Math.floor(hours / 24), h = Math.round(hours % 24); return d ? `${d} d ${h} h` : `${h} h`; };
// test: no " %" without NBSP, no ASCII "-" before a digit, no " °"
```

### P6. Hierarchy targets for the fold (targets I propose, not measurements)

- At most 6 chunks above the fold: answer strip, three stats (counted as one), one picture, site picker, time control, status.
- The answer strip should hold the largest type on the page (at least 2.5 times the body size) and the highest contrast energy of any block; the globe or chart should not exceed one third of the emitted light.
- One white (primary) button per fold; every other button is an outline.
- Re-run `info/saliency.py` on the new fold to check the ranking; target order: answer strip, stats, picture, controls, list.

## Caveats

- **Not a naive viewer.** I read the two page audits before the five-second look, so my test is not perfectly naive. Scores follow a stated rubric (5 = purpose, finding with unit and basis, next step; 4 = purpose and next step right; 3 = purpose, no finding; 2 = purpose partly; 1 = wrong or unclear) and come from my reading of screenshots, not from real users.
- **FK is a heuristic.** My syllable counter is approximate (about ±0.3 grade), counts only sentence-like text (labels and table cells are excluded), and the drawer and Data figures rest on few strings (33 and 12).
- **Saliency is a proxy.** Difference-of-Gaussians on luminance is not eye tracking; the 3D canvas was rendered with software GL, so WebGL pixels may differ on real GPUs. No timing claims are made here (animation belongs to another lens).
- **Transient states.** The Terrain extraction caught a loading state ("N/C" while computing); the loaded fold is in `before/terrain-desktop-fold.png`. INF-7's "N/C while loading" is about that transient state.
- **Fold counts.** Closed `<details>` text inflates node-based counts on the Data page, so its fold numbers are not used; chunk counts and the term-inventory "defined?" coding are my judgment.
- **Unverified numbers.** The sky chart's vertical stretch (about 5.6 times) is my reading of the axis geometry and should be confirmed in code. Whether slope to 0.01° or mission-fit to 0.1 is justified by the 20 m DEM and the weights was not verified. The claim that the Artemis III list has 13 regions comes from the catalog's own note ("confirmed from secondary coverage of NASA's 2022 release"); I did not check it against NASA.
- **Mocks are proposals.** Every number in them is recomputed from the timeline JSON (`info/mock.py`), but the layout, wording and glyphs are untested with users; the "predicted" five-second gains are predictions.
- **Not covered here.** Screen-reader behaviour of the proposed glyphs, localisation of date formats, and the palette itself (colour lens); one site (Connecting ridge) supplied the examples, so edge cases such as a site with no Earth view are specified but not rendered.
- **Shared machine.** Other lenses ran at the same time; I made 10 live page loads, one at a time, and used stored JSON elsewhere.

## Appendix (reference tables behind the issues; skim)

### A. Five-second test, per page

Rubric: **5** = a non-expert states the purpose, the finding with unit and basis, and the next step; **4** = purpose and next step right, finding partial; **3** = purpose right, no finding; **2** = purpose partial; **1** = wrong or unclear. Image-only, from `before/*-fold.png` (1440x900 and 390x844). Notes in `info/five-second-notes.md`.

| Page | Desktop | Phone | What a non-expert would say after five seconds | Why not higher |
|---|---|---|---|---|
| Overview | 3 | 2 | "Something about sunlight at the Moon's south pole; a globe and a list of sites." | The heaviest object is an unlabelled Moon photo; the numbers carry no verdict; "Terrain / Flat" is undefined and the bigger number sits under "Terrain". Phone fold = text, three buttons, a HUD card and the top of the globe: no numbers that answer anything. |
| Illumination | 2 | 2 | "A sky chart with a striped band; no idea what it means." | The olive hatched band cannot be interpreted, the first number is below the chart, and "Terrain horizon" scoring higher than "No hills (0°)" looks backwards. |
| Terrain | 3 | 2 | "A 3D terrain viewer with a slope table." | Two-thirds of the scene is black, pins are unlabelled, and on a phone the HUD covers about 40 % of the scene. |
| Compare | 4 | 3 | "Say what my mission needs and get a recommended site: Peak near Shackleton, 71.3/100, clear lead, with why and what it gives up." | Phone: the result is below the fold; "directed metric" jargon lower down. |
| Data | 4 | 3 | "A list of data sources; every number traces to one of these." | A text wall with expert titles; no summary line. |
| **Mean** | **3.2** | **2.4** | | |

### B. What question does each block answer, and is the answer visible?

| Page | Block | Question | Answer visible in 5 s? | Note |
|---|---|---|---|---|
| Overview | Top-bar chip | Is it working? | Partly | "API ready · SPICE kernels and DEM verified" is developer wording. |
| Overview | Intro and steps | What is this, what do I do? | Partly | The question is clear; the answer opens with SPICE and LOLA; the steps are one 24-word line. |
| Overview | Globe and HUD | Where are the sites, which is lit now? | No | Pins unnamed, no scale; HUD lists Sun azimuth and elevation with no meaning; 66 % of the fold's light. |
| Overview | Site list | Which site should I open? | Partly | 27 names and coordinates; nothing to rank by; 11 of 14 notes repeat the name. |
| Overview | Sunlight and Earth stat tables | How sunny and how connected is this site? | Partly | The numbers exist but have no verdict; "Terrain / Flat" undefined; 13 px. |
| Overview | Terrain-horizon block | How high is the skyline? | No | "min … max" with repeated units and no meaning. |
| Overview | Time controls | How do I move through time? | Yes | Play is obvious; "1 h/s" speed labels need decoding. |
| Overview | Elevation lanes | When is the Sun up? | No | Curve and fill unlabelled; the 19.7-day dark spell is not marked. |
| Overview | Disc-visible lanes | How much of the Sun can I see over time? | Partly | The bands read; no insight marked. |
| Overview | At-cursor tiles | What is the sky like at this moment? | Partly | Numbers without the verdict "above the skyline or not". |
| Illumination | Sky chart | Where does the Sun move, is it above the skyline? | No | Striped band undefined, stretch unstated, Sun and Earth differ by hue only. |
| Illumination | Stat and window tables | How often, how long? | Yes / partly | Stat tables score 10/18; window lists have ISO times and mixed units. |
| Terrain | 3D scene | What does the ground look like? | No | Two-thirds black; unlabelled pins. |
| Terrain | Slope and roughness table | Is it flat enough? | No | By design there is no default safe limit ("ships no default safe slope"), but the page does not say so up front. |
| Terrain | Thresholds form | What would I flag? | Partly | Fields are clear, the purpose is not. |
| Compare | Questionnaire | What does my mission need? | Yes | Plain sentences, defaults stated ("every need counts as Important, no limits"). |
| Compare | Recommendation | Which site wins? | Yes | 22 px name, score, "Clear lead". |
| Compare | Why and what it gives up | Why, and at what cost? | Yes | Generated sentences; "directed metric" in the trade-off line. |
| Compare | Measures matrix | Who is best at what? | With effort | ✓ / ✕ plus tint work; left-aligned digits; a phone hides 42 %. |
| Data | Source cards | Where do the numbers come from? | Partly | "Every number … traces to one of these" is clear; card titles are product names. |

### C. Jargon and term inventory (condensed; 58 rows with 15-20-word definitions in `info/term-inventory.md`)

Defined? = **inline** next to first use; **hover** = `title` tooltip only (not on touch); **elsewhere** = another page or the drawer only; **never** = nowhere in the UI. Definitions for the 30 most important terms are in P3.

| Term | First seen | Defined? | Plain words (max 3) |
|---|---|---|---|
| SPICE | Overview top-bar chip | elsewhere (Data card) | NASA orbit maths |
| LOLA | Overview intro | elsewhere (Data title) | Laser height map |
| DEM | Overview top-bar chip | never (17 uses) | Height map |
| PGDA | Overview sidebar caveat | elsewhere (Data) | NASA terrain archive |
| SVS | Overview HUD ("NASA SVS colour map") | elsewhere (Data) | NASA visuals studio |
| UTC | Overview time readouts | never | Universal time |
| API ready | Overview top bar | never | Data ready |
| LDEM_80S_20MPP_ADJ | Terrain footnote | never | Height-map name |
| Artemis III region (2022) | Overview sidebar rows | never | NASA landing region |
| demo / demo trio | Overview primary button, badges | never | Example sites |
| 27 cited | Overview sidebar heading | inline (caveat) | Site list |
| CALC | Overview chips | hover | Computed here |
| DERIVED | Overview sidebar chip | hover | Processed data |
| MODEL | Overview HUD chip | hover | Model output |
| ASSUMED | Overview chips | hover | Our assumption |
| OBS | appears nowhere | never | Measured |
| PLACEHOLDER | appears nowhere | never | Stand-in |
| N/C | Terrain HUD (while loading) | hover | Not computed |
| ≥ / ≤ | Overview stat table | elsewhere (Illumination; Overview says only "mark bounds") | At least |
| ± 1.0 h | Overview caption | inline | Give or take |
| Terrain / Flat | Overview summary tables | never | Real / flat |
| skyline, horizon, mask | Overview | never (three names) | Skyline |
| azimuth | Overview (7 uses) | elsewhere (Illumination) | Compass direction |
| elevation | Overview | never | Angle up |
| Sun disc / disk | Overview | hover (Compare) | Sun's face |
| Time with direct sunlight | Overview summary | hover (Compare) | Sunlit time |
| Mean visible Sun disc | Overview summary | hover (Compare) | Average sunlight |
| Longest darkness | Overview summary | hover (Compare) | Dark spell |
| Longest sunlit run | Overview summary | hover (Compare) | Sunny stretch |
| Earth in view, pass, outage | Overview summary | hover (Compare) | Earth up/gap |
| geometric line of sight | Overview | inline | Straight-line view |
| windows | Overview card subtitle | never | Sunny periods |
| analysis window (Year, 90 d, 30 d) | Overview time controls | never | Time span |
| 1 h/s … 5 d/s | Overview time controls | never | Playback speed |
| sub-solar point | Overview HUD | never | Sun's overhead point |
| samples (8761) | Overview caption | never | Hourly readings |
| not interpolated | Overview At-cursor | never | Exact readings |
| baseline 40 m / 100 m | Terrain table (Compare repeats) | never | Measuring distance |
| footprint | Terrain, Compare | inline (form hint) | Landing area |
| Slope, 95th percentile | Terrain table | hover (Compare) | Steepness |
| Roughness (RMS about best-fit plane) | Terrain table | hover (Compare) | Bumpiness |
| Height at site, "sphere" | Overview ("Surface height at site") | never | Height above reference |
| Mission fit, Clear lead | Compare | elsewhere (drawer, method text) | Match score |
| Hard limits | Compare | inline | Must-meet limits |
| directed metric, Pareto dominance | Compare | never | Ranked measure; better everywhere |
| ephemeris, kernel, PCK, DE440 | Data | never | Planet position table |
| SHA-256, ETag, window cache | Data, Terrain footnote | never | File fingerprint; download details |
| LUNARIS, docs/… paths | Data | never (internal leak) | remove |

Reading level of that vocabulary in context: UI prose FK 7.3, Data page 14.6, drawer 13.5 (Measured 1-3).

### D. Infographic scorecard

Criteria, each 0-3: **(a)** headline states the point; **(b)** axes, units, legend; **(c)** direct labelling; **(d)** key insight annotated; **(e)** comparison easy; **(f)** works in colour-blind and phone views. Scored from the fold screenshots, crops and CVD renders (`info/cvd-*.png`).

| # | Infographic | a | b | c | d | e | f | /18 |
|---|---|---|---|---|---|---|---|---|
| 1 | Globe and site markers | 0 | 0 | 0 | 0 | 0 | 1 | **1** |
| 2 | Site list | 0 | 1 | 2 | 0 | 0 | 2 | 5 |
| 3 | Overview Sunlight and Earth stat tables | 1 | 2 | 3 | 0 | 2 | 3 | 11 |
| 4 | Terrain-horizon block | 0 | 1 | 3 | 0 | 0 | 3 | 7 |
| 5 | Elevation lanes | 1 | 1 | 0 | 0 | 0 | 1 | 3 |
| 6 | Disc-visible lanes | 1 | 2 | 1 | 0 | 2 | 2 | 8 |
| 7 | At-cursor disc tiles | 0 | 1 | 0 | 0 | 1 | 2 | 4 |
| 8 | Sky chart, year view | 0 | 1 | 1 | 0 | 1 | 0 | 3 |
| 9 | Sky chart, day dots and 30-day view | 0 | 2 | 0 | 0 | 0 | 1 | 3 |
| 10 | Illumination tables | 0 | 2 | 3 | 0 | 2 | 3 | 10 |
| 11 | Window lists | 1 | 1 | 3 | 0 | 0 | 1 | 6 |
| 12 | Terrain 3D scene | 0 | 0 | 0 | 0 | 0 | 1 | **1** |
| 13 | Terrain table | 0 | 1 | 3 | 0 | 0 | 2 | 6 |
| 14 | Thresholds form | 1 | 1 | 2 | 0 | 0 | 2 | 6 |
| 15 | Compare recommendation and score table | 3 | 2 | 3 | 3 | 3 | 2 | **16** |
| 16 | Compare Measures matrix | 1 | 2 | 3 | 3 | 3 | 2 | **14** |
| 17 | Data cards | 2 | 2 | 3 | 1 | 2 | 2 | 12 |
| | **Mean** | 0.65 | 1.29 | 1.76 | **0.41** | 0.94 | 1.76 | **6.8** |

Pattern: the more graphical the element, the lower the score (pictures 3.3, tables 7.9, Compare 15.0). Colour-vision notes: the lanes stay readable because their labels are words (`info/cvd-lanes.png`); in `info/cvd-sky-3.png` the Sun and Earth tracks and dots merge in grayscale (gold 0.678 vs blue 0.494 relative luminance, 1.34:1); Compare's ✓ / ✕ glyphs make it the only block that passes without colour.

**The eight worst offenders, with concrete rewrites (real numbers only)**

| Rank | Element (score) | What is wrong | Rewrite |
|---|---|---|---|
| 1 | Terrain 3D scene (1) | Two-thirds black, pins unlabelled, no sentence; the HUD names a map resolution the mesh does not have (TR-4) | Headline "Ground within 50 m of the site varies by 7.2 m"; label the site pin and the 50 m ring; frame the camera on the lit ground; HUD states the real mesh detail. (7.2 m = footprint height range 1940.18 to 1947.41 m.) |
| 2 | Globe (1) | The heaviest object, but unlabelled pins, no scale, no headline | Headline "27 sites within 185 km of the pole"; label the selected pin; key "site / selected"; dim the photo and mark it "NASA colour map, for looks only" with the ● glyph. |
| 3 | Elevation lanes (3) | The 19.7-day dark spell that sizes the battery is not marked; no direct labels | Mock A: bracket "Longest dark spell: 19.7 days (15 Apr to 4 May)"; labels "Sun", "Skyline toward the Sun", "Flat horizon (0°)"; dashed grey where the Sun is hidden. |
| 4 | Sky chart, year (3) and day (3) | Striped band undefined; Sun and Earth differ by hue only; stretch unstated | Headline "The Sun is above the skyline 73.5 % of 2027; Earth 54.2 %"; direct labels on the tracks; solid vs hatched fill; caption states the height stretch. |
| 5 | At-cursor tiles (4) | Numbers without the verdict | "Sun: north-east (41°), 1.4° up. The skyline there is 0.6° up, so the Sun is fully visible with 0.8° to spare. Earth: south-east (145°), 6.7° below the horizon, so the Moon itself hides it." (1 Jan 2027, 00:00 UTC.) |
| 6 | Site list (5) | 14 look-alike rows, repeated notes, loudest block on Illumination | Name plus one tag ("Artemis III region") only where true; no repeated notes; fixed 40 px rows; selected row accent. |
| 7 | Window lists (6) | ISO times, mixed units, phone clipping | Headline "13 sunny stretches; the longest is at least 154.5 days (30 Jul to the end of 2027)"; rows "26 Feb, 07:00" and "23 d 3 h". |
| 8 | Terrain-horizon block (7) | "min … max" with repeated units | "Skyline height: from 3.36° below to 1.29° above flat ground", with a one-line silhouette of the 1440-direction skyline above it. |

### E. Numbers and tables audit

**Formats and consistency**

| Item | What the product does | Verdict |
|---|---|---|
| Percent | "73.5 %" 46 times, always one decimal or whole; regular space, 0 non-breaking spaces | Consistent, but the sign can wrap away from the number |
| Minus sign | Unicode "−" 16 times, ASCII hyphen 0 | Good |
| Degrees | "1.42°" (Overview, Illumination, Compare) vs "5.45 °" (Terrain, 4 times) | Drift |
| Coordinates | "89.463°S · 222.510°E" vs "−89.46° / 222.51°E" (Compare header) | Drift (decimals, sign, separator) |
| Durations | days with one decimal at 2 d or more, else hours; "d" vs "days" vs "d/s"; window columns mix "23.1 d" with "27.0 h" | Drift; one decimal of a day (2.4 h) is finer than the hourly data |
| Dates | ISO `2027-02-26 07:00` in tables; "2027-01-01 00:00 UTC" on the cursor; "2027-01-01 → 2028-01-01" for the period; "Jan … Dec" ticks with no year or UTC | Four styles; the friendly "15 Apr 05:00 to 4 May 21:00 UTC" style exists only in the lead's notes |
| Score | "71.3/100" (6) vs "71.3 / 100" (1) in one card; "33 % of the score" three times = 99 % | Drift and false precision |
| Height | 1942 m (Overview, Compare; 240 m map) vs 1944.8 m (Terrain; 20 m map); "1 737 400 m" vs "1737.4 km" | Unexplained difference |
| Roughness | 0.45 m (Terrain) vs 0.448 m (Compare) | Drift |
| Ranges | "−3.36° … 1.29°" (unit twice) vs "1940.2 … 1947.4 m" (unit once) vs "(0–100)" vs "75°S–90°S" | Four notations |
| Lower bounds | "≥" always used for cut-off runs | Good |
| Large numbers | 4-6 digit numbers bare (8761, 1440, 653 ...) | Fine below 5 digits |
| Figures | Tabular numerals everywhere; stat columns right-aligned | Good; window tables and the Compare matrix are left-aligned |

**Honest precision.** Percentages at one decimal are consistent with hourly sampling (one hour is 0.011 % of 8761 hours) and the product states "Run lengths are ± 1.0 h". Durations at 0.1 d are finer than that. Mission-fit decimals (71.3) imply more than ASSUMED weights justify. Slope (0.01°) and roughness (0.001 m) precision against a 20 m DEM is unverified by me.

**Tables**

| Table | Alignment, rows | Phone (390 px) | Sticky, sort, filter | Notes |
|---|---|---|---|---|
| Overview stat tables | right-aligned, tabular, 29 px rows | fits (358 px) | none needed (7 rows) | Heads "Terrain / Flat" undefined |
| Illumination stat tables | right-aligned, 32 px (34 phone) | fits | none | Good |
| Window lists | start column left-aligned mono, 26 px rows | overflow 360 vs 332 and 338 vs 332 px, "Duration" header clipped | none | ISO times, mixed units |
| Terrain table | 36 px rows (52 phone), no `thead` | note column wraps | none | "baseline 40 m" repeats |
| Compare score table | right-aligned | overflow 368 vs 332 px | none | |
| Compare Measures matrix | numbers left-aligned in about 330 px columns, 37 px rows (53 phone) | scroll width 631 vs 364 px, first column sticky | no sticky header row; none | ✓ / ✕ plus tint |

No table has sort, filter or zebra striping (hairline rows only); the three "sortable" flags my script raised on Overview were CALC chip buttons in table headers. For short tables that is right; the 27-row site list and the 13-row window list would gain from a "longest first" toggle.

### F. Hierarchy and density

Visual-weight ranking from `info/saliency.json` (share of area / emitted light / contrast energy, desktop fold). Heatmaps: `info/saliency-*.png`.

| Page | Ranking (loudest first) | The answer is... | Clutter | Starved |
|---|---|---|---|---|
| Overview | globe + HUD 31.9 / **65.7** / 22.7 · intro + buttons 11.2 / 8.1 / 19.5 · lanes 11.0 / 10.5 / 17.5 · summary tables 17.0 / **5.3** / 15.8 · site list 19.0 / 5.9 / 14.1 · time controls 5.0 / 3.6 / 8.0 · nav 4.9 / 1.0 / 2.4 | fourth by contrast, fifth by light | top bar, intro, HUD, 14-row sidebar; the two white buttons are the brightest small objects | the summary tables and At-cursor tiles |
| Illumination | site list 19.0 / 22.6 / **27.2** · tables 28.1 / 20.8 / 24.1 · time controls 4.8 / 14.5 / 14.4 · sky chart 32.4 / 27.3 / **14.0** | the tables | the sidebar outshouts the chart | the sky chart's own message |
| Terrain | 3D scene 46.0 / 44.4 / 42.2 · site list (23.4 contrast) · table 12.1 · assumptions form 5.6 | the table, quietest | none large | the table verdict |
| Compare | recommendation 27.1 / 31.9 / **35.1** · mission questions 34.0 / 31.6 / 30.9 · site chips 20.9 / 26.1 / 22.2 | the loudest block (good) | the questionnaire nearly ties the result | nothing |
| Data | four cards, about 20-25 % each | flat; no lead item | long card titles | a one-line summary |

Chunks above the fold (my count; target 5-7): Overview about 11-12, Illumination 9-10, Terrain about 8, Compare 5-6, Data 5-6. Compare is the only analysis page inside the target, and it is also the page with the best five-second score and the highest infographic scores. That is the evidence for INF-6.

### G. Evidence files (absolute paths)

- Mock of the fixes: `/tmp/claude-0/s/394161030896/scratchpad/lens/info/mock-info.png` (full), `mock-mockA.png`, `mock-mockB.png`, `mock-mockC.png`, `mock-mockD.png`, `mock-info.html`, `mock.py` (same folder).
- Terms and text: `/tmp/claude-0/s/394161030896/scratchpad/lens/info/term-inventory.md`, `term-inventory.json`, `inventory.py`, `analysis-text.json`, `analyze_text.py`, `five-second-notes.md`.
- Visual weight and colour vision: `/tmp/claude-0/s/394161030896/scratchpad/lens/info/saliency.json`, `saliency-overview.png`, `saliency-illumination.png`, `saliency-terrain.png`, `saliency-compare.png`, `saliency-data.png`, `saliency.py`, `cvd-lanes.png`, `cvd-sky.png`, `cvd-sky-3.png`.
- Extracted DOM (10 loads): `/tmp/claude-0/s/394161030896/scratchpad/lens/info/json/{overview,illumination,terrain,compare,data}-{desktop,phone}.json`, `extract.mjs`; crops in `/tmp/claude-0/s/394161030896/scratchpad/lens/info/crops/`.
- Screenshots used: `/tmp/claude-0/s/394161030896/scratchpad/before/{overview,illumination,terrain,compare,data}-{desktop,mobile}-fold.png`, `*-full.png`, `overview-crop-*.png`, `illumination-crop-skyChart.png`, `terrain-crop-terrainView.png`, `compare-crop-recommendation.png`.
- Data and source: `/tmp/claude-0/s/394161030896/scratchpad/data/timeline-connecting-ridge-year.json`, `/tmp/claude-0/s/394161030896/scratchpad/deployed-src/apps/web/src/shared/ui/evidence.tsx`, `.../shared/lib/format.ts`; page audits `/tmp/claude-0/s/394161030896/scratchpad/findings/audit-overview.md` and `audit-illumination-and-terrain.md`.
