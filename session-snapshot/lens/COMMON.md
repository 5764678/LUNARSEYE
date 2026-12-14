# LUNARSEYE look-and-feel panel — common brief (read fully before you start)

You are one of six independent specialists reviewing the **live LUNARSEYE web app** for a product owner who asked, in their own words:

> "recheck the colors, fonts and also how information is displayed; check how easy it is to read, is it fun to use, is it easy, and also how is the animation — try to have the animation smooth like an Apple launch video."

The owner wants **evidence-based findings and concrete, copy-pasteable fixes** — not taste opinions. Where you give an opinion, tie it to a measurement, a screenshot, a source line, or a named comparator.

## What LUNARSEYE is
A lunar south-pole landing-site analysis tool. 27 candidate sites (PGDA product-78). It answers: "How much of 2027 is each site in sunlight, when are the dark spells, when can a lander see Earth (direct-to-Earth comms), and what does the terrain skyline look like?" Evidence tags on numbers: OBS / DERIVED / MODEL / CALC / ASSUMED / PLACEHOLDER / N/C.

- **Live site (what you review):** https://lunarseye.onrender.com — pages `/`, `/illumination`, `/terrain`, `/compare`, `/data`. It runs on a Render **free plan** (can cold-start in ~30-60 s; be gentle — see rules).
- **Source of the deployed version (read-only):** `/tmp/claude-0/s/394161030896/scratchpad/deployed-src/` (git archive of the deployed branch; Next.js 16 / React 19 / React Three Fiber / TanStack Query in `apps/web`). Use it to read CSS, tokens, animation code, component structure. The design tokens file is `apps/web/**/tokens.css` (also copied at `/tmp/claude-0/s/394161030896/scratchpad/proto/shared/tokens.css`).
- **Design-system facts (from tokens.css):** dark theme only. Colour is *data*, one meaning per hue: Sun gold #ffd166, Earth blue #6cc3ff, terrain/horizon brown #b08968 (ground #2b2622), ok green #46d19f, critical red #f0695d, caution/assumed orange #ff9a52, model purple #b9a3ff. Surfaces: bg #05070a, panel #0b0f14, plate #020305; text #e6eaef, muted #8d97a6. Fonts: IBM Plex Sans + IBM Plex Mono. Neutral shadows (never blue). 3:1 control borders.
- **Real numbers for sanity checks (Connecting ridge, 89.463°S 222.510°E; the default selected site):** Sun above terrain skyline 73.5 % of 2027 (flat horizon 57.3 %); longest dark spell 19.7 d (15 Apr 05:00 - 4 May 21:00 UTC); 13 sunlit windows; Earth in view 54.2 %; longest Earth outage 12.7 d; skyline -3.36° … +1.29°. "Peak near Shackleton": 88.3 % lit, longest dark 5.7 d. "Malapert massif": 46.4 % lit, longest dark 27.5 d.

## Material already available to you (don't redo it; build on it)
- `S/before/` = 29 live-site screenshots (desktop 1440 and mobile 390, fold + full page, plus crops of the globe, timeline, lanes, at-cursor tiles, sky chart, terrain view, compare recommendation). `S/before/boxes.json` has element boxes.
- `S/data/` = real API JSON (sites, timelines, summaries), Moon texture, LOLA elevation.
- `S/findings/audit-overview.md` (IDs OV-1…OV-19), `S/findings/audit-illumination-and-terrain.md` (IL-1…IL-11, TR-1…TR-8) and (if present) `S/findings/audit-compare-data-brand.md` — page-by-page audits by other agents. **Read them first.** Your job is *cross-cutting* (your lens across all pages). Do not just re-list their items; cite them by ID where they overlap and add what they could not see through *your* lens (measurements, comparisons, specs).
- Scripts: `S/scripts/shot.mjs <url> <out.png> [w h full]` (simple screenshot) and `S/scripts/recheck-live.mjs` (health pass). Copy them as starting points.
- (`S` = `/tmp/claude-0/s/394161030896/scratchpad`.)

## How to drive the browser
- Playwright is installed globally: `import { createRequire } from "node:module"; const require = createRequire("/opt/node22/lib/node_modules/"); const { chromium } = require("playwright");`. Chromium is pre-installed; do not run `playwright install`.
- WebGL works headless only with software GL: launch with `args: ["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--no-sandbox","--enable-webgl","--use-gl=angle"]`. Software GL is **slow** and the box is a shared 4-core VM: *absolute fps numbers are not representative of a real GPU*. Never present them as "the app runs at N fps for users". Report **relative/structural** measurements (JS time per frame, layout/style counts, draw calls, idle frame production, long tasks) and state this caveat in your report.
- Screenshots a person will see: `deviceScaleFactor: 2`. Screenshots only you look at: 1. Use the Read tool on PNGs to actually look at them — do not claim a visual finding you have not looked at.
- Viewports: desktop 1440×900 (also 1366×768 for "laptop"), phone 390×844 (`isMobile: true, hasTouch: true`).
- Everything you need to run is Node 22 (`node file.mjs`) or Python 3 (`python3 -I file.py` when it reads downloaded/untrusted data). ImageMagick/ffmpeg may exist; check `which`.

## Rules of engagement
1. **Read-only on the product.** Never edit the repo (`/home/user/LUNARSEYE`) or `deployed-src`. Never call Render MCP tools. Never submit forms that change server state. GET only.
2. **Be gentle to the free-tier server.** At most **one browser page open at a time** (you share the server with five other reviewers). Wait ≥ 1.5 s between navigations. Do not loop API calls; use the JSON in `S/data/` whenever you only need the numbers. If a page is slow, wait — do not retry in a tight loop. Total budget: well under 300 page loads.
3. Write only inside `S/lens/<your-lens>/` (scratch, scripts, evidence PNGs/JSON) and your report `S/findings/lens-<your-lens>.md`. Create the folder yourself. Use absolute paths when you name files in your report.
4. **Evidence over opinion.** Every issue needs: where (page + element/selector or file:line), what (observable fact), evidence (measurement, screenshot path, source line, or comparator), why it matters for a first-time visitor, a **quick fix of ≤ 25 words** (one concrete change — token value, CSS snippet, copy rewrite, library setting), and an effort tag S/M/L. Prefer numbers ("contrast 3.1:1, needs 4.5:1") to adjectives.
5. Be calibrated. Say what is **good** (strengths) with the same rigour. Mark anything you could not verify as "unverified". If a measurement could be an artefact of the headless/software-GL environment, say so.
6. **Honesty about data.** This is a science tool: never invent numbers about the Moon. If you propose copy, use numbers that appear in the real data (see sanity numbers above or `S/data/`).
7. No secrets: do not paste any email address or personal detail into any web request. Web research (WebSearch/WebFetch) is allowed where your lens asks for comparators — cite URLs you actually read.
8. Time-box: aim for ~60-100 tool calls. Write your report **incrementally** (create the file early; append as you go) so partial work survives. Finish with the structured result.
9. Quality bar for the report `S/findings/lens-<lens>.md`: a human can read it top to bottom in 10 minutes; it starts with a 5-line verdict, then `## Measured` (a table), `## Issues` (ordered by severity; IDs `<LENS>-1`, `<LENS>-2`…; the lens prefix is given in your task), `## Strengths`, `## Proposals / spec` (concrete tokens, scales, snippets the implementers can paste), `## Caveats`. Use absolute paths for evidence files.

## Severity scale
- **blocker** — a first-time visitor cannot complete the main job, or content is unreadable/invisible for a meaningful group.
- **major** — slows, confuses, or misleads many visitors; clearly below the standard of a polished product.
- **minor** — noticeable friction or inconsistency; fix in the normal course.
- **polish** — the difference between "good" and "Apple-launch-page good".

## The yardstick: "Apple-launch-page good"
The owner's reference is Apple product launch pages and keynote slides: one idea per screen; huge confident type with tight tracking; generous negative space; numbers that feel like keynote stats; scroll-linked storytelling where the camera/scene is driven by scroll through a spring (weighted inertia), never abrupt; everything animates only `transform`/`opacity` at a locked frame rate; light/dark themes both feel studio-lit; zero HUD clutter. Judge LUNARSEYE against that bar *for a data/science product* (keep the science honest; do not turn it into a toy).

## Restart note and noisy neighbours (added by the lead)
- A previous attempt of your lens was stopped mid-way by the owner and has now been restarted. It may have left PARTIAL files in your scratch folder `S/lens/<lens>/` and a stub report in `S/findings/lens-<lens>.md`: reuse whatever is valid (read it first), overwrite the rest. Do not trust partial numbers you cannot reproduce.
- About a dozen other agents are running heavy headless-browser renders on the same 4-core machine at the same time. Wall-clock timings are therefore NOISY. For anything about speed/smoothness prefer counts and CPU-time metrics (rAF counts, layout/style recalc counts, script duration, long tasks, draw calls), repeat each measurement 3 times and report the median plus the spread, and say that the machine was shared.
- Work in the order given in your task, write the report incrementally, and keep your tool-call budget in mind (about 80-100 calls). If a measurement turns out impossible in this environment, say so and move on.
