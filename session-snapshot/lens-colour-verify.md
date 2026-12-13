# Verification log - COLOUR & CONTRAST lens (verifier)

Report checked: `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-colour.md` (edited in place; see its last section "Corrections applied by verifier").
Scratch: `/tmp/claude-0/s/394161030896/scratchpad/lens/colour-verify/` (`vlib.py` own WCAG / APCA / CIEDE2000 / CVD library, `live.mjs`, `p3.mjs`, `p3b.mjs`, `nontoken.mjs`, `dem_check.py`, `shots/`).
Method: independent re-derivation; the colour lens' own scripts were not reused for any number below. Live site GET only, one page at a time, 11 page loads in total (/compare and /illumination for contrast; /illumination at DPR 1 and 2; /terrain; /illumination x2 with injected CSS, twice; / and /compare for non-token colours). Software-GL caveat applies (luminance and rasterisation, not frame rate).

## Overall: mostly-solid

The token-level numbers, the CVD, light-theme, ramp and lighting-prototype figures all reproduce. Three things were wrong or overstated: (1) a pixel statistic for the sky-chart Earth track, (2) the terrain headline percentage mixes in the background plate, (3) the sky-chart quick fix/P3 CSS makes the chart worse. COL-3's severity is too high for a text pair that passes AA.

## Claims checked (14)

| # | Claim | How I re-derived it | Result |
|---|---|---|---|
| 1 | M1: 55 pairs / 1691 nodes, 0 fail AA, min 5.57:1; muted 844 nodes (50 %), fg 791 | Re-computed all 55 ratios from the dataset with own WCAG (0 mismatches), re-grouped nodes; own live DOM walk on /compare (273 nodes) and /illumination (360): muted 56 % / 50 %, fg 36 % / 49 %, 0 nodes < 4.5, min 6.2 (my walk does not model the gradient tint that gives 5.57; 5.57 recomputed from `#112222`) | confirmed |
| 2 | M3/M4: APCA fg Lc -93.5, muted -45.3; 852 nodes < Lc 60; 886 nodes <= 12 px, 614 muted | Own SAPC 0.0.98G-4g: -93.53 / -45.35; counts re-summed from rows | confirmed |
| 3 | M13/COL-9: surface steps 1.049 / 1.049 / 1.081, hairline 1.22, primary hover dE00 2.9, Obsidian 1.090 / 1.058 / 1.073, cobalt 25.2, amber 15.2 / 10.0 | own colour lib | confirmed (but the Obsidian gain is small, raised->hover step falls; noted) |
| 4 | M5: muted 6.51 -> 3.78 at 55 % brightness, control-line 3.88 -> 2.45, #a0aab8 -> 4.62 | replicated the model exactly; then varied it: no veil 4.15 / 2.65 / 5.11; backlight at 35 % of peak 2.80 / 1.94 / 3.34 | partly - arithmetic right, magnitude model-dependent (direction robust); severity reduced |
| 5 | M6 / COL-2: Sun track 1.94:1, Earth 1.72:1 (alpha .28) | composite `#493d20` / `#20394b` over `#020305` = 1.937 / 1.718 | confirmed (token level) |
| 6 | M6: "78 % / 51 % of Sun / Earth band pixels < 3:1 (median 2.24 / 2.19)" | Fresh live captures of the sky chart at DPR 1 and 2 plus the colour lens' own 1x crop and the audit's 2x crop. Sun: median 2.25 (DPR1, 82 % < 3) and 1.91 (DPR2, 98 %). Earth: DPR 2 `#1f384a` 1.69:1; DPR 1 `#68bcfd` median 10.1, 1.9 % < 3:1. The 51 % came from grid lines (b-r > 12 mask catches `#2a3441`). Mechanism: path of 8 761 separate 1 px vertical bars, `stroke-opacity .28`; at DPR 1 the bars composite on each other, at DPR 2 the stroke is the true union | **refuted for Earth (DPR-dependent), confirmed for Sun** |
| 7 | M7: legend vs rendered area dE00 13.6 (Sun), 16.2 (Earth) | `#ffd166`@.75 and `#6cc3ff`@.7 over `#0b0f14` -> `#c2a052` / `#4f8db8`; dE00 13.64 / 16.16 | confirmed |
| 8 | M8 / COL-1: 76.5 % of terrain canvas < L* 10; floor L* 1.7 vs plate 0.8; model floor 1.75 | Fresh live render of /terrain (HUD hidden), own pixel classification: 76.5 % exact; plate (2,3,5) = 19.2 %; flat floor (7,6,5) = 47.4 %; unlit ground = 57.3 % of canvas (70.9 % of terrain pixels). Analytic ACES with three r187 matrices: ambient 0.09 -> sRGB (7,6,5), L* 1.75 = measured pixel. At 55 %: 71.2 % within 2 L* of plate incl. the plate; 52.0 % of canvas without | **partly** - cause and conclusion confirmed; headline % includes the plate |
| 9 | M11 / COL-1 fix: deployed ACES 79.7 % cells < L* 10; mode I 0.0 %, median 29.3, p5 25.8 | Re-implemented from scratch on `data/scene-384.json` (own normals, ray-march shadows, ACES): current 79.75 % (72.7-87.2), mode I 0.00 %, median 29.28, p5 25.78, min 16.11; ambient-only floor L* 16.1 analytic; lit vs unlit median L* 40.4 vs 28.6 (separation kept, 99.5 % of lit cells above unlit p95) | confirmed |
| 10 | COL-1 fix snippet validity | R3F 9.8.2 source: `gl.toneMapping` given -> default ACES skipped, `applyProps(gl, glProps)` sets exposure; terrain markers `toneMapped={false}` (`terrain-scene.tsx:109-130`) | confirmed |
| 11 | COL-2 quick fix / P3 CSS "lifts 1.94/1.72 to 13.3/10.0" | Injected the exact P3 CSS in my own browser session on the live chart (DPR 1 and 2) | **refuted as a fix**: numbers are met, but the Sun band becomes a solid slab, hides the Sun-now dot (hollow ring) and the Earth crossing. Replacement tested (Sun 2 px .55, Earth .9, Earth painted last): Sun 4.59:1, dot vs band 3.12:1, Earth 8.7:1, same at both DPR |
| 12 | M12 CVD: 5 of 21 pairs < dE00 12 (Earth/MODEL 1.5 deutan, brown/critical 3.6, Earth/ok 6.7, Sun/caution 7.9, critical/caution 9.8), 17 under achromat; chrome hue 262-269, C* 3-10 | Machado 2009 sev 1.0 in linear RGB + own CIEDE2000 | confirmed (exact) |
| 13 | M17 light theme: 115 tests 0 fail; brief's `#6e6e73` fails on hover (4.15) and best tint (4.02); light alpha .28 tracks 1.49 / 1.51 | recomputed all 115 pairs (max deviation 0.005, 0 failures); brief colours; composites | confirmed. Viewed light renders: valid. Note the 1x light render shows a saturated Earth band, so "1.51:1 in light" is again a DPR-2-only statement |
| 14 | M19 ramps (L* steps, ratios, min adjacent dE00 under 5 vision types, monotone L*) | own CIEDE2000 + CVD | confirmed. Not mentioned: ramp-sun steps 4-5 are 14.4 / 12.3 dE00 from `--horizon` brown |
| 15 | M2: only literal hex in source is icon.svg; "14 non-token colours, all alpha composites" | grep of deployed-src; live computed-style walk on / and /compare: only 3 alpha composites (ok 10 %, critical 9 %, HUD .88) plus UA defaults (SVG default fill black x885, hidden checkboxes `buttontext` white x27) | confirmed in substance. Footnote: `moon-shader.ts:210` hard-codes a warm tint `vec3(1.0,.98,.95)` and `NIGHT_FLOOR` (not hex) |
| 16 | COL-5 semantic drift (best/worst = rank, shaky = caution, los-clear green) | source lines `globals.css:297,345-349,365-367,373`; `compare.tsx` computes best/worst as rank (leaders/trails), glyph titles "Best or tied" / "Worst" | confirmed |
| 17 | COL-11: no prefers-*/forced-colors/::selection; checkbox is hidden so no UA accent | grep on deployed-src | confirmed (selection colour itself still unverified, as the report says) |
| 18 | COL-4: globe night side swallows the marker cluster; 32.8 % < L* 10 | Viewed `dark-desktop-overview-globe-nohud.png` (canvas fully filled by the Moon, no plate); `NIGHT_FLOOR` line 25; ACES floor for 0.045 -> L* 2.9-4.0, 0.10 -> 10.1-13.1 | confirmed; target L* >= 12 is met only for the brighter albedo, so tune on a GPU as the report says |

## Quick fixes

- COL-1 (Linear x2, ambient .11, 0.35 fill): correct, verified numerically and against R3F source. Caveats added: mid-grey shadows (display choice), HUD / pin halo re-check, the fill lamp is optional for the 0 % < L* 10 result.
- COL-2 / P3: **wrong / harmful** (solid gold slab, hidden Sun dot, hidden Earth crossing; `.sky-track.hidden`, `paint-order` and dash advice are no-ops or break). Replaced by a tested block.
- COL-3 / P2 (`--muted #a0aab8`, `--control-line #7a8797`): correct, not harmful; side effects listed (placeholder distinction, CALC chip, 36 uses). Does not reach the APCA minima cited.
- COL-4 (NIGHT_FLOOR 0.10): plausible, needs GPU tuning (stated).
- COL-5 / P5 (neutral rank marks, neutral "shaky" glyph, `.los-clear` not green): consistent with the one-hue-one-meaning rule; no conflict found.
- COL-7 / P4 (light theme): tokens valid; "drop-in" is true for CSS only, WebGL re-key and HUD colour are required (the report says so). Data page / mobile untested.
- COL-9 / P7 (Obsidian): safe, gain overstated (1.049 -> 1.090).
- COL-10 (neutral greys): safe.

## Score check

Sub-scores 8.5 / 6.0 / 3.5 / 5.0 with unstated weights. 7.0 needs UI >= ~55 %. With two confirmed majors (COL-1, COL-2 Sun part) and a 3.5 hero-scene sub-score, 6.5-7.0 is defensible, 7.0 is at the generous end. COL-3 is not a major.

## Missing from the report (for this lens)

1. **Device-pixel-ratio / rasterizer dependence of the sky chart** (new): same CSS renders the Earth track at 1.7:1 (DPR 2) or about 10:1 (DPR 1). Any contrast number for thousands of overlapping thin strokes must state DPR; the fix should remove the dependence (done in the replacement block).
2. Ambient-light model: only a dim-room (0.7 % veil) case; no bright-ambient / outdoor phone case, although mobile was inventoried.
3. Interaction of the proposed 3D lighting with overlays: HUD alpha .88 and pin halos over the brighter ground were not re-measured after P1.
4. Light theme for /data, mobile, hover/focus states, evidence drawer not rendered (the report discloses this in Caveats).
5. Real-GPU rasterisation (AA, shadow filtering) untested; everything is SwiftShader.
6. Hard-coded non-token colour in the globe shader (warm tint) and its effect on a light theme; `color-scheme: dark` scrollbar/UA widgets in light.
7. Wide-gamut / HDR displays and `forced-colors` not examined (selection and Windows HC flagged "unverified" already).
8. No check of the Data page's tables beyond the DOM walk; no per-chip evidence-kind contrast after the muted change (CALC vs DERIVED).
