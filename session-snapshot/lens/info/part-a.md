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
- **What:** 14 distinct acronyms above the Overview fold (SPICE, DEM, PGDA, LOLA, SVS, UTC, API, CALC, DERIVED, MODEL, ASSUMED, NASA, III and a code in the HUD). Of 58 inventoried terms, 28 are never defined in the UI, 14 only in hover `title` text (not on touch), 9 only on another page or in the drawer, 7 inline. "DEM" is used 17 times and never expanded; "SPICE" 9 times; "Flat", "elevation", "UTC" and "sub-solar" are never defined. The best plain-language definitions (about 14 hover titles on `/compare`, such as "Shorter darkness is easier to survive on batteries") are never reused on the other pages.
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
- **What:** Chips are 11 px mono. Tag meanings ("Derived data product: show source, method and limits") exist only in `title` attributes and the drawer; the intro names 3 of the 6 kinds; OBS and PLACEHOLDER never appear on any page; "N/C" (not computed) is shown while Terrain data loads ("Light computing the SPICE Sun direction… N/C"). The code comment says "say it once, in the heading", yet the Overview fold shows six CALC chips.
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
