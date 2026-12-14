# QA report: code cleanliness (area `code`)

Scope: all of `app/src` (4,200 lines TS/TSX + 614 lines CSS), configs, README, CREDITS, bundle, a11y (roles, labels, focus order, reduced-motion, keyboard).
Method: read every file; typecheck/lint/build; axe-core 4 at 1366x768 and 390x844 in both themes (settled scroll states, reduced and normal motion); a 70-stop Tab walk in three contexts; live `prefers-reduced-motion` toggling; sourcemap byte attribution of the bundle. No source in `app/` was edited. Scripts and raw output are in `qa/code/` (`run-*.cjs`, `static-*.json`, `focus-*.json`, screenshots). My preview servers (ports 4417, 5391, 4419) are stopped; port 4733 belongs to someone else and was left alone.

## Verdict: ISSUES (3 important, 4 should-fix, a handful of nits)

Gates (re-run now, all green): `npm run typecheck` pass, `npm run lint` pass (0 warnings), `npm run build` pass, `npm run contrast` exit 0 (46 pass). README contrast table is byte-identical to the script output. `npm audit --omit=dev`: 0 vulnerabilities. Dev console (StrictMode) across a full scroll, 4 contexts (1366/390, normal/reduced): 0 warnings, 0 errors. Production preview: no CSP violations or console errors (only my own aborted network calls).

---

## IMPORTANT (fix these)

### 1. Toggling `prefers-reduced-motion` while the page is open leaves it broken (both directions)
Real-world trigger: OS setting change, or DevTools "Emulate CSS prefers-reduced-motion" (a standard QA step).

**1a. reduce -> no-preference: the pinned scrub is dead.** `src/components/OrbitalScrub.tsx:140` returns `<StaticStages/>` (its own `<section id="orbit" ref={trackRef}>`, line 98-103) when reduced and a different `<section id="orbit" ref={trackRef}>` (line 142) otherwise. `useScroll({ target: trackRef })` in `hooks/useScene.tsx:26` captured the first element and never re-attaches when the DOM node is swapped.
Evidence (`qa/code/run-toggle2.cjs`, callout opacities per scroll fraction of the 300vh track, 2.2 s settle each):
- baseline: 0.19 -> [1,0,0], 0.53 -> [0,1,0], 0.87 -> [0,0,1]
- after one reduce->normal flip: **[0,0,0] at every fraction** (0.05 ... 0.95). The stage shows no callout, no progress ticks, no "Skip to telemetry", and the canvas camera never leaves its hero pose (compare `qa/code/orbit053-baseline.png` with `qa/code/orbit053-afterflip.png`). Persists until reload.

**1b. no-preference -> reduce: hero and cards stay stuck at their scroll-time opacity.** `Hero.tsx:25`, `Hero.tsx:37` and `BentoGrid.tsx:20` use `style={reduced ? undefined : {...motion values}}`; framer-motion leaves the last inline values behind. Evidence (`qa/code/run-toggle3.cjs`): scroll to 380 px, switch to reduce, return to scrollY 0: hero headline `opacity: 0.293155` (screenshot `qa/code/toggle-reduce-top.png`: grey, barely readable headline), bento cards `[0.35, 0.35, ...]` forever. This contradicts the README claim "no scroll-linked transforms".

**Fix (one line, validated):** in `src/App.tsx` `App()`:
```tsx
const reduced = usePrefersReducedMotion()
...
<SceneProvider key={reduced ? 'static' : 'scroll'}>
```
Remounts the scene subtree (refs, `useScroll` targets, canvas engine) when the preference flips; `MissionProvider` and fetched data survive. I built a patched copy outside `app/` (`qa/code/patched`) and re-ran both scripts: after 1 and 2 flips the callouts match the baseline exactly (`[1,0,0]`, `[0,1,0]`, `[0,0,1]`), and after switching to reduce the hero is `opacity: 1`, `style` removed, all card wrappers back at 1, no new console output, bundle +0.03 KB. Structural alternative: render one persistent `<section id="orbit" ref={trackRef}>` and swap only its children and className.

### 2. Two links take keyboard focus while invisible (WCAG 2.4.7 Focus Visible)
Both are opacity-driven by framer-motion inline style, so the focus ring is drawn at effective opacity 0.
- `src/components/OrbitalScrub.tsx:163-169` "Skip to telemetry" (`style={{ opacity: chrome }}`): reached by plain Tab from the hero cue (stop 9 of the walk) at scrollY 466 with effective opacity **0** (desktop and mobile). It is also clickable while invisible (`pointer-events-auto`).
- `src/components/Hero.tsx:34-39` "Scroll to the orbital stage" (`style={{ opacity: cue }}`): reached by Shift+Tab from the orbit stage at scrollY 342 with effective opacity **0** (`qa/code/run-shift.cjs`).
Reduced-motion path is fine (both links are plain, stop 8 and 11 of that walk).

**Fix:** add `focus-visible:!opacity-100` to both `className`s (Tailwind important beats the inline style). Validated in the patched copy: both stops now report effective opacity 1 with a solid 2 px ring (`qa/code/focus-skip-patched.png`).

### 3. Footer "retrieved" dates fail WCAG AA contrast (25 instances, both themes)
`src/components/Footer.tsx:107`: `<span className="tnum text-[0.75rem] opacity-80">` lays 80% opacity over `--c-fg-2`.
Evidence (axe-core, details opened): dark **3.95:1** (#6b6b6f on #000), light **3.39:1** (#8b8b8f on #fff), 12 px text, needs 4.5:1. The README contrast table and `scripts/contrast.mjs` have no row for it, so `npm run contrast` cannot catch it.
**Fix:** drop `opacity-80` (plain `text-fg-2` is 5.80:1 dark / 5.07:1 light, which the contrast table already covers).

All other axe findings at settled scroll states: 0 violations. The remaining "incomplete" items are axe being unable to resolve a gradient background under header text (covered by the manual contrast script) and item 4.

---

## SHOULD FIX

### 4. Footer theme switch: visible label does not match accessible name (WCAG 2.5.3 Label in Name)
`src/components/ThemeToggle.tsx:14` `aria-label="Light mode"` while line 31 renders visible `Dark` / `Light`. In dark theme a speech-control user says "click Dark" and nothing matches (axe `label-content-name-mismatch`, desktop and mobile).
**Fix:** `{labelled && <span className="w-[5.5rem] text-left text-sm text-fg-2">Light mode</span>}` (state is already carried by `aria-checked` and the knob).

### 5. Popover (Term and status dot) stays open after keyboard focus leaves the trigger
`src/components/Popover.tsx:35-59`: closes on Esc, outside pointer, scroll, resize but not on focus move. Evidence: focus status dot, Enter (opens), Tab: popover still open, focus now on "Light mode" (`run-behaviour.cjs`). A `role="tooltip"` should dismiss with focus.
**Fix:** inside the effect
```ts
const onFocusIn = (e: FocusEvent): void => {
  const t = e.target
  if (t instanceof Node && !ref.current?.contains(t) && !anchorRef.current?.contains(t)) onClose()
}
document.addEventListener('focusin', onFocusIn)   // and remove in cleanup
```

### 6. Dead code and dead tokens
Value exports are all used (scripted check, `qa/code/code-exports.mjs`; only type-only exports are file-local). The leftovers are data and tokens:
- `--c-amber-text` has **zero consumers**: defined `index.css:165`, `:214`, `@property` `:86-90`, transition list `:241`, Tailwind `tailwind.config.ts:20`, `scripts/contrast.mjs` rows "Amber status text", README:143 and the README table rows 76-77, 98-99. Remove it everywhere (README item 7 should list only `--c-link` and `--c-live`; `--c-link` has a single use, `OrbitalScrub.tsx:123`).
- Other unused Tailwind theme entries: colors `glass`, `cobalt`, `amber` (`tailwind.config.ts:13,17,18`), `fontFamily` (`:26`), `letterSpacing.display` (`:28`; the `.display` class hard-codes `-0.035em`, `index.css:325`). Either use `tracking-display` in `.display` via `@apply` or delete them.
- Fields written but never read: `IssData.nominal` (`data/fallback.ts:88`, set at `useNasaData.ts:242,261,277`), `IssData.timestamp` (`fallback.ts:89`, set at `useNasaData.ts:243,262,278`), `NeoObject.detailUrl` (`fallback.ts:55`, parsed/validated/cached at `useNasaData.ts:162,204`, never rendered).
- Honesty angle on `nominal`: `IssCard.tsx:50,54` show `d.altitudeKm` / `d.velocityKmS` at full size under a "Live" provenance chip even when the fix came from Open-Notify (lat/lon only) and the numbers are the 408 km / 7.66 km/s constants. Use `d.nominal` to show "Nominal" in the caption or dim the figure, which also removes the dead field.
- Housekeeping: `eslint.config.js:6` ignores a non-existent `_dev-stubs`; `src/assets/` is an empty directory; no `.gitignore` in `app/` (node_modules and dist would be committed) and no `"engines"` field (ESLint 9 / Vite 5 need Node >= 18.18; README does not state a Node version).

### 7. README / CREDITS accuracy
Checked every numeric and behavioural claim against the code. Wrong or overstated:
- README:58 "Nothing uses `*`, and transforms are never transitioned": `index.css:289` has a `*, ::before, ::after` rule (reduced-motion reset), `.bento-card` transitions `transform` (`index.css:479`) and the theme knob uses `transition-[transform,color]` (`ThemeToggle.tsx:25`). Say "never transitioned on scroll".
- README:133 "every control is at least 44 x 44 px": the inline glossary `Term` buttons measure 21-39 px wide and 15-25 px tall (`static-*.json`); their `::after` hit area extends this to roughly 36-53 x 41-50 px. Passes WCAG 2.5.8 AA (24 px) and inline targets are exempt, but the sentence should carry that exception.
- README:19 "the page also works offline": no service worker; it degrades to reference data once loaded, but a cold visit with no network fails. Reword.
- README:143 and the contrast table list `--c-amber-text` (see 6).
- BUILD-NOTES "nothing focusable inside aria-hidden" is true (re-verified: 0), but it missed item 2, because the invisible links are not aria-hidden.
- CREDITS.md:16-17 double blank line (cosmetic). Otherwise CREDITS matches `package.json`, the vendored fonts (OFL texts present), `fallback-meta.json` (PIA15817, NASA/JPL-Caltech, 1920 px) and the footer text.
- Verified true: bundle numbers (362.44 KB / 121.16 KB gz, CSS 7.63 KB gz), source line counts, "520 (260 small screens)" particles, rAF/listener cleanup, `will-change` only on hover, fonts relative URL in dist (`../fonts/...`), CSP meta present.

---

## NITS (batchable)

- **Easing duplicated 5x:** `App.tsx:20`, `MissionSwitcher.tsx:9` (two identical `APPLE_EASE` consts), inline arrays at `Header.tsx:76`, `Num.tsx:50`, plus CSS `index.css:479` and the Tailwind `ease-apple`. Export one `APPLE_EASE` from e.g. `lib/motion.ts`.
- **Needless `!important` modifiers:** utilities already outrank `@layer components` (dist CSS order checked: `.micro` precedes `.text-white\/85`), so `!text-white/85` (`ApodCard.tsx:64`, `CardShell.tsx:21`), `!text-white` (`ApodCard.tsx:66`) and `!border-hairline` (`ApodCard.tsx:26`, `.bento-card` already sets it) can go. `!text-left` (`IssCard.tsx:23,30`, `RoverCard.tsx:40`) fights `text-right` baked into `Num.tsx:60`; make alignment a prop. `index.css:552-587` has 14 `!important` inside `@layer components` only because of layer order; move that block to `@layer utilities` or unlayered and drop them.
- **Naming:** `hooks/useReducedMotion.ts` exports `usePrefersReducedMotion`; `hooks/useUtcClock.ts` also exports `useNow`; `nasaContext.ts` vs `useMission.tsx` (context + provider + hook) are inconsistent. Rename the first to `usePrefersReducedMotion.ts`.
- **`Header.tsx:60`** `aria-controls="section-menu"` points at an element that only exists while open; use `aria-controls={open ? 'section-menu' : undefined}`.
- **`NeoCard.tsx:35`** `label={<>Miss distance</>}` (pointless fragment) and `:21` `<RichText text="Approaches on" />` (no terms in the string).
- **`NeoCard.tsx:45-50`** the "Velocity" stat's caption is the asteroid's diameter and pass time; label/caption mismatch (content, not code).
- **`useNasaData.ts:94,133`** the APOD cache key is not date-scoped (NEO's is: `neo:${day}`), so after NASA's daily rollover a "Cached" APOD can be up to 6 h stale. It is labelled "Cached · N h ago", so it is honest, just old. Key it by `todayUtc()` or shorten `TTL_APOD`.
- **`canvas/engine.ts:221-1378`** one ~1,160-line closure (`createSceneEngine`) with single-letter state (`D K W H V G T1..T3`). Documented and correct, but impossible to unit-test or skim; if it is touched again, split sprites/palette, globe, rings, particles.
- No Prettier config although lines run to 212 chars (`Footer.tsx:85`); either add `.prettierrc` or ignore.
- `index.html` has no `og:*` / `apple-touch-icon` tags (optional polish).

---

## PASSED (with evidence)

- **Dead code / hygiene:** `noUnusedLocals/Parameters` + ESLint pass; no `console.*` in `src` (the 4 `console.error` strings in dist are React/framer internals); no TODO/FIXME/ts-ignore/`any`; no commented-out code; no unused imports; all 19 dependencies are referenced (`npm ls`: no extraneous), 0 prod vulnerabilities; `window.__raf` / `__orbital` are stripped from production (0 matches in dist).
- **Bundle:** JS 362 KB (121.2 KB gz), CSS 30 KB (7.6 KB gz). Sourcemap attribution: react-dom 36%, framer-motion 34%, app code ~30% (engine 17.7 KB min; `ApodCard` shows 14.8 KB, most likely the inlined `fallback-meta.json` with its base64 LQIP, which the sourcemap attributes to its importer), lucide 5.9 KB (7 icons, tree-shaken). Single chunk is reasonable for this scope; first load is about 178 KB (HTML 1.1 + JS 121 + CSS 7.6 + the preloaded 48 KB Inter font), before the lazy 437 KB fallback image. Optional and unmeasured: `LazyMotion` could trim framer-motion, but `layoutId` needs `domMax`, so expect a small win.
- **Structure / semantics:** 0 duplicate ids; all `aria-labelledby/describedby` targets exist (only the `aria-controls` nit); 0 positive tabindex; `lang="en"`; one `h1`, no heading jumps (the aria-hidden callout `h2`s duplicate an sr-only list by design); every control has a name; the only image has alt; 0 focusable elements inside `aria-hidden`.
- **Keyboard:** Tab order equals DOM equals visual order (skip link, logo, 4 links, status, theme, hero cue, ..., footer; 25 stops desktop, 22 mobile, 27 reduced-motion). Skip link moves focus to `#main`. Theme switch toggles with Space and Enter (`aria-checked`, localStorage, meta theme-color updated). Mission tabs: roving tabindex, Arrow/Home/End all verified, hidden panels are not focusable once settled. Esc closes the mobile menu and popovers and returns focus to the trigger. Every stop has a solid `:focus-visible` outline except the two invisible ones in item 2.
- **Reduced-motion (fresh load):** no sticky stage, orbit becomes three stacked cards (`qa/code/reduced-orbit.png`), hero/cue/cards carry no inline transform or opacity, glow layers static, 0 running Web Animations, `scroll-behavior: auto`, 0 console issues. (The live-toggle gap is item 1.)
- **Lifecycle (read + dev run):** engine `destroy()` cancels rAF, disconnects `ResizeObserver`, removes resize/pointer/visibility listeners; `CanvasStage` disconnects its IntersectionObserver and theme subscription; `Popover`, `Num`, `useUtcClock`, `useNow`, `useNasaData` all clean up timers/listeners/AbortControllers; 1 live rAF chain after the full scroll including StrictMode.
- **Glyph coverage:** every non-ASCII character in `src` falls inside the vendored fonts' `unicode-range` (no silent fallback glyphs).
