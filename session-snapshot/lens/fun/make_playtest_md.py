# Builds playtest.md (think-aloud log + tallies) from hand-written rows whose numbers come from
# first10-overview-*.json, playtest.json and playtest2.json (same folder). Run: python3 -I make_playtest_md.py
import json, collections

OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/fun"

# (session, t_seconds, page, think-aloud, type, mark, evidence)
# types: DM = direct manipulation (drag, wheel, scrub, keyboard-scrub, pick a thing in the scene)
#        CTL = pressed a button / segmented control / typed a value
#        READ = static reading or passive looking (nothing moves because of me)
#        PROBE = hovered/clicked something that looked live and got no response
#        WAIT = waiting for the site
# marks: delight | neutral | friction | confusion
R = [
 ("F1", 0.0, "/", "Blank screen. Is it loading?", "WAIT", "neutral", "first screencast frame is white (headless artefact, unverified in a real browser)"),
 ("F1", 0.66, "/", "Words first: a paragraph about SPICE, LOLA and little CALC / DERIVED / ASSUMED chips. I know none of these. No picture yet.", "READ", "confusion", "FCP 0.66 s; LCP element is the intro <p> in all 5 runs (first10-overview-*.json)"),
 ("F1", 0.75, "/", "'Loading the globe...', 'Pick a site to see its sunlight...' (nobody has offered me a site yet), 'Computing the timeline... (about 2 s)'. It tells me it is busy, not what is coming.", "READ", "friction", "frames/overview-run1/t0.75s*"),
 ("F1", 1.58, "/", "A black rectangle where the Moon will be.", "WAIT", "friction", "canvas mounted 1.58 s, empty"),
 ("F1", 2.50, "/", "A Moon! A bit smooth and CGI-like.", "READ", "neutral", "this is the procedural PLACEHOLDER (globe luminance 32.5), moon-shader.ts:10-11, 179"),
 ("F1", 4.60, "/", "It changed: the craters look real now.", "READ", "neutral", "texture swap, luminance 32.5 -> 43.8, no cross-fade"),
 ("F1", 5.48, "/", "It flashed brighter and numbers popped in on the right.", "READ", "neutral", "SPICE light applied, 43.8 -> 75.9 (+73 %); summary table at 5.51 s"),
 ("S1", 11.2, "/", "First full look: Moon in the middle, 27 sites on the left, numbers on the right, a time bar, four coloured lanes. 43 buttons on this first screen. Where do I begin?", "READ", "confusion", "inventory: 43 buttons, 8 links, 1 slider, 1 canvas (playtest.json)"),
 ("S1", 12.0, "/", "Is there help? There is a 'hint' line but it is folded shut, so I did not read it.", "READ", "friction", "hud-note.tsx:12 <details> with open=false; hint text is 'Drag to rotate, scroll to zoom, click a marker to pick a site.'"),
 ("S1", 23.6, "/", "Hover the Moon: the arrow stays an arrow; nothing glows.", "PROBE", "friction", "cursor auto, 0 % pixels changed"),
 ("S1", 30.7, "/", "Tiny dots. Are these the sites? Hovering one does nothing either.", "PROBE", "friction", "cursor auto, 0 % pixels changed; marker radius 0.0045 (moon-globe.tsx:94)"),
 ("S1", 42.0, "/", "Click a dot. 1.9 s to name the site, 4.2 s to show numbers ('Computing Idel'son L crater 1...'); the Moon jumped and went dark in one frame. Where did it go?", "DM", "confusion", "62.6 % of globe pixels changed in one step; CameraRig sets camera.position directly (moon-globe.tsx:132-139); timings noisy"),
 ("S1", 63.6, "/", "Drag. Oh, it spins: I am holding the Moon. (This is the fourth thing I tried and the first that answered me.)", "DM", "delight", "39 % pixels changed; drei OrbitControls damping is on by default (source), glide length not measurable at ~4 fps"),
 ("S1", 68.9, "/", "Scroll to zoom: works.", "DM", "delight", "8 % pixels changed"),
 ("S1", 71.1, "/", "Press Play (the one lit button). The clock ticks, 1 Jan -> 8 Jan in 9 s, the shadow edge creeps. Subtle.", "CTL", "neutral", "3.4 % of globe pixels change between 1-s frames at 1 d/s"),
 ("S1", 85.9, "/", "Fastest rate, 5 d/s: now I see the sunlit side sweep round. A whole year in 73 s.", "CTL", "delight", "5.01 d/s measured -> 73 s per year"),
 ("S1", 98.0, "/", "Hover the lanes: the cursor turns into a left-right arrow, a hint that I can drag. Nothing else reacts (no date, no preview).", "PROBE", "neutral", "cursor ew-resize, 0 % pixels changed; scrub only when event.buttons === 1 (timeline-panel.tsx:232-233)"),
 ("S1", 115.1, "/", "Drag across the lanes: Feb -> Oct in a blink and the Moon, the lanes and the numbers all follow. This is the best thing here.", "DM", "delight", "epoch 2027-02-10 -> 2027-10-20"),
 ("S1", 116.4, "/", "Arrow keys on the slider step one hour, PageUp a day. Nice, and nobody told me.", "DM", "delight", "epoch +2 h with 2x ArrowRight, +1 d with PageUp; no visible shortcut hint"),
 ("S1", 121.3, "/", "Click a number to see where it comes from: a full-height panel opens instantly with 597 words, hashes and methods. I wanted one sentence.", "READ", "friction", "<dialog> 520 x 900, 597 words (evidence.tsx:88-111)"),
 ("S1", 125.6, "/", "Switch to '30 days': the lanes vanish for 3.6 s.", "WAIT", "friction", "3,597 ms until lanes redrawn"),
 ("S1", 135.3, "/", "Hover a site row: it lights up, instantly, no easing.", "PROBE", "neutral", "bg 0 -> rgb(22,29,39) in 60 ms, transition-duration 0s"),
 ("S1", 145.2, "/", "Pick Malapert from the list: 4.6 s until the numbers; the camera jumps.", "CTL", "friction", "4,574 ms; cluster shift 122 px"),
 ("S1", 152.7, "/illumination", "'Illumination & Earth': 4.7 s to the sky chart.", "WAIT", "friction", "4,748 ms (client-side nav, software GL)"),
 ("S1", 153.5, "/illumination", "Hairline barcodes and a sky chart; 46 buttons, nothing to drag, no scrub bar.", "READ", "confusion", "inventory: 46 buttons, 5 links, 0 sliders, 0 canvases"),
 ("S1", 154.8, "/illumination", "Hover and click the chart: nothing happens and time does not move.", "PROBE", "friction", "cursor auto, 0 % pixels changed, epoch unchanged"),
 ("S1", 161.9, "/illumination", "Play at 5 d/s: the Sun dot glides left, then vanishes and reappears on the far side every ~4 s. Did it glitch?", "READ", "friction", "34.9 px per 0.2 s, then a 997 px jump on a 1,086 px chart"),
 ("S1", 170.0, "/terrain", "Terrain: 7.9 s to a 3D canvas.", "WAIT", "friction", "7,867 ms; 29 long tasks in 6 s (software GL inflates this)"),
 ("S1", 177.5, "/terrain", "Rugged relief, white lollipop pins, a floating info box.", "READ", "neutral", "playtest-sheet-B.jpg"),
 ("S1", 193.9, "/terrain", "Drag to orbit: it turns.", "DM", "neutral", "4.4 % pixels changed"),
 ("S1", 199.0, "/terrain", "'relief 4x': the mountains jump taller in one step.", "CTL", "neutral", "max rAF gap 366 ms on a ~4.7 fps baseline: inconclusive"),
 ("S2", 10.8, "/terrain", "Cold open of Terrain: canvas at 9.9 s, analysis at 10.8 s; the page warns 'first read takes about 10-15 s'. Only text to watch.", "WAIT", "friction", "playtest2.json: canvas_s 9.94, analysis_s 10.81"),
 ("S2", 18.1, "/terrain", "Readable relief, 12 pins in view, none labelled.", "READ", "neutral", "shots/playtest2-01-T0-terrain-fold.png"),
 ("S2", 20.4, "/terrain", "Hover a pin: arrow cursor. Can I click these?", "PROBE", "friction", "cursor auto on the pin"),
 ("S2", 28.4, "/terrain", "Click a pin: the scene cuts to another massif (45.6 % of pixels in one frame); the box says 'Computing the Sun at de Gerlache-Kocher massif...' (0.64 s).", "DM", "neutral", "shots/playtest2-03 and -04; terrain-scene.tsx:155-161 snaps the camera"),
 ("S2", 33.1, "/terrain", "Type 5 into 'Max slope': '95th-percentile slope vs 5 deg: exceeds', '68.4 % of footprint cells steeper than 5 deg' in 1.8 s. I changed an assumption and the terrain answered.", "CTL", "delight", "shots/playtest2-06-T3-threshold-after.png"),
 ("S2", 36.8, "/compare", "Compare: a form with three plain questions ('Solar only: critical ... Nuclear: not needed'). I understand these.", "READ", "delight", "2.4 s client-side nav; shots/playtest2-07-D0-compare.png"),
 ("S2", 37.7, "/compare", "Where is the answer? Under 3 questions, 4 limit boxes and 27 site chips: 'Peak near Shackleton 71.3 / 100 Clear lead', top of the name at y = 696 of 900.", "READ", "friction", "card top 657 px, name 696 px, viewport 900 px"),
 ("S2", 38.0, "/compare", "Set 'gentle ground' to Critical: 71.3 -> 70.8 in 0.29 s. Same winner; barely a change.", "CTL", "neutral", "291 ms"),
 ("S2", 39.2, "/compare", "Set sunlight to 'Not needed': 66.6, 'Clear lead' becomes 'Moderate lead', the runner-up changes from Connecting ridge to Malapert massif; the text rewrites itself, but the page also slid down 13 px when 'Reset answers' appeared.", "CTL", "delight", "556 ms; shots/playtest2-08 and -09; no transition on any of it"),
 ("S2", 41.3, "/compare", "Untick Malapert: the table has two columns in 0.2 s.", "CTL", "neutral", "197 ms"),
 ("S2", 45.8, "/data", "Data sources: four cards, 374 words, nothing to touch. Honest, but it is a reference page.", "READ", "neutral", "shots/playtest2-10-E0-data.png; 0 buttons, 9 links"),
]

types = collections.Counter(r[4] for r in R)
marks = collections.Counter(r[5] for r in R)
by_session = collections.Counter(r[0] for r in R)
first_delight = next(r for r in R if r[5] == "delight")
prior = [r for r in R if r[0] == first_delight[0] and r[1] < first_delight[1] and r[4] in ("DM", "CTL", "PROBE")]

lines = []
w = lines.append
w("# FUN lens: think-aloud playtest log")
w("")
w("Persona: a curious non-expert who has read that the Moon's south pole has water ice and sunlight, and wants to know where a lander could go and why. They do not know SPICE, LOLA, DEM or 'evidence chips'.")
w("")
w("Sessions (live site https://lunarseye.onrender.com, 1440 x 900, software GL on a shared 4-core VM, so every wait below is an UPPER bound and frame rate is not representative):")
w("- F1 = first 10 seconds, cold cache, quietest of 3 runs; seconds after pressing Enter. Source: first10-overview-fast-1.json and frames/overview-run1/.")
w("- S1 = playtest.mjs session (Overview -> Illumination -> Terrain). Source: playtest.json. Relative seconds from the first Enter.")
w("- S2 = playtest2.mjs session (Terrain cold open -> Compare -> Data). Source: playtest2.json. Separate clock.")
w("Folder: " + OUT + "/")
w("")
w("Legend. type: DM direct manipulation (drag, wheel, scrub, keyboard-scrub, picking a thing in the scene); CTL pressed a button / segmented control / typed a value; READ static reading or passive looking; PROBE hovered or clicked something that looked live and got no response; WAIT waiting for the site. mark: delight | neutral | friction | confusion.")
w("")
w("| # | when | page | think-aloud | type | mark | evidence |")
w("|---|------|------|-------------|------|------|----------|")
for i, r in enumerate(R, 1):
    s, t, page, think, typ, mark, ev = r
    w(f"| {i} | {s} +{t:.1f} s | {page} | {think} | {typ} | {mark} | {ev} |")
w("")
w("## Tallies (" + str(len(R)) + " moments)")
w("")
w("| type | count | share |")
w("|------|-------|-------|")
for k in ("DM", "CTL", "READ", "PROBE", "WAIT"):
    w(f"| {k} | {types[k]} | {types[k] * 100 / len(R):.0f} % |")
w("")
dm, rd = types["DM"], types["READ"]
w(f"Direct-manipulation moments: {dm}. Static-reading moments: {rd}. Ratio DM : READ = {dm}:{rd} (about 1 to {rd / dm:.1f}). Add the PROBE moments ({types['PROBE']}: looked live, answered nothing) and the WAIT moments ({types['WAIT']}) and the visitor spends {types['PROBE'] + types['WAIT'] + rd} of {len(R)} moments reading, probing in vain or waiting, and {dm + types['CTL']} acting on the scene or controls.")
w("")
w("| mark | count |")
w("|------|-------|")
for k in ("delight", "neutral", "friction", "confusion"):
    w(f"| {k} | {marks[k]} |")
w("")
w(f"Delight moments: {marks['delight']} of {len(R)}; in order: drag-rotate the Moon (S1 +63.6 s), wheel zoom (+68.9), Play at 5 d/s (+85.9), lane scrub (+115.1), keyboard scrub (+116.4), a typed slope limit that answers back (S2 +33.1), plain-language Compare questions (S2 +36.8), a mission what-if that rewrites the story (S2 +39.2). Friction plus confusion: {marks['friction'] + marks['confusion']} of {len(R)}.")
w("")
w("## Time to first 'oh nice'")
w("")
w(f"- Passive wow (something delightful arriving without the visitor doing anything): none in the first 10 s. F1 rows 1-7 are 0 delight, 1 confusion, 2 friction, 4 neutral. The Moon arrives at 2.5 s as a placeholder and reaches its correct look at 5.5 s (median over 3 runs: 5.54 s first Moon pixels, 8.35 s numbers).")
w(f"- First interactive delight: {first_delight[0]} +{first_delight[1]:.1f} s (drag-rotate the Moon). It was the {len(prior) + 1}th interaction; the {len(prior)} before it (hover the Moon, hover a dot, click a dot) produced no reward or a confusing one. A visitor who drags first would get there much sooner; nothing on screen tells them to (the hint is inside a closed <details>).")
w("- First striking moment: S1 +85.9 s, Play at 5 d/s (a year of light and shadow in 73 s). Best moment: S1 +115.1 s, scrubbing the lanes.")
w("- These times are inflated by software GL (about 4 fps, 4-5 s selection latency) and by my scripted probing; read them as an ORDER of events and a count of wasted actions, not as stopwatch times a person would see.")
w("")
w("## What the log says")
w("")
w("1. The product's real toys are the Moon you can hold, the lane scrub and Play. All three are good once found. All three are found late, by accident or by convention.")
w("2. Everything that looks interactive but is not (markers, pins, sky chart, lane hover) costs the visitor a probe and teaches them to stop trying.")
w("3. Cause-and-effect is instant but never animated: the camera cuts, text swaps, numbers replace, a panel appears. Nothing eases, so nothing feels weighted.")
w("4. Compare is the first page that answers 'where would you land?', in plain language, and its what-if loop responds in 0.2-0.6 s. It is also the fourth page and its answer sits at the bottom of the first screen.")
open(f"{OUT}/playtest.md", "w").write("\n".join(lines) + "\n")
print(dict(types), dict(marks), dict(by_session), "first delight", first_delight[0], first_delight[1], "prior", len(prior))
