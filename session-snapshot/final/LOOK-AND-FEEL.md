# LUNARSEYE — colours, fonts, information, ease, fun and animation

Six specialists each measured the live site (https://lunarseye.onrender.com, 5 pages, desktop 1440 px and phone 390 px), and six independent skeptics re-checked their main numbers. Nothing in the app was changed. Full reports (each 15–90 KB, with evidence and paste-ready specs) are in the repo snapshot under `session-snapshot/` (`lens-colour.md`, `lens-type.md`, `lens-info.md`, `lens-ease.md`, `lens-fun.md`, `lens-motion.md`, plus `-verify` notes).

## Scorecard

| Lens | Score | One-line verdict |
|---|---|---|
| Colour & contrast | **7 / 10** (6.5–7 after verifier) | UI colour system is disciplined (all 55 text pairs pass AA, min 5.57:1). The 3D scenes are the problem: 76.5 % of Terrain canvas pixels are near-black; shadows are the same colour as the background. |
| Typography | **5.5 / 10** | Well engineered, but no hierarchy: 94 % of characters are 12–13 px; the key stat (73.5 %) is set at the same size as its label. |
| Information display | **4 / 10** | Data is honest; no page states its answer. 28 of 58 terms never defined; five-second test 3.2/5 desktop, 2.4/5 phone. |
| Ease of use | **5.5 / 10** | Good foundations (focus ring, no keyboard trap, Compare answers in 2 clicks). Of 10 desktop tasks: 2 clean passes, 7 partial, 0 fail. The globe swallows the mouse wheel and phone swipes. |
| Fun / delight | **4 / 10** | Three real toys (hold the Moon, scrub the lanes, Play the year) and a good what-if loop (Compare). The first 10 s have no "wow"; about half of what looks clickable does nothing. |
| Motion / animation | **3.5 / 10** | Not janky — un-animated. 0 transitions, 0 keyframes in the whole app: every change is a hard cut. Both 3D canvases render 60 frames/s even when nothing changes. |

## Why it does not yet feel like an Apple launch page

1. **No motion system.** Camera jumps in one frame when you pick a site; panels pop; the hero changes three times in the first seconds (placeholder Moon → real texture → +73 % brightness pop).
2. **No hierarchy.** Everything is 12–13 px, so nothing leads the eye. Apple pages use one huge number per screen.
3. **The answer is never said in words.** "Connecting ridge: Sun 73.5 % of 2027, longest dark spell 19.7 days (15 Apr–4 May)" exists only as table cells.
4. **Dead affordances.** Globe markers, terrain pins and the sky chart look clickable and do nothing.

## Top fixes (each one small, ordered by payoff)

| # | Fix (one line) | Lens | Effort |
|---|---|---|---|
| 1 | Add one generated answer sentence + three 48–60 px keynote numbers above every page's fold. | info, type | M |
| 2 | Add a display type tier (144/72, 56/32, 40/28, 24/20 px; weight 600; tracking −0.035 em), body 14 px, nothing below 12 px. | type | S |
| 3 | Fix 3D lighting: linear tone map ×2, ambient 0.11, a 0.35 fill lamp so shadows stop being the background colour. | colour | S |
| 4 | Lift `--muted` text from `#8d97a6` to `#a0aab8`; brighten the sky-chart Sun/Earth tracks (now 1.9:1 / 1.7:1). | colour | S |
| 5 | Moon first: preload the texture, never draw the placeholder Moon, fade the canvas in over 800 ms, ease the sunlight in. | fun, motion | S |
| 6 | Glide the camera on site change (≈0.75 s, expo-out) instead of jumping. | motion | M |
| 7 | Put both 3D canvases to sleep when nothing changes (`frameloop="demand"`), pause when off-screen or the tab is hidden. | motion | M |
| 8 | Stop the globe swallowing the mouse wheel and one-finger scroll (zoom only with ctrl/pinch). | ease | S |
| 9 | Rank and sort the 27-site list by sunlit % and Earth %; add "Dark spells" and "Earth outages" tables with dates. | ease | M |
| 10 | Make markers, pins and the sky chart respond to hover and click (ring, tooltip, select). | fun | M |
| 11 | One visible glossary + one provenance glyph with a legend (28 undefined terms today). | info | M |
| 12 | Add a "Reduce motion" setting and honour `prefers-reduced-motion`; add retry on API failure instead of "Computing…" forever. | motion, ease | S |

## Motion recipe for "smooth like an Apple launch video"

- **Only `transform` and `opacity` move** (plus 3D shader values). Never animate width/height/top/left/filter on scroll.
- **Easing set:** `ease-decelerate cubic-bezier(0,0,.5,1)` for things entering; `ease-expo-out cubic-bezier(.16,1,.3,1)` for hero and camera moves; `ease-accelerate` only for leaving.
- **Durations:** hover 80 ms · small controls 160 ms · panels 280 ms · bar/number morphs 480 ms · hero reveals 900 ms · stagger 40 ms (cap chains at 400 ms).
- **Springs:** scroll-linked values use stiffness 100 / damping 30 (smooth, no overshoot). UI feedback uses 400 / 32 (settles in about 190 ms). Marker pops use 520 / 28 (about 9 % overshoot).
- **Frame-rate independence:** all smoothing uses `x += (target − x)·(1 − e^(−dt/τ))`. Today the camera coasts twice as long at 30 fps as at 60 fps.
- **Real data first:** a tween may only move between two values the app really computed; the end of every animation is the true state.

## Light theme ("Keynote white")

A drop-in light token set was validated (115 text/background pair tests, 0 failures). Keep the 3D stage dark inside it. Five of 21 hue pairs collapse for colour-blind (deuteranope) viewers — do not rely on hue alone.

## Caveats

- Timings were measured on a shared software-rendered VM; counts and ratios are reliable, absolute speeds are not. The heaviest 3D scene was never timed on a real GPU.
- Scores are specialist judgement backed by measurements. After verification, colour is better read as 6.5–7.
