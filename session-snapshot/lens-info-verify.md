# Verification log: Information display and readability lens (INF)

Verifier: independent skeptical re-measurement of `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-info.md`.
Method: own scripts, own live extraction (10 page loads, one at a time, 2.5 s apart, software GL, desktop 1440x900 and phone 390x844), own reading of `deployed-src`, own recompute from `data/*.json`. Scratch and evidence: `/tmp/claude-0/s/394161030896/scratchpad/lens/info-verify/` (`measure.mjs`, `*-desktop.json`, `*-phone.json`, `sal.py`, `fk.py`, `dayhour.mjs`, `apply.py`, pre-edit copy `lens-info.before-verify.md`). Read-only on the product; no state-changing requests.
Overall verdict: **mostly solid.** 25 of 36 checked items reproduced exactly or within method noise; 10 were partly right and 1 (contrast-energy ranking) was refuted (all listed in the report's section "Corrections applied by verifier"). The direction of every top finding holds; magnitudes were wrong in four places and three proposals were wrong or incomplete as written.

## 1. Claims re-derived

| # | Claim (report) | My method | Result | Value |
|---|---|---|---|---|
| 1 | Sun above skyline 73.5 %, flat 57.3 %, Earth 54.2 % at Connecting ridge | `timeline-connecting-ridge-year.json` fractions | confirmed | 0.73527 / 0.57306 / 0.54178 |
| 2 | Longest dark spell 19.7 d = 472 h, 15 Apr 05:00 to 4 May 21:00 UTC; flat 137.5 d | recomputed hidden gaps from the 13 visible windows | confirmed | 472 h; flat 11 883 600 s = 137.54 d. Three other gaps are 19.0-19.6 d, so the spell is the longest by a small margin |
| 3 | 13 sunlit windows, 12 hidden runs; longest lit run at least 154.5 d from 30 Jul | window list | confirmed | 13 / 12 / 154.5 d from 2027-07-30T12:00Z |
| 4 | Earth outage 12.7 d, longest pass 15.4 d, 14 Earth windows | JSON | confirmed | 12.67 / 15.375 / 14 |
| 5 | Skyline -3.36 to +1.29 deg, "mostly below level" | 1440-azimuth mask | confirmed | min -3.3646, max 1.2929, 77.4 % of azimuths below 0, mean -0.84 |
| 6 | Earth never in view at Shackleton rim and Connecting ridge extension | `compare-all-*.json` | confirmed | `earth_visible_fraction` 0.0 for both |
| 7 | "27 sites within 185 km of the pole" (mock) | great-circle distance from latitudes | confirmed | max 184.8 km |
| 8 | 90-97 % of characters at 12-13 px; largest text 18 px (22 px on Compare); stats 13 px (600 on Overview, 400 elsewhere) | live computed-style histogram | confirmed | 12-13 px: Overview 94.2, Illumination 95.0, Terrain 96.0, Compare 89.8, Data 90.0 %; at or under 13 px 90-99 %; max 18 (Compare 22); stat buttons 13 px, weight 600 on Overview (`globals.css`: `td.num:nth-child(2)`) |
| 9 | Overview and Terrain have no visible title (h1 sr-only) | live headings | confirmed | h1 is 1x1 px absolute on both; visible on Illumination, Compare, Data |
| 10 | Fold counts: Overview 521/90/52, Illumination 399/98/51, Terrain 339/72/39, Compare 455/43/25 | live, text nodes and controls inside 1440x900, closed `<details>` excluded | **partly** | Overview **481**/90/52; Illumination 399/98/51; Terrain **324/73/43**; Compare 455/43/**52**. The 40-word gap on Overview (and phone 183 vs **143**) is the closed HUD note in `overview.tsx`. The Compare control gap is the 27 site-chip checkboxes (`.chip input { opacity: 0 }`) |
| 11 | Phone Overview fold: 11 numerals, 13 controls, no finding | live phone + screenshot | confirmed (words corrected) | 143 words, 11, 13; screenshot shows no number that answers anything |
| 12 | 14 capitalised tokens (12 real) above Overview fold, 29 uses; phone 12 (11 real) | regex on fold text | confirmed | identical token list and count |
| 13 | DEM 15 (17 with LDEM), SPICE 9, "digital elevation" 0 | regex on live text of five pages | **partly** | DEM **14** (16 with LDEM); SPICE 9; digital elevation 0. Same regex on the report's own stored extract also gives 14 |
| 14 | "73.5 %" style 46 uses, 0 NBSP, Unicode minus 16, ASCII hyphen 0, "5.45 °" 4 times | live regex | confirmed | digit-space-percent 47 (incl. "100 %"), NBSP 0, minus 16, ASCII 0, "N °" 4 (Terrain only) |
| 15 | Evidence chips 12 / 8 / 4 / 1 / 0; OBS and PLACEHOLDER nowhere | substring counts; source; stored API JSON | **partly** | chips reproduce. OBS: no observation-kind object in any stored API JSON (calculation 420, model 21, assumption 4, derived 2). PLACEHOLDER: a fallback label on the Overview HUD when the Moon texture is missing (`overview.tsx:166-169`) |
| 16 | Reading level: UI prose FK 7.3, Data 14.6, drawer 13.5 | own syllable counter, same line rule | partly confirmed | 986 words (same); UI 7.6 (per line) to 8.2 (joined); Overview 8.0-9.6, Illumination 8.9-10.0, Terrain 8.9-10.1, Compare 7.1-7.2, Data 14.4-16.4. Ordering and the Data outlier hold; drawer not re-run (needs opening 11 drawers) |
| 17 | Luminance contrast of data hues: 1.34, 2.20, 1.58, 1.12 | WCAG formula on `tokens.css` hex | confirmed | 1.34 / 2.20 / 1.58 / 1.12; also muted text 6.51:1 on panel, text 15.91:1 |
| 18 | Overview emitted light: globe+HUD 65.7 %, tables 5.3 % (area 31.9 / 17.0) | full-resolution linear-light sums over the same rectangles | **partly** | area 31.9 / 16.9 confirmed; light **59.7 % / 7.4 %** (gamma-space luma gives 57.3 / 9.5). The first draft downsampled in gamma space and then linearised, which under-weights thin text |
| 19 | Overview contrast energy: globe 22.7, tables 15.8 ("fourth by contrast") | FFT difference of Gaussians, sigma 2/16, 3/24, 1/8 CSS px | **refuted** | globe+HUD 17.9 vs tables 17.9 (sigma 2/16); 19.1 vs 16.5 (3/24); 18.1 vs 19.2 (1/8). The tables tie with the globe; no block dominates by edges |
| 20 | Illumination: site list 27.2 % contrast energy outshouts sky chart 14.0 % | same FFT method | confirmed | 28.9 vs 12.1 (tables 28.5). Compare: recommendation 36.8 % (report 35.1) |
| 21 | Terrain 3D scene is two-thirds black | luma threshold on the scene region of the fold screenshot | confirmed | 68 % under luma 12/255, 77 % under 30/255 |
| 22 | Phone tables: windows 360 vs 332 and 338 vs 332, score table 368 vs 332, matrix 631 vs 364 (42 % hidden) | live DOM at 390 px | confirmed, with context | exact values; but they are `.table-scroll` boxes (overflow-x auto, edge-shadow cue), so they scroll, not clip |
| 23 | Compare scores 12 / 11 out of 18 are "the highest"; per-criterion means | recomputed all 17 rows, row sums, column means | partly | all row sums, the 6.41 / 0.65 / 1.24 / 1.76 / 0.29 / 0.82 / 1.65 means and the 3.3 / 7.9 / 11.5 group means reproduce; but Data cards also score 12 and the Overview stat tables 11, so Compare is joint best, not the best |
| 24 | Five-second means 3.2 desktop, 2.4 phone | arithmetic of the stated per-page scores | confirmed arithmetic | the scores themselves are the colleague's rubric judgement: unverifiable |
| 25 | Height 1942 m (Overview/Compare, 240 m map) vs 1944.8 m (Terrain, 20 m); roughness 0.45 vs 0.448 | live text and `terrain-connecting-ridge.json` | confirmed | 1942.16 / 1944.83; roughness 0.448 shown as 0.45 on Terrain; footprint 1940.18-1947.41 = 7.23 m; slope 5.454, p95 7.311 |
| 26 | INF-9 developer text: LUNARIS, docs paths, SHA-256, ETag, "ingestion development", "binary PCK", slugs | live `/data` and `/terrain` text | **partly** | all present in the reading flow except "Milestone 02/03", which is inside the closed file disclosures. Green `flag good` is applied to both "Acquired and verified locally" and "Read over HTTP byte ranges" (`datasets.tsx`): DT-2 confirmed |
| 27 | "Flat" appears 8 times on Overview and is never defined | live text and source | **partly** | 8 occurrences confirmed; defined only in an `sr-only` caption ("terrain horizon against flat horizon", `summary.tsx:74`) and visibly only as "filled: terrain, line: flat" in lane legends |
| 28 | Naming drift: "Sun: illuminated" vs "Time with direct sunlight", disc vs disk, "No hills (0 deg)" on Illumination | live text | confirmed | "Sun: illuminated" and "mean visible disk" in the Compare matrix, "disc" elsewhere, "No hills" x2 on Illumination |
| 29 | Site-list notes repeating the site name: 11 of 14 | `sites.json` | confirmed | 14 sites carry an Artemis III region; 11 equal the site name; 3 differ (two de Gerlache, one Leibnitz extension) |
| 30 | Term inventory 58 = 7 + 14 + 9 + 28 | `term-inventory.json` | confirmed arithmetic; spot-check | counts add up; spot-checked UTC, DEM, azimuth, N/C, geometric line of sight against live text and source: codings are reasonable. Coding remains the colleague's judgement |
| 31 | About 14 plain hover definitions on Compare | live `title` attributes | **partly** | 14 what/why pairs exist; about half are plain, half technical ("Horn slope", "Plane-fit RMS", "ray left LDEM coverage") |
| 32 | ISO dates and mixed "23.1 d" / "27.0 h" in one column; ETag in the Terrain reading flow | live text; `format.ts` | confirmed | 56 ISO strings on Illumination; `duration()` switches unit at 2 d |
| 33 | Weights 33 % x 3 = 99 % | live text, API summary | confirmed as display; reframed | weights are exact thirds (0.133, 0.2 per measure); 99 % is rounding of the display |
| 34 | At-cursor example for 1 Jan 2027 00:00 (Sun az 41, el 1.4, skyline 0.6; Earth az 145, el -6.7) | JSON index 0 | confirmed, one wording fix | Sun 40.61 / 1.42 / skyline 0.61; Earth 144.64 / -6.69, below geometric horizon. "0.8 deg to spare" is the centre margin; the lower edge clears by 0.54 deg |
| 35 | Mock A numbers (73.5, 16 points, 19.7 d, 54.2, 12.7 d, 137.5 d, bracket 15 Apr to 4 May) | JSON and the bracket pixel position | confirmed | bracket x-position matches day 104 to 123 of the axis |
| 36 | Sky chart stretch "about 5.6 times (unverified)" | `sky-chart.tsx`, axis maths | **partly** | 5.63 for Connecting ridge at a 1112 px chart; 12.9 at phone width (340 px); varies by site |

Not re-measured (left as the colleague's judgement): chunk counts above the fold, the 17-item infographic scores themselves, the five-second ratings, the "inspectable numbers" counts (24/20/7/39), the term-inventory coding beyond spot checks, the 33 drawer strings, saliency of Terrain/Compare/Data beyond the two pages above.

## 2. Quick fixes: correct or harmful?

| Fix | Verdict |
|---|---|
| INF-1: answer line + three stats "reusing Compare's sentence generator" | **Wrong attribution.** Compare's headline, verdict, reasons and method are strings inside the API response (`summary.verdict`, `recommendation.headline`); there is no client helper. The fix is still sound as new client templates (every value is in the timeline JSON), but effort and the rewrite-sheet rows 23-24 (API strings) are backend work. Hard-coded "of 2027" must follow the 90/30-day selector |
| `dayHour` in `format.ts` sketch (P5) | **Bug.** `Math.round(hours % 24)` gives "3 d 24 h" and "19 d 24 h" for 2 of 256 real windows (Malapert: 95.99999997 h and 479.9999998 h). Fixed in the report by rounding total hours first; `lens/info/info-specs.md` line 19 still has the bug |
| Sky-chart caption "stretched about 5.6 times" | **Wrong if hard-coded** (12.9 on a phone; differs by site). Compute it |
| INF-11 "make the header row sticky" | **Ineffective as written**: inside `.table-scroll` (`overflow-x: auto`) a sticky `top` header binds to that box. Needs a max-height box or another structure |
| INF-5 "dim the Moon photo, outline Compare" | **Trade-offs**: the lit/shaded hemisphere is the Sun-direction MODEL output and the HUD says the night side is already lifted for visibility; outlining "Compare" demotes the page the report calls the model. Not harmful, but needs a terminator-legibility check |
| P4 glyph mapping OBS+DERIVED to one filled disc | **Over-assures**: DERIVED is processed data; this is the same pattern INF-9/DT-2 criticise. Keep DERIVED distinct or word the legend "processed where noted". Colour is not used, so the one-hue-one-meaning rule is not broken |
| INF-13 whole-number scores | Fine, with a tie risk (equal integers while one site is recommended); keep margin or "near tie" |
| INF-10 window tables | Direction fine; problem smaller than "clipping" (scroll box with an edge cue exists) |
| Number-format spec (NBSP, no space before the degree sign, coordinate style) | Correct and does not collide with tokens; `format.ts` today uses a normal space in `pct` and two decimals in `deg` |
| Answer-line wording "{n} points" | Should read "percentage points" (changed) |
| Type tokens `--fs-answer`, `--fs-stat`; extra grey #b9c1cc | Not in `tokens.css`; additive, no collision found. #b9c1cc is a new neutral, so it should be added as a token rather than inlined |

## 3. Score consistency

4/10 is consistent with the evidence: ten major issues and no blocker once INF-1 and INF-2 are rated by the brief's own scale (blocker means the visitor cannot complete the main job or content is unreadable; here purpose is understood at 2-3/5 and text is legible). The report's strengths (number hygiene, caveats, Compare) are real and are not double-counted. I changed the two labels to "major" and left the score.

## 4. What the report did not cover for this lens

- **The non-visual information layer.** `sr-only` captions and aria-labels carry content sighted visitors never see (the Terrain/Flat definition, a visually hidden h1); the report treats these as absent. A screen-reader pass would also change several "never defined" codings. (The report lists screen-reader behaviour as out of scope.)
- **Cold start and loading states.** On the free Render plan the first request can take 30-60 s; what the visitor sees meanwhile ("Loading the registry...", "N/C", the placeholder label) is information design the report touches only for N/C. Error and empty states are not reviewed.
- **Non-default windows and sites.** The 90-day and 30-day selectors change every number's basis; the proposed answer line and captions hard-code "2027" and one site's values. Only Connecting ridge was exercised; the Malapert and Shackleton timelines (sign of the terrain effect, 27.5 d dark spell) were not used to test the templates.
- **Freshness and provenance in time.** `computed_at_utc` (2026-11-14), data file dates and the ETag date exist in the API but no check was made of whether the UI tells a visitor when the numbers were computed.
- **Shareability of the answer.** Compare keeps state in URL parameters; whether the proposed answer strip would be linkable or printable is not discussed.
- **Navigation labels as information scent.** "Illumination & Earth" versus the question "which site gets sunlight" and the three overlapping page titles were not evaluated.
- **Touch behaviour of the proposed popovers** (targets, dismissal) beyond the statement that titles do not work on touch.

## 5. Verify path for the owner

Re-run the three cheapest checks: `node /tmp/claude-0/s/394161030896/scratchpad/lens/info-verify/measure.mjs / /illumination` (fold counts, font histogram, regex counts), `python3 -I .../info-verify/sal.py` (light share), and `node .../info-verify/dayhour.mjs` (the 24 h bug).
