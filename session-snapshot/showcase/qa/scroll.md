# QA: scroll (sticky pinning and callout overlap)

Build tested: `app/dist` via `vite preview` on a private port (stopped afterwards), Chromium, deviceScaleFactor 1, external network aborted.
Scripts and raw data: `qa/scroll/` (`scrub.mjs`, `static.mjs`, `extras.mjs`, `focus.mjs`, `short.mjs`, `analyze.py`, `data/*.json`, `shots/`, montages `m-*.png`).

## Verdict

Pinning and callout layout are sound at every realistic size. No sticky breakers, no overlapping or clipped callouts at the seven requested viewports (plus 12 more). Four real issues remain: two worth fixing (invisible keyboard focus, blank landing on `#orbit`), two low-priority (320 px chrome collision, extreme short-viewport reflow case).

## What passed (evidence)

1. **Sticky ancestors.** Computed-style walk from `.stage-sticky` to `html` at 8 viewports: `div.stage-sticky` -> `section#orbit.track-300` -> `main#main` -> `div#root` -> `body` -> `html`. None has overflow other than `visible`/`clip` (only `body` has `overflow-x: clip`, which does not create a scroll container), none has transform, filter, perspective, contain or will-change. Scrolling element is `HTML`. Stage `position: sticky; top: 0`, height 100dvh, track 300svh. In Chromium svh = dvh = lvh = innerHeight at every size, so the iOS toolbar case cannot be exercised here (see Not verified).
2. **Pinned the whole track.** `stage.getBoundingClientRect().top === 0` at 41 samples (0..100 %, step 2.5 %) at each of the 8 required/extra viewports, 25 samples at 11 more, plus 101 dense instant-scroll samples per viewport (min 0, max 0). Before the track the stage is below the fold (e.g. 1366x768: 384, 192, 77, 8) and after it leaves exactly in step (-8, -77, -192, -384, -768): no gap, no overshoot. `hero.bottom == track.top` and `track.bottom == #telemetry.top` (difference 0) at every viewport. 67 frames sampled during real mouse-wheel scrolling through the track at 1366x768: 0 frames with a non-zero top.
3. **Resize mid-scroll (toolbar collapse / rotation).** 390x844 -> 760 -> 680 -> 844, 360x640 -> 560 -> 480 -> 640, 1366x768 -> 640 -> 560 -> 768: `stageTop` stays 0 and stage height follows the viewport each time; returning to the original size returns progress to exactly 0.500 and callout 2 to opacity 1.
4. **Callouts.** Viewports 1366x768, 1440x900, 1920x1080, 768x1024, 390x844, 360x640, 844x390 (required), plus 320x568, 1366x657 (real 768p laptop viewport), 1280x600, 1024x768, 1024x600, 375x667, 412x915, 360x560, 667x375, 932x430, 683x384 (200 % zoom of 1366x768). Per step I read the text line boxes of the micro label, title, big number, label and body (Range rects) and checked: under the 56 px header, off any viewport edge, overlapping the stage ticks, the "Skip to telemetry" link, each other, and inner parts overlapping each other. Result: 0 issues at all of them (light theme re-run at 1366x768, 360x640, 844x390: also 0).
   - At most 1 callout is ever visible above opacity 0.02 (666 samples). Stage windows leave 4 % gaps (0.34-0.38, 0.68-0.72) with nothing on screen, by design.
   - Full-opacity minimum clearances: to header 135 px (667x375) to 635 px (1920); to the stage chrome 99 px (667x375, 320x568) and up; side margin 20 px (phones) / 32 px+; bottom margin 26-29 px. Callout box heights are the same for all three stages (357 px at 1366x768), so text does not jump vertically between stages.
   - Peak sizes: 1366x768 callout top 386, bottom 739 (text height 353 px); 360x640 top 303, bottom 610; 844x390 top 206, bottom 364 (body copy hidden by design).
5. **Header overlap and anchors** (clicked the real nav links, waited for smooth scroll plus spring): `#mission` lands at 0, `#telemetry` and `#missions` land with section top 63.6-64.5 px (8 px clear of the 56 px header; section headings are 137-730 px lower, so nothing hides under the header) at 1366x768, 1920x1080, 768x1024, 390x844, 360x640, 844x390. `#orbit` lands at 0 (see issue 2). Reduced-motion layout (`StaticStages`): no sticky element, no horizontal overflow, 3 cards with no overlap, `#orbit` heading lands 127.6 px below the top at 4 viewports.

## Issues

### 1. (Medium) Keyboard focus lands on an invisible "Skip to telemetry" link

- `src/components/OrbitalScrub.tsx:163-169`; opacity comes from `chrome` at line 139 (`useTransform(scrub, [0, 0.025], [0, 1])`).
- Evidence (`qa/scroll/focus.mjs`): at 1366x768, Tab from the hero cue (`a[href="#orbit"]`) moves focus to the stage link while `scrollY` is 464 (progress -0.22, stage not pinned yet). Its computed opacity is 0 and stays 0 after settling, so the 2 px focus outline is invisible (`qa/scroll/shots/focus-current.png`: screen shows only the globe and a faded hero line, no focus ring anywhere). Same at 390x844 (scrollY 460, opacity 0). A keyboard user presses Tab and nothing appears to be focused.
- Fix (verified in a dry run, opacity becomes 1 and the ring shows, `shots/focus-fixed.png`). Add a focus override to the className on line 166:
  ```tsx
  className="pointer-events-auto inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[0.875rem] text-fg-2 transition-colors duration-300 hover:text-fg focus-visible:!opacity-100"
  ```
  (`!important` beats the inline framer-motion opacity.)

### 2. (Medium) "Orbit" anchor lands on an empty stage

- `src/styles/index.css:281-283` (`#orbit { scroll-margin-top: 0; }`), used by the header "Orbit" link, the mobile menu, and the hero scroll cue (`Hero.tsx:35`).
- Evidence (`static.mjs`): at 1366x768, 1920x1080, 768x1024, 390x844, 360x640, 844x390 the section lands at top 0 = progress 0, all three callouts at opacity 0 and the stage ticks at opacity 0 (`chrome` is 0 until 0.025; stage 1 starts fading in at 0.04). The viewer sees only the globe: `shots/*-dark-0.png`, left tile of `m-360x640.png`. The pinned scrub's first impression is an empty screen until they scroll about 8vh more.
- Fix (dry run, injected CSS, `qa/scroll/data/extras.json` `fixdry-*`): land inside stage 1's hold. 25svh of scroll = progress 0.125 (track has 200svh of travel):
  ```css
  #orbit.track-300 { scroll-margin-top: -25vh; scroll-margin-top: -25svh; }
  ```
  Result at 1366x768, 360x640 and 844x390: progress 0.125 (0.126), callout 1 opacity 1, stage top 0. Scope with `.track-300` so the reduced-motion `StaticStages` section (same `id="orbit"`) keeps landing at its own top.

### 3. (Low) Stage ticks collide with "Skip to telemetry" at 320 px width

- `src/components/OrbitalScrub.tsx:67` (`w-12 sm:w-20`) and `:154` (`gap-3 sm:gap-4`).
- Evidence: 320x568: ticks span x 20-188, the link's hit area x 154-312 (34x25 px overlap); the third tick bar runs under the word "Skip" (`crop-320x568-chrome.png`). 360 px: 6 px gap, fine. 
- Fix (ticks then end at x 132 at 320 px, unchanged from 360 up):
  ```tsx
  <div className="w-8 min-[360px]:w-12 sm:w-20">          // line 67
  <div className="flex items-start gap-2 min-[360px]:gap-3 sm:gap-4">   // line 154
  ```

### 4. (Low, edge case) Callouts run under the header and chrome when the viewport is under about 330 px tall

- `src/styles/index.css:546-592` (short-landscape rules start at `max-height: 520px` and shrink title/number but still show number plus label).
- Evidence: 320x256 (WCAG 1.4.10 reflow, 400 % zoom of 1280x1024): callout text top 48 px, 8 px under the 56 px header, and overlapping the ticks (168x25) and Skip link (up to 130x44) at all three stages (54 flagged samples). 320x300: top 93 px vs chrome bottom 104 (11 px overlap). 683x384 (200 % zoom) passes.
- Fix (dry run at 320x256, 320x300, 400x300: callout top 138-182 px, clear of the 104 px chrome):
  ```css
  @media (max-height: 340px) {
    .callout-big, .callout-label { display: none !important; }
  }
  ```

### 5. (Observation, no fix required) Canvas lines pass behind small-phone chrome and callout labels

At 360x640 and 320x568 (stages 1-3) the globe sits behind the ticks and "Skip to telemetry" and clips the top of the callout (micro label "STAGE 0x / 03", top of the title) - `m-360x640.png`, `m-320x568.png`, `crop-320x568-stage3.png`. Title, big number and body stay fully legible (the canvas hush works). The hush covers the callout body but not the stage chrome; only worth touching if the canvas pass is already open.

## Not verified

- Real iOS Safari collapsing toolbar (svh/dvh/lvh differ there). Static reasoning: track is 300svh, stage is 100dvh, framer's span is track height minus `innerHeight`; with the toolbar collapsed dvh = lvh = innerHeight, so pin range and progress range stay equal. Mid-scroll resize tests above are consistent with that, but only a device run confirms.
- Scroll restoration on reload mid-track: headless Chromium returned `scrollY` 0 after reload, so the spring-seeding case could not be exercised. No `scrollRestoration` code exists in `src`.
- Only Chromium; compositor-thread sticky jitter is not measurable from `getBoundingClientRect`.
