# LUNARSEYE - Lens: EASE OF USE (issue prefix EAS)

Live site https://lunarseye.onrender.com, 2026-12-13. Panel specialist: ease of use. Scratch + evidence: `/tmp/claude-0/s/394161030896/scratchpad/lens/ease/` (scripts `s01`..`s09`, `json/`, `shots/`, `spec/`). Overlaps with the page audits are cited by ID (OV-, IL-, TR-, CP-, XC-); this report adds measured, task-based evidence.

## Verdict (5 lines)
1. **Ease score 5.5 / 10.** Foundations are better than most science tools (perfect focus ring at 15.9:1, no keyboard trap, no overflow at 320 px / 200 % zoom, URL carries site + window, Compare answers in 2 clicks) but the product answers "how long / when / which is sunniest" only by making the visitor do arithmetic or 27 clicks.
2. **Of 10 desktop tasks: 2 clean passes (T6 for a named demo pair, T8 by mouse), 1 mostly (T4: Compare does not follow), 7 partial (T1, T2, T3, T5, T7, T9, T10), 0 fail** (verifier: T7 was first scored "fail"; copy-paste of a table works, see Corrections). Phone: 0 of 5 tasks pass cleanly (results sit 922-1,107 px below the fold, finger error on the timeline is +-22 days).
3. **Worst problems:** the globe swallows the mouse wheel (desktop) and one-finger swipes (phone); keyboard users cannot scroll with Space/PageDown and Tab through 33 stops before the content; API failures end in a permanent "Computing the timeline..." with no retry; the Compare site picker silently snaps back to the demo trio when you uncheck the last site.
4. **The questions the product exists for are not answered in words:** the longest dark spell (19.7 d) has no date anywhere (15 Apr 05:00 - 4 May 21:00 UTC must be derived from a list of lit windows); no list, sort or search shows which site is sunniest (Peak near Shackleton 88.3 %; "Shackleton rim" is 11.4 %).
5. **Single biggest lever:** turn the 27-row site list into a ranked, sortable list with sunlit % and Earth % beside each name, plus a "Dark spells" and "Earth outages" table next to the windows tables - that alone converts T2, T3 and T5 from partial to a pass and gives the first viewport a reason to exist.

## Task walkthroughs (desktop 1440x900 / phone 390x844 touch; Playwright, Chromium)

Times: "sys" = measured response of the live app under a shared 4-core VM with software GL and the free-tier API (noisy; see Caveats). "KLM" = keystroke-level model estimate (click = 1.3 s, key = 0.28 s; Card/Moran/Newell) for a practised user, not a measurement. Nobody outside the script used the app: hesitation points are inferred from structure and from what the script actually had to do, and are marked as such.

| # | Task | Steps (first-time visitor) | Time | Success | Where a visitor hesitates or mis-clicks (and why) | Decisive screenshot |
|---|---|---|---|---|---|---|
| T1 | What is this and what does it show? (30 s) | 0 clicks; read | page ready 10.0-10.6 s sys (first paint 0.8-2.3 s); answer sentence ~5 s, intro (80 words) ~20 s, whole first viewport (521 words) ~131 s at 238 wpm (Brysbaert 2019, not re-fetched) | **partial** - "what is it": yes, from one 13 px bold sentence; "what does it show": no, the picture is an unlabelled grey globe with 27 identical dots | Eye goes to the biggest, brightest object (globe 752x549 px); 54 controls and 521 words in view; largest type is 15 px, 98.0 % of characters are < 14 px; the `CALC / DERIVED / ASSUMED` chips inside the sentence look clickable but are inert (OV-11). Expert: 0 s | `/tmp/claude-0/s/394161030896/scratchpad/lens/ease/shots/T1-first-viewport.png` |
| T2 | Find the sunniest candidate site | Route A: click each of 27 sites, read "Time with direct sunlight". Route B: Compare, 3 batches of <= 10 sites (**at least 41 clicks**: 24 checks + 17 unchecks forced by the 10-site cap; the first draft said 36, an extrapolation that left out the unchecks) | A: 5.6-7.8 s sys per site (4 measured: 7.8, 6.4, 7.1, 5.6) = ~3.0-3.2 min; B: 2.2 s sys per batch, KLM ~53 s (= 41 clicks x 1.3 s) | **partial** (doable, slow). Truth: Peak near Shackleton 88.3 %, de Gerlache-Kocher massif 82.9 %, Connecting ridge 73.5 % | List shows no numbers, no sort, no search; Compare caps at 10 sites; "Shackleton rim" (11.4 %) is a name trap; the second-sunniest site sorts last (lower-case "d"; verified: the list is the 3 demo sites, then A-Z, "de Gerlache-Kocher massif" is row 27); the "demo" badge and the default selection (Connecting ridge, only 3rd sunniest) anchor the visitor on three sites. Note (verifier): the demo trio contains the winner (Peak near Shackleton, 88.3 %) and the default Compare recommends it, so a visitor who stays on the demo rows sees the right site but cannot know it is the sunniest of 27. Expert: ~53 s | `.../shots/T2-compare-10.png`, `T2-last-site-overview.png` |
| T3 | Longest dark spell at Connecting ridge, and when | "How long": 0 clicks (row in first viewport, y=329). "When": nav Illumination, scroll 519 px, read 13 windows, subtract | 2 s for the length; 4.4 s sys page load + ~25-40 s reading (est.) for the date | **partial** - 19.7 d is visible at once; the date is not stated on any page (derived: 15 Apr 05:00 - 4 May 21:00 UTC; matches the brief) | Clicking the number "19.7 d" (the natural move) opens a methodology drawer with no date (5,235 characters on the phone sheet); the windows table lists **lit** spells (the biggest numbers, 30.5 d and 154.5 d, are lit); four dark spells are within 0.7 d (19.7, 19.6, 19.2, 19.0 d) so a quick read picks the wrong one. Expert ~25 s | `.../shots/T3-illumination-windows.png`, `T3-evidence-drawer.png` |
| T4 | Select a different site; do the pages follow? | 1 click (Haworth), then nav to each page | 5.7 s sys to update; nav 4.7 / 5.2 / 2.9 s sys | **yes** on Overview, Illumination, Terrain (`?site=` carried, H1 names the site); **no** on Compare (demo trio stays checked, H1 "Compare sites"); Data is global | Compare and Data drop the sidebar, so the "current site" context vanishes tab to tab (XC-7) | `.../shots/T4-terrain-follows.png`, `T4-compare-does-not-follow.png` |
| T5 | When is Earth NOT visible from a site | nav Illumination, scroll to "Earth-visible windows" (14 rows), derive 13 gaps | nav 4.3 s sys + ~30 s reading (est.) | **partial** - longest outage 12.7 d is in the summary; its dates (24 Jan 10:00 - 6 Feb 02:00) are not shown; next three gaps 12.5 / 12.4 / 12.3 d (verifier: first draft said 12.5 / 12.3 / 12.3) | Same complement-of-a-list problem as T3; the lane picture shows the blue pulses and gaps but has no labels or hover | `.../shots/T5-earth-windows.png`, `T5-overview-lanes.png` |
| T6 | Compare two named sites, decide which is better for a lander | CTA "Compare the demo trio" (1 click, 2.7 s sys) -> answer at y=657 of 900. Pair A (Peak near Shackleton vs Malapert massif): +1 uncheck = 2 clicks, 1.2 s sys. Arbitrary pair (Haworth vs Shoemaker): see right | arbitrary pair: 5 clicks, 3.7 s sys, KLM ~9 s | **yes** for pair A ("71.3/100 against 50.4/100, a clear lead"); **partial** for an arbitrary pair | Natural order fails: uncheck the three demo sites first and the third uncheck silently re-checks all three ("3 of 10 max"), so 5 sites are ranked, not 2 (my first script waited 242 s for a headline that could never appear). Working order: check the 2, then uncheck the 3. Jargon in the answer: Pareto, dominance, need, weights (CP-1) | `.../shots/T6-pairA-recommendation.png`, `T6-snapback-after-third-uncheck.png`, `T6-working-order-pair.png` |
| T7 | Get the raw numbers / export | look for Export/Download/Copy: none; drag-select a table + Ctrl+C | ~20 s + manual clean-up | **partial** (first draft: fail) | Drag + Ctrl+C gives tab-separated rows with newlines (verified: 10 tabs, 4 newlines for the Sunlight table; the first draft's "one flattened line, no tabs" was the test script collapsing whitespace before logging), so it pastes into a spreadsheet, but with clean-up: the header cell is `SunlightCALC` (evidence chip text glued on) and cells carry units and prefixes (`68.5 %`, `19.7 d`, `≥ 154.5 d`); no Copy/CSV/JSON control; lanes are `user-select:none`; the API exists (`/api/v1/sites` 200) but is not linked anywhere (`/docs` and `/openapi` 404) | `.../shots/T7-data-page.png` |
| T8 | Move the time cursor to 15 April 2027 | mouse: click the lane at the Apr tick (1 click) + at most 1 ArrowRight. Keyboard: Home then 104 x PageUp | mouse 0.8 s sys; keyboard 104 presses = KLM 29 s (79 s measured, 761 ms per press under software GL) | **yes** (mouse: 9.7 h per px, landed 14 Apr 23:59, readout "At 15 Apr 00:00"); **partial** (keyboard); no date field | Cursor text (23:59) and readout (00:00) disagree by a minute (OV-12); no "go to date"; keys step only 1 h or 1 d | `.../shots/T8-cursor-apr15.png`, `kb-slider-apr15.png` |
| T9 | Share a link to exactly this view | copy the address bar | 2 s | **partial** - URL keeps site, window, page (and Compare sites + answers); **loses** the time cursor (set 15 Feb, recipient sees 1 Jan) and any open evidence | No Share / Copy link control anywhere; a bad `?site=` gives a good "Site not found" page with a one-click "Show Connecting ridge" (strength) | `.../shots/T9-recipient.png`, `T9-bogus-site.png` |
| T10 | Back / Forward after changing site, cursor and page | change site, move cursor, nav Illumination, nav Terrain, Back x2, Forward | - | **partial** - page changes push history and Back/Forward restore page + site (cursor kept within the session); **site and window changes use `router.replace`**: after 2 site selections history length stayed 2 and Back left the app (blank page in the test) | A visitor who clicks through 4 sites and presses Back expects the previous site, not the exit (`shared/state/url.ts:41`) | `.../shots/T10-after-forward.png` |

Phone (390x844, `isMobile`, touch, DPR 2):

| # | Task | Steps | Time (sys) | Success | Friction | Screenshot |
|---|---|---|---|---|---|---|
| T1 | What is this? | 0 taps; read | ready 15.1 s; LCP 0.58 s unthrottled | **partial** | Intro text fully on screen (y 248-323, 13 controls) - good; but the globe starts at y=501 so "what it shows" is below 60 % of the screen; the catalogue arriving at 3.25 s pushes everything 97 px down (CLS 0.127) | `.../shots/phone-T1-first-screen.png` |
| T2 | Sunniest site | open picker (1 tap), tap a site (1 tap) | select 6.2 s (Haworth); 11.7 s first run | **partial / impractical** for 27 sites | After the tap the page does not move (scrollY 0): the only change is the picker label; the numbers start at y=922 (viewport 844) and "Time with direct sunlight" needs a further ~938 px of scrolling | `.../shots/phone-T4-after-select.png`, `phone-T2-numbers.png` |
| T3 | Longest dark spell | scroll 938 px to the row; tap "19.7 d" | - | **partial** (length yes, date no) | Row is 1,107 px from the top; tapping the number opens a full-screen 390x844 sheet of 5,235 characters whose close button is 32x44 px | `.../shots/phone-T3-drawer.png` |
| T4 | Different site, do pages follow | 6 taps (open, pick, 4 x nav) | select 6.2 s; nav 4.1 / 6.2 / 4.6 / 1.4 s | **partial** (Illumination and Terrain follow; Compare does not) | Top bar is `position:static`: at scrollY 1,200 the nav is at y=-1,200, so every page change starts with a scroll back to the top | `.../shots/phone-T4-illumination.png`, `phone-T4-compare.png` |
| T8 | Cursor to 15 April | tap the lane | tap 0.8 s | **fail** (cannot land reliably) | 366 px track = 23.9 h/px; a 44 px finger = +-22 px = +-21.9 days (landed 24 Mar ... 6 May); a scroll that **starts** on the lanes also sets the cursor (1 Jan -> 19 Oct while the page scrolled 145 px); the "At cursor" readout is at y=869, off the screen that shows the lanes | `.../shots/phone-T8-cursor.png` |

## Measured

| Measurement | Value | How |
|---|---|---|
| Tab stops, Overview | 78 total; 33 before `main`; Play = 62nd; timeline slider = 70th; skip links 0 on all 5 pages | Playwright Tab walk, `json/s02-keyboard.json`, `s01-recon.json` |
| Tab stops to the answer, Compare | 52 presses to reach the recommendation; 91 focusables | `json/s07-extra.json` |
| Focus ring | 2 px solid #e6eaef, offset 2 px; 15.9:1 on panel #0b0f14, 16.7:1 on bg #05070a; 78 of 78 stops visible and outlined; evidence chips and number buttons included | computed style + pixel sampling of 7 control types + DPR 2 crops (`shots/montage-rings.png`, `montage-rings2.png`); one "1.0" in the Tab table is an artefact of the primary button's own fill (pixel-sampled Play = 16.7:1) |
| Keyboard traps | none: 3D canvas `tabindex=-1`, focus leaves the document at stop 79; Esc closes the evidence drawer and returns focus to the number | `json/s02-keyboard.json` |
| Keyboard scroll on fresh desktop load | PageDown, Space, ArrowDown, End: `main.scrollTop` stays 0 (4 of 4 keys); the document is not scrollable (900/900) | `json/s09-scrolling.json` |
| Wheel over the globe (752x549 px, 64 % of the `main` pane height) | `main.scrollTop` 0, globe image changed (zoomed); wheel over summary +400 px, over list +400 px | `json/s09-scrolling.json` |
| Phone swipe-scroll (200 px) | from intro text: page moved 185 px; from globe: 0 px; from centred globe: 0 of 150 px (wrapper `touch-action:none`, globe is 390x420, no side gutter) | CDP `Input.dispatchTouchEvent`, `json/s04b-phone.json` |
| Time cursor | desktop 9.7 h per px; phone 23.9 h per px; keyboard 104 presses to 15 Apr; vertical swipe on lanes: page +145 px and cursor 1 Jan -> 19 Oct; horizontal 100 px drag: 19 Oct -> 29 Jul | `json/s02`, `s03`, `s04b` |
| First-viewport density (desktop) | interactive controls / words / % of chars < 14 px: Overview 54 / 521 / 98.0; Illumination 51 / 399 / 95.4; Terrain 44 / 338 / 95.7; Compare 52 / 455 / 92.1; Data 13 / 888 / 96.1. Phone Overview first screen: 13 controls | `json/s01-recon.json`, `s04.log` |
| Targets, desktop Overview | 79 interactive; 0 < 24 px, 41 < 32 px, 50 < 44 px (smallest 24 px: evidence chips and the 24 number buttons) | bounding boxes, `json/s01-recon.json` |
| Targets, phone | Overview 52: 34 < 44 px (all 24 px tall: 9 evidence chips, 24 number buttons, 1 HUD summary); Illumination 42: 28; Terrain 34: 14; Compare 91: 67 flagged = 27 checkbox inputs inside 44 px labels (false positive) + 39 matrix number buttons 24 px + 1; Data 13: 8. Nav links, site rows, chips, buttons: 44 px | `json/s04b-phone.json` |
| Sticky / fixed | topbar `position:static` (79 px) on all 5 phone pages; document heights 2,996 / 2,729 / 1,939 / 4,877 / 1,558 px; only the evidence dialog is fixed; no horizontal scroll at 390 px; `100dvh` used (no 100vh bug) | `json/s04b-phone.json`, `globals.css:11,47,400,423` |
| Reflow | 0 horizontal overflow at 720 px (200 % zoom of 1440) and at 320 px (WCAG 1.4.10) on all 5 pages; text-only 200 % (root font size): page 1,450 px wide in a 1,440 px window, header status overflows by 10 px on 3 of 3 pages | `json/s06-resilience.json` |
| Reduced motion | 0 `prefers-reduced-motion` rules; with `reduce` set, Play still advances 1 Jan -> 3 Jan 09:11 in 2 s (user-initiated); idle rAF 14 per 3 s | `json/s06-resilience.json` (counts only) |
| Semantics | landmarks: header, nav "Pages", aside, main (+ regions); 68 buttons, 0 unnamed; 1 H1 per page (sr-only on Overview and Terrain; the sidebar H2 precedes it in the DOM); unnamed: globe canvas, 4 lane SVGs (read as 4 x "image"), 2 disc figures (named only by size), 10 tables without caption (Illumination 4, Compare 2, Data 4); `title=` attributes carrying meaning: 10 / 9 / 5 / 46 / 1 (Overview..Data); identical `<title>` on all 5 routes; live regions: only the health badge and the not-found alert | `json/aria-*.yml`, `json/s01-recon.json` |
| Perceived load, Overview desktop (150 ms latency, 1.6 Mbps, cache off, median of 3, spread) | TTFB 170 ms (167-188); first paint = LCP 2.87 s (2.86-2.92); ready (summary + lanes) 12.7 s (12.2-12.9); transfer 1,187 KB inside the capture window: JS 431 KB / 15 files, API 440 KB (sun ephemeris 236 KB + timeline 200 KB), fonts 292 KB / 5 files; **plus the 1,745 KB colour map, which also loads on desktop (verifier: unthrottled total about 2.9 MB, texture = 60 %)**; long tasks median 31 (8.9 s total; software GL, not representative) | `json/s05-throttled.json` |
| Perceived load, other pages (1 run each) | Illumination 702 KB, ready 8.1 s (LCP 6.6 s); Terrain 1,485 KB (scene API 299 KB, 10.6 s), ready 17.9 s; Compare 511 KB, ready 3.5 s, CLS 0; Data 507 KB, ready 3.5 s, CLS 0 | `json/s05-throttled.json` |
| Phone texture | `/textures/moon/moon-color.jpg` 1,745 KB = 60 % of the 2,932 KB phone transfer, 11.3 s at 1.6 Mbps (verifier: the same 1,745 KB file is fetched on desktop too, about 2.9 MB in total; in the throttled desktop runs it finished after the capture window) | `json/s05-throttled.json` |
| What the visitor sees at 1 s / 3 s / 8 s (throttled) | desktop: blank black page / shell + intro + text lines "Loading the site catalogue...", "Loading the globe...", "Pick a site to see its sunlight and Earth visibility." / site list + globe, right panel "Computing Connecting ridge...", lanes "Computing the timeline..."; phone: blank / blank / header, intro, picker, half a globe | `shots/montage-perf-desktop.png`, `montage-perf-phone.png` |
| HTML document | 7.6 KB client shell; the intro is not in the server HTML | `json/s03b-tasks.json` (`htmlBytes`, `ssrHasIntro`) |
| Layout shift | desktop Overview 0.005; **phone Overview 0.127 unthrottled** (0.128 throttled): `main` jumps 139 -> 236 px at 3.25 s when the site catalogue arrives; site switch: page height 1,336 -> 1,037 px (-299) for ~6 s of "Computing..." then 1,362 px, CLS 0.011 | `json/s07-extra.json`, `s05-states-perf.json` |
| Failure states | API down: header "API degraded", sidebar red "The LUNARSEYE API is not reachable." (shown twice), right panel "Pick a site to see its sunlight...", lanes "Computing the timeline..." forever, retry controls 0; timeline 500: red "Request failed (500). (request req-demo-0001)", lanes still "Computing the timeline...", retry 0; empty Earth windows: "0 windows ... None in this period." (fine) | `json/s05-states-perf.json`, `shots/montage-states-a.png`, `state-timeline-500-10s.png` |

## Heuristics (Nielsen, 0-4; 4 = no problem)

| # | Heuristic | Score | One line of evidence |
|---|---|---|---|
| 1 | Visibility of system status | 2 | Health badge and "Computing..." text exist; but errors keep saying "Computing the timeline..." forever, after a phone tap nothing visible changes, the cursor has no date flag. |
| 2 | Match with the real world | 2 | "Longest darkness", "Time with direct sunlight" are plain; "Terrain / Flat", SPICE, LOLA, CALC, Pareto, dominance are not defined where used (OV-5, XC-6). |
| 3 | User control and freedom | 2 | Esc closes the drawer and returns focus (good); Back after a site change exits the app; cursor lost on reload; the globe traps wheel/swipe. |
| 4 | Consistency and standards | 3 | One chip/evidence/pressed language everywhere; but the selected site does not reach Compare, Compare/Data lose the sidebar, nav labels differ by width. |
| 5 | Error prevention | 3 | Compare disables chips at 10 and validates limits; but a scroll that starts on the lanes moves the cursor, and unchecking the last Compare site re-checks the demo trio. |
| 6 | Recognition rather than recall | 2 | 27 sites listed with coordinates only; to compare them the visitor must remember 27 numbers read one at a time; meaning of 46 Compare cells lives in hover `title`. |
| 7 | Flexibility and efficiency | 2 | Slider keys are good; but 104 presses to a date, no search/sort/jump/export, UUID-only deep links; expert shortcuts are almost absent. |
| 8 | Aesthetic and minimalist design | 2 | Restrained palette and honest labels, but 54 controls and 521 words in the first Overview viewport, 98 % of text under 14 px. |
| 9 | Help users recognise, diagnose, recover from errors | 1 | Only the "Site not found" page is good; the 500 and offline states show a raw status or a lie, no retry, no cause, no next step. |
| 10 | Help and documentation | 1 | One 3-step sentence on Overview only; no glossary, legend, help, About or Share; the evidence drawer is a 5,235-character expert document. |
| | **Mean** | **2.0 / 4** | Ease score 5.5 / 10 after weighting the strong keyboard/reflow foundations and the Compare answer (+0.5). |

## Issues (ordered by severity)

### EAS-1 [major] Choosing a site is blind: the 27-row list has no numbers, sort or search (T2, T4)
- **Where:** sidebar `Candidate sites` (Overview, Illumination, Terrain), phone picker; Compare cap `MAX_SITES = 10` (`features/compare/compare.tsx:28`).
- **What:** each row shows name + coordinates only. Finding the sunniest site needs 27 clicks at 5.6-7.8 s each (~3.0-3.2 min), or at least 41 clicks over 3 Compare batches (24 checks + 17 unchecks because of the 10-site cap; KLM ~53 s; first draft said 36). Ground truth from the saved API data: Peak near Shackleton 88.3 %, de Gerlache-Kocher massif 82.9 %, Connecting ridge 73.5 %, de Gerlache rim (Site11) 70.3 %, Malapert massif 46.4 %; "Shackleton rim" is 11.4 %. The second-sunniest site sorts last (lower-case "d").
- **Evidence:** `json/s03-tasks.json` T2 (`listShowsAnyMetric:false`, `hasSortOrSearch:false`, per-site ms), `data/compare-all-*.json`, `shots/T2-compare-10.png`.
- **Why it matters:** the first question of the product cannot be answered by looking; a visitor who stays on the 3 "demo" rows meets the winner (Peak near Shackleton) but cannot know it, and never learns that the second-best site (de Gerlache-Kocher massif, 82.9 %) is the last row.
- **Quick fix:** Add sunlit % and Earth % to every row (data already in 3 compare calls; verified cheap on the wire, about 23 KB gzip each, but 3 server computes), a Sort chip row (Sunlit, Earth, Name) and a type-to-filter box. (Effort M.)

### EAS-2 [major] "When" answers exist only as the complement of a list (T3, T5)
- **Where:** Illumination > "Sunlit windows" (13 rows) and "Earth-visible windows" (14 rows); Overview lanes.
- **What:** no page states when the longest dark spell or Earth outage happened. Derived from the windows: dark 15 Apr 05:00 - 4 May 21:00 UTC (19.7 d), then 14 May 15:00 - 3 Jun 05:00 (19.6 d), 17 Mar 00:00 - 5 Apr 04:00 (19.2 d), 13 Jun 07:00 - 2 Jul 06:00 (19.0 d); Earth out 24 Jan 10:00 - 6 Feb 02:00 (12.7 d), then 12.5, 12.4, 12.3 d (verifier correction; first draft said 12.5, 12.3, 12.3). The summary number "19.7 d" opens a methodology drawer, not the dates; lanes carry no labels or hover.
- **Evidence:** `json/s03b-tasks.json` (`derivedLongestDark`, `derivedGapSample`, `pageShowsLongestDarkDates:false`), `shots/T3-illumination-windows.png`, `T5-earth-windows.png`.
- **Why it matters:** the brief's own questions ("how long, and when") get half an answer; near-equal spells make a wrong read likely. IL-5 notes the missing dark list from the picture side.
- **Quick fix:** Add "Dark spells" and "Earth outages" tables (top 5, longest first) and annotate the longest on the lane: "Longest dark 19.7 d, 15 Apr 05:00 - 4 May 21:00". (Effort S-M.)

### EAS-3 [major] The first viewport asks the visitor to read 521 words and choose among 54 controls (T1)
- **Where:** Overview first screen (desktop and phone).
- **What:** the one sentence that says what the product is ("Which lunar south-pole sites get sunlight, and can see Earth?") is 13 px bold in a block of 80 words; the largest type is 15 px; 98.0 % of characters are < 14 px; two filled primary buttons compete (Compare the demo trio, Play); the hero image has no caption; sample chips in the sentence are inert; no glossary or legend anywhere else (XC-6). On a phone the globe starts at y=501.
- **Evidence:** `json/s01-recon.json` (`viewportText`, `interactiveInViewport`), `json/s03-tasks.json` T1, `shots/T1-first-viewport.png`, `phone-T1-first-screen.png`; OV-11.
- **Why it matters:** the 30 s budget is met only by a visitor who finds a 13 px sentence; everyone else sees a grey Moon and a wall of numbers.
- **Quick fix:** Make the question an H1 at 28 px / 600, collapse the 3 steps into one "Start here: pick a site" row, and caption the globe "27 candidate sites near the south pole". (Effort S.)

### EAS-4 [major] Loading and error states mislead and offer no way out
- **Where:** Overview summary, lanes, sidebar; all pages with API data.
- **What:** (a) offline: sidebar "The LUNARSEYE API is not reachable." twice, right panel "Pick a site to see its sunlight and Earth visibility." (no site can be picked), lanes "Computing the timeline..." for ever, 0 retry controls; (b) HTTP 500: raw "Request failed (500). (request req-demo-0001)" while the lanes still say "Computing..."; (c) slow API: plain text lines, no skeleton or progress; (d) site switch collapses the page by 299 px for ~6 s.
- **Evidence:** `json/s05-states-perf.json`, `shots/montage-states-a.png`, `state-timeline-500-10s.png`, `state-api-down-9s.png`; OV-19, CP-6.
- **Why it matters:** the free-tier API is the known weak link; when it hiccups the visitor is told two contradictory things and cannot recover without a reload.
- **Quick fix:** One `QueryState` wrapper: skeleton while pending, `role=alert` with plain words and a "Try again" button on error, retry 2x with backoff. See spec. (Effort M.)

### EAS-5 [major] The globe takes over the mouse wheel and one-finger swipes (desktop and phone)
- **Where:** Overview globe (752x549 px on desktop, 390x420 edge-to-edge on phone), Terrain scene.
- **What:** desktop: wheel over the globe left `main.scrollTop` at 0 and zoomed the Moon; the globe is 64 % of the pane height (549 of 856 px), so a visitor scrolling down lands on it. Phone: a 200 px swipe on intro text scrolled 185 px, the same swipe starting on the globe scrolled 0 px (wrapper `touch-action:none`, no gutter), also with the globe centred on screen.
- **Evidence:** `json/s09-scrolling.json`, `json/s04b-phone.json` (`scroll`), `shots/phone-globe-centred.png`; OV-15, TR-7.
- **Why it matters:** the page appears frozen exactly where the eye is. On a phone the globe is 420 of 844 px (50 % of the first screen), so a swipe that starts on it is swallowed; swipes that start on the text above (y < 501) or below it still scroll (185 px measured), so the page is never fully stuck, only half the screen is dead (verifier: the first draft said "no way past the hero", which overstates it).
- **Quick fix:** `enableZoom={false}` unless Ctrl/Cmd is held (plausible; wheel-listener order checked on paper, not live-tested), rotate with two fingers, show "Ctrl + scroll to zoom". **Phone CSS must be `.globe div, .globe canvas { touch-action: pan-y pinch-zoom !important }`**: the draft rule `.globe, .globe canvas { touch-action: pan-y pinch-zoom }` does NOT work (verifier test on the live page: swipe from the globe 0 px with the draft rule, 135 px with the `!important` rule on the descendants), because OrbitControls sets inline `touch-action:none` on the R3F wrapper div between `.globe` and `<canvas>` and the effective value is the intersection along the ancestor chain. (Effort S.)

### EAS-6 [major] Keyboard users cannot scroll with Space/PageDown and have 33 stops before the content, no skip link (best practice; strict SC 2.4.1 is arguably met by the header/nav/aside/main landmarks, ARIA11 - verifier edit)
- **Where:** all pages; worst Compare.
- **What:** on a fresh Overview, PageDown, Space, ArrowDown and End all leave `main.scrollTop` at 0 (the document itself does not scroll; two inner scrollers do). Tab order: 5 nav + 28 sidebar stops before `main`; Play is the 62nd stop, the timeline the 70th; Compare needs 52 Tab presses to reach the recommendation. Skip links: 0 on all 5 pages. (Good news: focus ring and Esc handling are excellent.)
- **Evidence:** `json/s09-scrolling.json`, `json/s02-keyboard.json`, `json/s07-extra.json`; XC-2.
- **Why it matters:** a keyboard visitor cannot read down the page the way every other page works, and must pass the 27-site list each time.
- **Quick fix:** Add `<a class="skip" href="#main">Skip to results</a>` and focus `<main tabindex="-1">` on every client-side route change (not on the first mount: moving focus into `main` on load puts the skip link behind the focus start, so Tab never reaches it). See spec. (Effort S.) Verifier: scripted `main.focus()` with `tabindex=-1` makes PageDown scroll `main` (0 -> 480 px = its maximum), so the mechanism is right; in headless Chromium PageDown/Space/End also did nothing after a mouse click on text (unverified in headed Chrome).

### EAS-7 [major] Compare snaps back to the demo trio when you uncheck the last site (T6)
- **Where:** Compare > "Sites to compare" (`useSelection`, `features/compare/compare.tsx:51-62`; `shared/state/url.ts` drops an empty param).
- **What:** uncheck Connecting ridge, Malapert massif, then Peak near Shackleton: the third click re-checks all three ("3 of 10 max", URL becomes `/compare`), so 5 sites rank after adding Haworth and Shoemaker. Working order: check the 2, uncheck the 3 (5 clicks, 3.7 s). The "Choose at least one site." state is unreachable by clicking.
- **Evidence:** `json/s08-t6.json` (`afterThirdUncheck.checked` = demo trio, `url:""`), `shots/T6-snapback-after-third-uncheck.png`, `json/s03-tasks.json` T6 pairB (5 names checked).
- **Why it matters:** the visitor gets a recommendation for a different set than the one they built, with no warning, on the headline decision task.
- **Quick fix:** Write `sites=none` (not an empty param) when the last site is unchecked, and read `none` as an empty set. (Effort S.)

### EAS-8 [major] The time cursor cannot be placed on a date (T8)
- **Where:** timeline lanes and slider (`features/timeline/timeline-panel.tsx`, `.track { touch-action: pan-y }`).
- **What:** no date field and no jumps; mouse lands within 9.7 h per px; keyboard needs 104 PageUp presses (KLM 29 s) because the only steps are 1 h and 1 day; phone finger error is +-22 days (landed 24 Mar ... 6 May for 15 Apr). Worse, pointer-down sets the cursor, so a vertical scroll that starts on the lanes moves it (1 Jan -> 19 Oct) while the page still scrolls 145 px.
- **Evidence:** `json/s02-keyboard.json` (`toApr15`), `json/s03-tasks.json` T8, `json/s04b-phone.json` (`lanes`), `shots/phone-T8-cursor.png`; OV-12.
- **Why it matters:** "what happens on 15 April" is the natural second question after "when is it dark"; on a phone it cannot be asked.
- **Quick fix:** Add `<input type="date">` bound to the cursor, Shift+PageUp = 30 d, and set the cursor only on tap or after an 8 px horizontal drag. See spec. (Effort M.) Verifier caution: do not bind Alt+Left/Right (Back/Forward in Chrome/Firefox on Windows and Linux; Option+Arrow is word navigation on macOS); not tested here because headless Chromium does not run browser accelerators. Current key steps verified: Arrow 1 h, Shift+Arrow 24 h, PageUp/PageDown 24 h, Alt+Arrow 1 h (no effect).

### EAS-9 [major] On a phone the result of a tap is invisible and the answers are 900-1,100 px down (T2, T3, T4 phone)
- **Where:** Overview < 1,100 px.
- **What:** after tapping a site the page stays at scrollY 0 and only the picker label changes; the summary starts at y=922 (viewport 844); "Time with direct sunlight" needs ~938 px more scroll; "Longest darkness" is at 1,107 px. The at-cursor readout (y=869) is never on the same screen as the lanes.
- **Evidence:** `json/s04b-phone.json` (`T4.afterSelect`, `numbersInFirstScreenAfterSelect:false`), `s04.log`, `shots/phone-T4-after-select.png`; OV-15.
- **Why it matters:** the visitor taps, sees nothing happen, and taps again (each tap costs ~6 s of API time).
- **Quick fix:** After selection, smooth-scroll the summary into view and show a sticky bar "Peak near Shackleton - 88.3 % sunlit". See spec. (Effort S.)

### EAS-10 [major] The view is only half-addressable: cursor not in the URL, Back leaves the app, no Share button (T9, T10)
- **Where:** `shared/state/url.ts:41` (`router.replace`), time controls.
- **What:** site, window and page are in the URL (good), but the cursor is not (15 Feb became 1 Jan for the recipient), site and window changes use `replace`, so Back after two site picks exits the app, and there is no Copy link control.
- **Evidence:** `json/s03-tasks.json` T9 (`parts.cursor:false`, `hasShareButton:false`) and T10 (`siteOnlyBack.leftTheApp:true`).
- **Why it matters:** analysts paste links into reports; the link must reproduce the number they were looking at.
- **Quick fix:** Push history entries for site and window, add `?t=` (debounced replace) for the cursor, add "Copy link" with a polite toast. See spec. (Effort M.)

### EAS-11 [minor - verifier downgrade from major] There is no control to get the numbers out (T7)
- **Where:** all tables; Data page.
- **What:** no Copy, CSV or JSON control; lanes are `user-select:none`; the live API (`/api/v1/sites` 200) is not linked from the UI (`/api/docs`, `/api/openapi.json` 404). Drag-copy of an HTML table DOES work and keeps tabs and newlines (verified: 10 tabs, 4 newlines), with clean-up needed (`SunlightCALC` header glue, units and `≥` inside cells). The first draft's "flattens a table to one line without tabs" was a logging artefact (whitespace collapsed by the test script) and is withdrawn.
- **Evidence:** `json/s03-tasks.json` T7 (`exportControls:[]`, `clipboard`, `apiLinkedFromUi:false`), `shots/T7-data-page.png`.
- **Why it matters:** analysts who need clean values (no units, no chip text), the lane data or a machine-readable file have no obvious path; hand-cleaning pasted cells invites transcription errors.
- **Quick fix:** "Copy table" and "Download CSV" buttons on each card, and an "API" row on the Data page linking the endpoint for the selected site. (Effort S-M.)

### EAS-12 [minor] Perceived performance: blank until JS, 1.7 MB texture, and a 0.127 layout shift on phones
- **Where:** Overview load; phone first screen.
- **What:** 4G-ish: blank at 1 s, first paint 2.87 s (the HTML is a 7.6 KB client shell; 431 KB of JS must run first), 12.7 s until summary and lanes; the phone downloads a 1,745 KB colour map (60 % of 2,932 KB); on phone `main` jumps 139 -> 236 px at 3.25 s (CLS 0.127, "needs improvement" > 0.1). Cold start of the free-tier web service (30-60 s) was not probed (unverified): a client shell would show nothing.
- **Evidence:** `json/s05-throttled.json`, `json/s07-extra.json`, `shots/montage-perf-desktop.png`.
- **Why it matters:** the first 3 s are the first impression; the shift moves the text the visitor started reading.
- **Quick fix:** Server-render the intro, reserve `.sidebar{min-height:155px}` on phones, ship the globe texture as a < 250 KB progressive WebP first. (Effort M.)

### EAS-13 [minor] Phone navigation scrolls away
- **Where:** top bar < 1,100 px.
- **What:** `position:static` on all five pages (1,558-4,877 px tall); at scrollY 1,200 the nav is at y=-1,200.
- **Evidence:** `json/s04b-phone.json` (`T4.navAfterScroll1200`), XC-7.
- **Why it matters:** every page change begins with a long scroll to the top.
- **Quick fix:** `@media (max-width:1100px){ .topbar{position:sticky;top:0;z-index:30} }`. (Effort S.)

### EAS-14 [minor] The numbers themselves are 24 px tall touch targets
- **Where:** every `button.inspect` and `button.ev` (summary tables, matrix, chips).
- **What:** phone Overview: 34 of 52 controls < 44 px, all exactly 24 px tall (WCAG 2.5.8 AA minimum met, AAA 2.5.5 not); Compare: 39 matrix numbers; the evidence drawer close button is 32x44 px. Primary controls (nav, rows, chips, buttons) are 44 px.
- **Evidence:** `json/s04b-phone.json` (`sizes`).
- **Why it matters:** adjacent numbers in two columns are easy to mis-tap and each mis-tap opens a full-screen sheet.
- **Quick fix:** `button.inspect::after, button.ev::after { content:""; position:absolute; inset:-10px -6px }` on coarse pointers. (Effort S.)

### EAS-15 [minor] Screen-reader names, titles and announcements
- **Where:** all pages.
- **What:** the globe canvas, 4 lane SVGs (heard as four "image") and 2 disc figures lack meaningful names; 10 tables have no caption; one identical `<title>` on all 5 routes; no live region announces a finished computation or cursor change (only the health badge); 10-46 `title=` attributes hold meaning that touch and keyboard users never see.
- **Evidence:** `json/aria-overview-desktop.yml`, `aria-compare-desktop.yml`, `json/s01-recon.json`; XC-2.
- **Why it matters:** a screen-reader visitor cannot learn that a chart holds 13 lit windows or that the site switch finished.
- **Quick fix:** Per-route titles, `role="img" aria-label` with the real numbers on canvas and SVGs, a polite status line "Peak near Shackleton: 88.3 % sunlit". See spec. (Effort S-M.)

### EAS-16 [minor] Site selection does not carry to Compare, and Compare/Data lose the sidebar
- **Where:** nav > Compare.
- **What:** with Haworth selected, Compare still shows the demo trio checked; the page has no "current site" and no sidebar.
- **Evidence:** `json/s03-tasks.json` T4 (`follows.Compare:true` only means Haworth is a chip; `checkedChips` = demo trio), `json/s04b-phone.json` (`T4.pages.Compare`).
- **Why it matters:** a visitor who studied one site and clicks Compare expects it to be in the set.
- **Quick fix:** Pre-check the selected site plus the other two demo sites when `?site=` is present, and show "Selected: Haworth" as a chip. (Effort S.)

### EAS-17 [polish] Tapping a number opens a methodology wall before the answer
- **Where:** evidence drawer.
- **What:** 5,235 characters on phone (6 sources with hashes); focus lands on the drawer body (good) and Esc returns it (good), but the value, plain meaning and date come after the method.
- **Evidence:** `json/s03b-tasks.json` T3 (`drawerText`), `shots/phone-T3-drawer.png`.
- **Why it matters:** the most-clicked element answers a question the visitor did not ask.
- **Quick fix:** Lead with "What this means" (one sentence + the dated window) and fold Method and Sources into `<details>`. (Effort S.)

### EAS-18 [polish] No `prefers-reduced-motion` handling
- **Where:** global.
- **What:** 0 reduced-motion rules and 0 elements with any CSS transition or animation (so today's exposure is small, and there is no press/hover easing either); Play and any future skeleton shimmer ignore the preference; idle rAF 14 per 3 s.
- **Evidence:** `json/s06-resilience.json`.
- **Why it matters:** the motion lens will add animation; the guard should exist first.
- **Quick fix:** Add the `@media (prefers-reduced-motion: reduce)` block from the spec and make Play start paused at `1 d/s`. (Effort S.)

### EAS-19 [polish] Header status overflows at 200 % text size
- **Where:** top bar.
- **What:** root font-size 200 % makes the page 1,450 px wide in a 1,440 px window (health text overflows by 10 px) on 3 of 3 pages; body type is rem-based, so everything else scales correctly.
- **Evidence:** `json/s06-resilience.json` (`textZoom`).
- **Why it matters:** low-vision visitors who raise the default font size get a horizontal scrollbar.
- **Quick fix:** `.health{min-width:0;overflow-wrap:anywhere}` and `.topbar{flex-wrap:wrap}`. (Effort S.)

## Strengths (keep these)
- **Focus visibility is exemplary:** one 2 px #e6eaef ring, 2 px offset, 15.9-16.7:1, on 78 of 78 Overview stops including chips and number buttons; no outline-less control found.
- **No keyboard traps; Esc and focus return work** (drawer closes, focus goes back to the number). The 3D canvas is out of the tab order (`tabindex=-1`), so the keyboard never gets stuck in it.
- **The timeline is a real slider** (`aria-valuetext`, `aria-describedby` help: arrows, Shift, Page keys, Home/End), and Play toggles with Space/Enter.
- **Reflow is clean:** 0 horizontal overflow at 390, 720 (200 % zoom) and 320 px on all five pages; type is rem-based; `100dvh` used.
- **Touch basics are right:** nav links, site rows, chips and buttons are 44 px on coarse pointers; the site list collapses to a picker on phones.
- **Compare is the friendliest page:** plain-language needs questions, a default answer already in the first viewport (y=657 of 900) with "Clear lead" and "Stable under all 6 one-step changes"; pair A in 2 clicks and 1.2 s.
- **URL state for site, window, page and Compare inputs; a bad `?site=` gets a calm "Site not found" with a one-click way back.**
- **Data pages are fast and stable:** Compare 511 KB, Data 507 KB at 4G-ish, ready 3.5 s, CLS 0.
- **Honest empty and bound states** ("0 windows ... None in this period", "not interpolated", "geometric line of sight only").
- **Semantics basics:** landmarks, `aria-current="page"`, captions + `scope` on the Overview tables, all 68 buttons named.

## Proposals / spec
Files: `/tmp/claude-0/s/394161030896/scratchpad/lens/ease/spec/ease-specs.css` (skip link, touch-action, hit areas, sticky nav, CLS reserve, skeleton, reduced motion, text-zoom wrap) and `/tmp/claude-0/s/394161030896/scratchpad/lens/ease/spec/ease-specs.tsx` (focus on `main`, wheel guard, compare `none` sentinel, date input + lane pointer logic, history/`?t=`/Copy link, `QueryState`, titles and names, phone scroll-to-results, CSV/TSV copy). Highlights:

1. **Ranked site list (EAS-1)** - rows read "Peak near Shackleton  88.3 % sunlit  60.6 % Earth" (real data) with chips `Sunlit | Earth | Name` and a filter box; sort default "Sunlit".
2. **Dark spells and Earth outages tables (EAS-2)** - real values for Connecting ridge (derived from the saved timeline):

   | Dark spell | Start (UTC) | End (UTC) | Length |
   |---|---|---|---|
   | 1 | 2027-04-15 05:00 | 2027-05-04 21:00 | 19.7 d |
   | 2 | 2027-05-14 15:00 | 2027-06-03 05:00 | 19.6 d |
   | 3 | 2027-03-17 00:00 | 2027-04-05 04:00 | 19.2 d |
   | 4 | 2027-06-13 07:00 | 2027-07-02 06:00 | 19.0 d |
   | 5 | 2027-02-27 10:00 | 2027-03-06 02:00 | 6.7 d |

   Earth outages (top 4 by length, corrected by the verifier; the first draft skipped two longer gaps): 24 Jan 10:00 - 6 Feb 02:00 (12.7 d), 20 Feb 21:00 - 5 Mar 09:00 (12.5 d), 9 Jun 13:00 - 21 Jun 23:00 (12.4 d), 6 Jul 20:00 - 19 Jul 04:00 (12.3 d); three more gaps are also 12.3 d (13 May, 20 Mar, 16 Apr). Lane annotation: "Longest dark 19.7 d - 15 Apr 05:00 to 4 May 21:00".
3. **First viewport (EAS-3)** - H1 at 28 px / 600: "Which lunar south-pole sites get sunlight, and can see Earth?"; one row "Start here: pick a site, press Play"; globe caption "27 candidate sites near the south pole"; one primary button.
4. **Scroll rules (EAS-5, EAS-6)** (verifier: the touch-action rule below replaces the draft one, which did not scroll; focus `main` on route changes only, not on first mount)
   ```css
   @media (pointer:coarse){ .globe div, .globe canvas{ touch-action: pan-y pinch-zoom !important } }
   .skip{ position:absolute; left:8px; top:-56px } .skip:focus-visible{ top:8px }
   ```
   plus `<OrbitControls enableZoom={false}>` with a Ctrl/Cmd wheel exception, and `mainRef.current?.focus({preventScroll:true})` on each route.
5. **Error contract (EAS-4)** - title "Could not load sunlight for Connecting ridge", body "The LUNARSEYE service did not answer. Your selection is kept.", button "Try again", details fold "Request failed (500) - req-demo-0001"; React Query `retry: 2, retryDelay: n => Math.min(1000 * 2 ** n, 8000)`; placeholders keyed on `isPending`.
6. **Time cursor (EAS-8)** - `<input type="date" min="2027-01-01" max="2027-12-31">`, Shift+PageUp/Down = 30 d (skip the Alt+Arrow = 7 d binding in the .tsx file: it collides with browser Back/Forward), tap-or-horizontal-drag only (pointer logic in the .tsx file), date flag on the cursor.
7. **State (EAS-10)** - `?t=2027-04-15T00:00Z`, `router.push` for site and window, `router.replace` (debounced 400 ms) for the cursor, "Copy link" + `role=status` toast.
8. **Compare (EAS-7, EAS-16)** - `sites=none` sentinel; pre-check the selected site.
9. **Touch (EAS-14)** - `button.inspect::after, button.ev::after { inset:-10px -6px }` on coarse pointers (24 -> 44 px hit area, no layout change).
10. **Perceived load (EAS-12)** - server-render the intro, `@media (max-width:1100px){ .sidebar{ min-height:155px } }`, progressive texture (small WebP then full), per-route `metadata.title`.

## Caveats
- **Shared, noisy machine.** About a dozen agents used the same 4-core VM with software GL (SwiftShader) and the Render free-tier API. Wall-clock numbers (page ready 10-15 s, 5.6-7.8 s per site, 761 ms per key press) are inflated; counts, byte sizes, positions and pass/fail results are not. None is "the speed users will see on a GPU". Throttle runs used CDP latency 150 ms / 1.6 Mbps down, cache disabled.
- **No human participants.** Hesitation points, reading times (238 wpm, not re-fetched) and KLM times are models; every "success" is a script reaching the answer, not a person.
- **Cold start (30-60 s) was not probed**, to stay gentle on the free tier; what a visitor sees then is unverified (a 7.6 KB client shell suggests nothing).
- **Screen readers were not run;** semantics come from the Chromium accessibility tree and `ariaSnapshot`.
- **Chromium only** (Firefox/Safari keyboard-scroll and touch behaviour untested). Phone emulation is Playwright touch emulation, not a device; the swipe tests used CDP touch events.
- **Reused earlier-attempt data:** `s01`-`s03` (recon, keyboard, desktop tasks) and the phone T1/T2/T3/T8 numbers in `s04.log` come from a first attempt; they have logs/JSON and agree with the fresh runs (`s04b`..`s09`) where both exist. The 242 s T6 pair-B time in `s03-tasks.json` is a script wait that was explained by EAS-7, not an app latency.
- **Texture on desktop:** verified by the verifier (an unthrottled desktop load fetches the same 1,745 KB colour map); the throttled desktop "1,187 KB" excludes it because it finished after the capture window.
- Ring-contrast "1.0" for two primary buttons in the Tab table is an artefact of how the script composited the button's own fill; the pixel-sampled value is 16.7:1.

Evidence index: screenshots in `/tmp/claude-0/s/394161030896/scratchpad/lens/ease/shots/`, data in `/tmp/claude-0/s/394161030896/scratchpad/lens/ease/json/` (`s01-recon`, `s02-keyboard`, `s03-tasks`, `s03b-tasks`, `s04b-phone`, `s05-throttled`, `s05-states-perf`, `s06-resilience`, `s07-extra`, `s08-t6`, `s09-scrolling`, `aria-*.yml`), scripts `s01`..`s09` in the same folder.

## Corrections applied by verifier
Independent re-measurement of 24 claims; scripts and JSON in `/tmp/claude-0/s/394161030896/scratchpad/lens/ease-verify/`, log in `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-ease-verify.md`. Changed in this file:
1. **T7 / EAS-11 (refuted):** "clipboard is one flattened line, no tabs" was a logging artefact (the test script collapsed whitespace before saving). Real Ctrl+C of the Sunlight table gives 10 tabs + 4 newlines. T7 changed fail -> partial; EAS-11 changed major -> minor and re-worded; verdict line 2 now reads 2 pass / 1 mostly / 7 partial / 0 fail.
2. **EAS-5 quick fix (wrong as written):** `.globe, .globe canvas { touch-action: pan-y pinch-zoom }` does not make the globe scrollable (0 px); OrbitControls' inline `touch-action:none` on the wrapper div wins. Replaced with `.globe div, .globe canvas { ... !important }` (135 px scrolled). Spec file `/tmp/claude-0/s/394161030896/scratchpad/lens/ease/spec/ease-specs.css` patched the same way. Also softened "no way past the hero" (swipes on text still scroll).
3. **Desktop transfer size:** the 1,745 KB colour map also loads on desktop; total about 2.9 MB, not 1,187 KB (Measured table, "Phone texture" row and Caveats updated).
4. **T2 / EAS-1:** Compare route needs at least 41 clicks (24 checks + 17 unchecks), not 36; KLM 53 s matches 41 clicks. Added that the demo trio contains the winner (Peak near Shackleton).
5. **T5 / EAS-2 / spec table:** Earth outages after 12.7 d are 12.5, 12.4 (9 Jun 13:00 - 21 Jun 23:00), 12.3 d (not 12.5, 12.3, 12.3); the spec's "top 4" list skipped 9 Jun and 6 Jul and is replaced.
6. **EAS-6:** "WCAG 2.4.1 A" failure claim softened (landmarks satisfy it via ARIA11; skip link still best practice). Spec: focus `main` on route changes only, not on first mount (otherwise the skip link is unreachable by Tab). Spec file `ease-specs.tsx` patched.
7. **EAS-8:** removed the Alt+Arrow = 7 d binding from the proposal (collides with browser Back/Forward); spec file patched.
8. **Not changed but worth knowing:** T6 is counted a "pass" only for a named demo pair; for an arbitrary pair the report's own row says partial (5 clicks, snap-back), so it is the most generous pass. A re-count of the first Overview viewport gave 52 controls / 469 words / 98.8 % of characters < 14 px / largest 15 px (report: 54 / 521 / 98.0 / 15): same picture, different counting rules. The Data page figure (888 words) and the Illumination/Terrain/Compare/Data touch-target counts were not re-measured.
