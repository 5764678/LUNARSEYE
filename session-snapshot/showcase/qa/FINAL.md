# FINAL: independent verification of the NASA showcase after the fixer pass

App: `/tmp/claude-0/s/394161030896/scratchpad/showcase/app`. Verified in a clean copy at `/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/verify-clean` (tar copy without `node_modules` and `dist`, then `npm ci`, typecheck, lint, build). Test scripts, raw JSON and screenshots: `/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/final-verify/` (`shots.mjs`, `scrub.mjs`, `fail.mjs`, `overflow.mjs`, `reduce.mjs`, `axe.mjs`, `friction-*.mjs`, `tab.mjs`, montages `m-*.png`, frames in `shots/`).

## Verdict

**PASS: ship.** Every key check re-run from a clean install is green, and none of the medium findings I could re-test (invisible focus, empty `#orbit` landing, frozen canvas after a reduced-motion flip, header contrast per the contrast script, "Live" over nominal ISS data) is still reproducible. Not re-measured here: the pixel-budget governor and the fixer's card-height (CLS) reserves. What remains is low-severity polish plus two items that are only partly mitigated (Space/PageDown stepping, reload scroll restoration). Details below. Chromium only, software raster, mocked NASA endpoints (see "Not verified").

| Check | Result |
|---|---|
| `npm ci` | ok (2 dev-only advisories: esbuild dev-server moderate, vite chain high; `npm audit --omit=dev` = 0 vulnerabilities, so none reach the shipped bundle) |
| `npm run typecheck` / `lint` (max-warnings 0) / `build` | exit 0 / 0 / 0. JS 368.16 kB (123.10 kB gz), CSS 31.38 kB (7.97 kB gz) |
| `npm run contrast` | exit 0, all rows pass |
| Clean build vs `app/dist`, clean `src` vs `app/src` | byte-identical (same asset hashes `index-DRVM3Cvg.js`, `index-Cxvx1yye.css`) |
| Screenshots, light and dark, 1440x900 and 390x844, every section (hero, 3 stages, bento top/middle/bottom, ISS, Perseverance, JWST, footer) | 44 frames viewed; correct theme everywhere, nothing missing or stuck in the wrong polarity, no clipped or unreadable text |
| Scrub callouts at 1366x768 and 390x844 (dark and light), 41 steps each; plus 320x568, 844x390, 360x640 | 0 overlaps with header, stage ticks, "Skip to telemetry", viewport edges or each other; at most 1 callout visible at any step; stage pinned at top 0 in all 41 samples; min clearance under header 120 px (320x568) to 424 px; min side margin 10 px (844x390), 14-19 px elsewhere |
| API failure injection: APOD 503, ISS blocked (`blockedbyclient`), both, and all-down, at 1440x900 dark and 390x844 light | Reference APOD image/title renders, ISS card shows "Modelled / Nominal value, no live reading", status reads "Partly live" or "Reference" truthfully, 0 broken images, 0 overflow, 0 page errors, 0 app-originated console messages. The only console lines are Chromium's own "Failed to load resource" for the requests I deliberately failed |
| Horizontal overflow: 8 viewports (320 to 1920) x 2 themes x motion and reduced, scrolled through whole page | 0 px everywhere |
| Reduced motion (load reduced, 1440 and 390, both themes) | No sticky stage, 3 stage cards, hero opacity 1, canvas static over time, transitions ~0, `#orbit` anchor lands 64 px under header, mission tabs work; Normal -> reduced -> normal flip restores the pinned scrub with callout 1/2/3 at opacity 1 and the canvas animating at each stage |
| axe-core (wcag2a/aa/21aa/22aa + best-practice on hero), 1366 and 390, both themes, reduced (whole page) and normal (hero, each card centred, missions) | 0 violations in all 16 runs |
| Keyboard Tab walk | Every stop effective opacity 1.00 with a 2 px outline, including "Skip to telemetry" and the three stage-tick buttons |

Probe artifact: the only console warning I saw (`willReadFrequently`) was caused by my own `getImageData` canvas hash probe, not by the app.

## What was fixed (re-verified unless stated)

- **Theme:** header text uses a polarity-safe `--c-nav` token; light secondary text darkened (stage glow now 4.75:1); light amber trajectory passes 3:1; APOD provenance chip has a dark backing; reduced hero wireframe collision; canvas fades out before the footer. (Contrast script passes; screenshots confirm.)
- **Scroll:** invisible focus on "Skip to telemetry" fixed (Tab walk above); `#orbit` and the hero arrow now land inside stage 1 (progress 0.125, callout 1 at opacity 1); 320 px tick/skip collision gone (0 overlaps at 320x568); short-viewport callout fallback (0 overlaps at 844x390, 320x568).
- **Canvas:** reduced-motion toggle no longer freezes the canvas (flip test); pixel budget and slow-frame governor, runtime DPR watcher, velocity-spring restDelta, first frame in layout effect (code-reviewed from FIXLOG; not re-profiled, no GPU here).
- **Data:** no more "N objects" with "No close approaches"; card heights reserved so live data does not resize cards; ISS "Live" no longer shown over nominal numbers; stale ISS fix rejected; refresh/retry logic; km/LD formatting, null diameters, https upgrades; "Connecting" state replaces the amber first-paint flash (timeline: Connecting at ~110 ms, Live at ~190 ms).
- **Code/a11y:** footer date contrast, "Light mode" label matches its accessible name, popover closes on focus leave, dead tokens removed, README/CREDITS corrected, `.gitignore`, engines field.
- **UX:** clickable stage ticks (land at progress 0.18 / 0.51 / 0.835 with callout 1 / 2 / 3 at opacity 1); scroll-spy with `aria-current="location"` on all four sections; deep links `#orbit`, `#telemetry`, `#missions` land correctly after React mounts; "24+ hours"; Telemetry and Inclination glossary terms; rover instruments explained; glossary underline in link blue; temperature labelled "Apr 2021 range"; mission panels no longer ghost; left edges aligned (header, bento, mission copy, footer all at x=152 at 1440); NEO count left-aligned; UTC clock in the mobile menu; hover rules only inside `@media (hover: hover)` (0 unconditioned `:hover` rules, 5 inside the media query).

## Remaining issues

| # | Sev | Issue | Quick fix |
|---|---|---|---|
| 1 | Low-Med | Space/PageDown still skip stages. From the top at 1366x768, presses land at 672 / 1344 / 2016 px with callouts 0/0/0, 0/0.57/0, 0/0/1: stage 1 is never shown at full opacity, stage 2 at 0.57. Wider windows helped wheel dwell but a 672 px page step is still larger than a 369 px hold. Mitigated by clickable ticks and the Tab-reachable buttons | Add `scroll-snap-type: y proximity` with three snap markers at `stageFocus()` positions inside `#orbit`, or grow `.track-300` to 400svh |
| 2 | Low-Med | Reload does not reliably restore scroll. Reload at y=1700 restores, at y=1551 and y=3000 returns to 0 (repeated, Chromium headless). Hash deep links are fine | `history.scrollRestoration = 'manual'` in `src/main.tsx`; save `scrollY` to `sessionStorage` on `pagehide`, restore it after the first mounted frame |
| 3 | Low | Mission copy still crosses the globe on desktop ISS (heading over the lower rim, tagline over the orbit ring; legible thanks to the hush) and partly on phones when the section is not centred. "Mission switcher" plus regime label is still a double eyebrow on desktop | `panX: 0.45` for ISS in `src/canvas/params.ts`; hide the "Mission switcher" eyebrow at all sizes |
| 4 | Low | Canvas lines still cross the "STAGE 0x / 03" micro label on phones; mission hush is painted at a fixed viewport position (theme #4.2, #4.3) | Per-label knock-out in `canvas/engine.ts`, or a 6 px `bg-bg/60` backdrop-blur pill behind `.micro` in callouts |
| 5 | Low | Fast-wheel dwell per stage is still short: 0.33 to 0.5 s at opacity >= 0.9 (steady wheel 0.8 s, was 0.5 s) | Same as #1: 400svh track or snap |
| 6 | Low | Live ISS digits still roll for 0.5 s every 5 s (about 10 % of the time, was 18 %); measured with a moving ISS mock, 6 bursts in 30 s | `ISS_POLL_MS = 10000` in `src/hooks/useNasaData.ts` |
| 7 | Low | Captions are 13 px and micro labels 12 px on phones (kept deliberately to protect the CLS-0 `min-h` reserves) | Raise to 14 px below `sm` and bump the matching `min-h` values together |
| 8 | Low | APOD text block can shift CLS 0.02 to 0.05 on phone/tablet when the live entry replaces the reference one (accepted by fixer) | Reserve the 3-line title height with `min-h` on the APOD card text block |
| 9 | Nit | Status dot is colour-only below 640 px (popover and aria-label exist) | Add a one-letter or shape cue (filled vs ring) to the dot |
| 10 | Nit | `npm audit` (dev only): esbuild/vite dev-server advisories | Bump vite to a patched major when convenient; no effect on `dist` |
| 11 | Info | Mission panel cross-fade is now sequential, so opacity dips to ~0.03 for about 120 ms between panels (no ghosting, but a brief blink) | Start the incoming fade at `delay: 0.05` |

## Final first-time-visitor UX friction list

Status: FIXED (re-verified), PARTLY, OPEN. Each bullet ends with its quick fix.

### Scroll & Navigation

- **No way to step stage by stage: FIXED.** The 01/02/03 ticks are buttons that land on stages 1/2/3 and show up in the Tab order. Fix if wanted: none needed.
- **"Orbit" (header, mobile menu, hero arrow) landed on an empty stage: FIXED.** Lands at progress 0.125 with callout 1 at opacity 1. Fix: none needed.
- **Deep links lost position: FIXED for hashes.** `#orbit`, `#telemetry`, `#missions` all land on target (target 64 px under header, `#orbit` inside stage 1). Fix: none needed.
- **No "you are here" in the nav: FIXED.** `aria-current="location"` follows Overview, Orbit, Telemetry, Missions. Fix: none needed.
- **Blank beat between hero and stage 1: FIXED (smaller).** Gap is now about 180 px (0.23 viewport, was about 290 px / 0.38). Fix to remove entirely: start stage 1's fade-in at `0.0` or end the hero fade at 0.95 of its range.
- **Invisible keyboard focus on "Skip to telemetry": FIXED.** Fix: none needed.
- **Each stage is on screen only briefly on a normal flick: PARTLY.** Steady wheel now 0.8 s per stage (was 0.5 s), fast wheel 0.33 to 0.5 s (was 0.2 to 0.35 s). Fix: lengthen the track to 400svh or add proximity snap points.
- **Space/PageDown skips stages: PARTLY (open).** Stage 1 never fully shown on page-step scrolling. Fix: proximity snap markers at the stage midpoints (see Remaining #1).
- **Reload mid-page returns to the top (sometimes): OPEN.** Fix: manual scroll restoration backed by `sessionStorage` (Remaining #2).

### Data & Readability

- **"24+ h" cryptic: FIXED.** Now "24+ hours". Fix: none needed.
- **Jargon outside the glossary: PARTLY.** "Telemetry" and "Inclination" now have popovers; stage titles ("Latency", "Magnetosphere", "Flux") and "CNEOS" remain plain text because callouts are `aria-hidden`. Fix: add a one-line plain-English gloss under each stage label ("Telemetry = measurements a spacecraft radios home").
- **Seven rover instruments unexplained: FIXED.** Each has a one-line "what it does". Fix: none needed.
- **Glossary affordance faint: FIXED.** Dotted underline is link blue (`rgb(41,151,255)`). Fix: none needed.
- **Rover temperature read as "now": FIXED.** "Jezero air temperature, Apr 2021 range". Fix: none needed.
- **Mission panels ghosted during cross-fade: FIXED.** 0 frames with two panels above 0.1 opacity. Fix: optional `delay: 0.05` to remove the brief dip.
- **Copy over the wireframe: PARTLY.** Hero sub-line clear; ISS heading still crosses the globe rim. Fix: `panX: 0.45` for ISS in `src/canvas/params.ts`.
- **Left edge drifted 32 px: FIXED.** All left edges at x=152 at 1440. Fix: none needed.
- **NEO count indented 66 px: FIXED.** Left-aligned. Fix: none needed.
- **Live digits constantly rolling: PARTLY.** About 10 % of the time (was 18 %). Fix: `ISS_POLL_MS = 10000`.
- **Status dot amber on first paint: FIXED.** Goes neutral "Connecting" then green "Live". Fix: none needed.
- **Misleading "Live" over nominal ISS numbers, "N objects / No close approaches" contradictions, card height jumps: FIXED.** (Fixer-found items from the data report; reserves verified by the fixer, failure scenarios re-run here.) Fix: none needed.
- **Captions 13 px / micro 12 px grey: OPEN (deliberate).** Fix: 14 px below `sm` together with the `min-h` reserves.

### Mobile / Touch

- **A hard flick skips stages: PARTLY.** Wider windows and tappable ticks help; real iOS momentum is not testable here. Fix: proximity snap points or a 400svh track.
- **Rover and ISS card headers wrapped to three lines: FIXED.** Labels are one line (15 px) with the chip stacked below; header 36 px. Fix: none needed.
- **Mission copy over the globe on the phone: PARTLY.** "Mission switcher" eyebrow gone under `sm`; with the section centred the globe now sits above the copy (390 frames), but copy can still cross the globe when the section is off-centre. Fix: `panX` / vertical offset for phones in `src/canvas/params.ts`.
- **UTC clock missing on phones: FIXED.** First row of the mobile menu reads "UTC hh:mm:ss". Fix: none needed.
- **Hover stuck after a tap: FIXED.** 0 unconditioned `:hover` rules. Fix: none needed.
- **Tap targets: PASS.** Menu items 222x48; stage ticks are 25 px tall visually but have a 49 px hit area; glossary terms keep their extended hit areas; APOD link 43 px (settles to 44). Fix: none needed.
- **Mission scenes crop the Mars and JWST globes at the screen edge on phones: NEW, cosmetic.** Looks intentional (scene composition) but a first-time visitor may read it as clipping. Fix: pull `panX` in to about 0.25 on narrow viewports.

## Not verified

- Real iOS Safari (collapsing toolbar, fling momentum), real GPU frame rate, Firefox/WebKit. The canvas governor, DPR cap and sharpness were not re-profiled.
- The live NASA, wheretheiss.at and Open-Notify APIs (mocked or blocked throughout); CSP was exercised only against the mocked/blocked requests, with no violations.
- Frame pacing under heavy wheel input (software raster, relative only).

## Processes

Started and stopped by me: one `vite preview` on 127.0.0.1:4871 (npm exec, sh and node PIDs; port confirmed closed) and short-lived headless Chromium instances (0 left). The `next dev` process on port 3124 and the PDF MCP server were not mine and were left running.
