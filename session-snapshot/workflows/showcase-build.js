export const meta = {
  name: 'showcase-build',
  description: 'Build the NASA Space & Telemetry Showcase (React + Tailwind + Framer Motion) with a parallel assets/facts agent, then a clean-room verifier',
  phases: [
    { title: 'Build', detail: 'builder writes the app; assets agent sources the fallback image and the sourced facts in parallel' },
    { title: 'Verify', detail: 'clean-room install, typecheck, lint, build and a multi-viewport smoke test' },
  ],
}

const S = '/tmp/claude-0/s/394161030896/scratchpad'
const SHOW = S + '/showcase'

const ASSETS_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['done', 'partial', 'failed'] },
    image: {
      type: 'object',
      properties: {
        nasa_id: { type: 'string' }, title: { type: 'string' }, credit: { type: 'string' }, source_url: { type: 'string' },
        licence_statement: { type: 'string' }, width: { type: 'number' }, height: { type: 'number' }, bytes: { type: 'number' },
        candidates_considered: { type: 'array', items: { type: 'string' } }, why_chosen: { type: 'string' },
      },
      required: ['title', 'credit', 'source_url', 'width', 'height', 'bytes'],
    },
    files: { type: 'array', items: { type: 'string' } },
    facts_verified: { type: 'array', items: { type: 'object', properties: { fact: { type: 'string' }, value: { type: 'string' }, source_url: { type: 'string' } }, required: ['fact', 'value', 'source_url'] } },
    unresolved: { type: 'array', items: { type: 'string' } },
    notes: { type: 'string' },
  },
  required: ['status', 'image', 'files', 'facts_verified', 'unresolved'],
}

const BUILD_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['done', 'partial', 'failed'] },
    project_path: { type: 'string' },
    gates: {
      type: 'object',
      properties: {
        typecheck: { type: 'boolean' }, lint: { type: 'boolean' }, build: { type: 'boolean' },
        gzip_js_kb: { type: 'number' }, gzip_css_kb: { type: 'number' }, console_errors: { type: 'number' }, cls: { type: 'number' },
      },
      required: ['typecheck', 'lint', 'build'],
    },
    screenshots: { type: 'array', items: { type: 'string' } },
    assets_integrated: { type: 'boolean' },
    deviations_from_spec: { type: 'array', items: { type: 'string' } },
    known_weaknesses: { type: 'array', items: { type: 'string' } },
    notes_path: { type: 'string' },
    summary: { type: 'string' },
  },
  required: ['status', 'project_path', 'gates', 'screenshots', 'assets_integrated', 'deviations_from_spec', 'known_weaknesses', 'notes_path', 'summary'],
}

const VERIFY_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['green', 'fixed-then-green', 'red'] },
    commands: { type: 'array', items: { type: 'object', properties: { cmd: { type: 'string' }, ok: { type: 'boolean' }, note: { type: 'string' } }, required: ['cmd', 'ok'] } },
    smoke: { type: 'array', items: { type: 'object', properties: { viewport: { type: 'string' }, theme: { type: 'string' }, ok: { type: 'boolean' }, detail: { type: 'string' } }, required: ['viewport', 'theme', 'ok'] } },
    fixes_applied: { type: 'array', items: { type: 'string' } },
    remaining_findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['blocker', 'major', 'minor'] }, where: { type: 'string' }, what: { type: 'string' } }, required: ['severity', 'what'] } },
    notes_path: { type: 'string' },
  },
  required: ['status', 'commands', 'smoke', 'fixes_applied', 'remaining_findings', 'notes_path'],
}

const assetsPrompt = `You are the "assets and facts" agent for the NASA Space & Telemetry Showcase, a React page that another agent (the builder) is writing in parallel. Read ${SHOW}/SPEC.md (the owner's contract) and sections 4, 5 and 10 of ${SHOW}/BUILD-BRIEF.md first. Write ONLY to ${SHOW}/assets-out/ (create it) and scratch in ${SHOW}/assets-work/. Do not touch ${SHOW}/app/.

Deliverables (exact contract in BUILD-BRIEF section 10): apod-fallback.jpg, fallback-meta.json, facts.json, CREDITS-fragment.md, STATUS.md and finally the empty marker file DONE (create it last, even if some part is partial - then STATUS.md must say precisely what is missing).

1. FALLBACK IMAGE. It is shown in the APOD card when NASA's DEMO_KEY is rate-limited or returns a video/non-image, so it must be a stunning, high-resolution cosmic image with a clear public-domain / NASA-credited status. Use the NASA Image and Video Library API (https://images-api.nasa.gov/search?q=<terms>&media_type=image - no key; item metadata at https://images-api.nasa.gov/metadata/<nasa_id> and assets at https://images-api.nasa.gov/asset/<nasa_id>). Prefer images credited ONLY to NASA or a NASA centre/mission (NASA/JPL-Caltech, NASA/CXC/SAO, NASA/GSFC, NASA JSC astronaut photography) over joint credits with ESA/CSA/STScI/third parties, because the licence is simplest. Consider at least 5 candidates: download their thumbnails and LOOK at them with the Read tool. Pick the one that (a) looks striking on a pure-black page AND does not look muddy on a #F5F5F7 card (rich range, not 95 % black), (b) has no text/watermarks, (c) would still look good cropped with object-fit: cover into a wide card (about 16:10) and a tall card (about 4:5). Download the largest practical original into ${SHOW}/assets-work/, make a progressive JPEG with long edge 2400 px using PIL (quality about 82, optimize, <= 450 KB; if it cannot reach 450 KB keep >= 1800 px and lower quality to ~74), save as apod-fallback.jpg, and LOOK at the result. Build the LQIP: 24 px wide JPEG, quality ~40, as a base64 data URI <= 1.6 KB; compute the average colour. Quote the licence statement verbatim from NASA's current media-usage guidelines page (fetch it; give its URL) plus the item's own credit line. Write fallback-meta.json with: id, title, credit, source_url, license, date_retrieved (2026-12-13), width, height, average_rgb, lqip, alt (one factual sentence), caption (1-2 sentences in your own words), object_position (CSS, e.g. "50% 40%").

2. FACTS. Use WebFetch/WebSearch and verify EVERY number from authoritative pages (nasa.gov, science.nasa.gov, jpl.nasa.gov, cneos.jpl.nasa.gov, mars.nasa.gov, NOAA SWPC) - not from memory. Fill facts.json exactly per the schema in BUILD-BRIEF section 10: ISS (nominal altitude about 408 km, speed 7.66 km/s, inclination 51.64 deg, period ~92.9 min; cite NASA), Perseverance (landing 2021-02-18 about 20:55 UTC, Jezero Crater 18.4446 N 77.4509 E, sol = 88775.244 s; a sourced reference range for Jezero air temperature from MEDA with the season/period it describes; the instrument list with an honest status label 'as of' a date - e.g. check what NASA says about MOXIE's completed operations and about SHERLOC/PIXL; use 'limited' or 'retired' where NASA says so), JWST (launch 2021-12-25, L2 arrival 2022-01-24, about 1.5 million km from Earth, halo-orbit period about half a year, 6.5 m primary mirror, operating temperature below 50 K, instruments NIRCam/NIRSpec/MIRI/NIRISS-FGS), stages (titles EXACTLY as in SPEC.md: 1 'Deep Space Network & Telemetry Latency' - choose a striking sourced big fact such as how long a signal from Voyager 1 takes one way right now (NASA's Voyager status page; state the date) plus the Moon (about 1.3 s) and Mars (about 3 to 22 min) one-way delays; 2 'Solar Wind & Magnetosphere Flux' - typical solar-wind speed (about 400 km/s; slow and fast ranges) and what the magnetosphere does; 3 'Near-Earth Asteroid Trajectory Tracking' - the number of known near-Earth asteroids from the CNEOS statistics page (state the date) and what a lunar distance (LD, about 384,400 km) is), glossary (LD, L2, Sol, NEO, UTC, DSN, PHA, APOD, NeoWs, LEO, AU, MEDA; each <= 16 plain words). Every number carries a Source {label,url,retrieved}. If you cannot verify a number, omit it or mark it approximate and say so in STATUS.md. Plain text only (no markdown/HTML in strings), body <= 3 sentences, fact_big short enough to set as a huge number (e.g. "~23.7 h", "~400 km/s", "40,000+").

3. CREDITS-fragment.md: one attribution line per asset/fact source. STATUS.md: what you did, what is uncertain, anything the builder or QA must double-check.

Be gentle with web servers (no hammering), and do not call api.nasa.gov with DEMO_KEY at all (its rate limit is shared with other agents). About 40-60 tool calls. Return the structured result.`

const buildPrompt = `You are the builder of the NASA Space & Telemetry Showcase - a flagship single-page web app that must feel like an Apple product-launch page for NASA data, in both a dark ("Deep Space Obsidian") and a light ("Apple Keynote White") theme.

1. Read ${SHOW}/SPEC.md completely (the owner's verbatim contract - Prompt A is what you build; Prompt B is the QA pass independent reviewers will run on your code afterwards, so write code that survives it).
2. Read ${SHOW}/BUILD-BRIEF.md completely (stack decisions, design tokens, motion recipe, canvas rules, verified data-layer facts and the hand-off contract in section 10). Samples for tests are in ${SHOW}/samples/ - do NOT call the live NASA APIs more than 3 times in total (shared rate limit); use Playwright page.route mocks.
3. Build the project in ${SHOW}/app/ (create it). Suggested order: (a) scaffold Vite+React+TS+Tailwind, install and pin dependencies, tokens/themes/fonts; (b) the canvas engine and scene director (hand-projected 3D wireframe globe, orbital rings, particle field, theme-adaptive colours, DPR/resize/cleanup, scroll-linked MotionValue inputs); (c) header, hero, pinned 300vh orbital scrub with the 3 callouts; (d) data layer (useNasaData with AbortController, cache, fallbacks, typed FetchResult, provenance labels) and the bento cards; (e) mission switcher with layoutId pill and cross-fading canvas geometry; (f) footer, glossary Term popovers, reduced-motion path, a11y, responsive polish; (g) verification gates and the screenshot loop; (h) integrate the assets hand-off (BUILD-BRIEF section 10) when ${SHOW}/assets-out/DONE exists; (i) README.md, CREDITS.md, ${SHOW}/BUILD-NOTES.md.
4. VERIFY like Prompt B will: run the gates in BUILD-BRIEF section 7 for real. Take screenshots at 1366x768, 1440x900, 1920x1080, 768x1024, 390x844 and 360x640, in BOTH themes, at several scroll positions, save them under ${SHOW}/shots/ and LOOK at every one with the Read tool; fix what looks wrong (clipped/overlapping callouts, invisible canvas lines in light mode, wrong-theme text, layout shift). At least three look-and-fix passes. Run the mocked-network scenarios (APOD 503 text body, 429 JSON, video, image 404, offline, empty NeoWs day, ISS endpoints failing) and prove there is no broken image, no layout shift and a truthful status dot.
5. Quality bar: it must look and move like a keynote - one idea per screen, generous negative space, hairline borders, tight tracked display type, numbers that never jitter (tabular-nums), buttery scroll inertia (the owner's useSpring numbers), locked frame rate (transform/opacity only, one rAF loop, cleanup on unmount). If any section looks like a sci-fi HUD or a cramped dashboard, redesign it. Do not leave TODOs, lorem, placeholder comments or console logging. Do not stub features.
Budget: about 200 tool calls; get a complete running version by about 90 calls, then polish. Commit nothing to git (the project lives only in the scratchpad). Return the structured result honestly: if a gate is red, say so.`

const verifyPrompt = (b) => `You are the clean-room verifier of the NASA Space & Telemetry Showcase just built in ${SHOW}/app/. Do not trust the builder's notes; re-run everything. Builder report: ${JSON.stringify(b).slice(0, 6000)}

1. Clean-room build: copy the project without node_modules/dist to ${SHOW}/verify/ (rsync -a --exclude node_modules --exclude dist), run 'npm ci' (fall back to 'npm install' if the lockfile is missing/stale and report that as a finding), then npm run typecheck, npm run lint, npm run build. If something fails because of a genuine defect (not the sandbox), fix it MINIMALLY in ${SHOW}/app/ (not in the copy), re-copy and re-run until green. Do not make feature or design changes. Log every change in ${SHOW}/verify-notes.md.
2. Smoke test: serve the clean build with 'npm run preview' on an ephemeral port (start it yourself in the background, stop only your own PID afterwards). With Playwright (require via createRequire('/opt/node22/lib/node_modules/')) at 1366x768, 1440x900 and 390x844 in BOTH themes (set localStorage/data-theme or emulate prefers-color-scheme): page loads, zero console errors/pageerrors (ignore failed network requests to external APIs), no horizontal overflow, one h1, header + main + footer landmarks, theme toggle flips data-theme and the colours actually change, the pinned section stays pinned (stage getBoundingClientRect().top === 0 while scrolling through the track), the canvas is not blank in either theme (sample pixels), keyboard Tab reaches the toggle and the mission switcher, no element overflows the viewport width. Take screenshots into ${SHOW}/verify-shots/ and LOOK at them.
3. Return the structured result: commands run with ok/not-ok, the smoke matrix, fixes applied, and remaining findings (severity blocker/major/minor) for the QA wave that follows.`

phase('Build')
const [assets, build] = await parallel([
  () => agent(assetsPrompt, { label: 'assets-and-facts', phase: 'Build', schema: ASSETS_SCHEMA }),
  () => agent(buildPrompt, { label: 'builder', phase: 'Build', schema: BUILD_SCHEMA }),
])
log('assets: ' + (assets ? assets.status : 'null') + ' | build: ' + (build ? build.status : 'null'))

phase('Verify')
const verify = build
  ? await agent(verifyPrompt(build), { label: 'clean-room-verifier', phase: 'Verify', schema: VERIFY_SCHEMA })
  : null
return { assets, build, verify }
