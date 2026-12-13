# LUNARSEYE - Lens: TYPOGRAPHY (issue prefix TYP)

STATUS: IN PROGRESS (restart of an interrupted run; sections are appended as measurements finish).

Scratch + evidence folder: /tmp/claude-0/s/394161030896/scratchpad/lens/type/
- scripts: /tmp/claude-0/s/394161030896/scratchpad/lens/type/scripts/
- raw JSON: /tmp/claude-0/s/394161030896/scratchpad/lens/type/json/
- screenshots: /tmp/claude-0/s/394161030896/scratchpad/lens/type/shots/


## Working notes (interim, will be replaced by the final sections)

Verified so far (all from live https://lunarseye.onrender.com on 2026-12-13, JSON in /tmp/claude-0/s/394161030896/scratchpad/lens/type/json/):
- Fonts: 5 self-hosted unsubset woff2 (Plex Sans 400/500/600 = 63,020 + 66,740 + 67,060 B; Plex Mono 400/600 = 49,248 + 50,600 B; total 296,668 B = 289.7 KiB), all `<link rel=preload as=font crossorigin>`, `font-display: swap`, `Cache-Control: public, max-age=31536000, immutable`. All 5 faces used on every page.
- fontTools 4.69.1 on the live files: static hinted TTF outlines, no fvar/STAT (no optical sizing), Plex Sans digits are tabular BY DEFAULT (all 600/1000 em) and the files contain NO tnum/pnum feature, so every `font-variant-numeric: tabular-nums` in globals.css is a no-op; GSUB has zero (slashed/dotted variants), ss01-ss06, frac, sups, subs, onum/lnum, liga (fi only); no `case`, no small caps; Mono has no kern.
- Type scale in tokens.css: 11/12/13/15/18/22 px; census shows 6 distinct sizes over 5 pages; 62.4 % of all characters are 12 px and 31.8 % are 13 px (94 % in 12-13 px); only 4.5 % above 13 px; h1 = 18 px; no display tier.
- Apple comparators fetched from apple.com CSS (2026-12-13): display headlines 48/56/64/80/96 px at weight 600, line-height 1.04-1.08, tracking -0.003/-0.005/-0.009/-0.015/-0.015 em; 17 px body tracking -0.022 em.

## Verdict
(pending)

## Measured
(pending)

## Issues
(pending)

## Strengths
(pending)

## Proposals / spec
(pending)

## Caveats
(pending)
