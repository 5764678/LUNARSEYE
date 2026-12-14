# FIXLOG: single-fixer pass over qa/{theme,scroll,canvas,data,code,ux}.md

App: `/tmp/claude-0/s/394161030896/scratchpad/showcase/app`. Originals backed up to `/tmp/claude-0/s/394161030896/scratchpad/showcase/qa-backup/` (`src-orig/` plus config, README, CREDITS, contrast script). Verification scripts: `/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/fix-verify/` (v1 to v6, axe, axe2, axe3, op).

Gates, final run: `npm run typecheck` 0, `npm run lint` (max-warnings 0) 0, `npm run build` 0 (JS 368.16 kB / 123.10 kB gz, CSS 31.38 kB / 7.97 kB gz), `npm run contrast` 0 (45 pass, 0 fail).

Scroll-linked motion was kept to transform and opacity only (the new canvas fade, tick/skip-link visibility, footer fade and hero opacity are all opacity). Pointer-events on the stage chrome are toggled from a scroll-derived value, which is not an animated property.

## theme.md

| Id | Change |
|---|---|
| theme #1 header text vs picture of wrong polarity | New `--c-nav` token (dark `rgba(245,245,247,.8)`, light `rgba(29,29,31,.8)`, `@property` + transition list in `src/styles/index.css`, `nav` colour in `tailwind.config.ts`). Header clock, "/ Telemetry", nav links, theme-toggle icons and status label use `text-nav`. `scripts/contrast.mjs` gained page/card/worst-case-image rows for it. |
| theme #2 light secondary text on stage glow 4.35-4.46 | Light `--c-fg-2` darkened to `#68686d`; new contrast row "Secondary text on the cobalt stage glow" (4.75). |
| theme #3 dark header text over cobalt glow 4.44 | Covered by `--c-nav` (see #1). |
| theme #4 light amber trajectory under 3:1 | Light `--cv-amber-line` to `136 64 0` (`#884000`); contrast script checks it at its real stroke alpha (3.86 light, dark row kept). |
| theme #5 APOD provenance chip no backing | On-image chip is now `rounded-full bg-black/60 px-3 py-1.5 text-white` (worst case white pixel 5.74:1, checked in the contrast script). |
| theme nit: light particles | `--cv-part-a: 0.8` in light. |
| theme nit: body colour lags `--c-fg` | `body` transition narrowed to `background-color` (0.5 s, same curve). |
| theme #4.1 wireframe crosses hero sub-heading | Hero hush alpha 0.6 to 0.72 and radius `max(W*0.46, H*0.38)` in `canvas/engine.ts`. |
| theme #4.2 mission hush/globe crosses stat strip when footer approaches | Partly: canvas now fades out by opacity with `missionExit` (`CanvasStage.tsx`, `useScene.tsx`), measured 1, 0.61, 0.22, 0, 0 over the last 480 px. The hush itself still paints at a fixed viewport position. |

## scroll.md

| Id | Change |
|---|---|
| scroll #1 invisible focus on Skip link | Skip link `focus-visible:!opacity-100` and its pointer events follow chrome visibility; Hero cue gets the same. Tab walk: every stop effective opacity 1.00. |
| scroll #2 "Orbit" anchor lands on empty stage | `#orbit.track-300 { scroll-margin-top: -25vh }` (plus `svh`), so Orbit lands at progress 0.125 with callout 1 at opacity 1. STAGE_WINDOWS widened (`[0.02,0.06,0.3,0.33]`, `[0.35,0.39,0.63,0.66]`, `[0.68,0.72,0.95,0.98]`) so no blank beat between stages. |
| scroll #3 ticks collide with Skip link at 320 px | Tick widths `w-8 min-[360px]:w-12 sm:w-20`, gaps `gap-2 min-[360px]:gap-3 sm:gap-4`. At 320 px ticks end x=132, Skip link starts x=154. |
| scroll #4 callouts under header/chrome below about 330 px tall | `@media (max-height: 340px)` hides `.callout-big`/`.callout-label`; checked at 320x256, 320x300, 400x300, 844x390 (callout top 138-207 vs header 56, chrome bottom about 104). |
| scroll #5 observation | No change required. |

## canvas.md

| Id | Change |
|---|---|
| canvas #1 frozen canvas after reduced-motion toggle | `App.tsx`: `<SceneProvider key={reduced ? 'static' : 'scroll'}>` remounts the scene tree on a preference flip; `CanvasStage` re-creates its IntersectionObserver on `[hero,scrub,mission,velocity,reduced]`. Verified both directions: static cards, then pinned scrub with the canvas animating at stages 1, 2, 3. (Also fixes code #1.) |
| canvas #2 pixel budget, no governor | `engine.ts`: `MAX_PIXELS = 6_000_000`, `wantedDpr = min(devicePixelRatio, ceil, sqrt(MAX_PIXELS/(w*h)))`, one-way governor (`SLOW_FRAME_MS 40`, `SLOW_FRAME_LIMIT 45`) stepping the ceiling down 0.5 to a floor of 1. Measured: 1440x900@2 stays 2x (5.18 MP), 2560x1440@2 capped to 1.276x, 390x844@3 is 2x, software raster stepped 2 to 1.5 in about 2 s. |
| canvas #4 runtime DPR change | `(resolution: Ndppx)` matchMedia watcher (removed in `destroy`). The 90-frame poll was kept as a fallback because CDP device-metric emulation fires no events; bitmap updated within 400 ms. |
| canvas #5 velocity spring restDelta | `useScene.tsx`: `{...SCROLL_SPRING, restDelta: 0.5}`. |
| canvas #7 first frame after FCP | Engine now created in `useLayoutEffect`; observer in a separate `useEffect`. |

## data.md

| Id | Change |
|---|---|
| 2.1 "N objects" and "No close approaches" | `parseNeo` returns null (reference fallback) if `count>0 && !closest`; `asNeoData` rejects the same on cache read; "No close approaches" only when `count===0`. Verified with NaN and count-mismatch scenarios. |
| 2.2 pre vs live height | ISS captions given matching `min-h` reserves, hazard sentence and stat captions `min-h`, Card header stacks chip under label until `xl` (`md` with `wide` for Rover) so chip text cannot change header height. Measured card height delta 0 at 1366/1024/768/390/320 with APIs delayed 900 ms. |
| 2.3 NeoCard height depends on data | Same reserves as 2.2 (hazard line, stat captions, size prefix). |
| 2.4 APOD text block moves | Only runaway growth fixed (`line-clamp-3` on the title). Residual shift CLS 0.02-0.05 on phone/tablet accepted. |
| 2.5 ISS "Live" over nominal numbers | ISS card shows "Nominal value, no live reading" and `Nominal N ...` captions when `d.nominal`; the field is now used. |
| 2.6 ISS fix age ignored | `ISS_MAX_FIX_AGE_MS = 120000` (`isFreshFix`): a stale wheretheiss fix is rejected and Open-Notify (http only) or the model is used. `IssData.timestamp` dropped. One-hour-old fix verified rejected. |
| 2.7 no retry or refresh | New refresh logic in `useNasaData.ts`: failed sources retried on `visibilitychange`/`online`, aged live data re-fetched on a 10-min tick, NEO at 6 h or UTC date roll; failure markers still respected (no loops). Chip becomes "Fetched · N ago" once live data is over 15 min (`status.ts` `effectiveStatus`). Verified on a fake clock: 66 min of service-down produced no extra requests. |
| 2.8 small bugs | Diameters `null` not 0 and the clause is omitted; miss distance prints km below 1,000,000 km and 2 decimals for LD under 1 ("0.01 LD / 4,700 km"); non-still APOD wording "today's entry is not a still image"; `http://` NASA image URLs upgraded to https (`lib/url.ts`). |
| 2.9 nits | `decodeImage` releases the download on abort; cache moved to `localStorage` (`orbital:v1:*`) with date-scoped APOD key; `VITE_NASA_API_KEY` supported (`vite-env.d.ts`, README); NEO count left-aligned (`Num align`, `minCh=String(count).length`). Status label "Connecting" while a source is pending. |

## code.md

| Id | Change |
|---|---|
| code #1 reduced-motion toggle (both directions) | Same remount as canvas #1; hero opacity returns to 1 with the style removed after reduce. |
| code #2 invisible focus links | Same as scroll #1. |
| code #3 footer dates fail AA | Removed `opacity-80` from dates in `Footer.tsx`; axe no longer reports them. |
| code #4 theme switch label vs name | Visible label is now "Light mode", matching the aria-label. |
| code #5 popover stays open after focus leaves | `Popover.tsx` closes on `focusin` outside popover/anchor. |
| code #6 dead code and tokens | Removed `--c-amber-text` (css, tailwind, contrast script, README), unused Tailwind `glass`/`cobalt`/`amber`/fontFamily/`letterSpacing.display`, `IssData.timestamp`, `NeoObject.detailUrl`, the `_dev-stubs` ESLint ignore and empty `src/assets/`; added `.gitignore` and `engines.node >=18.18`. |
| code #7 README/CREDITS accuracy | README edited where claims no longer matched (cache, key, refresh, scrub ticks, contrast table regenerated, Node version); CREDITS double blank line removed. |
| code nit easing x5 | `src/lib/motion.ts` `APPLE_EASE`, used in App, MissionSwitcher, Header, Num. |
| code nit `!important` modifiers | Removed in ApodCard and CardShell (utilities already outrank `.micro`, checked in built CSS). |
| code nit naming | `useReducedMotion.ts` renamed `usePrefersReducedMotion.ts`. |
| code nit `aria-controls` | `aria-controls={open ? 'section-menu' : undefined}`. |
| code nit NeoCard fragment/RichText | NeoCard rewritten without them. |
| code nit Velocity caption mismatch | Velocity caption is now "Relative to Earth, passes HH:MM UTC"; size moved to the hazard sentence. |
| code nit APOD cache key not date-scoped | `apod:${todayUtc()}`. |

## ux.md

| Item | Change |
|---|---|
| No way to step stage by stage | Ticks are `<button>` elements that smooth-scroll to each stage's hold midpoint (`stageFocus`). Landing progress 0.18 / 0.51 / 0.835. |
| Orbit anchor on empty stage; blank beat | See scroll #2; hero headline fades over `[0, 0.85]` so the beat is shorter. |
| Deep links lose position | `main.tsx` `scrollToHash` runs after React mounts (instant, try/catch on decode). `#missions` and `#orbit` verified. |
| No "you are here" in nav | `useActiveSection` (IntersectionObserver) sets `aria-current="location"` and `text-fg` on the active link, desktop and mobile menu. |
| "24+ h" cryptic | `facts.json` stage 1 value is `24+ hours`. |
| Jargon outside glossary | Added `Telemetry` and `Inclination` glossary terms and wrapped them (bento lede, ISS mission spec). `.term` keeps `text-transform: inherit`. |
| Rover instruments unexplained | `does` field per instrument in `facts.json`/`facts.ts`, rendered in `RoverCard`. |
| Term affordance faint | `.term` underline coloured with `--c-link`. |
| Rover temperature reads as "now" | Label "Jezero air temperature, Apr 2021 range". |
| Mission panels ghost during cross-fade | Out-going panel 0.2 s, in-coming 0.5 s with 0.12 s delay; `.mission-panel` visibility delay 0.3 s. |
| Left edge drift 32 px | Padding moved inside the 1200 px box in MissionSwitcher and Footer. |
| NEO count indented | Left aligned via `Num align`. |
| Live digits in motion | `Num` live re-tween shortened to 0.5 s. |
| Status dot amber on first paint | "Connecting" label and neutral state while a source is pending. |
| Rover header 3 lines | Rover uses `wide`; header stacks chip under label. |
| Mission copy over globe on phone | Eyebrow hidden under `sm`; (copy position itself unchanged, see below). |
| UTC clock missing on phones | `MenuClock` row in the mobile menu. |
| Hover sticks after tap | Tailwind `future.hoverOnlyWhenSupported`; built CSS has hover utilities inside `@media (hover: hover) and (pointer: fine)`. |

## Added by this pass (not in a report)

Axe-core rerun (1366x768 and 390x844, dark and light, reduced motion): 0 violations. With motion on, the only axe findings were contrast measured on elements mid-reveal (opacity below 1 from scroll-linked reveals and callouts at opacity 0); with each bento card centred (opacity 1.00) axe reports 0 violations in all four combinations. Axe also flagged `label-content-name-mismatch` on the new stage tick buttons (visible "01", name "Go to stage 1 of 3"); fixed by naming them `Go to stage 01 of 03`.

## Deliberately not fixed

| Item | Reason |
|---|---|
| canvas #3 DPR 3 sharpness | Cap stays 2. Raising it doubles fill on phones and there is no GPU here to validate; the pixel budget and governor (canvas #2) are what make a higher cap safe later. |
| canvas #6 per-frame allocation (3.4 KB/frame) | Report calls it harmless; refactoring a hot path without a measurable win adds risk. |
| code nit: split 1,160-line `engine.ts` | Documented and correct; a module split is a refactor of the working renderer with no behaviour change, out of scope for a fix pass. |
| code nit: Prettier config, apple-touch-icon/og image | Not defects; no asset to ship. (`og:*`/`twitter:card` meta tags were added.) |
| ux: ISS `panX` (copy over globe) and phone mission copy over globe | Hush keeps the copy legible; shifting the globe is an aesthetic change that could not be validated visually at all sizes in this pass. |
| theme #4.3 wire lines through callout titles | Legible, 1 px; fixing needs per-title knock-outs in the engine. |
| theme #4.2 (mission hush fixed to viewport) | Only the canvas fade was added; moving the hush with the section needs engine layout changes. |
| theme nit: crossfade mid-dip, page-wide 500 ms theme transition frame drops | Inherent to a colour cross-fade and a page-wide transition; handed back as out of area. |
| data 2.9: status dot shape cue under 640 px | Dot has popover and aria-label; the label is shown from 640 px up. Left for a design decision. |
| data 2.9: "Live" with two of three sources cached | Defensible per the report; unchanged. |
| data 2.9 / 2.4: first paint shows the reference APOD; APOD text shift CLS 0.02-0.05 | Accepted trade-offs (no layout shift on desktop). Only runaway growth fixed. |
| ux: caption 13 px to 14 px on phones | Would invalidate the verified `min-h` reserves that give CLS 0. |
| ux: jargon in stage titles ("Latency", "Magnetosphere", "Flux", CNEOS, UTC in callouts) | Callouts are `aria-hidden` and cannot hold an interactive Term; only Telemetry and Inclination were added. |
| ux: reload keeps scroll position | Spring seeding could not be verified; only hash deep links were fixed. |
| ux: stepping with Space/PageDown, flick skipping stages | Mitigated by the wider stage windows and clickable ticks; true snapping would change scroll physics. |
| `!important` in the short-landscape media query | Must beat arbitrary-value utilities in Tailwind v3; kept deliberately. |
| `BUILD-NOTES.md` | Outside the app's src/config/README/CREDITS scope. |
