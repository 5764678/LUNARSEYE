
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
