export const meta = {
  name: 'lens-panel',
  description: 'Look-and-feel specialists review the live LUNARSEYE app (colour, type, information, ease, fun, motion), each followed by an independent skeptic who re-measures the key claims',
  phases: [
    { title: 'Review', detail: 'one specialist per lens measures the live app and writes a findings report' },
    { title: 'Verify', detail: 'an independent skeptic re-derives the highest-impact claims of each report' },
  ],
}

const S = '/tmp/claude-0/s/394161030896/scratchpad'

const LENS_SCHEMA = {
  type: 'object',
  properties: {
    lens: { type: 'string' },
    verdict: { type: 'string', description: 'Five honest lines: what is good, what is worst, the single biggest lever.' },
    score: {
      type: 'object',
      properties: { value: { type: 'number' }, out_of: { type: 'number' }, rationale: { type: 'string' } },
      required: ['value', 'out_of', 'rationale'],
    },
    measured: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, value: { type: 'string' }, how: { type: 'string' }, where: { type: 'string' } },
        required: ['name', 'value', 'how'],
      },
    },
    issues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          severity: { type: 'string', enum: ['blocker', 'major', 'minor', 'polish'] },
          where: { type: 'string' },
          what: { type: 'string' },
          evidence: { type: 'string' },
          why_it_matters: { type: 'string' },
          quick_fix: { type: 'string', description: 'One concrete change, <= 25 words' },
          effort: { type: 'string', enum: ['S', 'M', 'L'] },
        },
        required: ['id', 'severity', 'where', 'what', 'evidence', 'quick_fix', 'effort'],
      },
    },
    strengths: { type: 'array', items: { type: 'string' } },
    spec_proposals: {
      type: 'array',
      items: {
        type: 'object',
        properties: { title: { type: 'string' }, spec: { type: 'string' }, file: { type: 'string' } },
        required: ['title', 'spec'],
      },
    },
    evidence_files: { type: 'array', items: { type: 'string' } },
    caveats: { type: 'array', items: { type: 'string' } },
    report_path: { type: 'string' },
  },
  required: ['lens', 'verdict', 'score', 'measured', 'issues', 'strengths', 'spec_proposals', 'report_path'],
}

const VERIFY_SCHEMA = {
  type: 'object',
  properties: {
    lens: { type: 'string' },
    checked: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          method: { type: 'string' },
          result: { type: 'string', enum: ['confirmed', 'refuted', 'partly', 'unverifiable'] },
          corrected_value: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['claim', 'method', 'result'],
      },
    },
    overall: { type: 'string', enum: ['solid', 'mostly-solid', 'shaky'] },
    corrections: { type: 'array', items: { type: 'string' }, description: 'Edits you applied or that the owner must apply to the report' },
    missing: { type: 'array', items: { type: 'string' }, description: 'Important things the lens report did not cover' },
    verify_path: { type: 'string' },
  },
  required: ['lens', 'checked', 'overall', 'corrections', 'verify_path'],
}

const LENSES = {
  colour: {
    prefix: 'COL',
    title: 'Colour and contrast',
    body: `LENS: COLOUR & CONTRAST (issue prefix COL). Report: ${S}/findings/lens-colour.md. Scratch: ${S}/lens/colour/.

Do all of these, in this order:
1. INVENTORY (measured, not guessed). With Playwright, for each of the 5 pages at 1440x900 and 390x844, walk the visible DOM and record for every text-bearing element: computed colour, the EFFECTIVE background (composite the ancestors' background-colors incl. alpha over the page bg; flag when a background-image/gradient/canvas sits behind), font-size/weight. Also borders, SVG fills/strokes, the focus-ring colour (press Tab), hover/active colours (page.hover). Cluster into the token names in tokens.css and list every colour value that is NOT a token (grep deployed-src for #[0-9a-f]{3,8} and rgb( in CSS/TSX).
2. CONTRAST TABLE. WCAG 2.x ratio for each distinct text/background pair (AA 4.5 normal text, 3.0 for large >=24 px or >=18.66 px bold, 3:1 for UI components and graphical marks) plus APCA Lc as a secondary column. Worst first. Include: muted text on panel, tag chips on tinted backgrounds, placeholder/disabled, link/hover, small mono read-outs, text over the 3D scene/maps/gradients (sample real pixels from a screenshot behind the text; take the worst case), chart axis labels, sun-gold/earth-blue marks against bg.
3. COLOUR-VISION DEFICIENCY. Simulate protanopia/deuteranopia/tritanopia/achromatopsia (Machado et al. 2009 matrices, severity 1.0, in linear RGB) on (a) the seven semantic data colours against each other and against the background using CIEDE2000 - flag pairs with dE00 < 12 under any CVD where the pair must be told apart by colour alone; (b) real screenshots (S/before + live: sky chart, timeline lanes, disc views, compare table, 3D terrain) - save side-by-side normal / deutan / tritan strips in your scratch folder and LOOK at them. Is any meaning carried by hue alone (no label/shape/pattern)?
4. SEMANTIC DISCIPLINE ("one meaning per hue"): find every place a data hue is reused for something else (gold for selection/focus? orange for two things? green for both 'ok' and 'Earth visible'?). Cross-check pages.
5. THE DARK 3D SCENE: measure the luminance distribution of the terrain/globe canvases (S/before screenshots and live): % of pixels below L*=10 and below 3 % relative luminance; perceived separation between lit and shadowed terrain; readability at ~50-60 % screen brightness (simulate via gamma/brightness drop). Recommend concrete fixes (exposure/tone mapping, hemisphere/ambient fill value, hillshade ramp) - and verify by numbers if you can prototype on the screenshot (e.g. a gamma lift) that the structure becomes visible.
6. DATA PALETTES: evaluate the encodings used for elevation, illumination fraction and the timelines. Propose (and numerically validate with delta-L* per step and CVD safety) ONE sequential ramp for "fraction of time in sunlight" (dark to gold) and ONE for "elevation/height" (cividis-like) that read well on #05070a. Give hex arrays and computed delta-L* per step.
7. LIGHT THEME (the owner likes "Apple Keynote White"): propose a complete light-theme token map for EVERY token in tokens.css (starting point: bg #ffffff, panel #f5f5f7, text #1d1d1f, muted #6e6e73, hairline rgba(0,0,0,.06)) keeping one-hue-one-meaning - note that gold #ffd166 and green fail on white, so derive darker equivalents of each data hue that still pass 3:1 as marks and 4.5:1 as text. Validate every pair with a script and write ${S}/lens/colour/light-tokens.css (drop-in ':root[data-theme="light"]{...}') and light-tokens.json with computed ratios. Then PROVE it visually: inject the overrides into the live pages with page.addStyleTag (or override the CSS variables) and screenshot /, /illumination and /compare at 1440x900 - LOOK at them and list what breaks (hard-coded colours, canvas/WebGL that ignore tokens, images). Save PNGs under ${S}/lens/colour/.
8. DEEP-SPACE-OBSIDIAN REFINEMENTS for the dark theme (bg #000, elevated #0E0E11, hairline rgba(255,255,255,.09), top-edge inner specular highlight, cobalt #0071E3 / solar amber #FF9F0A radial glows): decide which of these would fit LUNARSEYE without breaking the data-colour rules (keep glows OUT of data areas) and give a token delta table (current -> proposed -> contrast).
Deliver: a /10 score with rationale; >= 8 measured items; all issues with quick fixes; the two ramps; the light-token files.`,
  },
  type: {
    prefix: 'TYP',
    title: 'Typography',
    body: `LENS: TYPOGRAPHY (issue prefix TYP). Report: ${S}/findings/lens-type.md. Scratch: ${S}/lens/type/.

1. FONT INVENTORY: which families/weights/styles actually load (document.fonts; performance.getEntriesByType('resource') for woff/woff2 with transfer sizes), self-hosted or Google Fonts, font-display, preload hints, subsetting, unused weights. Measure FOUT/FOIT and layout shift caused by the font swap (PerformanceObserver layout-shift with cache disabled and CPU slowdown). Is the fallback stack metric-compatible (size-adjust / ascent-override) or does text reflow on swap?
2. TYPE CENSUS: for each page at 1440 and 390, collect every distinct (family, size, weight, line-height, letter-spacing, text-transform, font-variant-numeric) with a count, a sample string and a selector. Derive the effective scale (sorted sizes, ratio between steps), the number of distinct sizes (more than ~9 is sprawl), all sizes < 12 px and < 11 px with their text, the uppercase+tracking labels, and the mono-vs-sans split (is mono used consistently for numbers?).
3. READABILITY METRICS: line length in characters for every paragraph (target 45-75 ch), line-height ratios (body 1.4-1.6, display 1.05-1.2), paragraph spacing, small-text combos that are hard to read (size x weight x contrast - quote the contrast numbers but leave colour fixes to the colour lens), text over images/gradients, truncation/ellipsis that hides data, wrapping of numbers/units (does '88.3 %' ever break across lines? is a non-breaking space used?), text-wrap: balance/pretty.
4. NUMBERS: are changing/aligned numbers set with font-variant-numeric: tabular-nums (cursor read-outs, tables, lane labels, counters)? Do they jitter when scrubbing the timeline (measure the read-out's width change as the cursor moves - script it)? Tabulate number formats (decimals, units, thin-space, % spacing, d/days/h) by regex over all pages and find inconsistencies.
5. SCALE BEHAVIOUR: does the type scale with clamp() or jump at breakpoints? Do root-font-size changes work (set html{font-size:200%} and re-screenshot - which px-sized things stay tiny / overflow)? browser zoom 200 %; iOS input zoom (any input/select < 16 px on phone); tap-target text.
6. APPLE-KEYNOTE COMPARISON: Apple display type uses tight tracking (about -0.02 to -0.035 em at >= 48 px), 600-700 weights for heads, 400 body, giant numbers, SF Pro Display/Text optical sizes. Evaluate IBM Plex Sans/Mono as the brand choice (strengths: data feel, tabular figures, slashed zero; weaknesses: no optical sizing, heavier colour at small sizes) and decide whether to keep it (likely) and what to add: a display style for hero numbers (73.5 %), tracking tokens, font-feature-settings ('tnum','zero'...). Check which OpenType features the shipped Plex files really contain (download the page's own font file into a NEW empty dir and inspect with python3 -I and fontTools if available).
7. PROPOSE a concrete type scale as tokens: name, px/rem, weight, line-height, tracking, usage; a modular rhythm (1.2-1.25) or Apple-like scale; a mobile clamp() variant; write it as CSS custom properties to ${S}/lens/type/type-scale.css; and render a specimen sheet PNG at ${S}/lens/type/specimen.png using REAL LUNARSEYE copy and numbers (hero number 73.5 %, headline, label, body, mono read-out, table row) on the dark tokens - LOOK at it and iterate until it looks like a keynote slide, not a Bootstrap page.
Deliver: /10 score with rationale; measured table; issues with quick fixes; the scale CSS; the specimen PNG.`,
  },
  info: {
    prefix: 'INF',
    title: 'Information display and readability',
    body: `LENS: INFORMATION DISPLAY & READABILITY (issue prefix INF). Report: ${S}/findings/lens-info.md. Scratch: ${S}/lens/info/.

1. FIVE-SECOND TEST per page: take the first-viewport screenshot (1440x900 and 390x844). Before reading any DOM text, look at the IMAGE only and write down - as a smart first-time visitor who is not a lunar scientist - what you think the page is, the one big takeaway, and what you would do next. Compare with the page's real purpose. Score clarity 0-5 per page with reasons. Repeat after scrolling to each major block ("what question does this block answer; is the answer visible?").
2. JARGON & TERM INVENTORY: extract all visible strings (desktop + mobile, all pages) and list every domain term, acronym, unit and internal label (PGDA, LOLA, LDEM, SPICE, DEM, skyline, azimuth/elevation conventions, "sunlit window", "dark spell", "Terrain vs Flat", "at cursor", OBS/DERIVED/MODEL/CALC/ASSUMED/PLACEHOLDER/N/C evidence tags, visible_time_fraction-style names, site names). For each: defined where first used (inline gloss, tooltip, legend, glossary page)? Table: term | where first seen | defined? | plain-words replacement (<= 3 words) | 15-20-word definition. Compute reading-level stats (Flesch-Kincaid grade, mean sentence length) of the prose.
3. VISUAL-INFORMATION REVIEW: list the ~15 key infographics (globe + markers, timeline year bars, sunlit/Earth lanes, disc views, at-cursor tiles, sky chart year bar-code and day view, terrain 3D scene and terrain table, window lists, summary stat tiles, compare table/recommendation, data tables). Score each 0-3 on: (a) states its point as a headline ("Sun above skyline 73.5 % of 2027") rather than a topic label; (b) axes/units/legend present and legible; (c) direct labelling instead of colour look-up; (d) key insight annotated (longest dark spell marked on the chart); (e) comparison made easy (same scale across sites; delta shown); (f) works without colour (CVD) and on mobile. Show the score table and the 6-10 worst offenders with a concrete rewrite of headline/label/annotation.
4. NUMBERS & DATA DISPLAY: collect every number format on the site (decimals, % spacing, thousands separators, units, date/time formats, UTC vs local, 'd' vs 'days', 'h'); check consistency, honest precision (88.3 % vs 88.24 %), and whether each key number has its unit and basis (of what? over which period?) next to it. Tables: alignment (numbers right/decimal aligned), row height/density, sticky header, sort/filter, zebra, scanability on mobile, truncated columns.
5. HIERARCHY & DENSITY: per page, rank the visible elements by visual weight; does the heaviest element carry the most important information? Count the distinct information chunks above the fold (target <= 5-7). Identify clutter (decorative chrome, repeated labels) and starved areas (e.g. a globe that is 96 % empty).
6. PROVENANCE DISPLAY: how are evidence tags shown? Can a visitor tell measured vs modelled vs placeholder without reading docs? Propose a minimal, honest, Apple-simple treatment (one glyph + legend, expandable detail).
7. DELIVERABLES: (a) a plain-words REWRITE SHEET - 25 before/after strings (headings, labels, tooltips, empty states) with the reason; (b) a glossary of <= 30 terms; (c) the rank-ordered five changes that would most improve comprehension, each with a before/after sketch described in text (and a small HTML-rendered PNG mock under ${S}/lens/info/ if it helps).`,
  },
  ease: {
    prefix: 'EAS',
    title: 'Ease of use',
    body: `LENS: EASE OF USE (issue prefix EAS). Report: ${S}/findings/lens-ease.md. Scratch: ${S}/lens/ease/.

Run real task-based usability walkthroughs with Playwright, as a first-time visitor and as a returning expert. For each task record: steps (clicks/keys), wall-clock time (excluding cold start), success y/n, where you hesitated or mis-clicked and why, and the screenshot at the decisive moment. Tasks:
 T1 "What is this and what does it show?" (30 s budget) | T2 find the sunniest candidate site | T3 how long is the longest dark spell at Connecting ridge, and when | T4 select a different site and read its numbers (does every page follow the selection?) | T5 find when Earth is NOT visible from a site | T6 compare two named sites and decide which is better for a lander | T7 get the raw numbers / export (where is the data? can it be copied or downloaded?) | T8 move the time cursor to 15 April 2027 | T9 share a link to exactly this view (URL state / deep link; reload and see whether state persists) | T10 browser Back/Forward after changing site, cursor and page - does it behave?
Run T1-T10 on desktop and the most important five (T1, T2, T3, T4, T8) on the phone (390x844, touch).
Also check:
 - KEYBOARD-ONLY: Tab order, visible focus (measure focus-ring contrast), skip link, can every control be operated with Enter/Space/arrows, can the timeline cursor be moved by keyboard, Esc closes things, no keyboard traps (3D canvas!).
 - SCREEN-READER SEMANTICS: landmarks, heading order, names for canvases/SVGs/buttons, live regions for the cursor read-out, table semantics (use locator.ariaSnapshot() or the accessibility tree).
 - TOUCH/PHONE: targets >= 44x44 CSS px (measure every interactive element; list those below 32 and below 44), hover-only information, drag-vs-scroll conflicts on the globe/timeline (does a swipe on the globe trap page scroll?), sticky elements covering content, horizontal scroll, 100vh/URL-bar issues.
 - STATES: loading (what does a visitor see during cold start / slow API? throttle via CDP Network.emulateNetworkConditions and page.route to delay/abort '/api/**'), empty, error (abort the API: retry? human message?), skeleton vs spinner vs blank, layout shift when data arrives.
 - NAVIGATION CLARITY: current-page indicator, does the selected site persist across pages, an obvious "start here", any onboarding/help, how many interactive controls compete in the first viewport.
 - PERCEIVED PERFORMANCE: LCP/TTFB/transfer sizes per page (PerformanceObserver; 4G-ish throttle: latency 150 ms, 1.6 Mbps down) - what does a visitor see at 1 s, 3 s, 8 s? Total JS/texture bytes per page.
 - RESILIENCE: zoom 200 %, 320 px reflow (WCAG 1.4.10), reduced-motion, text-only zoom.
Score Nielsen's 10 heuristics 0-4 each with one line of evidence; overall ease score /10; issues with quick fixes. Put the task table (markdown) first in the report body.`,
  },
  fun: {
    prefix: 'FUN',
    title: 'Fun, delight and engagement',
    body: `LENS: FUN / DELIGHT / ENGAGEMENT (issue prefix FUN). Report: ${S}/findings/lens-fun.md. Scratch: ${S}/lens/fun/.

"Is it fun to use?" Make it measurable-ish. Do all of:
1. PLAYTEST LOG: spend a real session exploring every page as a curious non-expert (Playwright with screenshots + a written think-aloud log in ${S}/lens/fun/playtest.md). Note relative timestamps, what you tried, what happened, and mark each moment as delight / neutral / friction / confusion. Count direct-manipulation moments (things that respond under the finger/cursor: drag, scrub, hover tracking, click-to-select) vs static reading moments. Time to the first "oh nice": which second, which interaction?
2. FIRST 10 SECONDS: describe the first-load experience frame by frame (screenshots at 0.3, 1, 2, 4, 8 s after navigation with cache cleared - repeated screenshots or CDP Page.screencast). Is there a "wow" moment? Is the first thing a visitor sees the product's best asset (the Moon / the sites) or chrome / empty space / loading?
3. INTERACTION RICHNESS inventory: for each page list the interactive affordances, the feedback each gives (instant? animated?), and any toy quality: can I play the year like a video? scrub with inertia? see the Sun sweep around the sky? drop into the site's point of view? switch 2D/3D? Rate each affordance's discoverability (does the UI invite it - cursor change, hint text, idle motion?).
4. NARRATIVE: does the product tell a story with a beginning and an answer ("Where would you land?")? Evaluate a possible guided tour / scrollytelling path; list the 5-7 beats that exist in the real data (the ridge basks in 73.5 % sun but suffers a 19.7-day dark spell; Malapert's 27.5 dark days; Earth blackouts...) that could become a keynote-style sequence.
5. COMPARATORS (WebSearch/WebFetch; cite the URLs you read): NASA Eyes on the Solar System, NASA Moon Trek, Google Earth/Moon, Apple product launch pages (scroll-linked sequences, kinetic type), Stripe/Linear/Vercel launch pages, one great data-journalism scrollytelling piece. For each: 2-3 concrete mechanics that create delight, and whether LUNARSEYE has an equivalent.
6. DELIGHT BACKLOG: >= 12 ranked items (S/M/L effort; one sentence describing the interaction and where it plugs into the existing components), e.g. "Play the year" with a Sun-sweep on the sky chart; a guided 6-beat tour; count-up numbers; inertial globe with snap-to-site; camera dive from globe to the site's point of view; shareable snapshot card. Mark which would be seen in the first 10 seconds. Do NOT propose gamification that does not serve the science.
7. ANTI-FUN: things that kill delight - blank first screen, jank, hidden affordances, dead zones, jargon walls, modal interruptions.
Score fun /10 with an itemised rationale (e.g. +2 direct manipulation, -2 empty first 10 s). Quick fixes <= 25 words each.`,
  },
  motion: {
    prefix: 'MOT',
    title: 'Motion and animation smoothness',
    body: `LENS: MOTION & ANIMATION SMOOTHNESS (issue prefix MOT). Report: ${S}/findings/lens-motion.md. Scratch: ${S}/lens/motion/.

Goal: "animation as smooth as an Apple launch video". Find out exactly how smooth LUNARSEYE is, why, and write the spec that gets it there.
A. MOTION INVENTORY (static): grep deployed-src/apps/web for transition, animation, @keyframes, animate, framer-motion, react-spring, useFrame, requestAnimationFrame, setInterval, OrbitControls, damping, frameloop, scroll-behavior, will-change, prefers-reduced-motion. Tabulate what moves, how (CSS/JS/R3F), duration, easing, property animated, trigger. Classify each as compositor-only (transform/opacity) vs layout/paint-heavy (width/height/top/left/margin/box-shadow/filter/backdrop-filter/background). List every unique easing and duration used (is there a system? how many different values?).
B. RUNTIME MEASUREMENT (Playwright + CDP; the software-GL caveat applies - report structure and relative cost, never "N fps for users"):
 1. IDLE: 10 s with no input on each page: frames produced (rAF count), main-thread busy %, long tasks (>50 ms), layout/style recalcs per second (CDP Performance.getMetrics deltas: LayoutCount, RecalcStyleCount, ScriptDuration, TaskDuration), and whether the WebGL loop renders continuously when nothing changes (patch WebGLRenderingContext.prototype.drawElements/drawArrays via addInitScript to count draw calls per second). An always-on 60 fps loop for a static scene wastes battery and is un-Apple-like.
 2. DURING INTERACTIONS (script each, 5 s windows): drag-orbit the globe; scrub the timeline cursor; change the selected site; toggle Terrain/Flat; hover a chart; open/close panels; route navigation between pages (blank/flash time, CLS, scroll restoration). Per window collect: rAF delta histogram (p50/p95/p99; frames > 16.7/33/50 ms), long tasks, Layout/RecalcStyle counts, paint count, JS ms per frame. Repeat the heaviest with CPU throttling 4x (Emulation.setCPUThrottlingRate) to emulate a mid-range phone and report how it degrades.
 3. INPUT LATENCY: pointer event to next visual change for scrub/drag (performance.now() markers + rAF, or PerformanceObserver 'event' entries).
 4. SCENE COST (R3F/three): draw calls / triangles / geometries / textures (via renderer.info if reachable, otherwise count GL calls), texture sizes, shadow-map size, antialias, devicePixelRatio handling (capped? 3 on phones?), post-processing.
 5. prefers-reduced-motion: reduce - emulate and report what still moves. Also visibilitychange / offscreen pausing.
C. PERCEIVED SMOOTHNESS: damping/inertia on the globe drag, easing of transitions (linear? default ease?), abrupt state swaps (numbers/labels changing with no transition), popping of markers/labels, scroll behaviour (smooth anchors? anything scroll-linked?), layout shift when data arrives, text/number updates that jitter.
D. APPLE-LAUNCH COMPARATORS (WebSearch/WebFetch; cite what you read): how Apple product pages achieve smoothness - scroll-driven sequences (canvas image sequences or WebGL) with spring-smoothed progress, pinned sections, opacity/transform-only reveals, easing curves and durations (public CSS/JS, Apple HIG Motion guidance), spring parameters. Extract usable numbers.
E. DELIVERABLE SPEC ("LUNARSEYE motion system"):
 - motion tokens: durations (instant/fast/base/slow/hero), easings as cubic-bezier (standard, decelerate/expo-out, accelerate, emphasised) with where each applies; spring presets (scroll-linked: stiffness 100 / damping 30 / restDelta 0.001 - the owner's own numbers; UI: e.g. 400/32; marker pop: e.g. 520/28) and a frame-rate-independent damping formula for the 3D camera (x += (target - x) * (1 - exp(-dt/tau))) with tau values;
 - rules (compositor-only, one rAF owner, frameloop="demand" or an idle-throttle policy for R3F with invalidate() on change, DPR cap, pause offscreen/hidden, content-visibility, no layout in handlers, passive listeners, will-change policy, reduced-motion policy);
 - 3 hero choreographies as keyframe tables (t, target, property, from -> to, easing/spring): (1) a 6-second "launch" intro for the Moon globe (stars fade in -> Moon rises with a terminator sweep -> camera dolly to the south pole -> site markers pop in staggered -> headline number counts up -> chrome fades in; skippable; reduced-motion = a single fade), (2) site switch (camera glide with expo-out, number tween via tabular-nums, lane bars morph by transform scaleX not width), (3) Terrain <-> Flat toggle (cross-fade/morph);
 - a measurement protocol the implementers can re-run: ${S}/lens/motion/measure.mjs that prints a table and runs with plain node against any URL.
Score motion /10 with an itemised rationale; issues with quick fixes (<= 25 words); measured table first.`,
  },
}

function lensPrompt(key) {
  const L = LENSES[key]
  return `You are the ${L.title} specialist on a six-person look-and-feel panel. FIRST read ${S}/lens/COMMON.md completely - it holds the product context, the rules of engagement, the severity scale and the quality bar - then the existing page audits in ${S}/findings/ (audit-*.md), then do your lens.

${L.body}

When you finish: make sure the report file exists at the path above, then return the structured result. Use issue ids ${L.prefix}-1, ${L.prefix}-2, ... (ordered by severity). In 'measured' put the numbers you actually computed (each with how you got it). 'spec_proposals' = the copy-pasteable specs/tokens/snippets (name the file you saved them in). 'evidence_files' = absolute paths of the screenshots/JSON you rely on.`
}

function verifyPrompt(key, lensResult) {
  const L = LENSES[key]
  const brief = lensResult
    ? JSON.stringify({ verdict: lensResult.verdict, score: lensResult.score, measured: (lensResult.measured || []).slice(0, 40), top_issues: (lensResult.issues || []).slice(0, 14).map(i => ({ id: i.id, severity: i.severity, what: i.what, evidence: i.evidence })) }).slice(0, 14000)
    : '(the lens agent returned no structured result - work from the report file only)'
  return `You are an independent, skeptical reviewer. A colleague (the ${L.title} specialist) reviewed the live LUNARSEYE web app and wrote ${S}/findings/lens-${key}.md. Your job is to try to REFUTE the report's highest-impact claims by independently re-measuring them - not to repeat their work.

Read ${S}/lens/COMMON.md (rules of engagement - read-only on the product, one page at a time, be gentle with the free-tier server; software-GL caveat) and the report. A machine-readable summary of the report is below.

${brief}

Procedure:
1. Pick the 10-14 claims that matter most to a product owner (biggest numbers, worst offenders, anything the owner would quote or act on; at least 4 numeric measurements and at least 3 'issues' rated blocker/major). For each, re-derive it independently (own script, own measurement, own reading of the source/screenshot) and record confirmed / refuted / partly / unverifiable with the corrected value where it differs.
2. Check each quick_fix is actually correct and not harmful (e.g. a CSS/token change that would break another page or violate the one-hue-one-meaning rule). Flag any that are wrong.
3. Check the score is consistent with the evidence (an 8/10 with five majors is not).
4. List important things the report did NOT cover for this lens.
5. Where the report is wrong, EDIT the report file in place to correct it (keep a short '## Corrections applied by verifier' section at the end listing what you changed). Do not delete correct material. Write your own log to ${S}/findings/lens-${key}-verify.md.
Write scratch to ${S}/lens/${key}-verify/. Return the structured result (verify_path = the log file).`
}

phase('Review')
const keys = (args && args.lenses) || []
log('lenses: ' + keys.join(', '))

const out = await pipeline(
  keys,
  (key) => agent(lensPrompt(key), { label: 'lens:' + key, phase: 'Review', schema: LENS_SCHEMA }),
  (res, key) => agent(verifyPrompt(key, res), { label: 'verify:' + key, phase: 'Verify', schema: VERIFY_SCHEMA })
    .then(v => ({ lens: key, result: res, verify: v }), e => ({ lens: key, result: res, verify: null, verify_error: String(e && e.message || e) })),
)
return out.filter(Boolean)
