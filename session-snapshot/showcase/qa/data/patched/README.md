# Orbital Telemetry: a NASA Space & Telemetry Showcase

A single-page web app that sets real NASA open data (APOD, NeoWs, the ISS position, Perseverance, Webb) like an Apple product-launch page. It ships in two themes, "Deep Space Obsidian" (dark) and "Apple Keynote White" (light), a scroll-driven canvas orbital stage, a pinned 300vh orbital scrub, an asymmetric bento grid and a mission switcher.

Stack: Vite 5, React 18.3, TypeScript (strict, `noUncheckedIndexedAccess`), Tailwind CSS 3.4, Framer Motion 11, Lucide icons. No other runtime dependency. The globe, rings and particles are a hand-projected 2D canvas (no WebGL, no three.js).

## Commands

```bash
npm install            # exact versions are pinned in package.json
npm run dev            # http://127.0.0.1:5173 (dev only: window.__raf counts live canvas rAF chains)
npm run typecheck      # tsc -b, strict + noUnusedLocals + noUnusedParameters
npm run lint           # ESLint 9 flat config: typescript-eslint, react-hooks, jsx-a11y, no-console; zero warnings allowed
npm run build          # typecheck + production build into dist/ (relative base, runs from any path)
npm run preview        # http://127.0.0.1:4173
npm run contrast       # prints the WCAG contrast table below and exits non-zero if any pair fails
```

The build injects a strict Content-Security-Policy `<meta>` (inline theme bootstrap allowed by hash, everything else `'self'`, `connect-src` limited to the three data hosts). Nothing is loaded from a CDN: fonts, icons and the fallback image are local, so the page also works offline.

## Architecture

```
index.html                    theme bootstrap (runs before first paint), CSP injected at build, noscript note
src/main.tsx, App.tsx         providers: NasaData, Mission, Scene (scroll MotionValues); fixed backdrop + canvas
src/canvas/                   engine.ts (the only rAF loop, no React inside), palette.ts, params.ts (mission geometry)
src/components/               Header, Hero, OrbitalScrub, BentoGrid, cards/*, MissionSwitcher, Footer,
                              ThemeToggle, StatusDot, Term + Popover (glossary), Num (tabular counter), CanvasStage
src/hooks/                    useNasaData (all network), useScene (the owner's spring), useTheme, useUtcClock, ...
src/lib/                      math, format, cache (sessionStorage), fetchJson, orbit (sol + modelled ISS track), stages
src/data/                     facts.json (sourced), fallback-meta.json, fallback.ts (reference states), missions.ts
src/styles/index.css          tokens for both themes, fonts, Tailwind layers
public/                       fonts (latin subsets, OFL), img/apod-fallback.jpg, favicon.svg
scripts/contrast.mjs          contrast table generator
```

**One scroll spring.** `useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 })` (`SCROLL_SPRING` in `hooks/useScene.tsx`) smooths hero, scrub, mission and velocity. Everything else is derived with `useTransform`, so DOM styles are written by Framer Motion without React renders. The canvas engine reads the same MotionValues inside its own rAF loop.

**Layering.** A fixed glow layer (static radial gradients, only opacity moves) sits under a fixed full-bleed canvas (`pointer-events: none`, `aria-hidden`). `main` and the sections scroll over them; the bento grid and the footer are opaque sheets, the hero, the pinned track and the mission switcher are transparent windows onto the canvas. The pinned stage (`position: sticky`) has no ancestor with overflow, transform, filter or contain; the computed-style walk that proves it, run at eight viewports, is recorded in BUILD-NOTES.

**Canvas engine.** One `requestAnimationFrame` chain owned by the engine, started and stopped by an IntersectionObserver (only while the hero, the track or the mission switcher is on screen) and by `visibilitychange`. Time-based (`dt` clamped to 50 ms, exponential damping), so 60 and 120 Hz look the same. Preallocated typed arrays for the globe mesh, rings and 520 (260 on small screens) particles; no per-frame allocation in the hot paths. DPR is capped at 2 (a 3x canvas quadruples fill cost for hairlines that read the same at 2x). `ResizeObserver` resizes and redraws in the same task so there is no blank flash. Colours are read from CSS variables only when the theme changes and eased over about 500 ms. Cleanup cancels the frame, disconnects the observer and removes every listener; React StrictMode's double mount leaves exactly one chain (measured, see BUILD-NOTES).

## Design tokens and contrast

All colours, shadows and blurs are semantic CSS variables on `:root[data-theme]` (`--c-bg`, `--c-surface`, `--c-fg`, `--c-fg-2`, `--c-hairline`, `--c-glass`, `--c-cobalt`, `--c-amber`, ...), mapped in `tailwind.config.ts` (`bg-surface`, `text-fg-2`, `border-hairline`). Components never branch on the theme. The spec values are used exactly:

| Token | Dark | Light |
|---|---|---|
| page background | `#000000` | `#FFFFFF` |
| elevated card | `#0E0E11` | `#F5F5F7` |
| glass header | `rgba(28,28,30,.72)` | `rgba(255,255,255,.78)` |
| primary text | `#F5F5F7` | `#1D1D1F` |
| secondary text | `#86868B` | `#6E6E73` |
| hairline | `rgba(255,255,255,.09)` | `rgba(0,0,0,.06)` |
| card edge / elevation | inset top highlight `rgba(255,255,255,.07)` | `0 20px 40px rgba(0,0,0,.04)` |
| accents (glows, fills, large type) | cobalt `#0071E3`, solar amber `#FF9F0A` | same |

Type: display headlines `-0.035em`, weight 700, `text-wrap: balance`, sizes via `clamp()`; telemetry numbers in the monospace stack (`SF Mono`, `JetBrains Mono`) with `font-variant-numeric: tabular-nums` and fixed `ch` widths so digits never jitter. The theme switch is a 500 ms `cubic-bezier(0.4, 0, 0.2, 1)` transition of the registered colour custom properties on `:root` (every colour token except `--c-bg` is declared with `@property` as a `<color>`, so every `var()` consumer fades in step), while the three surfaces that paint `--c-bg` (body, bento section, footer) carry `transition-colors duration-500` themselves so the page background is not transitioned twice. Nothing uses `*`, and transforms are never transitioned. Browsers without `@property` support switch instantly.

Contrast (`npm run contrast`, WCAG 2.2: text 4.5:1, graphics 3:1). Glass is composited over the page colour.

| Theme | Pair | Ratio | Needs | Result |
|---|---|---|---|---|
| dark | Headline / body text on page | 19.29:1 | 4.5:1 | pass |
| dark | Headline text on card | 17.70:1 | 4.5:1 | pass |
| dark | Secondary text on page | 5.80:1 | 4.5:1 | pass |
| dark | Secondary text on card | 5.32:1 | 4.5:1 | pass |
| dark | Secondary text on glass header (over page) | 5.08:1 | 4.5:1 | pass |
| dark | Secondary text on glass header (over card colour) | 4.89:1 | 4.5:1 | pass |
| dark | Primary text on glass header | 16.90:1 | 4.5:1 | pass |
| dark | Secondary text on segmented track (page) | 5.17:1 | 4.5:1 | pass |
| dark | Selected tab text on active pill | 10.42:1 | 4.5:1 | pass |
| dark | Text on popover | 15.63:1 | 4.5:1 | pass |
| dark | Link text on page | 6.96:1 | 4.5:1 | pass |
| dark | Link text on card | 6.39:1 | 4.5:1 | pass |
| dark | Amber status text on page | 10.22:1 | 4.5:1 | pass |
| dark | Amber status text on card | 9.38:1 | 4.5:1 | pass |
| dark | Live dot (graphic) on card | 9.53:1 | 3:1 | pass |
| dark | Partial dot (graphic) on card | 9.38:1 | 3:1 | pass |
| dark | Focus ring on page | 6.96:1 | 3:1 | pass |
| dark | Focus ring on card | 6.39:1 | 3:1 | pass |
| dark | Cobalt accent (graphic) on page | 4.47:1 | 3:1 | pass |
| dark | Canvas wireframe at peak alpha on page | 4.97:1 | 3:1 | pass |
| dark | Canvas accent trajectory at peak alpha | 6.30:1 | 3:1 | pass |
| dark | Canvas amber trajectory at peak alpha | 8.30:1 | 3:1 | pass |
| light | Headline / body text on page | 16.83:1 | 4.5:1 | pass |
| light | Headline text on card | 15.46:1 | 4.5:1 | pass |
| light | Secondary text on page | 5.07:1 | 4.5:1 | pass |
| light | Secondary text on card | 4.66:1 | 4.5:1 | pass |
| light | Secondary text on glass header (over page) | 5.07:1 | 4.5:1 | pass |
| light | Secondary text on glass header (over card colour) | 4.99:1 | 4.5:1 | pass |
| light | Primary text on glass header | 16.83:1 | 4.5:1 | pass |
| light | Secondary text on segmented track (page) | 4.53:1 | 4.5:1 | pass |
| light | Selected tab text on active pill | 16.83:1 | 4.5:1 | pass |
| light | Text on popover | 16.83:1 | 4.5:1 | pass |
| light | Link text on page | 5.57:1 | 4.5:1 | pass |
| light | Link text on card | 5.11:1 | 4.5:1 | pass |
| light | Amber status text on page | 5.09:1 | 4.5:1 | pass |
| light | Amber status text on card | 4.67:1 | 4.5:1 | pass |
| light | Live dot (graphic) on card | 4.06:1 | 3:1 | pass |
| light | Partial dot (graphic) on card | 4.67:1 | 3:1 | pass |
| light | Focus ring on page | 4.70:1 | 3:1 | pass |
| light | Focus ring on card | 4.31:1 | 3:1 | pass |
| light | Cobalt accent (graphic) on page | 4.70:1 | 3:1 | pass |
| light | Canvas wireframe at peak alpha on page | 4.74:1 | 3:1 | pass |
| light | Canvas accent trajectory at peak alpha | 5.06:1 | 3:1 | pass |
| light | Canvas amber trajectory at peak alpha | 4.04:1 | 3:1 | pass |
| both | White caption on a pure-white image pixel under the 72% scrim (worst case) | 9.29:1 | 4.5:1 | pass |
| both | White badge text on a pure-white image pixel under the 60% chip (worst case) | 5.74:1 | 4.5:1 | pass |

## Data layer

Everything lives in `hooks/useNasaData.ts` behind one `AbortController` per effect (unmount, StrictMode double-invoke and tab-hidden all cancel in-flight requests). The first render already holds complete content (reference APOD, a real recorded NEO record, a modelled ISS track, a computed sol), so there are no spinners, skeletons or empty boxes. Live data replaces content with an opacity cross-fade or a number tween without changing any box size. Each card shows its provenance.

| Source | Request | Succeeds | Fails or unusable |
|---|---|---|---|
| APOD | `api.nasa.gov/planetary/apod?api_key=DEMO_KEY&thumbs=true`, 8 s timeout, one per session, 6 h cache | `image` with an https `url` that decodes: "Live" card, credit line from `copyright` | HTTP 503 with a text body, 429 JSON, other 4xx/5xx, timeout, network error, non-JSON, `media_type: video` without an https thumbnail, image 404 or decode failure: bundled Helix Nebula image labelled "Reference image" (never presented as today's APOD) |
| NeoWs | `api.nasa.gov/neo/rest/v1/feed` for today (UTC), 1 h cache | count, closest object, miss distance in LD, km/s, size, neutral PHA wording | recorded real record for 13 Dec 2026 labelled "Reference"; an empty day shows 0 objects and dashes in the same boxes |
| ISS | HTTPS pages: `api.wheretheiss.at` (lat, lon, altitude, velocity). HTTP pages: Open-Notify first (lat, lon only), then wheretheiss.at. Poll every 5 s with jitter, only while the tab is visible, no overlap, exponential back-off to 60 s | "Live" with the real altitude and speed; nominal 408 km and 7.66 km/s stay as captions | deterministic circular-orbit ground track (inclination 51.63 deg, period 92.9 min, anchored to a real fix) labelled "Modelled"; a live fix older than 20 s stops being called live |
| Perseverance | none (no keyless live API) | sol computed from NASA's mission clock; temperature range, instrument status and dates are labelled reference values with source and date | n/a |

Failures are folded into reason strings (`rate-limited`, `timeout`, `non-json`, `http-503`, `image-failed`, `video`, ...) and never thrown. `sessionStorage` is wrapped in try/catch (private mode cannot crash it); a failure marker stops reloads from hammering a rate-limited key for two minutes. The header status dot says Live only when a live request succeeded, "Partly live" or "Cached" otherwise, and "Reference" when nothing came back; its popover lists each source and why it is not live. Image URLs are whitelisted to `https:` and API text is rendered as text, never as HTML. `hdurl` is deliberately never used: it can be 10 MB or more, and the 1024-ish `url` is sharp at the card's size.

## Motion rules

- Only `transform` and `opacity` move on scroll or continuously (the theme colour transition is the one paint-only exception and is not scroll-linked). No `width`, `height`, `top`, `left`, `box-shadow` or `filter` animation, no animated `backdrop-filter`.
- Hover scale 1.015 is a CSS `:hover` on fine pointers only; `will-change` exists only while hovered.
- Counters count up once when first revealed and show their real value until then; nothing but the UTC clock changes faster than 1 Hz; ISS coordinates move at most every 5 s and tween over about 1 s.
- Reduced motion (`prefers-reduced-motion`, read synchronously on first render): no scroll-linked transforms, the 300vh track collapses to three stacked cards, the canvas draws one still frame (redrawn only on theme or mission change), the theme switch and popovers are instant.

## Accessibility and robustness

Skip link first; landmarks (`header`, `main`, `nav` with labels, `footer`), one `h1`, no heading jumps; the canvas is `aria-hidden` and the scrub's text is duplicated in a visually hidden ordered list; the ticking clock is `aria-hidden` with a static label; jargon (`LD`, `L2`, `Sol`, `NEO`, `UTC`, `DSN`, `PHA`, `LEO`) opens a tap/click/Enter popover (Esc closes, `aria-describedby`), never hover-only; every control is at least 44 x 44 px; visible 2 px focus ring; the theme toggle is a `role="switch"`; the mission switcher is a `tablist` with arrow, Home and End keys. No horizontal scroll from 320 px up; `svh`/`dvh` with `vh` fallbacks; safe-area insets on fixed bars. External links use `rel="noopener noreferrer"`.

## Deviations from the brief (and why)

1. **Sol number.** The brief's formula (count from 20:55 UTC) gives Sol 2066 on 13 Dec 2026; NASA's mission clock gives Sol 2067 because sols turn over at local midnight at Jezero, not at touchdown. The page uses the calibrated Sol 0 start in `facts.json` (`sol0_start_utc`). Landing time is the real touchdown (20:43:49 UTC); 20:55 is when it reached Earth.
2. **ISS inclination 51.63 deg** (NASA data) instead of 51.64; 408 km stays as the spec's nominal figure with a "nominal" caption because NASA's own December 2026 data show about 423 km.
3. **Fallback image is 1920 px** on the long edge (not 2400) so it stays under 450 KB.
4. **Fonts are vendored** (latin subset woff2 + OFL texts in `public/fonts`) instead of importing `@fontsource-variable/*` at build time, so there are no font packages in the dependency tree and the preload path is stable.
5. **Mission panels cross-fade in one stacked grid cell** (opacity and transform, hidden panels become `visibility: hidden` after the fade) instead of `AnimatePresence mode="popLayout"`, which guarantees the section never changes height when the mission changes.
6. **"Overview"** is the label of the first header link (it targets `#mission`, the hero) to avoid two adjacent links named "Mission" and "Missions".
7. **Colours where the spec accents fail as text.** Cobalt `#0071E3` and amber `#FF9F0A` are used unchanged for glows, fills and large display elements; small status text uses derived shades (`--c-link`, `--c-amber-text`, `--c-live`) that pass 4.5:1 in each theme.
8. **The Perseverance temperature is a range** (-83 to -22 C, MEDA sols 43-44) rather than a single "current" figure, because there is no live feed and the midpoint would read as a measurement.
9. **Canvas height is `100lvh`** so mobile browser toolbars do not resize (and clear) the bitmap while scrolling; the pinned stage uses `100vh`, then `100svh`, then `100dvh`.
10. Coordinates are shown to two decimals (NASA publishes "about 18 N, 77 E").
