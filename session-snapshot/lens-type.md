# LUNARSEYE - Lens: TYPOGRAPHY (issue prefix TYP)

Reviewed live on 2026-12-13 (https://lunarseye.onrender.com, five pages, 1440 and 390 px) plus the deployed source in `/tmp/claude-0/s/394161030896/scratchpad/deployed-src/apps/web/src/app/{tokens,globals}.css` and `layout.tsx`.
Scratch and evidence: `/tmp/claude-0/s/394161030896/scratchpad/lens/type/` (scripts in `scripts/`, raw JSON in `json/`, shots in `shots/`, specimen in `specimen/`).

## Verdict

1. **Score 5.5 / 10.** The type is *competently engineered* (self-hosted, preloaded, all-rem, no text under 5.5:1 contrast, zero clipped text, true minus signs) but it is not yet *typography*: there is no hierarchy to speak of.
2. **Worst:** 94 % of all characters are 12 or 13 px, the whole system spans only 11-22 px, and the largest *visible* type is 15 px on Overview and Terrain (their h1 is visually hidden). The 73.5 % that is the product's answer is set at 13 px, the same size as its label (TYP-1, TYP-2).
3. **Also hurting reading:** desktop paragraphs run to 184-258 characters per line (mobile is fine), cursor read-outs jitter 8-23 px while scrubbing, "73.5 %" uses a breakable space on every page (TYP-3, TYP-4, TYP-5).
4. **Biggest lever:** add a four-token display tier (hero 144/72 px, display 56/32, stat 40/28, title 24/20; weight 600; tracking -0.035 to -0.015 em), lift body 13 to 14 px, floor everything at 12 px, and set three numbers per page in the new tier. Same five font files, no new bytes. Tokens: `/tmp/claude-0/s/394161030896/scratchpad/lens/type/type-scale.css`; specimen: `/tmp/claude-0/s/394161030896/scratchpad/lens/type/specimen/specimen.png`.
5. **Brand font: keep IBM Plex Sans + Mono.** Digits are already tabular, Sans and Mono digits share one width, the minus is digit-wide, and the symbol set (`≤ ≥ → − ° × …`) is complete. What is missing is a display style, tracking tokens, number rules and a subset (TYP-7).

## Measured

All counts: live pages, Chromium headless, `deviceScaleFactor` 1 unless noted; machine shared with other reviewers, so only counts and ratios are reported, never speed as a user-facing claim. "d" = 1440 px desktop, "m" = 390 px phone.

| # | Metric | Value | How measured |
|---|---|---|---|
| 1 | Font files shipped | 5 woff2, **296,668 B (289.7 KiB)**: Sans 400/500/600 = 63,020 / 66,740 / 67,060; Mono 400/600 = 49,248 / 50,600 | `/tmp/claude-0/s/394161030896/scratchpad/lens/type/json/fonts-inventory.json`, `document.fonts`, resource timing |
| 2 | Delivery | self-hosted (`next/font/local`), 5 x `<link rel=preload as=font crossorigin>`, `font-display: swap`, `Cache-Control: public, max-age=31536000, immutable`, no `unicode-range` | live HTML + live CSS `/tmp/claude-0/s/394161030896/scratchpad/lens/type/live-css/app.css` |
| 3 | Glyphs shipped vs used | 895 (Sans) / 1,049 (Mono) code points per face incl. 194 Cyrillic + 73 Greek; the five pages use **93 distinct characters** (12 non-ASCII: `° ± · × – — " " … → − ≤ ≥`) | fontTools 4.69.1 on the live files (`python3 -I`, own empty dir); census text |
| 4 | Subset estimate | Latin + used symbols, kern/zero/frac kept: **89,280 B hinted (-69.9 %)**, **63,112 B unhinted (-78.7 %)**; used-chars-only 31,824 B (-89 %, unsafe for API text) | `scripts/subset_estimate.py`, `fonts/subset_out/` |
| 5 | Font arrival vs first paint (natural load) | cold x4: fonts finished 1.66-2.29 s, FCP 3.04-3.17 s, all 5 faces `loaded` at FCP, **swap CLS 0** (4 of 4); warm repeat: 0 B transferred, FCP 0.42 s | `scripts/natural.mjs` -> `json/natural-fout.json` (software GL, shared CPU: absolute times inflated) [Verifier: a re-run on a quieter machine gave fonts done 0.24-0.43 s, FCP 0.52-1.0 s, all 5 faces `loaded` at FCP, swap CLS 0 in 4 of 4 cold loads; ordering and CLS confirmed, the 1.7-3.2 s absolute times are contention artefacts and must not be quoted] |
| 6 | Forced FOUT (fonts delayed 8 s) | swap-attributable CLS: overview d 0.029, illumination d **0.190**, compare d 0.001, overview m **0.253**, illumination m 0.019, compare m 0.0001; 1 paragraph re-wraps on phone | `scripts/swap3.mjs` -> `json/swap3-*.json` |
| 7 | Fallback metric match | next/font generated `plexSans Fallback` = Arial, size-adjust 101.13 % (single-line width ratio Plex/fallback: median **x1.02-1.03**, 0.78-1.19) but `plexMono Fallback` = **Arial, size-adjust 131.49 %** (proportional vs fixed 0.6 em; ratio median **x0.89-0.93**, range 0.48-1.54) | live CSS rules; `scripts/analyze_swap3.py` |
| 8 | OpenType facts | static hinted TTF outlines, no `fvar`/`STAT` (no optical size); Sans digits all 600/1000 em in every face; **no `tnum`/`pnum` feature** (so `font-variant-numeric: tabular-nums` is a no-op); has `zero lnum onum frac sups subs numr dnom ss01-ss06 liga(fi)`; no `case`, no small caps; Mono has no `kern`; U+2009 / U+202F = 0.118 em in Sans but **0.6 em in Mono** | `scripts/font_inspect.py` |
| 9 | Distinct type sizes | **6** (11, 12, 13, 15, 18, 22); steps 1.09, 1.08, 1.15, 1.20, 1.22 (mean 1.15, below the 1.2-1.25 target: 11/12/13 are one visual size) | census, `json/census-*.json` |
| 10 | Character share by size (d, 25,049 chars) | 12 px **62.4 %**, 13 px **31.8 %**, 15 px 3.9 %, 11 px 1.4 %, 18 px 0.5 %, 22 px 0.1 % | `json/analysis1.txt` |
| 11 | Largest *visible* type | Overview **15 px**, Terrain **15 px** (h1 18 px is `sr-only`), Illumination 18, Data 18, Compare 22 (d) / 18 (m); max / body = 1.15-1.69 (Apple.com headline / body about 3.3 at 56 / 17) | census + headings audit |
| 12 | Distinct (family, size, weight, line-height, tracking, case, numeric) combos | **34** over 10 page-views; 10-23 per page; line-heights in use: 1, 1.2, 1.25, 1.3, 1.45, 1.5, normal (7); tracking values: 0, 0.04 em (chips), 0.18 em (brand) | `json/analysis1.txt` |
| 13 | Family x weight (chars, 10 views, 45,347) | Sans 400 33,029; Mono 400 5,711; Sans 600 4,130; Sans 500 1,741; Mono 600 352; Sans 700 (not shipped, renders as 600) 272; Mono 500 (not shipped, renders as 400) 112; **Mono share 13.6 %** | same |
| 14 | Text smaller than 12 px | **50 unique strings** (all 11 px): the 4 evidence-chip words CALC / DERIVED / MODEL / ASSUMED (50 instances, Mono 600, +0.04 em), 24 month ticks, lane axis labels (`100 %`, `−3.4°`), disk captions, sky-chart ticks, `demo`/`recommended`/`Clear lead` tags; none on Data page | `json/analysis2.txt` |
| 15 | Contrast of small text | muted 12-13 px on panel **6.2-6.5:1** [verifier: 6.2:1 on sidebar rows, 6.5:1 on bare panel] (568 nodes; lowest 12-13 px value 5.5:1); chips 6.5-12.1:1; text under 4.5:1 and below 18 px: **0**; worst case of muted text on the 88 % HUD panel over a white Moon pixel about 5.1:1 (computed) | collector contrast pass; arithmetic |
| 16 | Desktop line length | multi-line blocks 53; median 44 ch; **21 over 75 ch, 19 over 90 ch**, max **258 ch** (Compare method note) [verifier re-measure: 259 Compare, 255 Data; 21 over 75 and 20 over 90 across 28 p/li/dd/td blocks; the denominator 53 depends on which elements count as blocks, the over-75 / over-90 counts reproduce], Data citations 244-258, Illumination 184-202, `p.verdict-text` 202 ch at 15 px, `.rec-headline` 117 ch | `json/analysis3.txt` |
| 17 | Phone line length | 82 multi-line blocks, median 55, max 73, **0 over 75** | same |
| 18 | Line-height | body 13 / 1.45 = 18.85 px (target 1.4-1.6: ok); headings 1.25; verdicts 1.5; controls 1; no display line-height exists (target 1.05-1.2) | computed styles |
| 19 | Paragraph spacing | `p {margin: 8px 0}` = 0.42 line (lists 0) | globals.css:23 |
| 20 | Unit handling | **0** U+00A0/U+202F/U+2009 in the source or any page; 38 percent strings + 48 day strings + 12 hour strings with a plain space; real line breaks inside "number unit" at 390 px: **4** ("100 m", "20 m" x3, Terrain and Data) | regex over census + `grep` of `src/` |
| 21 | Number-format drift | `5.45 °` with space x4 (Terrain `num()` helper) vs 208 `x°` without; `71.3/100` x4 vs `/ 100`; `240m` x1; `100 %` axis vs `100.0 %` read-out; minus: 16 true U+2212, 0 hyphen-minus before a digit (good) | `scripts/numformats.py` |
| 22 | Mono vs Sans for the same kind of value | durations 27 Mono (window tables) vs 40 Sans (summary); dates 57 Mono vs 4 Sans; coordinates 170 Mono vs 2 Sans (HUD) | numeric-node census |
| 23 | **Read-out jitter while scrubbing** (130 positions across 2027) | Sun azimuth/elevation value width changed in **32 of 129** steps, range **23.4 px** (81.2 to 104.6 px, 13 px type); `flat: 100.0 %` chip moved sideways in **23 of 129** steps, range **15.6 px**; horizon value 7.8 px; label column x moved **0** times; block height 0 | `scripts/jitter.mjs` -> `json/jitter-overview.json`; `scripts/analyze_jitter.py` |
| 24 | Jitter fix, offline A/B with those 130 real strings | today's CSS reproduced: 23.41 / 7.80 / 15.59 / 15.59 px; with `min-inline-size` + right align: **0 / 0 / 0 / 0 px** | `scripts/jitter_fix.mjs` -> `json/jitter-fix-ab.json` |
| 25 | Widows (last line = 1 word) | **28 of 166** multi-line blocks (17 %) [verifier: counts reproduce, 25 -> 10 on a narrower 59-block sample, but the rate is definition-dependent and the site list repeats on 3 pages; treat 17 % / 6 % as indicative]; with `text-wrap: pretty` + `balance` injected: **10 (6 %)**; heading "Terrain at ... CALC" strands its chip; Compare d sampled only 6 blocks (partial) | `scripts/orphans.mjs` -> `json/orphans.json` |
| 26 | Truncation | `text-overflow: ellipsis` / `line-clamp`: **0** in the CSS; 4 tables scroll inside their own container on phones; no data hidden | grep + overflow census |
| 27 | Text-only resize 200 % (`html{font-size:200%}`) | every one of 1,000+ text nodes grew exactly x2.00 (no px-locked text); but containers are px: d overflow 10 px (health text clipped), sidebar names wrap at 12-16 ch; m page-level horizontal overflow **12 / 66 / 126 / 174 px** (overview / illumination / terrain / compare), data 0 | `scripts/census.mjs 200`, `scripts/analyze_root200.py`, shots `root200-*.png` |
| 28 | Browser zoom emulation | 720 x 450 CSS px (200 % of 1440): 0 overflow; 320 x 568 (400 %): 0 overflow on all 5 pages, 2 data tables scroll inside containers (WCAG 1.4.10 allows) | `scripts/zoom.mjs`, `json/zoom-*.json` |
| 29 | Text inputs | 7 (3 Terrain, 4 Compare), **13 px** Plex Mono on phone (< 16 px: iOS Safari zooms on focus; rule from WebKit behaviour, not verified on a device); nav and chips 44 px tall on touch (ok) | controls census |
| 30 | `clamp()` / fluid type / `text-wrap` / `font-feature-settings` / `hyphens` in the CSS | **0 / 0 / 0 / 0 / 0**; type steps only at 1100 / 960 / 800 / 720 / 380 px media queries (rec-name 22 to 18 at 720) | grep globals.css |
| 31 | Apple comparator (apple.com CSS fetched 2026-12-13, `/tmp/claude-0/s/394161030896/scratchpad/lens/type/ref/*.css`) | headlines 96 / 80 / 64 / 56 / 48 px, **weight 600**, line-height 1.04-1.09, tracking **-0.015 / -0.015 / -0.009 / -0.005 / -0.003 em**; 40 px 0 em; 32 px +0.004 em; 28-21 px +0.007 to +0.011 em; body 17 px / 1.47 / -0.022 em, 14 px / -0.016 em, 19 px / +0.012 em; family SF Pro Text / Display (optical sizes) | `ref/fetch_apple.py` and CSS parse |
| 32 | Not font-related but seen | natural mobile loads show CLS **0.128** (3 of 3 cold + warm) from `MAIN.main / ASIDE.sidebar` at about 3.5-4.5 s; swap CLS in those runs 0 | `json/natural-fout.json` (hand to the motion/perf lens) |

## Issues

Ordered by severity. No blockers: everything is readable; the problem is that nothing is *led*. Overlaps with other lenses are cited, not repeated (OV, IL, TR, CD audits; INF-5, INF-12 in `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-info.md`).

### TYP-1 · major · No display tier: the findings are set in the same type as their labels
- **Where:** every page; `tokens.css:68-73` (`--fs-1..6` = 11/12/13/15/18/22), `globals.css:18-21`.
- **What:** 6 sizes, 94.2 % of characters at 12-13 px, 0.1 % at 22 px. Overview and Terrain show no visible title (h1 is `sr-only`); the largest visible text is the 15 px panel heading. "73.5 %" is 13 px (bold only via `td.num:nth-child(2){font-weight:600}`), identical in size to "Time with direct sunlight". No weight, size or tracking step above 22 px, no display line-height.
- **Evidence:** measured #9-#12; screenshot `/tmp/claude-0/s/394161030896/scratchpad/before/overview-desktop-fold.png`; Apple headlines 48-96 px at 600 with tracking -0.003 to -0.015 em (#31); proposed look in `/tmp/claude-0/s/394161030896/scratchpad/lens/type/specimen/specimen.png` (top slide).
- **Why it matters:** the owner's yardstick is "huge confident type, giant numbers, one idea per screen". With a 1.15-1.69 max-to-body ratio the eye has no entry point; a first-time visitor reads the page as a spreadsheet. Same finding as INF-5 and the Compare brand audit, seen through the type scale.
- **Quick fix:** Add --t-hero 144/72 px and --t-stat 40/28 px (600, tracking -0.035/-0.025 em); set 73.5 %, 19.7 d, 54.2 % in them.
- **Effort:** M (tokens S, re-laying the fold belongs to the info lens)

### TYP-2 · major · Reading text is 12-13 px, with an 11 px tier on top
- **Where:** body `globals.css:14` (13 px), `.small`/notes (12 px), chips and ticks `--fs-1` (11 px).
- **What:** 62.4 % of characters are 12 px, 31.8 % 13 px; 50 unique 11 px strings; 568 nodes of 12-13 px 400-weight muted grey. Contrast is fine (6.5:1), so the problem is purely size: Apple's smallest card text is 14 px with 17 px body, Material's floor is 12 sp.
- **Evidence:** measured #10, #14, #15.
- **Why it matters:** dense numeric UI at 13 px is tolerable on a 1440 monitor for experts; on a phone (13 px body, 12 px caveats, 11 px chips) it is the single biggest "is it easy to read" complaint a visitor can have, and the 11 / 12 / 13 trio is visually one size, so nothing is *smaller on purpose*.
- **Quick fix:** Body 13 to 14 px (15 on phones); retire the 11 px tier by pointing --fs-1 at 12 px; keep Plex 400 muted.
- **Effort:** S

### TYP-3 · major · Desktop paragraphs run 184-258 characters per line
- **Where:** Compare (`p.dim.small` method note 257 ch, verdict note 252, `p.verdict-text` 202, `.rec-headline` 117), Data (citations 223-258), Illumination (184-202), Overview intro (160).
- **What:** 21 of 53 multi-line desktop blocks exceed 75 ch, 19 exceed 90 ch; the phone layout is fine (median 55, max 73), so desktop is *worse* than mobile.
- **Evidence:** measured #16-#17; `.rec-headline{max-width:62rem}` is 992 px, about 117 ch at 15 px; other blocks have no cap.
- **Why it matters:** target is 45-75 ch; past about 90 ch readers lose the line start on the return sweep. The Compare verdict and recommendation text are the answer to the page's question.
- **Quick fix:** Add p, li { max-inline-size: 54ch } and cap .rec-headline and .verdict-text at 48ch. [Verifier correction: the original 72ch / 62ch values do NOT reach the 75-character target, because 1 ch is the width of "0" (0.6 em) while Plex Sans prose averages about 0.45 em per character, so 72ch is about 92-98 characters. Re-measured live with the rule injected: 72ch leaves 8 of 11 Compare blocks, 16 of 26 Data blocks and 4 of 5 Illumination blocks above 90 characters (max 98-101). 54ch / 48ch gives max 72 / 74 / 75 / 68 characters (Compare / Data / Illumination / Terrain), 0 blocks above 75, no horizontal overflow.]
- **Effort:** S

### TYP-4 · minor · Read-out numbers jitter while the timeline is scrubbed
- **Where:** Overview "At cursor" tiles (`.readout`, `globals.css:294-296`), also the HUD Sun line.
- **What:** values are left-aligned with no reserved width. Over 130 scrub positions the Sun az/el value changed width in 32 of 129 steps (81.2 to 104.6 px) and the grey "flat: 100.0 %" chip slid sideways 15.6 px in 23 of 129 steps. The labels never moved. The declared `tabular-nums` does nothing here because the shipped Plex files have no `tnum` and their digits are already equal width; the jitter comes from *digit count* (9.1 vs 354.0, a leading minus, `3.8 %` vs `100.0 %`).
- **Evidence:** measured #23-#24; offline A/B: today's CSS reproduces 23.41 / 7.80 / 15.59 px exactly, the fix gives 0 px.
- **Why it matters:** the timeline is the product's main gesture; text that twitches beside a smoothly moving cursor reads as cheap, the opposite of an Apple stat.
- **Quick fix:** Reserve width: .readout dd > button { display:inline-block; text-align:right; min-inline-size: 8.2em } (4.4em for percent); chip column then stays fixed. [Verifier correction: the `.az-el` / `.pct` / `.deg` selectors in P3 do not exist in the markup (`Readout` in `timeline-panel.tsx` renders `<dd><button class="inspect">` only), so P3 as first written changed nothing live (32 / 25 / 23 / 23 jitter steps, identical to today). Key the width by dd position instead, see the corrected P3: live re-scrub of 130 positions gives 0 changes, 0 px.]
- **Effort:** S

### TYP-5 · minor · Numbers and units are not protected, and formats drift
- **Where:** `shared/lib/format.ts` (`pct`, `duration`), `features/terrain/terrain.tsx` (`num(..., "°")`), Compare copy.
- **What:** zero non-breaking spaces anywhere; 98 "number unit" strings use a plain space; 4 real line breaks inside "100 m" / "20 m" at 390 px. Drift: `5.45 °` (4) vs `1.42°` (208), `71.3/100` vs `/ 100`, `240m`, axis `100 %` vs `100.0 %`. Good: true minus U+2212 everywhere, one decimal convention for percentages and days.
- **Evidence:** measured #20-#21; `/tmp/claude-0/s/394161030896/scratchpad/lens/type/specimen/glyphtest.png` row 3 shows "73.5 / %" wrapping at 56 px with a plain space.
- **Why it matters:** a split "73.5" over "%" on a phone is a misreading risk in a science tool. Overlaps INF-12 (same finding, plus the format spec in its P5); this issue adds the glyph facts: Plex Sans NBSP = 0.236 em (identical look to today), U+202F = 0.118 em; in Plex Mono every space is 0.6 em, so use NBSP there.
- **Quick fix:** In format.ts join number and unit with U+00A0 (U+202F for big Sans numbers); one ° rule; add a unit test banning ' %' and ' °'.
- **Effort:** S

### TYP-6 · minor · The mono fallback is Arial scaled 131 %, so mono text moves on swap
- **Where:** generated by `next/font/local` for `plexMono` (`layout.tsx:12-27`); live CSS `plexMono Fallback{src:local(Arial);size-adjust:131.49%}`.
- **What:** the Sans fallback is well matched (median x1.02-1.03), but Mono (fixed 0.6 em) falls back to a proportional face: strings change width x0.89 median, x0.48-x1.54 worst ("W" 13.7 to 6.6 px). In the forced-slow test swap CLS reached 0.19 (illumination d) and 0.25 (overview m) with both families swapping; Mono strings move the most (x0.48-1.54 vs Sans x0.78-1.19). In natural loads fonts arrive before first paint (swap CLS 0 in 5 of 5), so this only bites slow networks or a cache-miss font with a cached page.
- **Evidence:** measured #5-#7.
- **Why it matters:** coordinates, timestamps, chips and ticks are all Mono; they are exactly the text that must not move.
- **Quick fix:** Replace next/font's Arial x131 % mono fallback: adjustFontFallback:false, fallback:['Menlo','Courier New','monospace'] (all about 0.6 em). [Verifier correction: 'Consolas' removed from the list; it is about 0.55 em wide (published figure 1126/2048, not measurable here) and, listed before Courier New, would be picked first on Windows and make mono strings about 8 % narrower than Plex Mono, i.e. a new mismatch. Liberation Mono 0.600 em and DejaVu Sans Mono 0.602 em were re-measured and agree with the report.]
- **Effort:** S

### TYP-7 · minor · 290 KiB of unsubset fonts for 93 characters
- **Where:** `app/fonts/*.woff2`, `layout.tsx` (5 preloads on every route).
- **What:** each face carries 895-1,049 code points (Cyrillic, Greek, Latin Extended); the app needs ASCII + Latin-1 + 12 symbols. A Latin subset is 89,280 B hinted (-69.9 %) or 63,112 B unhinted (-78.7 %); all five faces are used on every page, so dropping a weight is not the lever, subsetting is.
- **Evidence:** measured #1-#4.
- **Why it matters:** the fonts are among the heaviest assets fetched on first load after the JS (with `font-display: swap` they are not render-blocking; they compete for bandwidth, and all five faces are preloaded); on the Render free plan's cold start and on phones every kB counts before the first readable paint (FCP 3.0 s here, fonts done at 1.7-2.3 s).
- **Quick fix:** Subset the five faces to Latin plus used symbols with pyftsubset: 296.7 kB becomes 89.3 kB hinted or 63.1 kB unhinted.
- **Effort:** S

### TYP-8 · minor · Text-only resize works, the px-sized containers do not
- **Where:** `--sidebar-w: 288px`, `--side-w: 400px` (`tokens.css`), px media queries (`globals.css:422-482`).
- **What:** at `html{font-size:200%}` all text scales exactly x2 (a strength: no px-locked text), but the 288 px sidebar squeezes names to 12-16 characters per line and the desktop layout does not collapse; on a phone the page overflows horizontally by 12 / 66 / 126 / 174 px (overview / illumination / terrain / compare). Browser zoom (which scales px too) is clean at 200 % and 400 % (0 overflow).
- **Evidence:** measured #27-#28; `/tmp/claude-0/s/394161030896/scratchpad/lens/type/shots/root200-overview-d1440.png`, `root200-compare-m390.png`.
- **Why it matters:** readers who raise their default text size (the people who most need readable type) get a broken layout, even though pinch-zoom users do not.
- **Quick fix:** Make --sidebar-w and --side-w rem-based and write breakpoints in em (max-width:68.75em) so 200 % text size triggers the single-column layout. [Verifier note: em in a media query follows the browser's own default font size, not an author rule such as `html{font-size:200%}`; so this fix helps people who raise the browser default, but the report's `html{font-size:200%}` emulation cannot show it working. Rem containers (18rem / 25rem) do respond to both. Not re-tested with a real browser default setting.]
- **Effort:** M

### TYP-9 · minor · Text inputs are 13 px on phones (iOS zooms the page on focus)
- **Where:** Terrain (3 inputs) and Compare "Hard limits" (4 inputs); `globals.css:97` `font: 400 var(--fs-3)/1 var(--font-mono)`.
- **What:** 7 inputs at 13 px; iOS Safari zooms any focused input below 16 px and does not zoom back. Unverified on a physical iPhone (rule is documented WebKit behaviour).
- **Evidence:** measured #29.
- **Why it matters:** the page jumps and the visitor has to pinch out before continuing the mission questionnaire.
- **Quick fix:** @media (pointer: coarse){ input,select,textarea{ font-size:16px } } stops iOS Safari zooming on focus.
- **Effort:** S

### TYP-10 · polish · Mono and Sans are split by component, not by meaning
- **Where:** window tables (Mono) vs summary stats (Sans); site list coordinates (Mono) vs HUD coordinates (Sans).
- **What:** the same quantity ("23.1 d", "2027-01-31 13:00", "89.463°S") appears in both families (#22). Digits have the same width in both (0.6 em), so nothing shifts vertically, but "." and space are 0.272 / 0.236 em in Sans vs 0.6 em in Mono, so "23.1 d" is 2.9 em in Sans and 3.6 em in Mono and tables look airier than stats.
- **Evidence:** measured #22; glyph advances in `font_inspect.py` output.
- **Why it matters:** one rule makes the system feel designed: *quantities in Sans tabular, identifiers (file names, hashes, UTC stamps, coordinates) and evidence chips in Mono*.
- **Quick fix:** Rule: quantities in Sans tabular, identifiers/timestamps/coordinates/chips in Mono; switch durations in window tables to Sans.
- **Effort:** S

### TYP-11 · polish · No `text-wrap`: 17 % of multi-line blocks end on a single word
- **Where:** site list ("Shackleton", "Extension", "Plateau"), Terrain/Data notes ("weights.", "only."), headings that strand a CALC chip.
- **What:** 28 of 166 sampled blocks; `text-wrap: pretty` + `balance` injected live cut this to 10 (6 %; the rest are inline chips that wrapping rules cannot fix). Chromium supports both; Safari supports `balance` (17.5+); older engines ignore it harmlessly.
- **Evidence:** measured #25 (`json/orphans.json`).
- **Quick fix:** Add h1,h2,h3,.rec-headline{text-wrap:balance} p,li,dd{text-wrap:pretty}; keep chips with nowrap inside headings.
- **Effort:** S

### TYP-12 · polish · Leading and tracking are ad hoc, not tokens
- **Where:** `globals.css` (line-heights 1, 1.2, 1.25, 1.3, 1.45, 1.5, normal), brand 0.18 em, chips 0.04 em.
- **What:** seven line-heights, three tracking values, no rule linking them to size. Apple derives tracking from size (-0.015 em at 96 px up to +0.011 em at 21 px); Plex is a static font without optical sizing, so the system must carry that logic itself.
- **Evidence:** measured #12, #31, #8.
- **Quick fix:** Define --lh-* and --tr-* tokens (type-scale.css): display 1.05-1.07 with -0.025 em, body 1.5, caps labels +0.08 em.
- **Effort:** S

### TYP-13 · polish · Weights requested but not shipped
- **Where:** `<b>` in the intro (Sans 700, 272 chars) and a Mono 500 (112 chars) in table heads.
- **What:** with `font-synthesis: none` they silently map to Sans 600 and Mono 400. Harmless today, but the census shows 700 and 500 as if they existed, and a future font swap will show the gap.
- **Quick fix:** Drop weight 700 and Mono 500 from CSS (b, th) or ship them; today they silently map to 600 and 400.
- **Effort:** S

## Strengths

- **Font delivery is better than most:** self-hosted, immutable 1-year cache, all five faces preloaded, `swap`, nothing from a third-party CDN; in natural loads all five faces were ready before first paint (swap CLS 0, 5 of 5 runs) and the generated Sans fallback is metric-matched (median x1.02-1.03).
- **Everything is rem:** every one of 1,000+ text nodes doubled exactly at 200 % root size; 0 overflow at 720 x 450 and at 320 x 568 (WCAG 1.4.10 reflow); only data tables scroll, inside their own containers.
- **Contrast of small text is solid:** 0 text nodes below 4.5:1 at under 18 px (lowest 5.5:1); muted 12-13 px is typically 6.5:1; worst-case HUD text over a bright Moon pixel is about 5.1:1.
- **Nothing is hidden by truncation:** 0 ellipses or line-clamps; long hashes use `overflow-wrap:anywhere`; SVG charts are drawn at real pixel width so axis text is never scaled down (`sky-chart.tsx:121`), and disk captions are HTML for the same reason (`disk-view.tsx:62`).
- **Number craft is already visible:** true minus sign U+2212 on all 16 negatives, no hyphen-minus before a digit, `≥` for window-edge runs, right-aligned numeric columns, UTC stated, Mono for coordinates and timestamps, `font-synthesis: none`, `-webkit-font-smoothing: antialiased` for light-on-dark.
- **Body leading is right:** 1.45 (target 1.4-1.6); mobile line length median 55 ch, max 73.
- **The brand choice fits the job:** see the Plex evaluation below.

## Proposals / spec

Files: tokens `/tmp/claude-0/s/394161030896/scratchpad/lens/type/type-scale.css`; specimen `/tmp/claude-0/s/394161030896/scratchpad/lens/type/specimen/specimen.png` (3200 x 5938, desktop slide + scale ladder + read-out + table + phone before/after); source `/tmp/claude-0/s/394161030896/scratchpad/lens/type/specimen/specimen.html` and `phone.html`. All set in the unmodified shipped Plex files on the dark tokens, real numbers only (73.5 %, 19.7 d with 15 Apr 05:00 to 4 May 21:00 UTC, 54.2 %, 12.7 d, 57.3 % flat; 88.3 / 73.5 / 46.4 % lit, 5.7 / 19.7 / 27.5 d dark for the demo trio; fit 71.3 / 58.2 / 50.4).

### P1. Plex: keep, and what to add

| | Plex Sans / Mono for LUNARSEYE |
|---|---|
| Keep because | digits tabular by default in all 5 faces (all 600/1000 em) and Sans = Mono digit width; minus U+2212 is digit-wide (600) so negatives align; `≤ ≥ → − ° × …` all present; slashed zero via `zero` (Sans: slashed; Mono default is dotted, `zero` gives slashed: render in `specimen/zerotest.png`); open licence, already self-hosted and preloaded; reads as "instrument", not "consumer app" |
| Weaknesses | static outlines, no optical size (same cut at 12 px and 144 px, which SF Pro Display/Text avoids), no `tnum`/`pnum`/`case`/small caps, prose numerals are tabular-wide, Mono has no kerning, 600 at 144 px is wider than SF so it needs about -0.035 em |
| Add | a display style (below), tracking tokens, `font-feature-settings: "kern","tnum"` on number classes (insurance if the font fails, since `system-ui` digits are proportional on macOS), `"zero"` only on identifiers, a decimal-point tuck (`.dp{margin-inline:-0.07em}`) on hero numbers |
| Tracking caveat | Apple's CSS values (-0.003 to -0.015 em at 48-96 px) sit on top of SF's built-in optical-size spacing. The -0.025/-0.035 em proposed here for Plex is a *visual* judgement from `specimen/glyphtest.png` (96 px at 0 / -0.02 / -0.03 / -0.04) and the final specimen, not an Apple measurement. |

### P2. Scale (full file: `type-scale.css`; seven sizes, three weights, 12 px floor)

| token | desktop | phone 390 | wt | line-height | tracking | use |
|---|---|---|---|---|---|---|
| `--t-hero` | 144 | 72 | 600 | 0.95 | -0.035 em | one number per screen (73.5 %) |
| `--t-display` | 56 | 32 | 600 | 1.07 | -0.025 em | the answer sentence |
| `--t-stat` | 40 | 28 | 600 | 1.05 | -0.025 em | secondary numbers (19.7 d, 54.2 %) |
| `--t-title` | 24 | 20 | 600 | 1.20 | -0.015 em | page and card title, site name |
| `--t-lead` | 18 | 16 | 400 | 1.45 | -0.005 em | one-paragraph explanations (also card h2) |
| `--t-body` | 14 | 15 | 400 | 1.50 | 0 | tables, lists, controls |
| `--t-caption` | 12 | 12 | 400 | 1.45 | +0.005 em | notes, ticks, table heads (the floor) |
| `--t-label` | 12 | 12 | 600 | 1.20 | +0.08 em caps | eyebrow labels |
| `--t-tag` | 12 Mono | 12 | 600 | 1 | +0.04 em caps | CALC / DERIVED / MODEL / ASSUMED |

Rhythm: Apple-like (large steps at the top, 1.17-1.33 in the app range). Pure modular alternative from a 12 px base at 1.25: 12, 15, 18.75, 23.4, 29.3, 36.6, 45.8, 57.2; the Apple-like set was chosen because the top three tiers need to be far apart, not smooth. Fluid values interpolate linearly between a 390 px and a 1440 px viewport (rem part kept so the reader's own font size still counts); verified by rendering `phone.html` at 390 px: hero 72.0 px, display 32.0, stat 28, lead 16, caption 12.

```css
:root {
  --t-hero:    clamp(4.5rem, 2.829rem + 6.857vw, 9rem);
  --t-display: clamp(2rem, 1.443rem + 2.286vw, 3.5rem);
  --t-stat:    clamp(1.75rem, 1.471rem + 1.143vw, 2.5rem);
  --t-title:   clamp(1.25rem, 1.157rem + 0.381vw, 1.5rem);
  --t-lead:    clamp(1rem, 0.954rem + 0.19vw, 1.125rem);
  --t-body: 0.875rem;  --t-caption: 0.75rem;
  --tr-hero: -0.035em; --tr-display: -0.025em; --tr-stat: -0.025em; --tr-title: -0.015em;
  --fs-1: var(--t-caption); --fs-2: var(--t-caption); --fs-3: var(--t-body);   /* migration aliases */
  --fs-4: var(--t-lead);    --fs-5: var(--t-title);   --fs-6: var(--t-stat);
}
@media (max-width: 720px) { :root { --t-body: 0.9375rem; } }
```

### P3. Cursor read-out without jitter (offline A/B: 23.4 / 7.8 / 15.6 / 15.6 px to 0)

```css
.readout dd > button { display: inline-block; text-align: right; }      /* decimal points line up */
.readout dd:nth-of-type(1) > button { min-inline-size: 8.2em; }   /* az / el: "337.06° / −0.79°" is 8.04 em in Plex Sans */
.readout dd:nth-of-type(2) > button { min-inline-size: 3.6em; }   /* horizon: "−0.85°" is 3.45 em */
.readout dd:nth-of-type(3) > button { min-inline-size: 4.4em; }   /* visible disc: "100.0 %" is 4.14 em */
/* Verifier: the first draft keyed these rules to .az-el / .pct / .deg, which do not exist in the markup, so they matched nothing.
   The position-keyed rules above were injected live and 130 scrub positions on Overview gave 0 width changes and 0 px chip movement (was 32 / 25 / 23 steps, 23.4 / 7.8 / 15.6 px).
   Alternatively add className props to <EvidenceValue> and keep class selectors.
   DO NOT use the first draft's "one grid" variant (grid-template-columns: auto minmax(8.6em, max-content) auto + dd{display:contents}): live it scatters the labels,
   because rows with no "flat:" chip leave column 3 empty and the next <dt> auto-places into it (dt x moved from 483 px to 736 px). */
```

### P4. Number strings (extends INF P5; keep its table)

```ts
// shared/lib/format.ts
export const NBSP = " ";              // identical look to today's space in Plex Sans (0.236 em); also correct in Mono
export const THIN = " ";             // Plex Sans only (0.118 em): use for hero/stat units, never inside Mono (0.6 em)
export const pct = (f: number, d = 1) => `${(f * 100).toFixed(d)}${NBSP}%`;
export const duration = (s: number, cens = false) =>
  `${cens ? "≥" + NBSP : ""}${s >= 2 * 86400 ? (s / 86400).toFixed(1) + NBSP + "d" : (s / 3600).toFixed(1) + NBSP + "h"}`;
// keep the existing `seconds === 0 -> "none"` branch
// test: no /\d [%dh°]|\d °/ anywhere in rendered snapshots; no ASCII '-' before a digit
```
CSS fallback for strings you cannot change: `.q { white-space: nowrap; }`.

### P5. Fonts: fallback and subset

```ts
// layout.tsx: metric-compatible mono fallback. Advance of "0": Liberation Mono (= Courier New metrics) 0.600 em and DejaVu Sans Mono 0.602 em (measured here);
// Menlo about 0.602 and Consolas about 0.55 em are published figures, not verified here (Consolas would need size-adjust about 109 %)
const plexMono = localFont({ src: [/* unchanged */], variable: "--font-plex-mono", display: "swap",
  adjustFontFallback: false, fallback: ["Menlo", "Courier New", "monospace"] });  // Consolas dropped by verifier: about 0.55 em, would win on Windows
```
```bash
# run in a scratch dir, one command per face; keeps kerning, zero, fractions, figure styles
pyftsubset IBMPlexSans-Regular.woff2 --flavor=woff2 --layout-features='kern,liga,ccmp,locl,zero,frac,sups,subs,lnum,onum,mark' \
  --unicodes='U+0020-007E,U+00A0-00FF,U+2007,U+2009,U+200A,U+2013-2014,U+2018-201D,U+2022,U+2026,U+202F,U+2190-2194,U+03C1,U+2212,U+2248,U+2264-2265,U+00D7,U+221E'  # verifier: added U+2194 (↔) and U+03C1 (ρ): both occur in API method text (compare / terrain JSON) and are in the Sans face
```
Expected: 296,668 B to about 89 kB hinted (or 63 kB with `--no-hinting`; do not drop hinting without checking Windows rendering). Add `unicode-range` only if more scripts are ever needed. [Verifier re-run on the live files: 88,172 B hinted (-70.3 %), 62,684 B unhinted (-78.9 %). U+2207 (nabla, in the Terrain / Compare method text) is in neither Plex face today and already falls back; it is unaffected.]

### P6. Wrapping, measure, touch

```css
h1, h2, h3, .rec-headline, .verdict-text { text-wrap: balance; }
p, li, dd, figcaption { text-wrap: pretty; }
p, li { max-inline-size: 54ch; }   /* verifier: was 72ch, which is about 92-98 characters of Plex Sans prose; 54ch measured max 72-75 */
.rec-headline, .verdict-text { max-inline-size: 48ch; }
@media (pointer: coarse) { input, select, textarea { font-size: 16px; } }
:root { --sidebar-w: 18rem; --side-w: 25rem; }           /* rem, not px */
@media (max-width: 68.75em) { /* was 1100px: em query follows the reader's font size */ }
```

### P7. Migration order (each step ships alone)
1. Tokens: add `type-scale.css`, point `--fs-*` aliases at it (body 14, floor 12). Check: no text below 12 px, `scripts/census.mjs` still doubles at 200 %.
2. Numbers: `format.ts` NBSP + the read-out `min-inline-size` rules (TYP-4, TYP-5).
3. Measure + wrapping + iOS input rule (TYP-3, TYP-9, TYP-11).
4. Display tier on the answer line and three stats (needs the info lens' answer strip, INF-1/INF-5).
5. Fonts: mono fallback, then subset (TYP-6, TYP-7).
6. rem containers and em breakpoints (TYP-8).

## Caveats

- **Shared, software-GL machine:** only counts, ratios, widths and CLS values are reported; no frame-rate or user-facing timing claims. Natural-load times (#5, #32) are inflated by CPU contention and swiftshader; the *ordering* (fonts done before FCP) was the same in 4 of 4 cold runs but could differ on a real slow network.
- **Fallback test (#6, #7):** `local(Arial)` is absent on this Linux box, so the forced-FOUT test substituted Liberation Sans (metric-identical to Arial) using the exact generated `size-adjust` / `ascent-override` values read from the live CSS. Real macOS/Windows results should match for Sans and Mono (both fall back to Arial); verified only with the stand-in.
- **Forced FOUT numbers are worst cases** (fonts held back 8 s); they bound the risk, they are not what a typical visitor sees.
- **Widow census (#25):** Compare at 1440 sampled only 6 multi-line blocks (its cards had not all rendered when measured), so the 28 / 166 is a lower-confidence figure for that page; other pages are complete.
- **iOS input zoom (#29):** not reproduced on a device (no iOS here); stated from documented WebKit behaviour.
- **Apple numbers** are from apple.com CSS fetched on 2026-12-13 (class names `.typography-headline-*`, `.typography-feature-card-body`); the product pages may change. The brief's "-0.02 to -0.035 em at 48 px and up" did not match what Apple ships (-0.003 to -0.015 em); I used the measured values and flagged the Plex tracking as my own visual judgement.
- **Specimen is a proposal:** the answer-strip composition is illustrative of the *type*; its content structure belongs to the info lens. Numbers shown are real (demo-trio API data in `/tmp/claude-0/s/394161030896/scratchpad/data/compare-demo-trio.json` and the sanity numbers in COMMON.md); the sentence "in sunlight for most of 2027" is a paraphrase of 73.5 %, which is above 50 %.
- **Colour fixes** are left to the colour lens; contrast numbers here are context only.
- **Not measured:** print/PDF type, RTL, any non-Latin text, user font-size setting in Safari/Firefox (only the `html{font-size:200%}` emulation and viewport zoom emulation were run).

## Evidence files

- `/tmp/claude-0/s/394161030896/scratchpad/lens/type/type-scale.css`
- `/tmp/claude-0/s/394161030896/scratchpad/lens/type/specimen/specimen.png` (final), `specimen.html`, `phone.html`, `phone.png`, `before-phone.png`, `glyphtest.png`, `zerotest.png`
- `/tmp/claude-0/s/394161030896/scratchpad/lens/type/json/` : `census-*-d1440.json`, `census-*-m390.json`, `census-*-root200.json`, `analysis1.txt`, `analysis2.txt`, `analysis3.txt`, `fonts-inventory.json`, `natural-fout.json`, `swap3-*.json`, `jitter-overview.json`, `jitter-strings.json`, `jitter-fix-ab.json`, `orphans.json`, `zoom-*.json`
- `/tmp/claude-0/s/394161030896/scratchpad/lens/type/shots/` : `root200-*.png`, `swap-*-fallback3.png`, `swap-*-plex3.png`, `zoom-*.png`
- `/tmp/claude-0/s/394161030896/scratchpad/lens/type/scripts/` : `census.mjs`, `collector.js`, `swap3.mjs`, `natural.mjs`, `jitter.mjs`, `analyze_jitter.py`, `jitter_fix.mjs`, `orphans.mjs`, `numformats.py`, `font_inspect.py`, `subset_estimate.py`, `zoom.mjs`, `render_specimen.mjs`, `render_phone.mjs`
- `/tmp/claude-0/s/394161030896/scratchpad/lens/type/ref/` (apple.com CSS) and `live-css/app.css` (live CSS with the generated fallback rules)

## Corrections applied by verifier

Verifier log: `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-type-verify.md` (scripts and raw output in `/tmp/claude-0/s/394161030896/scratchpad/lens/type-verify/`). 14 claims re-derived; 11 confirmed, 3 partly. All measured numbers reproduced; what was wrong were three of the proposed fixes and one wording.

1. **TYP-3 quick fix and P6 (72ch / 62ch) corrected to 54ch / 48ch.** `ch` is the width of "0" (0.6 em); Plex Sans prose averages about 0.45 em per character, so 72ch is about 92-98 characters, above the report's own 75 / 90 targets. Live injection: 72ch leaves 8 of 11 Compare, 16 of 26 Data and 4 of 5 Illumination blocks above 90 characters; 54ch / 48ch gives a maximum of 72-75 on every page and no horizontal overflow.
2. **TYP-4 quick fix and P3 corrected.** The selectors `.readout .az-el`, `.pct`, `.deg` do not exist in the DOM (live scrub still showed 32 / 25 / 23 jitter steps). Replaced by `.readout dd:nth-of-type(n) > button` rules, which scrub to 0 changes. The alternative "one grid" snippet was removed from use: it breaks the layout (labels scatter).
3. **TYP-6 / P5 mono fallback stack:** removed `Consolas` (about 0.55 em, would be chosen before Courier New on Windows and create an 8 % mismatch).
4. **P5 subset:** `unicodes` extended with U+2194 and U+03C1 (both occur in API method text and exist in Plex Sans); re-run gives 88,172 B hinted / 62,684 B unhinted.
5. **TYP-7 wording:** fonts are `font-display: swap` and preloaded, so they are not render-blocking; "heaviest blocking assets" replaced.
6. **TYP-8:** added note that em media queries follow the browser default size, so the report's `html{font-size:200%}` emulation cannot validate the em-breakpoint fix.
7. **Measured table:** natural-load times flagged as contention artefacts (re-run: fonts 0.24-0.43 s, FCP 0.5-1.0 s, same ordering, swap CLS 0); contrast row 6.2-6.5:1; line-length and widow rows annotated with the verifier's reproduction and the denominator caveat.
