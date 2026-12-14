# QA report: AREA theme (light/dark contrast and canvas lines)

Build under test: `app/dist` via `vite preview` on a private port (stopped afterwards). All network calls were the harness mocks; no live NASA calls.
Scripts, raw data and screenshots: `/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/theme/` (nothing inside `app/` was touched).

## Verdict

**Nothing vanishes in light mode.** Canvas wireframe, rings, nodes, streaks, mission geometry, cards, text and controls are all present and legible in light at 1440x900 and 390x844, in every section and in all three mission scenes. Canvas stroke contrast in light is on par with dark. No element is stuck in the wrong theme.

There are **5 real findings** (1 medium, 4 low) plus 3 theme-neutral overlap items and 3 nits. Everything else passes. Nothing is a blocker.

| # | Severity | Finding |
|---|---|---|
| 1 | Medium | Header secondary text (nav links, clock, "/ Telemetry", inactive Sun/Moon icon) drops below AA when a picture of opposite polarity scrolls under the glass header. Light over the dark APOD: 3.05:1. Dark over a bright APOD: 2.40:1. |
| 2 | Low | Light-mode secondary text (`#6E6E73`) on the stage's blue glow is 4.35 to 4.46:1 (needs 4.5). Hero sub-heading, "Skip to telemetry", "Distance from Earth". |
| 3 | Low | Dark-mode header text over the cobalt glow: 4.44 to 4.46:1 (needs 4.5). |
| 4 | Low | Light-mode amber trajectory lines peak at 2.8 to 3.3:1 (dark: 4.5 to 6.2). |
| 5 | Low | APOD card "Live / Cached / Reference" label sits on the raw image with no chip. On a bright picture it measures 2.24:1 (white on light grey). Theme-independent. |

## What was run

- Screenshots, 13 states per theme per viewport (hero 0 and 60%, stage 1/2/3 mid, bento x3, missions + each of the 3 tabs, footer), DPR 1: `shots/{d1440|m390}-{dark|light}-{state}.png` (52 PNG). Contact sheets: `sheet-d1440-dark.png`, `sheet-d1440-light.png`, `sheet-m390-dark.png`, `sheet-m390-light.png`.
- Canvas pixel sampling (`cv.mjs`, `analyze_cv.py`, `analyze_particles.py`): for 12 scroll states x 2 themes x 2 viewports (48 captures) the canvas `getImageData` (colour + alpha) was composited over a background-only screenshot (canvas, header, main and footer hidden), then per-pixel WCAG contrast of stroke vs the background it sits on. Strokes were separated by colour (neutral wireframe/rings/particles, accent blue, amber) and by a high-pass on alpha so glows and disc fills are excluded. Method check: composite vs real screenshot mean abs error 2.0 to 3.7 levels of 255.
- Text and icon pairs (`text.mjs`, `analyze_text.py`): every visible text node and SVG icon at 24 scroll/tab states x 2 themes x 2 viewports (1578 measurements after dropping `sr-only` and mid-animation items). Foreground = computed colour x alpha x ancestor opacity. Background = median (and 5/95th percentile worst pixel) of a screenshot taken with all text made transparent, so glass, glow, canvas and images are included. Thresholds: 4.5:1 text, 3:1 for text of 24 px+ (or 18.66 px bold) and for icons.
- Dynamics (`dyn.mjs`, `lag.mjs`): per-frame sampling across a live theme toggle in both directions, first paint with no stored choice, toggle while the canvas is stopped, reduced motion stills, popovers, mobile menu, and a worst-case bright APOD image (`bright.mjs`, `bright_card.mjs`).
- Non-text UI (`ui.mjs`): tracks, pills, card edges.

## 1. Canvas strokes and particles vs background (pixel sampling)

Per-theme medians over the 12 scenes (desktop 1440x900; mobile in brackets). Ratio = composited stroke pixel vs the pixel behind it.

| Class | Dark p50 / p90 / p99 | Light p50 / p90 / p99 | Reading |
|---|---|---|---|
| Neutral wireframe, rings, nodes | 2.50 / 4.98 / 11.5 (3.36 / 5.83 / 14.5) | 2.48 / 4.92 / 8.85 (2.95 / 5.32 / 10.4) | Parity. Light is slightly better on faint pixels: share below 1.3:1 is 4% (light) vs 15% (dark). |
| Accent blue lines | p99 1.7 (stage scenes 5.4 to 6.1) | p99 2.2 (stage scenes 4.5 to 5.3) | Parity. Quiet by design outside stage 1/2/3. |
| Amber lines | p50 2.1, p99 4.1 (max 5.9) | p50 1.8, p99 2.5 (max 3.3) | **Weaker in light, see finding 4.** |
| Particles / star dust (isolated blobs, peak per blob) | p50 about 2.0, p90 about 5.3, max 11 to 16 | p50 1.66, p90 1.7 to 2.0, max 4.2 to 5.8 (mobile hero 3.75) | Present but flatter in light (about 2.7x lower peak). Decorative, no AA requirement. |

Line-pixel count per scene is nearly identical dark vs light (total 349k vs 365k desktop, 138k vs 142k mobile), so no scene loses geometry in light. Per-scene numbers: `cv_results.json`.

Design values behind this (`src/styles/index.css`): dark stroke 245/245/247 at 0.5; light stroke 29/29/31 at 0.62, width 1.2. The light front wireframe peaks at about 4.7:1, back-facing lines at about 1.9:1 (intended depth cue).

### Finding 4 (Low): light amber trajectory lines under 3:1
- Evidence: amber p99 in light is 2.06 to 3.29 across scenes; in the Perseverance scene (`d1440-light-m2`) 6,584 amber pixels have p50 2.06, p99 2.87, 0.1% at 3:1 or more. Dark is p99 5.88 there. The colour at full alpha would give about 4.8:1; the stroke alpha pulls it under 3: `engine.ts:508` sets `globalAlpha = a * lineA * 1.15` for accent/amber front lines, i.e. 0.71 x the polyline alpha `a` in light (`--cv-line-a: 0.62`, `index.css:230`), versus 0.575 x `a` on a black background in dark where a light amber needs far less alpha to pop.
- File: `src/styles/index.css:229` `--cv-amber-line: 176 92 0;`
- Fix: darken so the peak clears 3.5:1 at the current alpha, e.g. `--cv-amber-line: 120 56 0;` (about 3.6:1 at alpha 0.65). If the burnt-brown hue feels heavy, instead keep the colour and give the amber style its own alpha at `engine.ts:508`, e.g. `style === S_AMBER ? Math.max(lineA * 1.15, 0.9) : ...` (about 4:1 at full polyline alpha with the current `176 92 0`).

### Nit: particles in light (optional)
- File: `src/styles/index.css:233` `--cv-part-a: 0.62;`
- Evidence: peak particle contrast in light is about 2.7:1 for the nearest bucket, 1.8:1 and 1.4:1 for the far buckets (dark: 6.6, 3.1, 1.7). `BUCKET_A = [0.26, 0.42, 0.7]` at `engine.ts:798` times `partA`.
- Fix if you want the dust to read as in dark: `--cv-part-a: 0.8`. Safe to skip.

## 2. Text and icon contrast

Result per theme and viewport (fail = below threshold on the median background):

| Theme / viewport | Measurements | Failing | Min text | Min icon |
|---|---|---|---|---|
| dark 1440 | 436 | 3 (all header text over cobalt glow) | 4.44 | 3.33 |
| dark 390 | 353 | 0 | 4.86 | 3.33 |
| light 1440 | 436 | 6 distinct (9 instances) | 3.05 | 3.32 |
| light 390 | 353 | 2 | 3.10 | 2.85 |

Everything else passes, including: headline/body on page and card, secondary on card, link, amber status text, popovers (status popover and mobile menu checked visually in both themes), footer, mission stats, and white-on-image text on the mock APOD. The build's own `contrast-table.md` figures are consistent with what was measured on flat backgrounds.

### Finding 1 (Medium): translucent header text fails when a picture of the wrong polarity is behind it
- Where it happens: the glass header (`--c-glass`) is 78% white in light, 72% near-black in dark, so whatever scrolls under it tints it. The APOD card is the only image, and it is dark in the mock.
- Evidence light (dark APOD, `d1440-light-tele2/tele3`, `m390-light-tele2`): "/ Telemetry" 3.05:1, "Overview" 3.05, "Orbit" 3.06 (header bg about 201/200/205); on mobile the inactive Moon icon in the toggle is 2.85:1 (needs 3) and "/ Telemetry" 3.10. Screenshots: `shots/d1440-light-tele2.png`, `shots/m390-light-tele2.png`.
- Evidence dark (bright APOD, `bright.mjs`; image mean 199 which is plausible for real APODs of the Moon, Sun, nebula wide-fields): "Overview" 2.40, "Orbit" 2.56, "/ Telemetry" 2.81, mobile Sun icon 2.67:1. Light with the same bright image: 4.23 to 4.41 on "/ Telemetry" and "Orbit". Crops: `dyn/T5-bright-apod-dark-header.png`, `dyn/T5-bright-apod-light-header.png`, numbers in the `tx2/` data.
- Root cause: all header chrome uses the mid-grey token `text-fg-2`, which was only validated against the page/card colour.
- Files: `src/components/Header.tsx:20` (UTC clock), `:110` ("/ Telemetry"), `:120` (nav links); `src/components/ThemeToggle.tsx:22-23` (Moon/Sun icons); `src/components/StatusDot.tsx` label uses `micro` (also fg-2).
- Fix (small, keeps the spec tokens for body copy): add a header-only token with higher contrast and use it in those four places.
  ```css
  /* index.css, dark block */   --c-nav: rgba(245, 245, 247, 0.8);
  /* index.css, light block */  --c-nav: rgba(29, 29, 31, 0.8);
  ```
  ```ts
  // tailwind.config.ts colors
  nav: 'var(--c-nav)',
  ```
  then replace `text-fg-2` with `text-nav` on the header lines above (keep `hover:text-fg`). Resulting ratios: dark page 11.0, dark over cobalt glow 9.9, dark over bright APOD 6.2, light page 8.8, light over dark APOD 6.3, light over bright APOD 7.8. Add `--c-nav` to the `@property` list and the `:root` transition-property at `index.css:241` so it fades with the theme.
- Alternative: raise `--c-glass` opacity, but that only helps partly (a dark glass at 0.88 over a bright image is still about 3.6:1) and loses the Apple glass look.

### Finding 2 (Low): light secondary text on the blue stage glow, 4.35 to 4.46:1
- Evidence (`d1440-light`): hero sub-heading "Asteroids, Mars and the space station..." 4.35:1 on bg 232/238/248 (`shots/d1440-light-hero0.png`); "Skip to telemetry" in stage 1 4.46; "Distance from Earth" (mission 3) 4.44. Same text on white is 5.07.
- Cause: the cobalt glow (`--glow-cobalt` light 0.10, `index.css:220`, plus the canvas halo at `--cv-glow-a: 0.55`) tints the area under the text, and `#6E6E73` has only 0.57 of headroom on white.
- File: `src/styles/index.css:206` (`--c-fg-2: #6e6e73;` light block).
- Fix: `--c-fg-2: #68686d;` in the light block (2 steps darker, visually the same). Ratios: 4.75 on the glow, 5.54 on white, 5.09 on the F5F5F7 card, 4.95 on the segmented track. If you want to keep the owner's literal token, apply the darker value only to stage copy: `.lede` (`index.css:352`), `.callout-label`, `.callout-body`, `.micro` inside `#orbit` and `#missions`.

### Finding 3 (Low): dark-mode header text over the cobalt glow, 4.44 to 4.46:1
- Evidence (`d1440-dark`): "Missions" 4.44 (stage 1), "Telemetry" 4.44 (mission 1), "UTC" 4.46. Header bg tints to 21/34/50 when the globe halo is behind it; `#86868B` on that is just under 4.5.
- Fix: covered by the `--c-nav` change in finding 1. No separate change needed.

### Finding 5 (Low, theme-independent): APOD provenance label has no backing on a bright image
- Evidence: with a bright image (mean 199) "Live / Cached / Reference" text, white at 85%, measures 2.24:1 (median) and 2.06 (worst pixel), both themes; on a pure white pixel it would be 1.0:1. The date badge above it is fine because it has a `bg-black/60` chip; the provenance label under it has none, and the top of the scrim gradient is only 10% black. Screenshot: `tx3/d1440-light-A.png` (label top right of the card is barely visible).
- Files: `src/components/cards/ApodCard.tsx:60` (scrim gradient), `:64-70` (header row); `src/components/cards/CardShell.tsx:21-22` (`onImage` styling).
- Fix, one line in `CardShell.tsx:21`: give the on-image variant the same chip as the date badge:
  ```tsx
  className={`micro inline-flex items-center gap-1.5 whitespace-nowrap ${onImage ? 'rounded-full bg-black/60 px-3 py-1.5 !text-white' : ''}`}
  ```
  Also acceptable: raise the top stop of the gradient at `ApodCard.tsx:60` from `rgba(0,0,0,0.1)` to `rgba(0,0,0,0.45)`.
- The title, caption and credit pass on the bright image (10.5 to 13.8:1 median), thanks to the 0.72 to 0.88 bottom scrim.

## 3. Behaviour across theme changes ("stuck in the wrong theme")

| Check | Result |
|---|---|
| First paint, no stored choice, system light | `data-theme=light`, body 255/255/255, `theme-color` `#ffffff`, no flash (inline script in `index.html` runs before CSS). Pass. |
| Toggle dark to light and light to dark at stage 2 (canvas running) | Canvas palette converges: stroke colour 239 to 27 (dark to light) and 27 to 239 (light to dark); body 0 to 255 and back. Pass. |
| Toggle while the canvas is stopped (in the bento), then scroll back to the orbit | Stroke colour correct on return in both directions (27 in light, 239 in dark). No stale palette. Pass. |
| Reduced motion, both themes (hero, static stage cards, missions) | Stills render with correct palette; static stage cards use `bg-surface`. Pass (`dyn/T4-reduced-*.png`). |
| Hard-coded colours that bypass tokens | Only the APOD card (white text on image, black scrim, `bg-black/60` chip) and `ctx.fillStyle = '#000'` for the destination-out hush (alpha only). All intentional. |
| Popovers and mobile menu in light | `--c-pop` white with shadow; text 16.8:1. Pass. |
| Non-text UI parity | Unfilled stage tick track 1.12:1 in both themes; toggle pill and mission tab track 1.12 to 1.27 in both; bento card vs page 1.09 dark, 1.03 to 1.09 light. These are the spec's own tokens (`#F5F5F7` on `#FFFFFF`, 6% hairline) and read through shadow/hairline in the screenshots. Nothing in light is weaker than dark by more than about 0.07. |

### Nit: mid-crossfade dip (inherent to a colour cross-fade)
- Evidence (per-frame, `dyn/results.json`): the canvas palette eases with its own curve (`dampFactor(0.16)` in `engine.ts:459`) while the page background uses the CSS cubic-bezier over 500 ms, so strokes cross the background colour once: stroke contrast is below 1.5:1 for about 25 ms (dark to light, t 307-331 ms) and about 55 ms (light to dark, t 387-442 ms), minimum 1.0 and 1.09. DOM text that follows `--c-fg` dips once around the 50% point because text and background swap luminance at the same time (`h1dip.mjs`): the hero headline is below 3:1 for about 25 to 50 ms (min 1.14:1), secondary text for about 120 ms (min 1.09:1), both directions. That is the normal behaviour of any dark/light cross-fade and short enough not to read as a glitch.
- Latent hazard, not currently visible: `body { @apply transition-colors duration-500 }` (`index.css:254`) also transitions `color`, so `body`'s own text colour lags `--c-fg` by about 0.5 s (measured: body colour still 235 at 430 ms when `--c-fg` is already 34). No visible element currently inherits it (checked: every on-screen text colour at t=430 ms matched a token, none matched the lagging body value), but any future unstyled text would be near-invisible for about 400 ms. One-line hardening: replace `@apply transition-colors duration-500;` with `transition: background-color 0.5s cubic-bezier(0.4, 0, 0.2, 1);` on `body`. Note the spec asks for `transition-colors duration-500`, which stays true on `body` background and the other `--c-bg` consumers.

## 4. Theme-neutral overlap items (same in dark and light, listed because they affect legibility)

1. **Globe wireframe crosses the hero sub-heading at 1440x900.** `shots/d1440-light-hero0.png` / `d1440-dark-hero0.png`: the globe's top edge sits at y about 555 to 620 behind "Asteroids, Mars and the space station, set like a product launch. Scroll to fly the orbit." Ink covers 5.8% (dark) / 4.1% (light) of that text box; the glyph-vs-line contrast at crossings is 1.24 (dark) / 1.41 (light). In light the lines are almost the same grey as the text (`#6E6E73`), so the merge is slightly more noticeable. Fix: lower the hero globe a little when `H/W` is wide (the build already lowers it below 760 px tall), or raise the hero hush from `0.6 * heroText` to about `0.85` at `engine.ts:1219` and enlarge its radius at `engine.ts:1300` (`Math.max(W * 0.42, H * 0.34)` to `Math.max(W * 0.5, H * 0.42)`).
2. **Mission copy scrolls but the hush does not.** `engine.ts:1229-1231` paints the mission hush at a fixed viewport-bottom position. When the mission section is scrolled up (footer approaching, `shots/d1440-*-end.png`) the dashed Sun-Earth line / globe crosses the stat strip: 30% (dark) / 20% (light) of the "Distance from Earth" label box is ink, glyph-vs-line contrast 1.0 at the worst crossing; "7.66 km/s" and "51.63" in the ISS scene are crossed by wire lines in the same way. At the centred mission position (`shots/*-mission1..3.png`) it is clean. Fix: anchor the mission hush to the stats row (use the section's bounding top relative to the viewport, which the engine can read from the same `mission` progress it already gets) or fade the canvas out as `mission` progress drops after the section passes centre.
3. **Wire lines through stage callout titles.** A 1 px orbit line crosses the bold titles in stages 1 and 3 at 1440 (the blue transfer arc through "Near-Earth Asteroid Trajectory Tracking" in `shots/d1440-light-s3.png` and `d1440-dark-s3.png`; the globe edge through "Deep Space Network" in stage 1: min glyph-vs-line contrast 2.74 dark / 2.15 light for that 52 px title). Legible, flagged only because it is the busiest area. Same hush lever as above.

## 5. What passed (evidence)

- Hero, stage 1/2/3, bento, mission 1/2/3 and footer all render with visible geometry and readable text in light at both sizes; screenshots listed above.
- All 12 canvas scenes x 4 combos have neutral wireframe p99 at or above 5.26:1 (light min 5.58 mobile, 5.73 desktop).
- No horizontal-lines-vanish case in light: share of neutral stroke pixels under 1.3:1 is lower in light (median 4% desktop, 3% mobile) than in dark (15%, 8%).
- Stage chrome (ticks, "Skip to telemetry"), header status dot and live/partial/idle dots, links, amber status text, focus ring tokens, popovers and mobile menu: no failures in either theme.
- `prefers-color-scheme` first paint, stored choice, toggle with the canvas stopped, and reduced motion all land on the correct palette.

## Reproduce

```
cd /tmp/claude-0/s/394161030896/scratchpad/showcase/app && npx vite preview --host 127.0.0.1 --port 38541 --strictPort &
cd ../qa/theme
node shots.mjs; node cv.mjs; python3 analyze_cv.py; python3 analyze_particles.py
node text.mjs; python3 analyze_text.py; python3 analyze_overlap.py
node dyn.mjs; node lag.mjs; node h1dip.mjs; node bright.mjs; node bright_card.mjs; node ui.mjs
```
(`common.mjs` pins the base URL to port 38541 and reuses the mock harness in `../../tests/harness.mjs`.)
