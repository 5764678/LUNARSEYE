# LUNARSEYE - Lens: FUN / DELIGHT / ENGAGEMENT (issue prefix FUN)

STATUS: draft in progress (restarted run). Sections are filled as evidence arrives; the final version replaces this file.

Scratch + evidence: /tmp/claude-0/s/394161030896/scratchpad/lens/fun/
Playtest think-aloud log: /tmp/claude-0/s/394161030896/scratchpad/lens/fun/playtest.md (pending)

## Verdict
(pending)

## First 10 seconds (done, written early so it survives)

Method: fresh browser, cache disabled, CDP screencast frames (swap timestamps) + resource waterfall + DOM-appearance observer, https://lunarseye.onrender.com/ at 1440x900, software GL, shared 4-core VM. Three "fast" runs (this VM's own connection) and two runs with the Lighthouse slow-4G preset (1.6 Mbit/s, 150 ms RTT). Times are seconds after "press Enter". Frames: /tmp/claude-0/s/394161030896/scratchpad/lens/fun/frames/overview-run{1,2,3}/ (t0.3s.jpg ... t10s.jpg and all/), throttled: .../frames-throttled/. Contact sheets: /tmp/claude-0/s/394161030896/scratchpad/lens/fun/first10-run1-montage.jpg and first10-run1-globe-swap.jpg. Raw: first10-overview-{fast,slow4g}-{1,2,3}.json, first10-pixel-metrics.json.

Frame by frame, quietest run (run 1; the other runs are the same sequence 2-4x later because eleven other agents were hammering the box):

| t | What the visitor sees | Feel |
|---|---|---|
| 0.0-0.35 s | blank (first screencast frame is white; headless artefact, unverified for real browsers) | nothing |
| 0.35-0.65 s | first paint, then FCP at 0.66 s: top bar, a 3-line intro paragraph with jargon (SPICE, LOLA, CALC/DERIVED/ASSUMED chips) and 3 buttons. This paragraph is the LCP element in every run. | text, not wow |
| 0.75 s | "Loading the globe..." on a black plate, "computing the SPICE Sun direction...", right column says "Pick a site to see its sunlight and Earth visibility." (wrong: a site is about to be selected), lane area says "Computing the timeline... (about 2 s)" | waiting room |
| 1.58 s | canvas exists but is an empty black rectangle | empty |
| 2.50 s | first Moon pixels: the PROCEDURAL PLACEHOLDER (synthetic crater field, "NOT lunar data" per moon-shader.ts:10) lit from a hard-coded default light, while the HUD already says "Surface: NASA SVS colour map" | first "moon", but fake |
| 4.60 s | real NASA colour map swapped in (globe mean luminance 32.5 -> 43.8), still default light | pop 1 |
| 5.48 s | SPICE Sun direction applied, globe 43.8 -> 75.9 (+73 %), numbers table and lanes appear at 5.51 s | pop 2 + the answer arrives |
| 6.6 s | last tweak 75.9 -> 78.2 | settled |

Medians over the three fast runs: first paint 0.62 s; FCP 2.62 s (0.66 / 2.62 / 2.73); canvas mounted 4.67 s; first Moon-like pixels 5.54 s; numbers on screen 8.35 s (5.5 / 8.4 / 8.9). Slow-4G (n=2): FCP 3.4 s, canvas 5.4 s, placeholder Moon 5.3-7.1 s, summary numbers 9.4-14.7 s, real texture 15.3-19.8 s (1.7 MB at 1.6 Mbit/s), final lit globe 17.4-21.9 s.

Critical path (run 1): HTML 2.7 kB (0.11 s) -> 17 chunks and 5 fonts (to 0.6 s) -> /textures/moon/manifest.json (0.73 s) -> 243.6 kB globe chunk (1.52 s) -> canvas mounts -> ONLY THEN the 1.7 MB moon-color.jpg is requested (1.58 s, done 2.50 s) -> decode and GPU upload -> real Moon (4.6 s) -> Sun series (236 kB, done 3.6 s) -> relit (5.5 s). The texture request waits 1.46 s (fast) or 3.7-5.6 s (slow 4G) for no reason; a `<link rel=preload as=image>` in the HTML head would start it at 0.1 s.

Findings: (1) The first thing a visitor sees is chrome plus a jargon paragraph; the Moon (the best asset) arrives at 2.5-6 s as a fake placeholder and reaches its correct look at 5.5-9.5 s. (2) The hero changes three times with no cross-fade (placeholder -> real texture -> correctly lit). (3) Nothing in the DOM animates during the first 10 s (document.getAnimations() = 0 in all 5 runs, sampled every 250 ms).

## Measured
(pending)

## Issues
(pending)

## Strengths
(pending)

## Proposals / spec
(pending)

## Caveats
(pending)
