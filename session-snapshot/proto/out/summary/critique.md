# Critique of unit "summary" (fresh eyes) - verdict: FIX (1 major, otherwise minor)

C1-C4 of Addendum C are met: the hero is Connecting ridge; every number of the live panel appears (recomputed in code); the ground card is not clipped; extra-phone.png exists; 3d.html exists and is a real-DEM relief model; out/summary holds only the 3 PNGs + notes.json.

## Numbers recomputed from /data (all match what is printed)
73.5 / 57.3 % (0.73527 / 0.57306), +16.2 pts; mean disc 68.5 / 51.9; dark spell 19.7 d = 472 h, 15 Apr 05:00 -> 4 May 21:00, flat 137.5 d; run >= 154.5 / >= 139.8 d; Earth 54.2 / 49.8 %, disc 49.7 / 45.2; outage 12.7 d (24 Jan 10:00 -> 6 Feb 02:00) vs 13.8; pass 15.4 vs 14.2;
skyline -3.3646 .. +1.2929 deg, 77.4 % below 0, max az 17.25 (NNE), min az 305.5 (NW); together 43.4 / 30.1 / 10.8 / 15.7 %; neither run 12.3 d from 20 Mar 06:00; Earth az 129.8-145.1; cursor Sun az 40.61 el 1.42 vs skyline +0.61; Earth -6.69 vs -0.84;
ranks 3/3/6/6/6/17/18/6 of 27, medians 5.06 deg, 5 sites > 10 deg, 2 sites never see Earth, higher than 21; 95.2 % of scene-384 below 1942.16 m; 3D: 98.2 % of the 6 km disc below the site, 782.2 m lowest drop, 20 m DEM 1944.83 m; Shackleton/Malapert +29.0 / -4.6 pts.
Small display notes: the Terrain split bar prints 62.6 + 11.0 + 26.5 = 100.1 % (62.6 from fully_visible_time_fraction, 11.0 = difference of two summaries; the hourly counts give 62.6 / 10.9 / 26.5); delta chips subtract the rounded numbers (+4.5 pts, -1.1 d, -117.8 d where the exact differences are 4.43, -1.17, -117.87); Shackleton "100 %" is 99.86 %.

## Fixes (ordered)
F1 MAJOR 3d.html - brightness carries two meanings (slope grey ramp AND real-Sun shading with a grazing 1.4 deg Sun, directional 6.5 + ambient 1.0). "Lighter grey = steeper" is therefore unreliable. Make the slope ramp unlit (MeshBasicMaterial map) and add the real-Sun cast shadows as a separate neutral-dark overlay (second mesh, ShadowMaterial opacity .4, same geometry, polygonOffset), or drop the directional intensity to ~1.2 so the ramp dominates; reword the key "Grey = slope; dark patches = shadow cast by the real Sun".
F2 minor 3d - shadows come only from the 6 km disc; this is stated only in notes.json. Add "shadows from this 6 km disc only" to the How-to box or footer.
F3 minor 3d - the skyline ring and dashed 0 deg ring run over the close-up inset and cross its 100 m scale bar; "S" sits against the inset edge. Put the inset above the SVG (opaque plate) or clip the ring paths to outside the inset rectangle.
F4 minor 3d - the headline fact (site above 98 % of the window) is not visible; the disc reads as a flat plateau. Add a thin vertical dimension arrow from the site-level (0 deg) plane down to the lowest rim point labelled "782 m lower" (and optionally state the mean drop 270 m).
F5 minor 3d - no scale on the main model. Add a "6 km" dimension line across the disc or a 1 km bar.
F6 minor 3d - dot strips are not keyed (white ring = this site, dashed = median, hollow = off the scale, 5 sites >= 10 deg) and the three rank cards end at different heights (Height card about 12 css px shorter).
F7 minor 3d - "in view" is green; green is not a Sun meaning (2D uses gold). Use gold text or neutral.
F8 minor notes.json - 3D pin 9 (0.03, 0.30) lands on the Sun label; the ILLUSTRATION chip is at about (0.06, 0.15).
F9 minor 2d - hatched segment labels ("11.0 %", "10.5 %") sit on the stripe pattern, touch the segment edge and disappear on the phone. Compute the three shares from the hourly series (62.6 / 10.9 / 26.5, sum 100) and print the hatched value in a caption row under the bars or on a solid plate.
F10 minor 2d - the first screen says "Earth in view 54.2 %" with no line-of-sight caveat (it appears 1,500 px lower). Add "line of sight only, not a radio link" under the Earth gauge.
F11 minor 2d - sky chart: hidden Earth dots (hollow) merge into a solid blue ribbon, so "hollow = hidden" is unreadable for Earth, and the Earth column overdraws the Sun dots. Draw hidden Earth dots at r 1.4 / alpha .45 or add "Earth below the skyline = hidden (ribbon)".
F12 minor 2d - the longest-spell dot strips use a log axis (10, 30, 100, 365 d) without saying so. Add "(log scale)".
F13 minor 3d/2d consistency - 3D headline links a 6 km fact to the 200 km skyline; the 2D uses 95 % of the 250 km square. Use the same sentence/number in both, or add "(skyline out to 200 km)".
F14 minor 2d - Shackleton "100 % of directions below 0 deg" is 99.9 % (2 of 1,440 directions above 0).
F15 minor phone - footprint map occupies 150 of 350 css px with dead space to its right; widen it or move the colour bar/legend beside it.
F16 minor 2d - panel is 3,890 css px (assignment: about 1,100). Deliberate; the composer should use the first ~1,250 css px.
