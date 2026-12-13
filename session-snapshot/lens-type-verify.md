# Verification log: Typography lens (TYP)

Verifier run 2026-12-13 against the live site https://lunarseye.onrender.com and the deployed source. Report checked and corrected in place: `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-type.md` (see its last section, "Corrections applied by verifier"). Scratch, scripts and raw output: `/tmp/claude-0/s/394161030896/scratchpad/lens/type-verify/`.

Method: independent scripts (own census collector, own Range-based line counter, own scrub driver, own fontTools reads of freshly downloaded live font files, own pyftsubset run). Only the fontTools library from the colleague's folder was reused, not any of their results. One browser page at a time, about 35 page loads in total, GET only. Machine shared and software GL; only counts, ratios and widths are used.

## Overall: mostly-solid

Every measurement reproduced (most exactly, to the pixel). What was wrong were three of the proposed fixes (line-length cap, read-out jitter CSS, mono fallback stack), a subset character list that would drop two glyphs used in API text, and one wording error. The score (5.5) is consistent with the evidence.

## Claims re-derived

| # | Claim (report) | My method | Result | My value |
|---|---|---|---|---|
| 1 | 5 woff2, 296,668 B, immutable 1-year cache, 5 preloads, swap | curl the live HTML, CSS and 5 fonts; sum sizes; read headers | confirmed | 49,248 + 50,600 + 66,740 + 63,020 + 67,060 = 296,668; `cache-control: public, max-age=31536000, immutable`; 5 `<link rel=preload as=font>`; `font-display:swap` |
| 2 | Plex facts: 895 / 1,049 code points, no tnum/pnum, all digits 0.6 em, Sans NBSP 0.236 / U+202F 0.118, Mono all 0.6, Mono no kern, no fvar | fontTools on the downloaded files | confirmed | same figures; Sans GSUB has no tnum, Mono GPOS = `mark` only |
| 3 | Subset: 89,280 B hinted (-69.9 %), 63,112 B unhinted (-78.7 %) | own pyftsubset run with the report's unicode list | confirmed | 88,172 B (-70.3 %) and 62,684 B (-78.9 %) |
| 3b | The subset's character set is safe for the app | grep non-ASCII in source and API JSON | partly | API method text also contains U+2194 (↔, 18x in the compare JSON), U+03C1 (ρ) and U+2207 (∇); ↔ and ρ are in Plex Sans but were outside the list; ∇ is in neither face (already falls back). List corrected |
| 4 | 6 sizes (11, 12, 13, 15, 18, 22); 12 px 62.4 %, 13 px 31.8 %, 94.2 % at 12-13; 50 unique 11 px strings | own TreeWalker census, 5 pages at 1440 | confirmed | 24,568 chars: 11 = 1.4 %, 12 = 63.6 %, 13 = 30.7 %, 15 = 3.9 %, 18 = 0.3 %, 22 = 0.1 %; 12+13 = 94.3 %; unique 11 px strings = 50 |
| 5 | Largest visible type 15 / 18 / 15 / 22 / 18; Overview and Terrain h1 is sr-only; 73.5 % is 13 px next to a 13 px label | same census | confirmed | Overview 15, Illumination 18, Terrain 15 (sr-only h1 18), Compare 22, Data 18; "73.5 %" is 13 px weight 600, "Time with direct sunlight" 13 px 400 |
| 6 | Desktop line length: 21 over 75, 19 over 90, max 258 (Compare, Data) | own per-character Range line counter on p/li/dd/dt/td/div blocks | confirmed (counts) | 21 over 75, 20 over 90, max 259 (Compare) / 255 (Data); the denominator 53 depends on block definition (mine: 28 text blocks) |
| 6b | Quick fix p, li { max-inline-size: 72ch } fixes it | injected live and re-measured | REFUTED | 72ch = about 92-98 characters. Still above 90: 8 of 11 Compare blocks, 16 of 26 Data, 4 of 5 Illumination (max 98-101). Corrected value 54ch / 48ch: max 72 / 74 / 75 / 68 chars (Compare / Data / Illumination / Terrain), 0 blocks above 75, no horizontal overflow |
| 7 | Read-out jitter: Sun az/el width changed in 32 of 129 steps (81.2-104.6 px, 23.4 px), "flat" chip moved in 23 of 129 (15.6 px), label column 0 | own scrub: 130 evenly spaced drag positions on the Overview timeline, widths per step | confirmed exactly | 32 of 129, 81.2-104.6 = 23.4 px; flat chip 23 of 129, 15.6 px; horizon 7.8 px; label column 0; `.readout` has `font-variant-numeric: tabular-nums` (no-op) |
| 7b | Jitter fix CSS (P3) takes jitter to 0 | injected the report's CSS verbatim, then re-scrubbed | REFUTED as written | `.az-el` / `.pct` / `.deg` do not exist (markup is `dd > button.inspect`): jitter unchanged (32 / 25 / 23). Keyed by `dd:nth-of-type(n) > button`: 0 changes, 0 px. The "one grid" alternative breaks the layout (dt x 483 -> 736 px, labels scattered) |
| 8 | Units: 0 NBSP / thin spaces; plain-space number+unit strings; 4 real breaks inside "100 m" / "20 m" at 390 px | regex on live DOM text, Range top comparison, 5 pages at 390 | confirmed | 157 number+unit tokens (with repeats), 157 plain space, 0 NBSP; breaks: Terrain "100 m", "20 m"; Data "20 m" x2 = 4 |
| 9 | Small-text contrast: 0 text nodes under 4.5:1 below 18 px; lowest 5.5:1; muted about 6.5:1 | own effective-background contrast pass (alpha-composited, opacity-aware) | confirmed (small nuance) | 0 under 4.5:1 on all 5 pages; lowest 5.55:1 (Compare, dim small); muted text is 6.2:1 on sidebar rows and 6.5:1 elsewhere |
| 10 | Natural load: all 5 faces loaded at FCP, swap CLS 0; mobile CLS 0.128 from MAIN / ASIDE | cold loads with cache disabled, PerformanceObserver layout-shift and paint | confirmed (times differ) | desktop x2: fonts done 0.24-0.39 s, FCP 0.68-1.0 s, all faces `loaded`, no shift attributable to fonts (total CLS 0.0044); phone x2: CLS 0.1284 / 0.1275, 0.127 from `MAIN.main` + `ASIDE.sidebar` at about 1.1-1.2 s, fonts loaded at FCP. The report's 1.7-3.2 s were contention artefacts (it said so) |
| 11 | Fallback rules: Sans = Arial 101.13 %, Mono = Arial 131.49 %; Sans matched (x1.02-1.03), Mono not (median x0.89-0.93) | live CSS; own width ratio from advance widths of Plex vs Liberation Sans on 820 real census strings (no kerning) | confirmed | rules identical; ratio Sans median 1.006 (p5-p95 0.98-1.06), Mono median 0.885 (p5-p95 0.68-0.99) |
| 12 | html{font-size:200%} phone overflow 12 / 66 / 126 / 174 px | injected style, scrollWidth - clientWidth at 390 | confirmed | Overview 12, Terrain 126, Compare 174 (Illumination 66 not re-run) |
| 13 | Apple comparator: headlines 96 / 80 / 64 / 56 / 48 px at 600, tracking -0.015 ... -0.003 em, body 17 px / -0.022 em | own regex over the saved apple.com CSS | confirmed | 96 / 80 / 64 / 56 / 48 at 600 with -.015 / -.015 / -.009 / -.005 / -.003 em; body 17 / 1.47 / -.022 em. Re-parsed saved CSS; not re-fetched live |
| 14 | 7 line-heights, 3 tracking values, 0 clamp / text-wrap / hyphens / font-feature-settings | census computed styles + grep globals.css | confirmed | line-heights 1, 1.2, 1.25, 1.3, 1.45, 1.5, normal; tracking normal, 0.44 px (chips), 2.34 px (brand); grep 0 |
| 15 | 7 text inputs at 13 px Plex Mono on phone | computed style at 390 | confirmed | 3 (Terrain) + 4 (Compare) at 13 px, 44 px tall; viewport meta does not disable zoom (a strength not mentioned in the report) |
| 16 | Widows 28 of 166 -> 10 with text-wrap | own last-line word counter, before / after injecting the report's text-wrap CSS | partly | counts reproduce (25 -> 10 on 59 blocks) but the rate (17 % -> 6 %) is denominator-dependent and the sidebar list repeats on 3 pages; Compare and Data under-sampled in both runs |
| 17 | Type-scale clamp values give 144 / 72, 56 / 32, 40 / 28, 24 / 20, 18 / 16 at 1440 / 390 | arithmetic | confirmed | 144.0 / 72.0, 56 / 32, 40 / 28, 24 / 20, 18 / 16 |
| 18 | Specimen uses real data only | compared with `compare-demo-trio.json` and the Connecting ridge timeline | confirmed | 73.5, 19.7 d (1,699,200 s), 54.2, 12.7 d, 88.3 / 5.7 d / 60.6, 46.4 / 27.5 d / 50.7; "13.8 d on a flat horizon" = 1,195,200 s astronomical longest hidden |

## Quick fixes: are they correct and harmless?

- **TYP-1 (hero and stat tokens):** arithmetic correct; specimen keeps the hero numeral neutral (no new hue), so the one-hue-one-meaning rule is not violated. Needs the info lens' layout to host it. OK.
- **TYP-2 (body 14 / 15 px, floor 12 px):** tested by overriding `--fs-1`, `--fs-2` at 12 px and `--fs-3` at 14 px (desktop) or 15 px (phone) on live pages: 0 px horizontal overflow, 0 newly clipped elements, minimum text size 12. Phone page height grows 3.7-8.4 % (Terrain 1,939 -> 2,010, Overview 2,996 -> 3,163, Compare 4,877 -> 5,289 px). OK. The 12 px floor does not touch SVG text that hard-codes px sizes (not tested).
- **TYP-3 (measure cap):** WRONG as written, corrected (54ch / 48ch, measured).
- **TYP-4 (read-out width):** the idea is right, the selectors were wrong; corrected and verified live; the grid alternative is harmful, flagged.
- **TYP-5 (NBSP in `format.ts`):** the snippet's NBSP and U+202F are real code points (checked bytes C2 A0 and E2 80 AF). No test in `apps/web` asserts plain-space "73.5 %" strings, so nothing breaks. Caveat: copy-paste of a value now carries NBSP, and aria-labels built from `value` do too (harmless to screen readers, noticeable in text search). OK.
- **TYP-6 (mono fallback):** `adjustFontFallback:false` + `fallback` array is valid next/font/local usage, but Consolas (about 0.55 em, published) listed before Courier New would be chosen first on Windows and make mono strings about 8 % narrower than Plex Mono. Removed.
- **TYP-7 (subset):** works (88-89 kB / 63 kB) but the Unicode list dropped U+2194 and U+03C1; fixed. "Blocking" wording corrected (swap + preload = not render-blocking).
- **TYP-8 (em breakpoints):** right for real browser default-size changes; the author-level emulation used in the report cannot validate it. Note added, not re-tested with a real default.
- **TYP-9 (16 px inputs on coarse pointers):** safe; also matches 28 invisible stretched checkbox inputs on Compare, where font-size is irrelevant. Phone emulation reports `pointer: coarse` true. OK, iOS zoom itself still unverified on a device.
- **TYP-11 (text-wrap):** cuts widows 25 -> 10 in my sample; harmless where unsupported. OK.

## Score consistency

5.5 / 10 with 3 majors, 0 blockers, 6 minors, 4 polish is consistent: the report itself splits it into craft about 7 and hierarchy about 3. It sits between the info lens (4) and colour lens (7), and matches the ease lens (5.5). The three majors share one root cause (no display tier and a 12-13 px reading size) plus one separate reading problem (measure); a reader could argue TYP-1 and TYP-2 are one issue, which would make it 2 majors, but nothing suggests the score should be higher than 6 or lower than 5.

## What the report did not cover (lens gaps)

1. **WCAG 1.4.12 text-spacing override** (line-height 1.5, paragraph 2x, letter-spacing 0.12 em, word-spacing 0.16 em) was not tested; only font-size 200 % and viewport zoom were.
2. **Real browser default-size setting** (Chrome "Font size: Very large", Safari / Firefox minimum size) was only emulated with an author `html{font-size:200%}`; the em-breakpoint fix is therefore unvalidated.
3. **Viewports between 390 and 1440**: tablet (768 / 1024) and wide desktop (1920 / 2560) line lengths were not measured. The pages' `.page` containers have no max width, so measure grows linearly with the window: Compare is 1,374 px wide at 1440 px, so about 340 characters per line at 1920 px (extrapolated, not measured).
4. **Text inside the evidence `<dialog>`** (method and limits for every number, where ρ, ∇, ↔ occur) and text drawn inside WebGL canvases (globe markers, terrain scene) were not censused; only DOM text on page load was.
5. **Glyph fallback for characters outside Plex** (U+2207 nabla, U+25B6 in icons, box-drawing only in CSS comments) was not mentioned; the subset risk list should come from the API JSON as well as the DOM.
6. **Real rendering engines**: no Safari / Firefox / Windows ClearType check of 12 px hinted Plex; the "do not drop hinting" advice is therefore untested.
7. **Table typography on phones** (window tables overflow 360 vs 332 px) is cited from the info lens only; no check that right-aligned numeric columns keep alignment after the proposed 14 px body.
8. **Bold and emphasis rules** inside prose (`<b>` mapped to 600) and link affordance (underline offset 3 px) were not evaluated for reading.

## Evidence files (verifier)

- `/tmp/claude-0/s/394161030896/scratchpad/lens/type-verify/lib.mjs`, `run1.mjs` (census), `run2.mjs`, `run3.mjs` (line length with and without caps), `jitter.mjs`, `jitter2.mjs` (scrub, with CSS fixes), `grid.mjs`, `natural.mjs`, `root200.mjs`, `tokd.mjs`, `inputs.mjs`, `widows.mjs`, `nbsp.mjs`, `fontcheck.py`, `subset.py`, `fallback_ratio.py`
- Raw: `census-*-1440.json`, `run2-*.json`, `run3-*.json`, `jitter-raw.json`, `natural-d.json`, `natural-m.json`, `grid-alt.png`, `fonts/*.woff2` (live downloads), `subset/`
