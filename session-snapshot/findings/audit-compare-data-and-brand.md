# Audit: Compare, Data, brand and cross-cutting layer (LUNARSEYE)

Slice: "Compare Data and brand". Auditor: subagent. Date: 2026-12-13.
Target: https://lunarseye.onrender.com (deployed from branch `claude/gifted-allen-smvncn`). The repo checkout is on a different line (`claude/great-archimedes-rqdc42` / `main`), see section 9G.

Scope: Compare page (mission questions, recommendation card, ranking table, trade-offs card, measures matrix, assumptions), Data page (dataset registry), brand imagery (`logo.png`, `icon.png`, live favicon), top navigation, evidence-tag system and drawer, onboarding and plain-language copy, typography, colour roles, accessibility (contrast, keyboard, colour-blind safety), phone layout of all five pages.

Method: read-only. Live site driven by headless Chromium (Playwright) at 1440x900, 768, 390 and 320 px wide. The heavy compare computation was replaced by saved real API responses (a `page.route` stub), so the live service was never asked to compute; GET only, nothing submitted or changed. Deployed source read from the local copy. Contrast and colour-blind simulation (Machado 2009 full severity, CIEDE2000) computed by script. No product file was edited.

Severity: high = misleads or blocks the page's main job; medium = slows or confuses; low = polish.

Path legend used below:

| Short | Full path |
|---|---|
| `SCR` | `/tmp/claude-0/s/394161030896/scratchpad` |
| `src/` | `SCR/deployed-src/apps/web/src` (copy of the deployed branch) |
| `before/` | `SCR/before` (full-page and fold screenshots, desktop and phone) |
| `crops/` | `SCR/findings/_crops_cd` (my crops), `crops/live/` (my live captures) |
| `data/` | `SCR/data` (saved real API responses: `compare-demo-trio.json`, `compare-all-{0,1,2}.json`, `datasets.json`, `sites.json`) |
| `tools/` | `SCR/tools` (`cd_live1..11.js`, `cd_fav.js`, the read-only Playwright scripts) |

---

## 1. Verdict

Compare and Data are the two pages that carry the product's decision and its trust, and today both are almost entirely text and numbers: the only graphic on Compare is a 110 px grey bar, and the Data page has none. A non-expert can follow the three plain-language mission questions and the one-line headline ("Peak near Shackleton is the best fit for this mission: 71.3/100 against 58.2/100 for Connecting ridge (a clear lead)"), but cannot see why it wins (no picture of the score's three parts, the size of the lead, or whether the answer would change), cannot read a 13-row matrix of bare numbers without knowing p95, baseline, truncated azimuths or Pareto, and on a phone reaches the answer 2,110 px down and sees only the two losing columns. An expert gets honest, well-sourced detail (weights, fixed reference scales, a robustness test, hard limits, SHA-256 hashes, citations), but it is buried in prose, hover-only tooltips and a drawer, and two encodings overclaim (a green check for "best" between two lower bounds; red crosses for merely "worst of three"). The cross-cutting layer is disciplined on paper (neutral chrome, one meaning per hue, every data hue at 6:1 or better on the panel) and weak in use: the evidence tags have no legend and two of the six look alike, Compare shows one tag above 39 clickable numbers, the deployed header carries no logo while the repo's eye logo lives on another branch under another spelling (LUNAREYES), and there is no skip link, no glossary and no onboarding outside Overview.

### Picture-by-picture scorecard (detail and ease judged separately)

| Picture or element | Detail today | Ease, non-expert | Ease, expert | Why |
|---|---|---|---|---|
| Recommendation card (name, score, "Clear lead", Why / What it gives up, robustness line) | Medium: every number present | Medium-low | Medium | Headline reads well; composition, margin and robustness exist only as prose |
| Ranking table with 110 px bar | Medium | Low | Medium | One grey bar; the three need columns are bare numbers |
| Trade-offs card | Medium | Low | Medium | Run-on sentences; "Pareto", "trails", "dominated" |
| Measures matrix (13 rows x N sites) | High in numbers, none in magnitude | Low | Medium | Bare numbers, check/cross marks and 10 % tints; jargon rows |
| Mission questions + hard limits | Low | High | High | Wording is excellent; no preview of what an answer does |
| Site picker (27 chips) | Low | Medium | Medium | Alphabetical names; no map, region or Artemis context |
| Evidence tags + drawer | High (drawer) | Low-medium | High | Deep content, no legend, two kinds look alike |
| Data page | Medium (text only) | Low | Medium | No picture at all; developer text leaks |
| Brand imagery | n/a | Weak recognition | n/a | No logo in deployed header; two unrelated identities |
| Top navigation | n/a | High (5 clear tabs) | n/a | No help or glossary; scrolls away on phone |

---

## 2. What works well (keep these)

1. Plain-language mission questions with concrete hints: "How much does the mission depend on sunlight?" / "Solar only: critical. Solar with storage for the dark: important. Nuclear: not needed." (`src/features/compare/mission.ts:17-35`). Priority labels (Not needed, Nice to have, Important, Critical) are everyday words.
2. Honest hard-limit semantics: "A site that breaks a limit is excluded and listed with the reason. It is never just scored lower." Verified live: `?max_dark=7` gives "Only option" plus "Excluded: longest darkness 19.7 d is over the 7 d limit"; `?max_dark=3` gives "No site qualifies" and "Closest is Peak near Shackleton".
3. Honest outputs: confidence words (Clear lead, Moderate lead, Narrow lead, Tie, Only option, No pick), a robustness statement ("Stable: the pick stays the same under all 6 one-step changes to the priorities."), "weights and scales are assumptions" with an ASSUMED tag, "coordinates are DEM tile centres, not landing points".
4. Order-independent scoring: "Each need is scored on fixed scales, so a site's score does not change when other sites are added or removed." The picture redesign must keep this property.
5. State lives in the URL (window, priorities, limits, selected sites), so a comparison is shareable; "Reset answers" appears only when something changed.
6. Check and cross marks carry meaning by glyph plus screen-reader text ("best or tied", "worst"), not by colour alone; the tint is a redundant cue.
7. The evidence drawer is a native modal `<dialog>` with focus trap and return; number buttons have good accessible names ("Slope at site . Peak near Shackleton: 3.69 degrees. Show source, method and limits."); the drawer carries statement, method, sources, assumptions and limits.
8. Data page honesty: citations, licence lines, per-file SHA-256, "Not acquired" state, NASA credit line, and "visualization only - not an analysis input" for the SVS colour map.
9. Responsive hygiene: no horizontal page overflow at 320 px on any of the five pages; 44 px touch targets for segmented controls, chips and nav on coarse pointers; native checkbox chips with a 2 px offset focus ring.
10. Token system is principled (`src/app/tokens.css`): neutral chrome, hue = one meaning, operable boundary `--control-line` 3.88:1, every data hue between 6.06:1 and 13.33:1 on the panel.
11. Evidence kinds are separated by text and outline style as well as hue (dashed outline for ASSUMED, solid fill for PLACEHOLDER), and a missing source is plain "N/C" (not computed) rather than a chip.

---

## 3. Problems, ranked most important first

### CP-1 (HIGH) The recommendation is a sentence and one grey bar, not a picture of why

- **Where:** Compare > "Recommended site for this mission" card, "All compared sites" ranking table, robustness line, method footnote.
- **What is wrong:** The page's headline answer ("Peak near Shackleton  71.3 / 100  Clear lead") is explained only in prose. The single graphic on the whole page is a 110 x 6 px grey "fit-bar" per site in the ranking table (the total score only). The three need columns next to it are bare numbers (83.6, 61.2, 69.2), the weights are text ("33 % of the score"), the lead over the runner-up is a clause inside a sentence, the "would the pick change?" test is one muted line, and the 5-step scoring method is one 12 px paragraph. The ASSUMED tag that says the weights are assumptions sits at the top right of the card, far from the 71.3 it qualifies. The score is printed to one decimal although its inputs are assumed weights and fixed reference scales.
- **Evidence:**
  - `before/compare-desktop-fold.png`: card top at y = 657 of 900 (`before/boxes.json`, height 504), headline then two text columns; the "Stable: the pick stays the same under all 6 one-step changes to the priorities." line sits exactly on the fold.
  - `crops/live/m-ranking.png` (phone) and `before/compare-crop-recommendation.png`: the only bar; track `#2a3441` is 1.52:1 against the panel, recommended fill `#f4f7fa` vs other fills `#c3cbd6` is only 1.52:1 apart (`src/app/globals.css:378-381`).
  - `src/features/compare/compare.tsx:320-430`: headline `p.rec-headline`; `rec.robustness.statement` in one muted `<p>` (366-370); method string appended in one 12 px paragraph (424-427), about 200 characters per line on desktop; the numbers inside "Why" bullets are plain `<li>` text (347-349), not clickable evidence like the matrix.
  - Everything needed for a picture is already in `data/compare-demo-trio.json`: `ranking[].need_scores` (Peak 0.836 / 0.612 / 0.692), `needs[].weight` (1/3 each), `margin` 0.1316, thresholds in the method text (clear from 5 points, moderate from 2), `robustness {tested 6, held 6, flips []}`, `scales[8]`.
  - Moderate case: `data/compare-all-2.json`: "de Gerlache rim (Site11) ... 64.8/100 against 60.2/100 ... (a moderate lead)"; robustness held 4 of 6, flips "Sunlight and power set to critical" and "Landing safety set to nice to have" both favour "de Gerlache-Kocher massif".
- **Why it hurts understanding:** A non-expert cannot tell whether 71.3 is good, what it is made of, how big a 13-point lead is or how fragile the pick is; they must read five sentences and do arithmetic. An expert cannot see which need carries the win (27.9 + 20.4 + 23.1 = 71.3 points) or compare the lead against the 2- and 5-point thresholds. The most decision-relevant caution (the pick flips under 2 of 6 priority changes) is the least visible: one orange sentence.
- **Fix (draw this):** Replace the table-plus-bar with a "score ledger": one 20 px stacked bar per site, sorted by rank, on a fixed 0-100 axis (ticks 0 / 25 / 50 / 75 / 100, caption "points out of 100, assumed weights"). Each bar has three segments in need order (Sun, Earth, Ground) whose length = weight x need score; behind each segment a 1 px outlined "room left" ghost to its weight share (33.3 points in the default mission), so a short fill reads "earned 20.4 of 33.3". Segment hues reuse existing data meanings: Sun need = Sun gold, Earth need = Earth blue, Landing = terrain brown (owner to confirm), each also carrying a letter (S / E / G) and a hatch pattern. Winner row: 1 px white outline and a "recommended" label; between winner and runner-up draw a bracket labelled "+13.2 points". Beside the ledger put (a) a lead gauge: a 0-10 point ruler with tick marks at 2 ("moderate") and 5 ("clear") and a marker at the real margin, and (b) a 3 x 2 sensitivity grid (rows Sun / Earth / Ground, columns "one step less" / "one step more") showing a check where the pick holds and the new leader's letter badge in caution orange where it flips, captioned with the API's own statement. Move the 5-step method into a "How the score works" disclosure as a numbered list, and put the ASSUMED tag on the ledger's title line.

### CP-2 (HIGH) The measures matrix is 13 rows of bare numbers: no magnitude, no grouping, jargon, hover-only meaning

- **Where:** Compare > "Measures" card.
- **What is wrong:** Each cell is a number with a dotted underline and, sometimes, a check or cross and a 10 % tint. Nothing shows how big a difference is relative to a usable range (a 1.8 deg slope gap and a 0.13 m roughness gap cannot be compared by eye, because the 0-20 deg and 0-1 m ranges the score uses are never drawn), rows are not grouped by the three needs the recommendation uses, columns follow request order not rank (the recommended site is the third of three, far right), and the meaning of rows lives in hover-only `title` text. Several rows are expert-only ("Slope p95 (footprint)", "Horizon min", "Horizon max", "Truncated azimuths" which is a data-completeness count equal to 0 for all three sites, "baseline 40 m" under every slope). With nine sites the table overflows the card at 1440 px.
- **Evidence:**
  - `crops/measures-top.png` and `before/compare-desktop-full.png`: rows Height, Slope at site (5.45 deg x / 4.56 deg / 3.69 deg check), Slope p95 (footprint), Roughness, Horizon min, Horizon max, Truncated azimuths (0, 0, 0), Sun: mean visible disk, Sun: illuminated, Sun: longest darkness, Sun: longest sunlit period, Earth: visible, Earth: longest outage.
  - Tints: best `(17,34,34)` vs panel 1.17:1; worst `(32,23,27)` vs panel 1.10:1 (`src/app/globals.css:345-346`), so the marks do all the work.
  - Hover-only text: `title={col.description}` on the row header, `title={col.better_rationale}` on "Better", `title="Best or tied"` / `"Worst"` (`src/features/compare/compare.tsx:140, 143, 165, 171`); the legend says "hover "Better" for why" (195). Touch devices and keyboard users never see them.
  - `data/compare-demo-trio.json`: `columns[].description` and `better_rationale` already hold one plain sentence per measure ("Gentler slopes are safer for landing and surface operations.").
  - Overflow: 9-site stub `data/compare-all-0.json` at 1440 px: matrix `scrollWidth` 1531 vs 1406 client; the whole `.card.table-scroll` including heading and legend scrolls (`src/app/globals.css:223`).
  - Column header coordinates "-89.46 deg / 222.51 deg E" use a different format from the picker's "89.463 deg S . 222.510 deg E".
- **Why it hurts understanding:** A non-expert sees a spreadsheet; the only guidance is a faint tint. They cannot answer "how much better?" or "does this matter for a landing?". An expert cannot tell which rows feed the score, which are context, or what scale a difference sits on.
- **Fix (draw this):** Keep a numeric table as the exact view (toggle "Numbers only"), but make the default a rank-strip matrix. Three row blocks headed by the need, each with a small weight bar ("Sunlight and power, 33 % of the score"): Sun (mean visible Sun disc, time with direct sunlight, longest dark stretch, longest sunlit stretch), Earth (time in view, longest gap), Ground (slope at the site, slope on the steepest 5 % of the landing area, roughness); then a collapsed "Context, not scored" block (Height, Horizon min/max) and a "Data quality" disclosure (Truncated azimuths, shown as a badge only if above 0). Each row is a horizontal strip drawn on the same fixed reference scale the score uses (`scales[]`: slope 0-20 deg, roughness 0-1 m, darkness and outage 0-29.53 d, fractions 0-100 %), one dot per site carrying a letter badge, the number printed beside the dot, the best dot ringed, "better" shown as an arrow in the row header (arrow down "lower is better"). A "Zoom to these sites" switch rescales each strip to the compared spread so small differences become visible (fixed scale stays the default, honest about absolute size). Order columns by rank and frame the recommended column with a 1 px white outline and `--panel-raised` fill instead of a tiny pill. Row header: plain name first, technical name second in muted text, and a tap target (not hover) that opens the one-sentence `description` plus `better_rationale`. Sticky header row with the site letters.

### CP-3 (HIGH) Marks and colours in the matrix misuse the design system and overclaim on lower bounds

- **Where:** Compare > Measures (check / cross marks, tints, "≥" values), Trade-offs card text.
- **What is wrong:** (1) The cross and the red tint mean only "lowest of the compared sites" (for example Earth visible 50.7 % vs 54.2 %), but the tokens define red as "error, exceeds a threshold" and orange as "not measured: assumed, placeholder, lower bound". A user who sets a hard limit later meets red with a different meaning. (2) Two lower bounds are ranked against each other: "Sun: longest sunlit period" shows "≥ 154.5 d" with a green check for Connecting ridge, and the Trade-offs card says "Connecting ridge leads on longest sunlit period", while Peak near Shackleton's 130.2 d is also a lower bound; a lead between two censored values is not established. (3) The "≥" is plain white text, although the token and an unused `lower-bound` icon exist for it. (4) A site that never sees Earth is just another red-tinted cell.
- **Evidence:**
  - `src/app/tokens.css:47-48` (`--critical`, `--caution` definitions); `src/app/globals.css:345-349` (`td.best` ok 10 %, `td.worst` critical 9 %, `.best-mark`, `.worst-mark`); `src/features/compare/compare.tsx:149-175`.
  - `data/compare-demo-trio.json`, `sun_longest_visible_s`: Connecting ridge 154.5 d and Peak near Shackleton 130.2 d both carry "Longest run touches the window edge: a lower bound."; Malapert massif 12.0 d does not. `summary.leaders` names Connecting ridge for that measure. Phone capture `crops/live/m-measures-1.png` shows "≥ 154.5 d" with a check and a green block.
  - `src/features/compare/compare.tsx:32-50` (`formatCell`: `censored` at 35, `duration(value, censored)` at 40); `src/shared/ui/icons.tsx` has `lower-bound` but compare.tsx uses only `check` and `close`.
  - 9-site stub `data/compare-all-0.json`: "Connecting ridge extension": Earth visible 0.0 %, longest outage "≥ 365.0 d" (censored); "Amundsen 1": Sun longest darkness 235.7 d. Both look like any other red cell.
- **Why it hurts understanding:** Red teaches a non-expert that "worst of three" is "dangerous", and weakens red when it must mean "breaks your limit". The check on a lower bound states something the data cannot support. An expert will spot the overclaim and distrust the other checks.
- **Fix (draw this):** Make rank marks neutral: a small up-triangle (best) and down-triangle (lowest) in `--fg` / `--muted`, or a "1st / 3rd" rank pill, with no green or red fill (at most a 3 px left rule). Reserve `--critical` for a user-limit breach (cell outlined red, text "over your 7 d limit") and `--ok` for "inside your limit". Draw lower bounds as open-ended bars with an arrowhead, an orange cap and the existing `lower-bound` icon; when the best candidates are both lower bounds, show no best mark and print "Not separable: both reach the window edge". A site that never sees Earth gets a labelled pill "Never in view (0 % of the window)" and the outage cell reads "whole window". Generate the Trade-offs sentence with the same rule so text and picture agree.

### CP-4 (HIGH) Phone Compare: the answer is 2,110 px down and the matrix shows the losers

- **Where:** Compare at 390 px (also 768 px).
- **What is wrong:** The first screen is the title, a three-line description, the window selector and the first mission question; the questions card is 754 px, the site picker 1,076 px (27 chips on 19 rows), so the recommendation starts at 2,110 px (2.5 screens). The topbar is `position: static` (79 px tall) so the nav scrolls away; with a 4,877 px document there is no way to switch page without scrolling to the top. The matrix scrolls 631 px inside a 364 px frame: about 1.4 site columns are visible, the recommended site (last column) is off-screen, and the visible columns show red crosses. The whole Measures card, heading and legend included, scrolls sideways, so the legend is clipped. The ranking table clips its third need column ("Lan safe 33 %"). Hover tooltips do not exist on touch.
- **Evidence:** `tools/cd_live11.js` output (390x844, `isMobile`, `hasTouch`): doc height 4,877; card tops/heights mission 256/754, picker 1,022/1,076 (chips 980 px), recommendation 2,110/1,095, verdict 3,217/514, measures 3,743/879, assumptions 4,634/211; `topbarPos "static"`, `topbarH 79`. Screens: `before/compare-mobile-fold.png`, `before/compare-mobile-full.png`, `crops/live/m-measures-1.png` (Connecting ridge column plus half of Malapert, red crosses, no green), `crops/live/m-measures-3-scrolled.png`, `crops/live/m-ranking.png`.
- **Why it hurts understanding:** The product's one answer is invisible on first load; the only evidence on screen is a column of red marks. A phone user cannot compare the winner with anything.
- **Fix (draw this):** Answer first. (1) Collapse the mission panel to a single summary row "Sun: Important . Earth: Important . Ground: Important . no limits  Edit" (56 px) that expands in place. (2) Directly under it, the answer card with the ledger (CP-1) stacked vertically. (3) A sticky 56 px result bar under the nav once the answer scrolls away: "Peak near Shackleton . 71 / 100 . Clear lead". (4) Replace 27 chips by a "Sites (3)" row opening a bottom sheet with search, region groups and a mini-map (CP-8). (5) Matrix as swipeable site cards, recommended first, each card showing the strips of CP-2, or a transposed table (sites as rows, the eight scored measures as columns in three need groups). The legend and heading never scroll with the table. (6) Sticky 44-56 px topbar at all widths.

### CP-5 (HIGH) The inputs are disconnected from the answer: no preview, no presets, no ranges, stale result, no dates

- **Where:** Compare > window selector, "What does this mission need?" card, hard limits.
- **What is wrong:** Choosing "Critical" for sunlight changes weights, but nothing near the control shows that (Sun becomes 50 % of the score by the stated 4:2:2 rule). The old recommendation stays fully visible (opacity 1, no `aria-busy`) while a small "Computing... the first read of each site's 20 m terrain and horizon takes a while." appears in the top controls row, 600 px above the result; when the numbers change nothing marks what moved. The four hard limits show only "e.g. 10", "e.g. 7", "e.g. 14", "e.g. 14" with no idea what range is realistic for the compared sites. The window buttons "Year 2027 / 90 days / 30 days" carry no dates ("90 days" is the first 90 days of 2027, not a typical season). On the 1440x900 desktop the three questions, four limit boxes and the chips occupy the first 650 px, so the answer starts at the fold.
- **Evidence:** `crops/live/stale-while-computing.png`: after clicking "Critical" with the endpoint delayed 9 s, `recOpacity "1"`, `ariaBusy null`, message only in `.controls` (`src/features/compare/compare.tsx:484-488`); loading text exists only for the first load (498-500). `before/compare-desktop-fold.png`: placeholders "e.g. 10 / 7 / 14 / 14"; `src/features/compare/mission.ts:37-72`. `data/compare-demo-trio.json`: `start_utc 2027-01-01T00:00:00Z`, `end_utc 2028-01-01T00:00:00Z`, `step_s 3600`, `sample_count 8761`, `footprint_radius_m 50` (none shown on Compare). Weight rule from the API method string: "not needed 0, nice to have 1, important 2, critical 4, normalised to sum to 1".
- **Why it hurts understanding:** A non-expert cannot learn what the three questions do; they click, see nothing change next to their finger, and may not notice the answer later changed. A 30-day window silently answers a different question from a year.
- **Fix (draw this):** To the right of each three-way control draw a live three-segment weight bar (Sun | Earth | Ground) that updates instantly, derived from the published rule (verify against `needs[].weight`). Under the controls offer "Start from an example" chips (Solar rover, Nuclear lander, Relay-supported lander) whose settings are taken from the existing hints, labelled "example, assumed". Each limit gets a 120 px number line under its input with one tick per compared site (real matrix values), the limit as a vertical red line, and a live count "Excludes 2 of 3 sites"; the placeholder becomes a range hint ("compared sites: 3.7 deg to 5.5 deg"). Window buttons read "Year 2027 (1 Jan to 31 Dec, hourly)", "First 90 days of 2027", "First 30 days of 2027". While recomputing, dim the old card to 55 % with a pinned "Updating..." chip, set `aria-busy`, then outline changed numbers for one second and announce "Recommendation: Peak near Shackleton, clear lead" in a polite live region. Add a sticky anchor bar (Answer . Why . Trade-offs . Numbers . Assumptions).

### XC-1 (HIGH) The evidence-tag system has no legend, two kinds look alike, and Compare shows one tag above 39 clickable numbers

- **Where:** All pages: tag chips (OBS, DERIVED, MODEL, CALC, ASSUMED, PLACEHOLDER), dotted-underline number buttons, drawer; worst on Compare and Data.
- **What is wrong:** (1) There is no legend or ladder anywhere that says what the six tags mean or how to rank trust. (2) CALC (`#8d97a6`) and DERIVED (`#c3cbd6`) share the same 1 px solid outline and differ only by ink, 1.81:1 apart; MODEL is a third outline-only chip. (3) Over all saved real API data only 4 of the 6 kinds appear (calculation 108, model 21, assumption 2, derived_product 2); OBS, PLACEHOLDER and N/C never occur, so the system looks richer than the product delivers. (4) Chip census by page: Overview 12, Illumination 8, Terrain 4, Compare 1 (the ASSUMED tag in the recommendation header), Data 0; the Measures card heading has no chip even though it holds 39 clickable numbers that open evidence, and nothing tells the reader they are clickable except a dotted underline. (5) Chips and number buttons are 24 px tall and are not enlarged on coarse pointers. (6) A single-kind chip hides the provenance chain (a slope is a calculation on a derived DEM built from an observation).
- **Evidence:** `src/shared/ui/evidence.tsx:11-18` (KIND table) and `:20-24` comment ("Say it once, in the heading, rather than beside every number"); `src/app/globals.css:118-132` (`.ev` kinds), `:138-146` (`.inspect`); chip census from the live DOM (`tools/cd_live9.js`), target sizes (`tools/cd_live5.js`, `tools/cd_live7.js`); drawer captures `crops/live/drawer-assumed-desktop.png`, `crops/live/drawer-number-desktop.png`, `crops/live/m-drawer-assumed.png`. The ASSUMED drawer lists 11 bullets in machine phrasing ("weight Sun: mean visible disk = 0.133; scale: The fraction itself.", "Sources (0)  No external source.").
- **Why it hurts understanding:** The product's central claim ("a number and its evidence in every cell") is invisible unless the user guesses to click. A reader cannot tell which numbers to trust more, and cannot tell CALC from DERIVED at 11 px.
- **Fix (draw this):** (a) A collapsible "How much to trust this" ladder strip under each page title, remembered per user: six chips in order with a one-line meaning and the count on this page (for example "CALC x39: computed here from other data"). (b) Make kinds separable by outline weight, a leading micro-glyph and text, not only ink: OBS filled; DERIVED 2 px double-rule; MODEL 1 px purple with a notch; CALC 1 px dotted; ASSUMED 1 px dashed orange (already); PLACEHOLDER filled orange (already); N/C hollow with a slash. (c) Put one chip on every card heading that carries evidence (Measures, Why, ranking) and a 6 px kind marker at the end of every matrix row. (d) In the drawer, start with a provenance breadcrumb: [Observation: LOLA laser altimetry] -> [Derived: PGDA 20 m DEM] -> [Calculation: Horn slope, 40 m baseline] with the step that made this number highlighted (upstream kind from `datasets.json`, final kind from the cell's evidence). (e) Rewrite the ASSUMED drawer as a three-row table (need, weight, why) rather than 11 sentences. (f) 44 px invisible tap padding around chips and number buttons on coarse pointers.

### DT-1 (HIGH) The Data page is four text cards: no picture of coverage, sharpness, size, or what feeds which number

- **Where:** Data page (all four dataset cards).
- **What is wrong:** The page that is meant to build trust has no graphic. A non-expert faces "LOLA GDR south-polar stereographic DEM, 75 deg S-90 deg S, 240 m/pixel" with no sense of what 240 m/pixel resolves, where 75 deg S is, or why four datasets exist. The data the API provides to draw with is unused: `evidence_kind`, `required_by` (geometry, illumination, visibility, only inside the collapsed details), `local.files_present`, `bytes_on_disk`, `acquired_at_utc`. Sizes print through `mb()`, so a 5 kB file reads "0.0 MB". The whole page fits one 900 px screen and leaves a quarter of it empty.
- **Evidence:** `before/data-desktop-fold.png`, `before/data-mobile-full.png`, `crops/live/data-open-desktop.png`, `crops/live/data-open-mobile.png`. `src/features/data/datasets.tsx:20-85` renders title, `d.summary`, provider line, licence, one `<details>`; no `evidence_kind`, no bars. `data/datasets.json`: LOLA 240 m 29,067,678 B (2/2 files, acquired 2026-11-14); NAIF 45,745,465 B (5/5); SVS 13,095,388 B (1/1); PGDA 2,696,082,051 B (0/1 present, no hash). `data/sites.json`: 27 sites, all between -89.77 deg and -83.90 deg latitude, so all lie inside both DEM footprints. SVS texture `data/tex/moon-color.jpg` is 4096 x 2048, about 2.67 km per pixel at the equator (10,916 km / 4096).
- **Why it hurts understanding:** The trust page is the least explainable page. Non-experts cannot connect "datasets" to "numbers on the other pages"; experts cannot see coverage or fidelity at a glance.
- **Fix (draw this):** Four panels. (1) "Where the data covers": a polar disc map with the 75 deg S (LOLA 240 m) and 80 deg S (PGDA 20 m) edges as concentric circles, the 27 site dots (Artemis III region sites ringed), a 100 km scale bar, the SVS colour map as a faint underlay labelled "picture only". (2) "How sharp": a log-scale ruler with four marks (about 2.7 km colour map, 240 m, 20 m, 5 m site tiles from the catalogue, flagged "listed, not used yet") and a to-scale 100 m footprint square at each mark. (3) "What each file feeds": left-to-right flow Dataset -> Computation (terrain slope and horizon, Sun and Earth geometry, globe picture) -> Pages and numbers, with a dashed stub from the SVS map reading "never an input to any analysis". (4) "Stored and verified": per dataset a size bar (29.1 MB, 45.7 MB, 13.1 MB local; 2.7 GB remote hatched), files present x of y, acquired date, and a hash strip (see DT-2). Keep the full citation and licence in a drawer, and show the `evidence_kind` tag on each card.

### DT-2 (MEDIUM) Data page: the least-verified dataset looks verified, and developer text leaks

- **Where:** Data cards, status flags, copy.
- **What is wrong:** The status flag is the same green for "Acquired and verified locally" and for the PGDA card "Read over HTTP byte ranges (not stored whole)", although PGDA (the 20 m terrain behind every slope, roughness and horizon number) has no local copy (0 of 1 files) and no SHA-256 (the number drawer says "a 2.7 GB file is not hashed, so no SHA-256 is given"). The page header reads "Every number in LUNARSEYE traces to one of these. Acquired files are SHA-256 checked." Developer and legacy strings reach users: "listed in docs/DATA_SOURCES.md", "The first terrain product for ingestion development", "(docs/DECISIONS.md D3)", "LUNARIS uses it ONLY as the visual surface of the 3D globe", "A SPICE meta-kernel ... is a Milestone 03 deliverable", "uv run lunaris-data ...". The header claim "Every number ... traces to one of these" sits beside a card that says the SVS map "is never an input to any analysis". 64-character hashes wrap to 2-3 lines on a phone with no copy button.
- **Evidence:** `src/features/data/datasets.tsx:8-11, 25, 35-37`; `before/data-desktop-fold.png` (green "Read over HTTP byte ranges (not stored whole)"); `data/datasets.json` (`pgda-lola-20mpp-80s`: `status remote_window`, `files_present 0`, `sha256 null`); `crops/live/drawer-number-desktop.png`; `before/data-mobile-full.png`.
- **Why it hurts understanding:** A skimming expert will read the green flags as "all verified". Internal file paths and an old product name break trust in a page whose job is trust.
- **Fix (draw this):** Three flag states with different shapes and words: check "Stored and SHA-256 verified" (green), half-filled circle "Read remotely: not stored, not hash-checked" (caution orange, the "not measured" role), cross "Not acquired". On the PGDA card add one plain sentence: "The 20 m terrain behind every slope, roughness and horizon number is read remotely and is not hash-checked." Move developer paths, milestone talk and CLI commands behind a "For developers" disclosure; replace LUNARIS with the product name; format sizes with units that never round to zero ("4.9 kB"); show hashes as the first 12 characters with Copy and Expand.

### CP-6 (MEDIUM) Limits, exclusions and empty or loading states are not carried through the page

- **Where:** Compare > Trade-offs card, Measures matrix, empty state, loading state.
- **What is wrong:** With `?max_dark=7` the ranking table shows "Excluded: longest darkness 19.7 d is over the 7 d limit", but the Trade-offs card and the Measures matrix are unchanged: excluded sites stay as normal columns with check marks and no sign of the limit; the matrix does not mark the cell that broke the limit. With `?max_dark=3` ("No site qualifies ... Closest is Peak near Shackleton") the same unchanged matrix follows. The empty state is a small grey line "Choose at least one site." with a large dead area; the loading state is a plain line "Computing the comparison...".
- **Evidence:** `crops/live/d-excl-7.png`, `crops/live/d-excl-3.png`, `crops/live/d-empty.png`; `src/features/compare/compare.tsx:494-500` and `:395-413` (limit text only inside the ranking table).
- **Why it hurts understanding:** A user who sets a limit expects to see the limit everywhere. Today the limit changes the pick but the evidence below still describes the excluded sites as if they were in the race.
- **Fix (draw this):** Excluded sites get a hatched grey column header "Excluded" with the breaking cell outlined red and its text "19.7 d, over your 7 d limit"; the Trade-offs card states "Compared among N sites that meet your limits (M excluded)". The "No site qualifies" state draws a "closest miss" diagram (each site's value against the limit line, gap in days). Empty state: a mini-map with "Pick 2 to 10 sites" and a "Use the 3 Artemis III regions" button. Loading: a skeleton ledger and matrix at fixed height, so nothing jumps.

### XC-2 (MEDIUM) Keyboard, screen-reader and structure gaps (WCAG 2.4.1 and 4.1.3 fail)

- **Where:** Compare (worst), all pages.
- **What is wrong:** 91 focusable controls on Compare and 51 tab stops before the recommendation (nav 5, window 3, segmented 12, limit inputs 4, site chips 27); no skip link; the result card and the trade-offs card have no heading (they use `div.eyebrow`), so "Why" and "What it gives up" nest under "Sites to compare" (outline: H1 Compare sites, H2 What does this mission need?, H3 Hard limits, H2 Sites to compare, H3 Why, H3 What it gives up, H3 All compared sites, H2 Measures, H3 Assumptions); the only live region on the page is the header's health status, so a finished recompute is silent; meaning sits in hover-only `title` attributes; every route shares one `<title>` ("LUNARSEYE - lunar south-pole site analysis"); the focus ring (2 px `#e6eaef`, 2 px offset) resembles the 1 px white "selected" outline on segmented controls and nav; no `prefers-reduced-motion`, `forced-colors` or `prefers-contrast` rules anywhere; matrix and ranking tables have no `<caption>` and no `scope="col"`.
- **Evidence:** Live DOM counts (`tools/cd_live1.js`: focusables and headings; `tools/cd_live5.js`: tab stops before the recommendation, skip-link check; `tools/cd_live9.js`: `document.title`); `src/features/compare/compare.tsx:326, 436, 345-353, 376`; `src/app/layout.tsx:33` (one static metadata title); `src/app/globals.css:26` (`:focus-visible`), `:91` (selected segmented), `:335` (selected chip); `crops/live/focus-nav.png`, `crops/live/focus-seg.png`, `crops/live/focus-chip.png`, `crops/live/focus-sheet.png`.
- **Why it hurts understanding:** Keyboard and screen-reader users must pass 51 stops to reach the answer, cannot jump by heading to "Recommended site", are not told when it changes, and cannot reach the definitions.
- **Fix (draw this):** Skip link "Skip to results"; real `h2` headings for "Recommended site" and "Trade-offs" with "Why / What it gives up / All compared sites" nested beneath; the 27 chips collapse behind a combobox or disclosure so the answer is within 12 stops; a polite live region announcing the new pick; `title` replaced by focusable "?" buttons opening a popover (works on touch); per-route titles ("Compare . LUNARSEYE", "Compare: Peak near Shackleton, clear lead . LUNARSEYE"); focus ring and selected state made visibly different (selected = filled `--panel-raised` plus a check glyph); `<caption>`, `scope="col"`, "sorted by rank"; honour `prefers-reduced-motion`, `forced-colors` (use system colours for marks and borders) and `prefers-contrast`.

### XC-3 (MEDIUM) Colour roles are right on paper but Compare wastes them, and several hue pairs collapse for colour-blind readers

- **Where:** Compare and cross-cutting.
- **What is wrong:** The Compare page is almost monochrome: rows about the Sun never use Sun gold and rows about Earth never use Earth blue, so the reader cannot link a Compare row to the same quantity on Overview and Illumination. The only hues in the page are red and green marks (relative rank, see CP-3) and an orange ASSUMED chip; "Clear lead" borrows `--ok` green. Meanwhile several hue pairs collapse under colour-blind simulation (CIEDE2000, protan / deutan / tritan): Earth blue vs Model purple 5.8 / 1.5 / 23.7; Terrain brown vs Critical red 3.6 / 6.4 / 15.0; Sun vs Caution 11.8 / 7.9 / 14.5; Critical vs Caution 15.5 / 10.0 / 9.8; Earth vs OK (tritan) 6.7. Values under about 10 are not reliably separable at small size.
- **Evidence:** Contrast table in section 9D; CVD table in 9D; `src/app/tokens.css:41-57`; `before/compare-desktop-full.png` (no gold or blue anywhere); `src/app/globals.css:345-349, 365-367, 373`.
- **Why it hurts understanding:** Colour is the cheapest way to say "this row is about the Sun" and it is unused; where colour is used, a reader with a common colour-vision deficiency sees brown and red, or blue and purple, as one hue.
- **Fix (draw this):** Give each need a 4 px stub at the start of its rows and its ledger segment (Sun gold, Earth blue, terrain brown; owner decision, see Guardrails). Add a second channel to every hue: leading glyph or hatch (solid / diagonal / dots) and always text. Keep orange for "not measured or lower bound", red only for "over your limit", green only for "inside your limit". Test every mock with a CVD simulator before sign-off.

### BR-1 (MEDIUM) Brand imagery: no logo in the deployed header, two unrelated identities, and the eye logo is off-system

- **Where:** Header wordmark, favicon, `logo.png`, `icon.png`, `apple-icon.png`, share/meta tags.
- **What is wrong:** The deployed header is a text wordmark only ("LUNARSEYE", Plex Mono 600, 13 px, 0.18 em tracking); the live favicon is `icon.svg` (dark rounded square, white ring, grey lower half, a small gold dot) while the repo ships a different identity, a hand-drawn navy-and-gold eye (`logo.png` 512x512, `icon.png` 256x256 white tile, `apple-icon.png` 180x180 white). The eye's navy `#3d4a67` is only 2.28:1 on the page background and 2.17:1 on the panel, so on the dark UI it vanishes (the repo's other branch solves this with a 26 px near-white tile, a bright square in a dark header); its gold `#ffb000` is not Sun gold `#ffd166` and sits outside the token file ("nothing outside this file writes a colour"). At 16 px the live favicon's gold dot disappears and the eye becomes a smudge; the white tile `icon.png` glares in a dark browser tab. The head has no `apple-touch-icon`, no manifest, no `theme-color`, no `og:image`.
- **Evidence:** `crops/logo-sheet.png`, `crops/favicon-sheet.png` (live favicon vs repo icon at 128 / 32 / 16 on dark and light tabs; eye logo simulated on panel `#0b0f14` at 28 px); `before/compare-desktop-fold.png` (text wordmark only); live `<head>` has only `rel=icon href=/icon.svg`; `src/app/shell.tsx` (deployed) has no `<Image>`; contrast: navy 2.28 / 2.17 / 8.23 (on a `#f4f7fa` tile), gold on white 1.83.
- **Why it hurts understanding:** A product about reading the Moon has no memorable mark where users see it most (tab, header, shared link); mismatched identities make it look unfinished.
- **Fix (draw this):** Decide once (owner). Option A, keep the eye: produce a reversed one-colour version for dark UI (`--fg` strokes with a gold iris), a simplified 16 / 24 / 32 px glyph (almond, iris, one vertical ray; drop the four diagonal rays), a dark-tile favicon with a 2 px safe margin, and a lockup "eye + LUNARSEYE" in the header at 24 px, with no white tile. Option B, a product-native mark built from the product's own picture language: a round Moon limb with a terrain-brown horizon, a gold Sun disc just above it and a tiny blue Earth, legible at 16 px. Either way add `apple-touch-icon`, `theme-color` `#05070a`, and a 1200 x 630 share card (title, the current recommendation as the ledger picture, and the evidence-ladder strip).

### BR-2 (MEDIUM) The product name is spelled three ways

- **Where:** Header, evidence labels, API statements, Data page, repo.
- **What is wrong:** The deployed UI says LUNARSEYE (commit "Use LUNARSEYE as the public name"); legacy LUNARIS still appears in user-visible strings ("computed by LUNARIS" in evidence statements, "LUNARIS uses it ONLY as the visual surface of the 3D globe" on the Data page, `uv run lunaris-data ...`, "Resampled to a web texture by lunaris-data build-web-texture." on Overview); and the branch that introduced the eye logo (commit "Rebrand LUNARIS to LUNAREYES and add new logo", contained in `main` and `claude/great-archimedes-rqdc42` but not in the deployed branch) sets the name to LUNAREYES (`BRAND` in `shared/brand.ts`). The CALC chip label is built from the constant (`${BRAND} calculation`) while the statement beside it says LUNARIS.
- **Evidence:** `src/features/data/datasets.tsx`, `data/compare-demo-trio.json` evidence statements, `src/shared/ui/evidence.tsx:15`, `src/features/overview/overview.tsx:113`; repo `git log`: `f7498df` (rebrand) is not an ancestor of `origin/claude/gifted-allen-smvncn`; `/home/user/LUNARSEYE/apps/web/src/shared/brand.ts` (`BRAND = "LUNAREYES"` on main).
- **Why it hurts understanding:** Users and citers see an inconsistent name; the eye logo was drawn for a spelling the deployed product does not use.
- **Fix:** One spelling, one constant, one sweep of API strings, dataset notes, CLI hints and image text; the owner chooses which spelling wins before any lockup is drawn.

### XC-4 (MEDIUM) Type hierarchy and line length

- **Where:** Compare and Data (also all pages).
- **What is wrong:** Body 13 px, notes 12 px, page title only 18 px, the score 22 px. The headings "Why", "What it gives up" and "All compared sites" are 12 px muted `h3`s that look like captions. The recommendation headline is 15 px with a 62 rem (992 px) measure; the Trade-offs sentence is 15 px across the full 1374 px (about 180 characters per line); the Trade-offs method note is about 205 characters per line; the recommendation's method footnote is a 4-line muted wall of about 200 characters per line; the Data summaries run the full 1374 px. The score "71.3 / 100" is the same visual weight as the site name next to it.
- **Evidence:** Live computed styles (h1 18 px, body 13 px, hints and method 12 px muted, `.rec-headline` 15 px max-width 62 rem, `.verdict-text` 15 px); `src/app/tokens.css:68-73` (scale 11 / 12 / 13 / 15 / 18 / 22); `src/app/globals.css:341, 362-373, 409`; `before/compare-desktop-fold.png`, `before/data-desktop-fold.png`.
- **Why it hurts understanding:** Long lines and a flat hierarchy hide the one number that matters and make the page read as a document, not a decision.
- **Fix:** Page title 22 px; the score as a 36-40 px Plex Mono numeral beside the site name; section heads ("Why", "What it gives up", "All compared sites") at 15 px semibold ink; body copy capped at 70-75 characters; tabular Plex Mono numerals right-aligned in all tables; the 5-step method as a numbered list in a disclosure.

### XC-5 (MEDIUM) The same measure has different names, formats and values across pages

- **Where:** Overview, Illumination, Terrain, Compare, Data.
- **What is wrong:** "Time with direct sunlight" / "Longest sunlit run" / "Mean visible Sun disc" (Overview) vs "Sun: illuminated" / "Sun: longest sunlit period" / "Sun: mean visible disk" (Compare) and "mean visible disc" in the Compare "Why" text; "Terrain | Flat" and "Terrain horizon | No hills (0 deg)" for the same two curves; coordinates "-89.46 deg / 222.51 deg E" (matrix) vs "89.463 deg S . 222.510 deg E" (lists); metres printed with an ASCII hyphen ("-3631 m") but degrees with the true minus ("−3.36 deg"); "71.3 / 100" (card) vs "71.3/100" (headline); the height of Connecting ridge is 1942 m on Overview and Compare (240 m DEM) but 1944.8 m on Terrain (20 m DEM) with no label saying which map each number comes from. The "demo" tag on three picker chips reads as "fake data", yet all three are Artemis III 2022 candidate regions from the PGDA catalogue (`catalog.demo_trio`, `artemis_iii_2022_region`).
- **Evidence:** `src/features/timeline/summary.tsx`, `src/features/timeline/illumination.tsx`, `src/features/compare/compare.tsx:100, 129`; `data/compare-demo-trio.json` (`columns[].label`, reasons text); `data/sites.json` (the three demo sites each carry an `artemis_iii_2022_region`); overview audit `audit-overview.md` (OV-11, OV-17).
- **Why it hurts understanding:** A reader moving between pages cannot tell whether two labels are the same thing, or why a height changed by 2.8 m.
- **Fix:** One shared display-name table used by every page (plain name first, technical name in muted text); "disc" everywhere; one pair of curve names; one coordinate format ("89.46 deg S, 222.51 deg E"); U+2212 for every negative; "71.3 / 100" everywhere; tag each elevation with its map ("240 m map", "20 m map"); rename "demo" to "Artemis III region" (and group by it, see CP-8).

### XC-6 (MEDIUM) No onboarding or glossary outside Overview; jargon is never defined where it is used

- **Where:** Compare, Data, nav, drawer.
- **What is wrong:** Only Overview has an intro. Compare opens with one description sentence, Data with one line. Terms appear undefined: p95, baseline, footprint, truncated azimuths, Pareto, dominated, trails, non-null, synodic month (29.53 d, the fixed scale for darkness), DEM, SPICE, kernels, lower bound. The header's most prominent text is developer-facing: "API ready . SPICE kernels and DEM verified". The nav has no Help, About, Glossary or Share.
- **Evidence:** `before/compare-desktop-fold.png`, `before/data-desktop-fold.png`; `src/app/shell.tsx` (NAV list, HealthStatus); `data/compare-demo-trio.json` `summary.method` ("Pareto dominance over directed columns ...", "ties within a relative 1e-9").
- **Why it hurts understanding:** A first-time user has no path from "I do not know these words" to the answer.
- **Fix:** A collapsible "How to read this page" (3 lines and one worked example from the live data, remembered), first-visit coach marks on Compare (1 answer the questions, 2 read the pick, 3 open any number), a nav "?" glossary popover with a tiny picture per term (slope p95 as a histogram tail, baseline as a ruler, footprint as a circle on a map), a status dot with "Live" instead of the kernels sentence (detail in a tooltip), and a "Share / Export" button (copy link, matrix as CSV, answer card as PNG).

### CP-7 (MEDIUM) The Trade-offs card is a prose wall in a different vocabulary from the score

- **Where:** Compare > "Trade-offs, measure by measure".
- **What is wrong:** One 15 px paragraph of generated sentences ("No single site is best on every directed metric. Peak near Shackleton leads on slope, sunlight and darkness and Earth visibility; trade-off: worst on roughness. ...") followed by a bulleted "standings" list ("Best or tied on 7 of 9 directed metrics; worst on roughness."). With nine sites the verdict becomes five-plus sentences with "leads on no metric but is not dominated" and "is dominated by ..."; the sub-note says "Built only from per-measure leads, trails and Pareto dominance. No weights are involved." It is a second, unweighted logic beside the weighted recommendation, with no picture linking the two (the recommended Peak is not the "leader" on longest sunlit period).
- **Evidence:** `data/compare-demo-trio.json` `summary.verdict`; `data/compare-all-0.json` `summary.verdict` and `summary.sites[].dominance`; `src/features/compare/compare.tsx:432-451`; `crops/tradeoffs.png`, `crops/live/d9-verdict.png`.
- **Why it hurts understanding:** Non-experts cannot extract "what do I lose by taking the winner?"; experts must reconcile two verdicts by hand.
- **Fix (draw this):** A "who wins what" grid: rows are the nine directed measures grouped by need; each row carries the leader's name chip; a column per site with a "7 of 9" bar. Replace "dominated by" with "X is beaten by Y on every measure we can compare" and keep "Pareto" only in the method disclosure. Add a head-to-head butterfly (winner vs runner-up): per-measure score difference as bars to the left and right of a centre line, so "What it gives up" is a picture (needs per-measure scores, see Missing detail).

### CP-8 (MEDIUM) The site picker is 27 alphabetical chips with no map, region or Artemis context

- **Where:** Compare > "Sites to compare".
- **What is wrong:** 27 text chips in a wrapping list, 980 px tall on a phone; selected sites have a check but no letter or colour identity that carries into the results; the cap is 10 and chips silently dim at the limit; the "demo" tag misleads (XC-5); two chips ("Leibnitz beta plateau" and "Leibnitz beta plateau, extended boundaries") share identical coordinates (-85.4266 deg, 31.743 deg) with no explanation; Overview's sidebar shows the Artemis III region and Compare does not, so the same site list has two different faces.
- **Evidence:** `before/compare-desktop-fold.png`, `crops/live` captures; `src/features/compare/compare.tsx:66-108`; `data/sites.json` (14 of 27 sites carry `artemis_iii_2022_region`, a region name such as "Connecting Ridge", "de Gerlache Rim (1 or 2)", "Leibnitz Beta Plateau"; all 27 are `origin: catalog`, "PGDA product 78").
- **Why it hurts understanding:** A user cannot choose sites by location or mission relevance, only by name.
- **Fix (draw this):** Group chips by `artemis_iii_2022_region` ("Artemis III candidate regions" first, then "Other catalogue sites"); add a 200 px polar mini-map with all 27 dots (selected ringed with a letter A-J that is reused in the ledger, matrix and trade-offs); search box; "Select region"; a note on the duplicate-coordinate pair; and a visible "10 of 10: remove one to add another".

### XC-7 (LOW) Navigation and phone chrome

- **Where:** Top bar, all pages at 1100 px and below.
- **What is wrong:** Below 1100 px the topbar is `position: static`, so the nav scrolls away on pages that are 1,558 to 4,877 px tall (390 px: / 2,996, /illumination 2,729, /terrain 1,939, /compare 4,877, /data 1,558). The active tab is an outlined pill on desktop and an underline on phone. The health string "API ready . SPICE kernels and DEM verified" holds the prime top-right slot on desktop. Desktop and phone nav labels differ ("Illumination & Earth" vs "Illumination"). Compare and Data drop the 288 px sidebar the other three pages have, so the site context changes tab to tab. At 768 px the topbar is a single row but still static, and the single-column page puts the answer at about 930 px (`crops/live/tablet-768.png`), which is the layout to aim for on phone.
- **Evidence:** `tools/cd_live11.js` (`topbarPos static`, `topbarH 79`), `before/compare-mobile-fold.png`, `crops/live/tablet-768.png`, `src/app/shell.tsx`, `src/app/globals.css:422-440` (media queries).
- **Why it hurts understanding:** The nav is the user's map; losing it on long pages costs orientation and taps.
- **Fix:** A sticky 48 px topbar at every width, one active style (underline plus `aria-current`), "Live" status dot with detail in a popover, Help and Share actions, and one label set at all widths.

---

## 4. Missing detail (what to add, and the data that could drive it)

| What | Why useful | Data available |
|---|---|---|
| Per-need contribution to the score and the winner's margin | Shows why the pick wins and by how much | `recommendation.ranking[].need_scores`, `needs[].weight`, `margin`, `runner_up_site_id`, thresholds in `method` |
| Fixed reference scales per measure | Lets a strip show "how good in absolute terms" | `recommendation.scales[8]` (worst, best, unit, rationale) |
| Which priority change flips the pick, and to which site | Turns one sentence into a sensitivity grid | `robustness {tested, held, flips[{change, site_id, name}]}`; held changes are derived as tested minus flips (a full per-cell list would be a small API addition) |
| Lower-bound and censored flags with reasons | Correct bars and no false "best" | `cell.limitations` ("Longest run touches the window edge: a lower bound."), `cell.reason` |
| One-sentence meaning and direction for each measure | Replaces hover-only titles | `columns[].description`, `columns[].better_rationale` |
| Leads, trails and dominance per site | Drives the "who wins what" grid | `summary.leaders`, `summary.sites[].leads/trails/dominated_by/dominance` |
| Window facts in words | A year, 90 days and 30 days stop being ambiguous | `start_utc`, `end_utc`, `step_s`, `sample_count`, `footprint_radius_m` (not shown on Compare) |
| Region and context per site | Grouping, mini-map, Artemis tag | `sites[].catalog.artemis_iii_2022_region`, `pgda_site_id`, `reference`, latitude, longitude |
| Dataset kind, size, presence, date, hash state | Coverage and verification pictures | `datasets[].evidence_kind`, `required_by`, `local.files_present/files_expected/bytes_on_disk/acquired_at_utc`, `files[].size_bytes/sha256` (PGDA: null) |
| Which dataset feeds which page or number | "What each file feeds" flow | Needs a small authored static mapping (coarse hint in `required_by`) |
| Per-measure scores (not just per-need) | Head-to-head butterfly and strip dots on the score scale | Derivable client-side from `scales[]` (linear clamp) but better returned by the API to avoid divergence: needs new data |
| Monthly sunlit/Earth-visible timeline per compared site | Sparkline strips per site inside the matrix | Exists per site in the timeline endpoints (`timeline-shackleton-year.json` shape); the compare endpoint does not carry it: needs new data |
| Measurement uncertainty (DEM vertical error, slope baseline sensitivity) | Honest error bars | Not in the API: needs new data; do not invent |
| 5 m/px PGDA site tiles | A genuinely sharper site view | Referenced as `catalog.tile_url` for all 27 sites, not wired: needs new wiring |
| Assumptions as a schematic | Observer eye 2 m, footprint radius 50 m | `assumptions[]` text, `footprint_radius_m` (available) |
| Cross-site distance and bearing | "How far apart are the candidates?" | Derivable from latitude and longitude |

---

## 5. 2D ideas (concrete, drawable)

1. **Score ledger** (CP-1): stacked bars per site on a fixed 0-100 axis, segments Sun / Earth / Ground (weight x need score) with "room left" ghosts, rank order, winner outlined, runner-up bracket "+13.2 points" (real: 71.3 vs 58.2 vs 50.4 from the trio). Letter and hatch on every segment.
2. **Lead gauge**: a 0-10 point ruler with ticks at 2 and 5 and a marker at the margin (13.2 for the trio, 4.6 for the "moderate" case in `compare-all-2.json`), text beside it ("Clear lead").
3. **Sensitivity grid**: 3 x 2 cells (Sun / Earth / Ground x one step less / one step more); check where the pick holds, new leader's letter in orange where it flips, from `robustness`. Real example: `compare-all-2.json` flips 2 of 6.
4. **Rank-strip matrix** (CP-2): strips on the score's fixed reference scales, one lettered dot per site, number beside the dot, best ringed, "lower is better" arrow in the row header, "Zoom to these sites" switch, rows grouped by need with a weight bar, context and data-quality collapsed, columns in rank order, recommended column framed.
5. **Honest marks** (CP-3): neutral triangles for best / lowest; open-ended orange bars with the lower-bound icon for "≥"; "Not separable" when both leaders are censored; "Never in view" pill; red reserved for limit breaches.
6. **Mission panel with live effect** (CP-5): weight bar beside each three-way control (50 / 25 / 25 for Sun = Critical), "Start from an example" chips (labelled assumed), limit number lines with a tick per site and a live "Excludes 2 of 3 sites", window labels with dates.
7. **Limit lines and closest-miss diagram** (CP-6): the same strips with the user's limit as a red vertical line; excluded sites hatched; "No site qualifies" shows gap to the nearest.
8. **Head-to-head butterfly**: winner vs runner-up, per-measure score difference left and right of a centre line, titled "What it gives up".
9. **Phone answer-first layout** (CP-4): summary row for the mission, answer card, sticky result bar, site bottom sheet, swipeable site cards.
10. **Trust ladder** (XC-1): collapsible strip of the six kinds in trust order with counts for this page; distinct outlines and glyphs; drawer opens with a provenance breadcrumb (observation -> derived -> calculation) and a three-row assumptions table.
11. **Data page set** (DT-1, DT-2): polar coverage map (75 deg S and 80 deg S rims, 27 site dots, 100 km scale bar), log-scale resolution ladder (about 2.7 km, 240 m, 20 m, 5 m) with to-scale footprints, "What each file feeds" flow with a dashed "never an input" stub for the SVS map, size and hash-verification strip per dataset with three flag states.
12. **Assumptions schematic**: a 50 m radius footprint circle on a slope map and a 2 m observer stick figure beside the "baseline 40 m / 100 m" note.
13. **Brand set** (BR-1): reversed one-colour eye or a horizon-and-Sun-disc-and-Earth mark; 16 / 32 / 180 px icons on dark and light tabs; header lockup; 1200 x 630 share card showing the answer as the ledger.
14. **Glossary and onboarding** (XC-6): "How to read this page" strip with one worked example, nav "?" popover with a tiny picture per term, coach marks on first visit.
15. **Story spine**: a sticky anchor bar (Answer . Why . Trade-offs . Numbers . Assumptions) so the three views of the data (weighted pick, unweighted trade-offs, raw numbers) read as one story.
16. **Share and export**: copy link (already works via the URL), matrix as CSV, answer card as PNG with the evidence strip, per-route titles and share image.

---

## 6. 3D ideas, and where 3D does not help

1. **Sites on the pole (Compare context view).** A compact 3D relief of the south pole built from the relief data already on hand (`data/ldem-wide-480m.json` + `.i16`: a 480 m grid resampled from the 240 m LOLA DEM, SHA-256 pinned in its manifest) with each compared site as a lettered flag (same letters as the ledger); hovering a chip, a ledger row or a matrix column highlights its flag and orbits gently to it. Optional "score columns": a thin column at each flag whose height is proportional to the mission-fit score, with a scale post marked "100 points" and the value printed on every label. Caveats: perspective and occlusion make height hard to read, so the 2D ledger stays the primary and the 3D is context ("where are these sites, are they on the same ridge"); label vertical exaggeration "illustrative" with its factor; offer a "2D polar map" toggle.
2. **Stand here (cross-link, not a new scene).** From a matrix row or ledger row, a "View from this site" action opens the existing Terrain or Illumination 3D horizon view with that site and window preselected, so "Earth visible 54.2 %" can be seen as terrain blocking the Earth. Data: existing endpoints.
3. **Resolution dive (Data page).** A small globe with the SVS colour map on it and the 75 deg S and 80 deg S coverage edges drawn as rings; selecting a dataset card highlights its footprint; a "dive" animation moves the camera from the global 2.7 km map to a 240 m patch and then a 20 m patch of the same site (rendered side by side as terrain meshes), so "20 m per pixel" is felt, not read. Label that the colour map is a picture only; use real DEM tiles the app already reads. The 2D polar map stays primary (accessible, printable).
4. **Same-scale terrain tiles for the two finalists.** Two small 3D terrain tiles (winner and runner-up) at one scale and one light direction, with the 50 m footprint circle and the slope p95 cells shaded, beside the head-to-head butterfly; reuses the Terrain page renderer.

**Where 3D does not help in this slice:** the measures matrix and strips, the score ledger, lead gauge and sensitivity grid, the evidence trust ladder and drawer, the Data flow and verification strip, mission questions and limit number lines, brand marks, share cards and exports, and every phone layout (small screens, GPU cost, reading precision). Quantitative comparison belongs in 2D; 3D only adds place and scale.

---

## 7. Guardrails for the redesign

- Colour is data; each hue has one meaning (Sun gold, Earth blue, terrain brown, ok green, critical red, caution orange, model purple). Chrome stays neutral grey. Using Sun gold / Earth blue / terrain brown as the three need codes is consistent with their meanings but is an owner decision.
- Red means "over a limit" only; orange means "not measured: assumed, placeholder, lower bound"; green means "inside a limit". Never use red or green for "best or worst of N".
- Every hue also needs text, a glyph or a pattern. Evidence kinds stay distinguishable by text and outline style (ASSUMED dashed, PLACEHOLDER filled). Check every mock for protan / deutan / tritan.
- Operable things need a 3:1 boundary and 44 px targets on coarse pointers; focus and selected states must differ.
- No invented numbers. All mock numbers come from `data/*.json`; anything illustrative (vertical exaggeration, preset examples, a made-up site) carries an "ILLUSTRATIVE" or "example, assumed" label.
- Keep fixed-scale scoring: the ledger axis is always 0-100 and never rescaled to the best site; the "Zoom to these sites" strip switch is for differences, labelled as zoomed.
- Keep the honesty features: ASSUMED stays attached to the score; lower bounds stay orange; N/C stays plain text; "No pick" and "Only option" remain explicit states.
- Pictures supplement numbers; they do not replace them. Keep an exact numeric table behind a toggle and keep the evidence drawer one tap from every number.
- Avoid radar charts, pie charts and dials for the ledger; stacked bars and strip plots read more accurately. Avoid 3D for quantitative comparison.

---

## 8. Suggested order of drawing

1. Compare answer block: ledger + lead gauge + sensitivity grid, using `data/compare-demo-trio.json` (clear lead) and `data/compare-all-2.json` (moderate lead, flips 2 of 6).
2. Rank-strip matrix (desktop) and site cards (phone), using `data/compare-all-0.json` for the lower-bound and "never in view" cases.
3. Mission panel: live weight bars, example chips, limit lines (`?max_dark=7` example: Connecting ridge 19.7 d, Malapert massif 27.5 d, Peak near Shackleton 5.7 d).
4. Trust ladder, provenance breadcrumb and the new drawer.
5. Data page: coverage map, resolution ladder, "what each file feeds", verification strip (`data/datasets.json`, `data/sites.json`).
6. Brand set and share card.
7. Phone chrome: sticky topbar, sticky result bar, bottom sheet.

---

## 9. Evidence appendix

### A. Desktop measurements (live, 1440x900; compare endpoint stubbed with real saved responses)

| Item | Value |
|---|---|
| Recommendation card top / height | y = 657 / 504 px (`before/boxes.json`) |
| Type sizes | h1 18 px; body 13 px; hints and method 12 px muted; headline 15 px (max-width 62 rem); rec name 22 px |
| Line length | Recommendation headline capped at 62 rem (992 px); Trade-offs sentence about 180 chars per line; method paragraphs about 200-205 chars per line |
| Focusables | 91 on Compare; 51 before the recommendation (nav 5, window 3, segmented 12, limit inputs 4, chips 27); 39 matrix number buttons |
| Control sizes | Segmented and chips 28 px (44 px on coarse pointers); `.ev` chip and `.inspect` number 24 px (not enlarged) |
| Matrix width | 3 sites fit; 9 sites `scrollWidth` 1531 vs 1406; 10 sites worse |
| Headings | H1 Compare sites; H2 What does this mission need?; H3 Hard limits; H2 Sites to compare; H3 Why; H3 What it gives up; H3 All compared sites; H2 Measures; H3 Assumptions (no heading for Recommended site or Trade-offs) |
| Landmarks | `header`, `nav[aria-label=Pages]`, `main`; only live region is the health status |
| Console | No errors on any page |

### B. Phone measurements (390x844, `isMobile`, `hasTouch`; `tools/cd_live11.js`)

| Item | Value |
|---|---|
| Document height | 4,877 px (Compare); / 2,996; /illumination 2,729; /terrain 1,939; /data 1,558 |
| Topbar | `position: static`, 79 px (brand and health row, then nav row) |
| Card top / height | mission 256 / 754; picker 1,022 / 1,076 (chips 980 px, 27 chips on 19 rows, 44 px each); recommendation 2,110 / 1,095; trade-offs 3,217 / 514; measures 3,743 / 879; assumptions 4,634 / 211 |
| Matrix | scroll width 631 vs 364 px client; about 1.4 site columns visible; the whole card scrolls horizontally; legend clipped |
| Ranking table | third need column clipped ("Lan safe 33 %") |
| 320 px | No horizontal page overflow on any page |

### C. Evidence-tag census (live DOM and saved API data)

| Page | Chips | Clickable numbers | Kinds |
|---|---|---|---|
| Overview | 12 | 24 | DERIVED 4, CALC 6, ASSUMED 1, MODEL 1 |
| Illumination | 8 | 20 | DERIVED 1, CALC 5, MODEL 2 |
| Terrain | 4 | 9 | n/a |
| Compare | 1 (ASSUMED only) | 39 | Measures heading carries none |
| Data | 0 | 0 | `evidence_kind` is in the API but not drawn |

Across all saved real responses: calculation 108, model 21, assumption 2, derived_product 2. OBSERVATION, PLACEHOLDER and N/C never appear.

### D. Contrast and colour-blind tables (computed)

| Pair | Ratio |
|---|---|
| `--fg` on panel | 15.91:1 |
| `--muted` on panel | 6.51:1 (5.57 on best tint, 5.93 on worst tint) |
| Sun / Earth / Horizon / OK / Critical / Caution / Model on panel | 13.33 / 9.96 / 6.06 / 9.96 / 6.30 / 9.15 / 8.92 |
| `--control-line` on panel | 3.88:1 |
| `--line` / `--line-strong` on panel (decorative) | 1.22 / 1.52 |
| Best tint vs panel / worst tint vs panel | 1.17 / 1.10 |
| Best glyph on best tint / worst glyph on worst tint | 8.53 / 5.74 |
| CALC ink vs DERIVED ink | 1.81:1 |
| Disabled chip text (50 % opacity) | 2.47:1 |
| Fit-bar track vs panel; fill vs panel; recommended fill vs other fill | 1.52; 11.75; 1.52 |
| Logo navy `#3d4a67` on bg / panel / near-white tile | 2.28 / 2.17 / 8.23 |
| Logo gold `#ffb000` on white / on panel | 1.83 / 10.49 |

CIEDE2000 under protan / deutan / tritan simulation (Machado 2009, severity 1.0):

| Pair | Protan | Deutan | Tritan |
|---|---|---|---|
| Earth vs Model | 5.8 | 1.5 | 23.7 |
| Terrain vs Critical | 3.6 | 6.4 | 15.0 |
| Sun vs Caution | 11.8 | 7.9 | 14.5 |
| Critical vs Caution | 15.5 | 10.0 | 9.8 |
| Terrain vs OK | 16.3 | 12.8 | 50 |
| OK vs Critical | 19.8 | 14.8 | 69.2 |
| OK vs Caution | 13.6 | 18.2 | 61 |
| Sun vs OK | 14.2 | 21.1 | 46.7 |
| Earth vs OK (tritan only) | | | 6.7 |

### E. Live-state tests (read-only)

- Stale-while-computing: after clicking "Critical" on the first question with the compare endpoint delayed 9 s, `.recommendation` opacity 1, no `aria-busy`, URL became `?power=high`, "Computing..." text only in `.controls` (`crops/live/stale-while-computing.png`, `tools/cd_live10.js`).
- `?max_dark=7`: "Only option" chip; "Excluded: longest darkness 19.7 d is over the 7 d limit" only in the ranking table; trade-offs and matrix unchanged (`crops/live/d-excl-7.png`).
- `?max_dark=3`: "No site qualifies", "No pick", "Closest is Peak near Shackleton" (`crops/live/d-excl-3.png`).
- `?sites=`: "Choose at least one site." (`crops/live/d-empty.png`).
- Head: one `<title>` for all five routes; `<html lang="en">`; only `<link rel="icon" href="/icon.svg">`; no apple-touch-icon, manifest, `theme-color` or `og:` tags.

### F. Dataset and site facts (`data/datasets.json`, `data/sites.json`)

| Dataset | Kind | Category | Required by | Status | Files | Bytes |
|---|---|---|---|---|---|---|
| lola-ldem-75s-240m | derived_product | terrain | terrain, illumination, visibility | acquired | 2 / 2 | 29,067,678 |
| naif-generic-kernels-lunar | model | ephemeris | geometry, illumination, visibility | acquired | 5 / 5 | 45,745,465 |
| nasa-svs-cgi-moon-kit | derived_product | visualization | visualization | acquired | 1 / 1 | 13,095,388 |
| pgda-lola-20mpp-80s | derived_product | terrain | terrain | remote_window | 0 / 1 | 0 stored (2,696,082,051 remote; no SHA-256) |

27 sites, all `origin: catalog` (PGDA product 78), latitudes from -89.77 deg to -83.90 deg; 14 carry an Artemis III 2022 region name; 3 are the "demo" trio (Connecting ridge, Malapert massif, Peak near Shackleton; each an Artemis III region); "Leibnitz beta plateau" and "Leibnitz beta plateau, extended boundaries" share coordinates (-85.4266, 31.743).

Real score numbers for mockups (trio, default mission, weights 1/3 each): Peak near Shackleton 71.3 (Sun 0.836, Earth 0.612, Ground 0.692); Connecting ridge 58.2 (0.555, 0.553, 0.638); Malapert massif 50.4 (0.285, 0.520, 0.705). Margin 13.2 points (clear from 5, moderate from 2). Fixed scales: slope 20 to 0 deg; roughness 1.0 to 0 m; darkness and outage 29.53 d (2,551,442.9 s) to 0; fractions 0 to 1. Window 2027-01-01 to 2028-01-01, hourly, 8,761 samples, footprint radius 50 m.

Other real data on hand for mockups (all in `data/`): `ldem-wide-480m.json` + `.i16` (480 m relief grid for polar maps and 3D context), `scene-384.json`, `terrain-{connecting-ridge,malapert,shackleton}.json` (per-site terrain and horizon), `timeline-{connecting-ridge,malapert,shackleton}-{30d,90d,year}.json` and `sun-{30d,90d,year}.json` (per-site and global illumination series), `tex/moon-color.jpg` (4096 x 2048 SVS colour map), `health.json`.

### G. Branch and brand note

The deployed site is built from `claude/gifted-allen-smvncn` (commit "Use LUNARSEYE as the public name" and later UI redesign commits). The working checkout `/home/user/LUNARSEYE` is on `claude/great-archimedes-rqdc42` (also `main`), which adds commit `f7498df` "Rebrand LUNARIS to LUNAREYES and add new logo": it renames the product to LUNAREYES, adds `apps/web/public/logo.png`, `apps/web/src/app/icon.png`, `apps/web/src/app/apple-icon.png`, removes `icon.svg`, and draws the logo in the topbar on a near-white `--fg-hot` tile (`.brand img` in `globals.css`). None of that is on the live site. All screenshots and DOM measurements in this report are of the live (deployed) build; brand findings about the eye logo come from the files and from simulated renders (`crops/logo-sheet.png`, `crops/favicon-sheet.png`).

### H. Files inspected

Screens: `before/compare-*`, `before/data-*`, `before/overview-mobile-fold.png`, `before/terrain-mobile-fold.png`, `before/illumination-mobile-fold.png`, `before/overview-desktop-fold.png`, mobile full-page slices. My captures: `crops/*.png`, `crops/live/*.png`. Source: `src/features/compare/compare.tsx`, `mission.ts`, `src/features/data/datasets.tsx`, `src/shared/ui/evidence.tsx`, `icons.tsx`, `src/app/shell.tsx`, `layout.tsx`, `tokens.css`, `globals.css`, `src/shared/brand.ts`, `src/features/timeline/summary.tsx`, `illumination.tsx`. Data: `data/compare-demo-trio.json`, `compare-all-{0,1,2}.json`, `datasets.json`, `sites.json`. Related audits: `findings/audit-overview.md` (OV-11 onboarding, OV-12 time controls, OV-16 drawer, OV-17 legibility) and `findings/audit-illumination-and-terrain.md` (IL-11 jargon) overlap items XC-5, XC-6 and XC-1; they are cross-referenced, not repeated.
