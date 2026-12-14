# Five-second test notes (written while looking at the IMAGE only; DOM text not consulted)
Rule: I looked at each first-viewport PNG, then wrote what I believed it was BEFORE comparing with the real purpose.
Caveat: I had read the two existing page audits first (the brief required it), so I cannot claim to be a perfectly naive viewer; I describe only what is visible in the pixels.

## Overview desktop 1440x900 (before/overview-desktop-fold.png)
- Looks like: a dashboard for choosing a spot on the Moon. A grey Moon photo with ~20 white dots; a left list of place names with coordinates; a right-hand table of percentages with columns "Terrain" and "Flat"; yellow/brown wiggly lines at the bottom with Play.
- Big takeaway I would state: "Something about sunlight at lunar sites, with a lot of options." The heaviest object (Moon photo, ~45% of the fold) says nothing by itself: dots are unlabelled, half the Moon is black.
- What I would do next: click a dot (nothing says which is which) or press Play. I would not read the right table first.
- Headline question is readable at top ("Which lunar south-pole sites get sunlight, and can see Earth?") - that is the best sentence on the page, but it is 17px grey-white, lighter than the photo.
- Numbers visible (68.5 %, 73.5 %, 19.7 d, 154.5 d) but with no verdict: is 73.5 % good? Terrain 73.5 vs Flat 57.3: "Flat" is not defined, and the bigger number is under "Terrain".
- Clarity score 2/5.

## Overview mobile 390x844 (before/overview-mobile-fold.png)
- Looks like: a text page about a database of lunar sites. Zero numbers above the fold. A paragraph with three tag chips, a 3-step line, three buttons, then a dark card, then the top of a Moon image.
- Takeaway: "Pick a site." Next action: open the site picker or tap the white button "Compare the demo trio" (meaning unknown).
- Clarity score 1/5.

## Illumination desktop (before/illumination-desktop-fold.png)
- Looks like: a chart of "sky from a place": left-right axis N / 45 / E / 135 / S / 225 / W / 315 / N, up-down -10..8 degrees; a brown hill silhouette fills the lower half; an olive hatched band sits on top of the hill; one blue vertical smear; a yellow dot and a blue dot. Under it: two tables, "Sunlight" and "Earth line of sight", each with "Terrain horizon" vs "No hills (0 deg)".
- Takeaway I would state: "the Sun and Earth move across the sky at this place and hills block some of it". I could NOT say how often or how long. First number I can find is below the chart.
- Next action: press Play (dots may move); I would not know what the olive band is. The table columns say "Terrain horizon" is HIGHER than "No hills", which looks backwards.
- Clarity 2/5.

## Terrain desktop (before/terrain-desktop-fold.png)
- Looks like: a dark 3D crater landscape with white map pins (no names), a small info card, 1x/2x/4x relief switch; below a table "Terrain at Connecting ridge" with slope numbers and a form "Your assumptions" with empty inputs.
- Takeaway: "this is a terrain viewer; the place is rough/cratered". I could not say whether the site is flat enough. Two thirds of the picture is black.
- Next action: drag the 3D scene, or click a pin (unlabelled, so a guess). Form says "none" in the inputs - I would ignore it.
- Clarity 3/5 for "what is it", 1/5 for "so what".

## Compare desktop (before/compare-desktop-fold.png)
- Looks like: a mission questionnaire that ends with one recommended site. Plain questions ("How much does the mission depend on sunlight?"), 4-state segmented controls, chips for 27 sites, and a big result card "Peak near Shackleton 71.3 / 100 Clear lead" with Why / What it gives up.
- Takeaway: "tell it what your mission needs and it picks a site: Peak near Shackleton". This is the clearest page. The result is the biggest type on the screen and sits at the bottom of the fold: good.
- Next action: change an answer to see the pick change. Open questions: what is 71.3 out of 100 made of; why every need defaults to "Important".
- Clarity 4/5.

## Data desktop (before/data-desktop-fold.png)
- Looks like: a bibliography. Four cards, each a NASA dataset title, a paragraph, grey metadata line, green status "Acquired and verified locally".
- Takeaway: "where the data comes from; it is verified". Next action: none (leave) - or open "Files, SHA-256 hashes..." (nobody needs that). I notice repo-internal strings leak into copy: "docs/DATA_SOURCES.md", "docs/DECISIONS.md D3" and the product is called "LUNARIS" in one card while the logo says LUNARSEYE (to be verified in the DOM extract).
- Clarity 4/5 for "what is this", but audience is expert-only; no "what it means for the numbers" line.

## Mobile folds (390x844)
- Illumination mobile: names the place + "Sky from the site"; chart is 332x220 so the hill/olive band is readable-ish; legend wraps to 5 lines; no finding number in the first screen. Takeaway: "a horizon chart of a place". Clarity 2/5.
- Terrain mobile: HUD card (366x138) and relief switch cover the top 40% of the 3D scene; 4-5 unlabelled pins; only "Sun elevation 1.42 deg, visible Sun disc 100.0 %" as numbers. Takeaway: "dark crater picture". Clarity 2/5.
- Compare mobile: heading + one plain sentence + 3 plain-language questions with segmented answers. Fully understandable; the recommendation is ~2 screens down. Clarity 4/5 (what it is), result not on the first screen.
- Data mobile: heading + sentence + cards in full prose. Understandable as "list of sources". Clarity 3/5 (dense prose, jargon titles).
