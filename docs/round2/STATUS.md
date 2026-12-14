# LUNARSEYE Round 2 — status and handoff

**Last updated:** 14 Dec 2026, by the session that verified the look-and-feel redesign on `claude/lunarseye-redesign` (section 4c). Before that: 14 Nov 2026, session E (design system on the deployed line).
**Update this file before you stop.** A new session has no other context than this repo.

Hackathon: 14–15 Nov 2026. **Working beats well-architected.** The demo is: pick a cited
south-pole site → Moon lit from the SPICE Sun → terrain-aware Sun/Earth timeline → compare
sites with an evidence badge on every number.

## 1. What works today (verified 14 Nov, this container)

| Route | What it shows | Verified |
| --- | --- | --- |
| `/` Overview | Globe lit from SPICE Sun, site picker, timeline lanes + playback, values at cursor, evidence drawer | headless Chromium, no console errors |
| `/illumination` | Sky chart (terrain skyline, Sun/Earth tracks), terrain-vs-flat tables, sunlit/Earth-visible windows (censored shown as "≥") | headless Chromium |
| `/terrain` | South-pole 3D scene lit by SPICE Sun; slope/roughness/footprint from PGDA 20 m DEM (HTTP range reads) | headless Chromium |
| `/compare` | Up to 10 sites; **mission questions → one recommended site** (score, lead, reasons, robustness, excluded sites); leaders, Pareto dominance and trade-off verdict; badge on every cell | headless Chromium + API tests |
| `/data` | Dataset registry: provider, citation, usage, files, SHA-256, acquisition status | headless Chromium + API test |

API (`apps/api`, FastAPI + Postgres): `GET /health`, `/v1/sites`, `/v1/sites/{id}`,
`/v1/sites/{id}/timeline`, `/v1/sites/{id}/terrain`, `/v1/terrain/scene`, `/v1/compare`,
`/v1/datasets`, `/v1/datasets/{id}`, `/v1/ephemeris/sun`. Error envelope + `X-Request-ID` on
every non-2xx. Interactive docs at `/docs`.

Checks that passed at the end of this session:
`uv run pytest` → 299 passed, 1 skipped (`gdaldem` binary absent) · `npm run test:web` → 44
passed · `npm run typecheck` clean · `npm run build` succeeds (all 5 routes static) ·
`scripts/smoke.mjs` → all checks passed against the local dev servers (not against Render).

**Known fixture (matches the original handoff §2):** demo trio over 2027
(`/v1/compare?site_ids=<trio>&start_utc=2027-01-01T00:00:00Z&end_utc=2028-01-01T00:00:00Z`):
Peak near Shackleton leads on slope, sunlight, darkness and Earth visibility but is the
roughest; Malapert massif is smoothest. Mission recommendation: with nothing answered
(every need "important") Peak near Shackleton is picked with a clear lead (0.713 vs Connecting
ridge 0.582 vs Malapert 0.504); with only landing safety counted (`power=none&comms=none&
landing=high`) Malapert is first, narrowly (0.705 vs 0.692 vs 0.638); `max_slope_deg=5`
excludes the other two. Pinned in `tests/api/test_compare.py`.

**Mission recommendation (session C, at the user's request: "too indecisive, constantly no
site is the best; add questions about what the mission prioritises/needs").** The Pareto
verdict says "no single site is best" whenever two sites trade off, which is nearly always. It
is kept as the "Trade-offs" card; above it, `summary.recommendation` now always names a site
when one qualifies. Logic in `apps/api/.../services/compare_recommend.py` (pure, tested):
- **Questions** (query params of `/v1/compare`, kept in the page URL): `power`, `comms`,
  `landing` = `none|low|medium|high` (weights 0/1/2/4, normalised; default `medium`), and
  optional hard limits `max_slope_deg`, `max_darkness_d`, `max_earth_outage_d`, `min_sunlit_d`.
- **Limits first:** a site over a limit (or with no value to check) is `excluded` with the
  reason, never down-weighted. If all are excluded the nearest miss is named.
- **Fixed reference scales** (`SCALES`) instead of min-max within the compared set: a site's
  score no longer changes when sites are added or removed, and a tiny spread is not blown up
  to the full weight. Scales and all weights are returned as `assumption` evidence.
- **Confidence:** lead over the runner-up → clear (≥ 5 of 100) / moderate (≥ 2) / narrow / tie;
  **robustness:** the pick is recomputed with each priority one step up and down and the
  changes that flip it are listed.
- New directed column `sun_longest_visible_s` (longest sunlit period), used by `min_sunlit_d`.
- **Replaced:** the `profile` query parameter and `summary.score` (min-max profile score) are
  gone; `power=…&comms=none&landing=none` etc. cover the old profiles.
- Also fixed: `useMissionUrl().setParams` lost the first of two back-to-back URL changes.

## 2. NOT done / not verified (be honest about these in any demo or write-up)

- **No site registration/deletion, by decision** (informational site, nothing user-mutable;
  see §6). Do not build it.
- **No Alembic.** `create_all` + idempotent catalogue seed at start-up (`apps/api/.../db.py`). Production DB is **Neon** (free, Postgres 16), see DEPLOY.md.
- **No golden-master capture** against the prototype; the known fixture above is pinned in tests
  instead. Capturing needs the prototype run from the snapshot checkout.
- **No CI** (`.github/workflows` absent), no import-linter/ESLint boundaries, no perf budgets.
- **No content-addressed cache / single-flight / process pool.** Caching is an in-process LRU
  plus horizon-mask files under `data/processed/`. Science runs in request threads.
  Measured: in a fresh sandbox with nothing cached, the first demo-trio compare for 2027 took
  5.5 s end to end. In the prewarmed Docker image (all 27 sites' masks and terrain windows
  built into it): trio 3.0 s cold / 0.02 s repeat; 10 sites cold 6.8 s. Memory: see DEPLOY.md.
- **Deployed** (free Render plan): **https://lunarseye.onrender.com** , see `docs/round2/DEPLOY.md`
  for service ids, auto-deploy behaviour and the open collaborator-invite item. Free plan is
  512 MiB and 0.1 CPU: it was OOM-killed twice before fixes (502s). Fixed and **verified on Render** (memory ≈ 206 MiB under load; cold 10-site compare 2.2 s): one timeline computation at a time + default timelines baked at image build. See DEPLOY.md "Memory".
- **Recommendation scales are LUNARIS assumptions**, not sourced requirements: slope 0 at 20°,
  roughness 0 at 1 m RMS (default 50 m footprint only), darkness/outage 0 at one synodic month.
  They were chosen by looking at the 27 catalogue sites' 2027 values; nobody has reviewed
  them against a real lander. Thermal, dust, resources and trajectory are not scored.
- **Compare**: observer height fixed at 2 m; per-site rows cached in memory (256 max); sample
  cap is 10 000 per request (a year hourly = 8 761).
- **Ruff**: ~28 style findings in `apps/api/src` from earlier work; no gate exists.
- Verified 14 Nov (session D, headless Chromium, production build, real API, 390 / 768 / 1280 px): phone nav, terrain HUD vs relief buttons, Data page, sky-chart text size, invalid `?site=`, evidence-drawer focus handling, timeline keyboard slider, `aria-pressed`. **Not verified:** a screen reader, Safari/Firefox, a real phone. (Session E later replaced the sideways-scrolling sky chart: it now redraws at its real width, so nothing scrolls sideways.)
- **Not fixable here:** the `THREE.Clock … deprecated` console warning comes from inside `@react-three/fiber` 9.8.2 (latest stable). The `PCFSoftShadowMap` one was ours and is fixed (`shadows="percentage"`).
- **Naming.** The public name is **LUNARSEYE** (owner's decision, 14 Nov): header, page title, intro, evidence label, error messages and the API title use it. Identifiers deliberately keep the old name: Python packages `lunaris_*`, npm scope `@lunaris/web`, env vars `LUNARIS_*`, the `lunaris` Postgres role/db, `lunaris-data` CLI (renaming them breaks Render's configured env vars, and `packages/` is frozen). Some dataset/evidence sentences that live in the frozen `packages/data` manifests and `packages/science` still say "LUNARIS"; changing them needs the freeze lifted for a text-only edit.
- **`main` has diverged from this branch.** PR #2 ("Rebrand LUNARIS to LUNAREYES") was merged into `main` by the owner: it renames the frozen packages (`lunareyes_*`), the env vars and the DB role, uses a third spelling, and `main` lacks Compare, Data and the Docker/Render files. **Do not merge `main` into this branch** (it would break the Render service's configuration). Render serves `claude/gifted-allen-smvncn`. PR #3 (an earlier copy of the UI redesign, with the name LUNAREYES) is also on `main`; the same redesign is what this branch carries, with the name LUNARSEYE. Decide which line is the real one before the next merge. The text-free eye logo from PR #2 (`apps/web/public/logo.png`, `icon.png`, `apple-icon.png`) is **not** on this branch.
- **UI system (session E).** One stylesheet pair: `app/tokens.css` (every colour, type size, space, radius) and `app/globals.css` (no raw hex/rgb, no px font sizes). Rules: chrome is neutral; colour is data, one hue per meaning (Sun gold only for the Sun, Earth blue only for Earth, orange only for "not measured": ASSUMED, PLACEHOLDER, lower-bound markers; green/red only for good/bad); operable boundaries are at least 3:1; selection is a 1px ink outline driven by `aria-pressed` / `aria-current`; focus is a 2px ring. IBM Plex Sans/Mono are vendored in `app/fonts` (OFL, unmodified) and loaded with `next/font/local`, so builds need no network. WebGL reads the same tokens at runtime (`shared/ui/tokens.ts`, `cssColor`). The product name is one constant, `shared/brand.ts`. **Evidence display changed:** the kind chip (`EvidenceBadge`) appears once per heading; numbers are `EvidenceValue` buttons (dotted underline) that open the same drawer. The drawer is a native `<dialog>`.
- **Session E verification, and what it did not cover.** Verified: `tsc`, 60 web tests, `next build` (also with `NEXT_OUTPUT=standalone`), and headless Chromium against a **synthetic mock API** (not the real one) at 320/390/768/1024/1440 px on all five routes: no horizontal overflow, all text at least AA, interactive targets at least 24 px, a visible focus ring on every Tab stop, one `<h1>` per page. **Not verified:** real API numbers, the real terrain mesh and globe visuals, Safari/iOS, a screen reader, touch scrolling over the two 3D canvases (OrbitControls probably captures vertical drags, so page scroll may stall when a finger starts on the globe), the Compare page with real data, and the live deploy beyond what is written in the session log.
- The `docs/` of the prototype (ARCHITECTURE, API, SCIENCE, DECISIONS) are **not** copied here.
  Read them from the prototype (see §6) when you need the science rationale.

## 3. Run it (cloud container recipe)

Production-style, all in one container: see `docs/round2/DEPLOY.md`
(`docker compose --profile app up --build`).


```bash
service postgresql start                    # then once:  su postgres -c "psql -c \"CREATE ROLE lunaris LOGIN PASSWORD 'lunaris'\" -c \"CREATE DATABASE lunaris OWNER lunaris\""
uv sync && npm install && npm run data      # data ≈ 87 MB from NASA/NAIF/PDS, SHA-256 checked, ~1 min
npm run dev:api                             # :8000
npm run dev:web                             # :3000, proxies /api/* to :8000
```
Gotchas seen in this container:
- Postgres is installed but **down at session start**: `service postgresql start`.
- `data/` and `apps/web/public/textures/moon/moon-color.jpg` are git-ignored; re-run
  `npm run data` in every fresh container (~1 min).
- Next dev server can serve a **stale Turbopack SSR bundle** after adding exports
  ("x is not a function"): kill it, `rm -rf apps/web/.next`, restart.
- After changing any API schema/route: with the API running, `npm run contracts:generate`
  regenerates `apps/web/src/shared/api/{openapi.json,generated}`. Commit the result.
- **Docker daemon is not running at session start** (client installed, no socket). Start it with
  `nohup dockerd > /tmp/dockerd.log 2>&1 &`, then it works. Behind the sandbox proxy a build needs
  `--network=host --build-arg HTTPS_PROXY=$HTTPS_PROXY --build-context extra-ca=<dir with ca-bundle.crt>`
  (see DEPLOY.md).
- Playwright + Chromium are preinstalled; `NODE_PATH=$(npm root -g) node script.js` finds
  `playwright`. Scratch scripts belong outside the repo.

## 4. Code map

```
packages/science, packages/data, tests/science   FROZEN (prototype @ 8edfb32). Never edit.
apps/api/src/lunaris_api/
  main.py            app, lifespan, error envelope, sites/timeline/ephemeris routes
  routers/           terrain.py, compare.py, datasets.py  (add new routers here, include in main.py)
  services/          analysis.py (timeline), horizon.py, terrain.py, compare.py,
                     compare_summary.py (pure; ported from prototype, tested),
                     compare_recommend.py (pure; mission questions → recommended site)
  schemas*.py        Pydantic contract v1 (schemas.py, schemas_terrain/compare/datasets.py)
  db.py deps.py errors.py
apps/web/src/
  app/               thin routes; shell.tsx has the nav; tokens.css + globals.css = the design system; fonts/
  features/          overview, illumination, terrain, compare (mission.ts = the questions),
                     data, sites, time, timeline
  shared/api/        client.ts (hand-written fetch + key factory), queries.ts, generated/ (OpenAPI types)
  shared/state/      url.ts (site/window/sites/mission answers live in the URL), time.ts, evidence.ts
  shared/lib/        carried, tested display math (geo, globe, terrain, time); format.ts (numbers and units,
                     tested); use-element-width.ts; use-reduced-motion.ts
  shared/ui/         evidence.tsx (chip, value, drawer), stat.tsx (<Stat>, <AnswerLine>), icons.tsx (the one SVG icon set),
                     hud-note.tsx, tokens.ts
  shared/brand.ts    BRAND (the public name, one constant)
  viewport/          R3F globe and terrain scene
tests/api/           ASGI tests (need Postgres + data; skip cleanly without)
```
Rules the code follows: evidence on every number (`EvidenceBadge` once per heading, `EvidenceValue` on each number); a value that cannot be
computed is `null` with a reason, never 0; thresholds, mission weights and scales are
labelled assumptions; Sun/Earth numbers use the **terrain** horizon (flat horizon is reported
separately); latitude exactly ±90° is rejected explicitly (timeline) and becomes null cells
with a reason (compare).

## 4b. Design foundation (redesign branch `claude/lunarseye-redesign`)

What the first redesign step put in place, so the next steps build on it instead of around it.
Look-and-feel reviews (colour, type, information, ease, fun, motion) were done against the live
site; the numbers below were measured again on this branch.

- **Tokens** (`app/tokens.css`): one file, two blocks. *THEME TOKENS* is colour only (35 names).
  *SCALE TOKENS* is type, space, radius, layout and motion. Nothing else writes a colour, a type
  size, a duration or an easing. Components use `var(--token)`; WebGL reads the same tokens.
- **Type**: nine roles on three weights (`.t-hero` 144/72, `.t-display` 56/32, `.t-stat` 40/28,
  `.t-title` 24/20, `.t-lead` 18/16, `.t-body` 14 (15 on phones), `.t-caption` 12, `.t-label`,
  `.t-tag`). 12 px is the floor (the 11 px tier is gone). Old `--fs-1..6` are aliases of the new roles.
  Paragraphs are capped at `54ch` (about 70 characters; `72ch` is about 95, do not use it) and
  headlines at `48ch`. Use `<Stat value unit label tag/>` for a big number (the evidence tag is a
  required prop) and `<AnswerLine>` for the one-sentence answer. Both are proved on `/compare` only.
- **Numbers** (`shared/lib/format.ts`): a number and its unit are joined with U+00A0 (`withUnit`,
  `pct`, `duration`, `quantity`, `bound`); `tightenUnits()` does it for sentences from the API.
  Read-outs reserve their width so scrubbing does not move text.
- **Colour**: `--muted` is `#a0aab8` (8.2:1 on `--panel`), `--control-line` `#7a8797`. Green `--ok`
  means a pass or a ready service, never a rank (Compare best/worst are neutral triangles).
  Sky-chart tracks are 4.6:1 (Sun) and 8.7:1 (Earth) at any pixel ratio.
- **Motion**: `--dur-*` and `--ease-*` tokens; controls ease paint properties only (80 ms, chevron
  160 ms); the evidence drawer slides and fades in 280 ms and leaves in 160 ms. No layout property
  and no `box-shadow` is animated. Under `prefers-reduced-motion` durations shrink and the drawer
  only fades. JavaScript and WebGL code uses `useReducedMotion()` (`shared/lib/use-reduced-motion.ts`).
  Done after this block was written: camera glide, `frameloop="demand"` on both canvases (idle
  requestAnimationFrame calls 0 per 2 s on every route), the Moon-first fade. Still not done: a number tween
  (read-outs snap), route transitions, the timeline cursor moving by `transform` (not measured).
- **Light theme: not shipped, no switch.** `docs/round2/light-tokens.reference.css` redefines all 35
  colour tokens under `:root[data-theme="light"]` (names match `tokens.css` exactly). To ship it:
  (1) paste it into `tokens.css` after the dark block and set `data-theme` on `<html>` from
  `localStorage` or `prefers-color-scheme` with a tiny inline script; (2) key the two canvases on the
  theme, because `moon-globe.tsx` and `terrain-scene.tsx` read the tokens once at mount (`cssColor`);
  (3) keep the 3D stage dark: re-scope the dark tokens on `.globe` and `.terrain-view` (with an
  explicit `color`), and re-declare `.sky-chart`, `.disk-view .sky` and `.sky-now` for a light plate;
  (4) make `--hud` 0.94 white so text over the night-side globe keeps 5:1; (5) add `theme-color` and a
  light favicon. The review measured only `/`, `/illumination`, `/terrain` and `/compare` in light; check
  `/data`, phones and the drawer.

## 4c. Redesign (look-and-feel pass) — branch `claude/lunarseye-redesign`

Local commits cut from the deployed line (`f7214210`); `main` is not touched. Plan pictures and the six
review reports (colour, type, information, ease, fun, motion) drove it; per-item status is in the redesign
report `FINAL.md` (kept in the session scratchpad, not in the repo).

**What changed.** Type scale and number rules; lifted muted ink and control lines; motion tokens, drawer
slide, reduced-motion policy; 3D lighting (shadow floor lifted), canvases asleep when idle, Moon first, camera
glide, wheel/touch no longer captured; every page opens with one generated answer line, three keynote numbers and a
Terms (glossary and tag legend) disclosure; ranked 27-site list with a one-stop keyboard list; honest load,
retry and empty states; per area: pole-centred globe with 2D map, terrain relief map with lit/shadow layer and
Sun cross-section, 360° sky panorama, year calendar timeline, summary panel with gauges and barcodes,
mission-fit ladder on Compare, lineage diagram and source cards on Data, new vector mark, icons and share image.
Everything is computed from endpoints that already exist; no new dependency, no API change, frozen packages untouched.

**Verified (14 Dec, headless Chromium, production build `next start` on :3150, live API through the proxy).**
- `npm run typecheck`, `npm run test:web` (52 files, 536 tests), `npm run build` pass; `scripts/smoke.mjs` passes
  (it was rewritten: the old selectors no longer existed).
- 5 routes x 4 sizes (1440x900, 1366x768, 768x1024, 390x844), about 10 200 visible text pieces scrolled through:
  0 console errors, 0 failed requests, 0 page-level horizontal overflow, 0 overlapping text, 12 px smallest type,
  one `<h1>` per page, contrast at least 4.5:1 everywhere except two relief-map scale labels on a phone
  (4.2 and 4.4:1 against the bare map; they are drawn with a 3 px dark outline). 24 canvases, none blank.
- Keyboard only: skip link first, a visible focus ring on every stop, evidence dialog opens, keeps focus inside,
  closes with Escape and returns focus; site list, timeline slider (arrows, PageUp, Home, End), relief buttons and the
  Compare questions work. Reduced motion: the drawer only fades (160 ms, no transform), the Terrain camera cuts (measured; the globe's cut is read from code and
  unit tests, its pixel check was too weak), no running animations.
- Found and fixed by this pass: the page itself scrolled on `/illumination`, `/compare`, `/data` on a laptop (hidden text
  stretched it; scrolling past the content showed a blank screen); the sky-chart Sun-pass dates overprinted their heading
  on a 1366x768 screen; globe meridian tags were 4.0:1 on the sunlit Moon; one 21 px link.

**NOT done / not verified.**
- Needs new data or endpoints: hourly timelines for all 27 sites at once (the API computes one site at a time; the 27-site list
  and ranks use the `/v1/compare` shares), the 480 m LOLA tile (globe relief and hillshade), terrain at 240 m native resolution in the zoom
  and cross-section, 27-site strips and 3D pillars on Compare, pin stems and cast shadows.
- Not built: light theme (reference tokens only), `prefers-contrast` / `forced-colors`, number tween, route transitions,
  font subsetting, a URL-addressable timeline cursor, CSV export or share buttons, per-page 3D extras not in the plan pictures.
- The sky panorama keeps its 780 px width and scrolls sideways inside its card below that (session E had removed that).
- A few number+unit pairs in the timeline captions, the Overview meta line and "±125 km" still use an ordinary space and can wrap.
- Three chart keys (Compare, Data) run longer than 70 characters a line by design. About 86 Tab stops reach the timeline slider on `/`.
- Not tested: a real phone or touch, Safari, Firefox, a screen reader, a GPU (Chromium used software WebGL), Play performance.
- **The live site changed under this work.** On 14 Dec at about 07:37 UTC https://lunarseye.onrender.com already served the
  redesign and `git ls-remote origin` showed `claude/gifted-allen-smvncn` (what Render deploys) at the same commit as this branch.
  This session did not push; an `autopush` loop in the orchestrating session pushes `claude/lunarseye-redesign` every 5 minutes.
  Find out what moved the deploy branch before anyone relies on the "new branch, live untouched" assumption. The "before"
  screenshots come from captures of the live site taken 13 Dec, before the redesign was on-line.

**Name.** The UI says LUNARSEYE (owner's 14 Nov decision, one constant in `shared/brand.ts`). `main` (PRs #2 and #3) says
LUNAREYES; code identifiers, env vars and the frozen packages say LUNARIS. Not decided here. A rename is `brand.ts`, a re-run of
`apps/web/scripts/build-brand.mjs` (icons, share image), and the hard-coded strings in `shared/copy/glossary.ts`,
`features/data/{lineage-diagram,verify,datasets}.tsx`; the API's evidence text ("LUNARSEYE calculation") comes from the service.
The new eye mark is drawn from the polar map (`BrandMark`), not the PR #2 logo.

**Run it.**
```bash
cd apps/web && LUNARIS_API_URL=https://lunarseye.onrender.com/api npx next dev -p 3150     # or: next build && next start -p 3150
npm run typecheck && npm run test:web && npm run build                                      # from the repo root
BASE_URL=http://localhost:3150 NODE_PATH=$(npm root -g) node scripts/smoke.mjs              # needs the API (live URL works)
```

## 5. Next steps (user's order: quality work, then polish)

Quality work (14 Nov progress marked):
1. **Contracts — drift gate DONE.** `tests/api/test_contract_drift.py` fails if the committed
   `apps/web/src/shared/api/openapi.json` differs from the app's live schema, and checks every
   declared error response uses the shared envelope (it caught `/v1/datasets/{id}` advertising
   FastAPI's default 422 schema; fixed). Still hand-written: the fetch wrapper in
   `shared/api/client.ts` (types come from the generated file; no Zod/runtime validation).
   Regenerate after any API change: `npm run contracts:generate` (API running), or
   `uv run python -c "import json; from lunaris_api.main import app; open('apps/web/src/shared/api/openapi.json','w').write(json.dumps(app.openapi()))" && npm run generate -w @lunaris/web`.
2. **Caching:** done for now (see DEPLOY.md "Memory": timeline LRU capped at 8, compare caches
   small rows). Remaining ideas (optional): single-flight for identical concurrent requests,
   ETag/`Cache-Control` on compare. Only if measurements justify.
3. **Tests:** API tests cover compare/datasets/timeline/terrain/contract; web has only carried
   display-math tests. **E2E smoke DONE:** `scripts/smoke.mjs` (any `BASE_URL`; see header)
   checks health, all 5 pages for console errors, the compare verdict, the mission
   recommendation (landing-only → Malapert; answering "sunlight: critical" → Peak near
   Shackleton), and the evidence drawer; passes against the production container; exits non-zero
   when the site is down. Run it against Render after deploying. Not done: golden-master
   capture vs the prototype (needs the prototype run); "Shackleton floor 0 % sunlit" has no
   catalogue site to test with (the catalogue has tile centres such as "Shackleton rim").
4. **Docs:** keep README + this file current; add `docs/round2/disposition.md` only if asked.
5. Alembic replacing `create_all`; CI (typecheck, vitest, build, pytest with Postgres + data).
Polish for the submission: **DONE 14 Nov:** landing intro + CTA to the demo comparison; phone layout (overflow 154 px → 0 at 390 px on all 5 routes; verified by screenshots, not on a real phone). **Not done:** copy review, accessibility audit, Safari/Firefox. Original list: demo path on `/` (call to action to compare the trio), mobile
width, copy review, screenshots. Deploy only when the user says go.

## 6. Reference material and rules

- Prototype (read-only, never push): `5764678/lunaris`, branch
  `snapshot/pre-education-pivot-2026-11-11`, code identical to commit `8edfb32`. In a cloud
  session: `add_repo` (read), then `git clone --depth 50 --branch snapshot/pre-education-pivot-2026-11-11
  https://github.com/5764678/lunaris /home/user/lunaris` and verify
  `git diff 8edfb32 -- packages apps tests` is empty. Best requirement sources there:
  `docs/DECISIONS.md` (D1–D9), `docs/SCIENCE.md`, `docs/API.md`, `docs/round2/HANDOFF.md`.
- No auth. No educational features. Frozen science/data. Anything beyond that: ask the user.
- Branching: develop on the branch your session names; push there. The user has said to
  **merge any open and future pull requests** in this repo (PR 1 was merged by session B). Do
  not open a PR unless the user asks. Never write to `5764678/lunaris`.
- **User's priority order (received 14 Nov, verbatim intent):** Phase 1 = one end-to-end path
  (site → SPICE-lit Moon → timeline with evidence), simple everywhere, commit and tell the
  user. Phase 2, in this order: **Illumination page → Terrain page → Compare page → quality
  work (contracts, caching, tests, docs) → polish for the submission.** The user may reorder.
  Skipped in Phase 1 and still optional: golden-master capture, import-linter/ESLint
  boundaries, perf budgets, binary payloads, CI gates, process pools, ETags.
  Phase 1 and the three pages are done; **the next item is the quality work, then polish.**
- **Decisions from the user (14 Nov):** no login, no auth; it is an informational site with
  no user-mutable data, so **site registration/deletion is dropped** (the registry stays
  read-only; the "publicly writable" worry no longer applies). Hosting will be a **new Render
  service**; do not deploy it for them without asking. Postgres stays (stack decision); hosted on Neon since 14 Nov (the user added it).
- Commit trailers requested by the harness: `Co-Authored-By: …` and `Claude-Session: …`
  lines as given in the session's system reminder.

## 7. Session log

| Session | Did |
| --- | --- |
| Session A (Fable 5.2, `claude/admiring-hamilton-sp4gwl`, PR 1, merged) | Phase 1 end-to-end path; Illumination page; Terrain page + terrain API |
| Session B (Sonnet 5.5, `claude/gifted-allen-smvncn`) | Verified Phase 1/2 state; Compare API + page (ported summary logic) with tests; Data API + page; `next build` verified; CLAUDE.md + this file; Docker/Render deploy prep (image built and run locally, prewarm script, runtime API proxy, memory finding + cache fix); Render deploy via connector (live); OOM incident diagnosed and fixed; landing/phone polish; blueprint rename tested and refused (see DEPLOY.md) |
| Session C (Fable 5.2, `claude/eloquent-turing-uvkzfn`, built on session B's branch) | Mission questions and recommendation on Compare (replaces the profile score); `sun_longest_visible_s` column; URL double-update fix; tests, smoke script and contract regenerated. **Not deployed** (Render auto-deploy state not checked; ask the user). |
| Session D (Sonnet 5.5, `claude/review-website-github-issues-vx2why`) | Checked an external ChatGPT review of the live site against the code Render actually serves (it had compared against `main`, which lacks Compare/Data). Merged the deployed branch into this one, reproduced each finding on a pristine deployed build (real API, headless Chromium), then fixed the confirmed ones: phone nav and terrain HUD layout, Data page, sky-chart text, `?site=` validation ("Site not found", no request), per-site terrain placeholder (old site's numbers no longer shown under a new site), threshold feedback, Sun/timeline error + Retry on Terrain, evidence drawer as a modal dialog, keyboard timeline slider, `aria-pressed`, Compare default wording. Set the public name to LUNARSEYE (see §2). Web tests 44 → 60; typecheck, `next build`, 32 API tests (Postgres up) and the OpenAPI drift gate pass. **Not deployed**; Render serves `claude/gifted-allen-smvncn`, so these changes go live only once merged there (or into `main` with Render repointed). `main` still lacks Compare/Data and the Docker/Render files. Left for the owner: Compare page density, globe overlay text, API-status chip in the header. |
| Session E (Sonnet 5.5, `claude/blissful-pasteur-47ao5s`, pushed to `claude/gifted-allen-smvncn` at the owner's request) | Audited every UI element and colour, then fixed all 18 findings: tokens and one palette, type system, button/field/segmented states, evidence chips once per heading, native-dialog drawer, responsive sky chart and site list, SVG icons, input messages, dark 404, brand constant. First done on `main` (PR #3, name LUNAREYES), then **ported onto this line**: re-used `nextEpoch` and `interpretThresholds` (so their tests still cover them), kept Compare/Data/site-not-found, restyled Compare, Data and the Overview intro in the same tokens (no side-stripe card; best/worst are a check and a cross, not colour alone), and updated `scripts/smoke.mjs` (its last check now clicks a compare value, not a `.ev` chip). Web tests 60/60. See §2 for what was and was not verified. |
| Session F (Sonnet 5.5, `claude/lunarseye-redesign`, local commits, not pushed) | Design foundation (see §4b): colour lift and semantic fixes, type scale and number rules with `<Stat>` and `<AnswerLine>`, motion tokens and drawer transitions, reduced-motion hook. Web tests 60 → 74. |
| Session F, later (redesign, `claude/lunarseye-redesign`, local commits) | Area redesigns (globe, terrain, sky, timeline, summary, compare, data, brand), answer lines, glossary, ranked site list, 3D viewport policy; final verification and four fixes (section 4c). Web tests 74 → 536. |
| Session B, later (deploy) | Reviewed session C's commit `d0ad64c` (read the algorithm; ran 299 Python + 44 web tests, typecheck, production build, local smoke), fast-forwarded `claude/gifted-allen-smvncn` to it and pushed: Render auto-deployed it (deploy `dep-dbrvv149v7es73bbjk9g`, live 14 Nov 06:32 UTC). Verified on https://lunarseye.onrender.com: `scripts/smoke.mjs` all checks pass (incl. the pick flipping to Peak near Shackleton when sunlight is critical); a hard-limit scenario excludes sites with reasons and names the nearest miss; no `server_failed`/restart events. Session C's branch `claude/eloquent-turing-uvkzfn` is now fully contained in the deployed branch. |
