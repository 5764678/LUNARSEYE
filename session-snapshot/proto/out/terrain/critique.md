# Critique: unit terrain (fresh eyes) - verdict FIX (no blocker; 7 majors)

Numbers recomputed from /data (all match): spell 472 h = 19.67 d (15 Apr 05:00 -> 4 May 21:00), flat-Moon 137.54 d, Sun -1.00..-2.00 deg in the spell,
skyline gap 0.28..2.32 deg, mid-spell sample 25 Apr 00:00 (Sun -1.568, skyline -0.336, gap 1.233, az 92.66), horizon -3.36..+1.29, Earth -6.03 below horizon,
sub-solar 315.19 E / -1.54 at pole, 21/16/12(p95 -> 14 steeper)/17 ranks, 22 inside + 5 outside (185/175/166/158/184 km), 6.9 % lit (6.92 and 6.87 with finer step),
3 lit / 19 shadow sites, 100*tan(5.454) = 9.55 m, profile: A at 0.24 km (1,943 vs ray 1,940), ray next blocked at 35.04 km (ground 1,388 vs ray 1,338), crest 37.92 km 1,798 m.

## Majors
1. B means two different things (2D map inset + 3D: ray contact 35.0 km; 2D cross-section: crest 37.9 km, 1,798 m). 3D label "Far rim 35.0 km away, 1,798 m high" pairs the wrong distance and height.
2. 2D has no key for lit vs shadow vs gold site pins; lit ground is tan, the same family as the top of the height ramp, so tan reads as "high".
3. 2D never states DEM source/resolution (240 m LDEM for map, shadows, strip heights; 20 m DEM for slope/roughness); 1,942 m differs from the live page's 1,944.8 m without explanation.
4. TR-4/2D-I and TR-6 unmet: no to-scale footprint figure (50 m ring, 16 cells) and no threshold/limit state.
5. Body text below 13 px CSS in many places (12-12.5 px; 11 px mono values) - rank sentences, how-to, outside-sites band, sub-labels.
6. 3D (Sun mode) shadow floor still too dark: p10 luminance 14/255, 32 % of terrain pixels under 12 % grey, deep crater floors near black (TR-1 asks >= ~12 % grey).
7. 3D ray does not "visibly hit the blocking ridge" (C3): a flat gold strip hugging the ground; the picture adds where, not why. Skyline -0.34 deg is set by the first DEM sample (A, 0.24 km); the far rim B is only -0.85 deg; this ladder (Sun -1.57 < B -0.85 < A -0.34) is not shown.

## Minors
Cross-section label "Sun -1.57 deg below the skyline" misreads; zoom inset has no frame on the map and the 315.2 E map bearing is not tied to the 92.7 deg azimuth; latitude labels float and are unexplained (89 S under site names; 88 S beside Shoemaker Rim D);
3D edge arrows for Amundsen rim / Nobile rim 2 point right/down although the sites project at the top edge (964,2 / 1107,38 css); Malapert massif marker clipped under "0 E"; Sun-disc band unlabelled;
6.9 % and the veil carry no evidence chip in 2D; A rests on a 2.8 m rise (stated only in notes.json); no 3D mode/preset toolbar or usage hint; data edge is near-black at far side.
