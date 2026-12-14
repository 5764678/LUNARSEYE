# Critique of unit "globe" (fresh eyes) - verdict: FIX (2 major, several minor)

Checked: BRIEF 0-3, ASSIGNMENT (C1-C4, A1-A3), notes.json, both PNGs at full size, text-dense crops, a 50 % downscale, the sources (2d.html, 3d.html, common.js), and a re-run of 2d.html logs.

## C1-C4 status
* C1 hero = Connecting ridge: MET (SELECTED card, list row, strip ring, Sun/Earth cards say "at Connecting ridge"; Sun 1.4 deg / Earth -6.7 deg come from its own timeline).
* C2 (a) collision-free labels: MET in 2D (audit n=9, failed 0, crossings 0, gap 6 px; re-run reproduces it). (b) lens hides 0 markers: MET. (c) footer >= 13 px: MET. (d) list kept, Connecting ridge row highlighted: MET.
* C3 3D exists, real SVS map + LOLA relief + real Sun, pins, labels, 80 S ring, legend, scale, how-to, whole-Moon inset: MET, with the readability problems below.
* C4 deliverables: MET (only after-2d.png, after-3d.png, notes.json in out/globe).

## Numbers recomputed from /data (all match)
* 23-fold = 0.88253 / 0.03836 = 23.01; 88.3 % (#1) and 3.8 % (#27); median 34.1 %.
* Farthest site 184.83 km (Amundsen 1) -> 185; nearest 7.07 km (Shackleton rim, #25, 11.4 %).
* Full ranked list (27 sunlit % and Earth %) identical to compare-all-0/1/2.json; Connecting ridge #3, 73.5 %, 54.2 %, 16.3 km.
* Sun el 1.4214 deg, Earth el -6.686 deg (timeline t0 = 2027-01-01T00:00Z); Sun az 40.61 + site lon 222.51 = 263.12 = sub-solar longitude; Earth map azimuth 7.1 deg (arrow leans slightly right of up, as drawn).
* Terminator: recomputed from sun-year.json, crosses the 80 S rim at (366,178) and (437.7,770.7) css px; the drawn dashed line matches. 31 km = 1.0146 deg x 30.32 km/deg.
* 606 km, 0.76 %, 6.1 deg, 0.28 %; scale +0.8 %; relief -6.67/+7.01 km -> legend -6.7/+7.0.
* Evidence chips: CALC (cells kind = calculation), MODEL (sun-year kind = model; Earth geometry_evidence = model), DERIVED (coordinate_evidence = derived_product) - all correct.
* Earth 0.0 % at #11 and #25 is real data (365 d outage), not a missing value.

## Major
1. Information lost from the live HUD: the selected site's coordinates (89.463 S, 222.510 E) appear in neither picture, and the 2D omits the sub-solar point (1.01 S, 263.12 E, MODEL) that the live card shows. Fix: add both (fmtLat/fmtLon are already imported).
2. 3D Earth ray reads as "above the horizon". The oblique view makes screen-up mean "farther", so a ray at -6.7 deg climbs the screen toward the Earth card while the card says "below the horizon"; it is also drawn through terrain (depthTest false). Fix: draw a short stub with a hollow arrowhead, let the terrain hide the rest, retitle the card "Earth: below the horizon, not in view now", and add one how-to sentence that screen-up is "farther" in this view.

## Minor (most valuable first)
* 3D "Peak near Shackleton" card has a ~550 px leader that crosses the stems of 8.9 and 16; heads 20/21/22/7/25 touch; the Earth ray passes under 25, 7, 21, 26.
* 3D night half is only ~25 % darker than the lit half (luminance ~66 vs ~85), so DAY | NIGHT is carried by the dashed line, not the shading; the whole-Moon inset shows a truly dark night. Lower the hemisphere fill.
* 3D orange "RELIEF X3 . PIN HEIGHT = ILLUSTRATION" chip straddles the panel edge at x = 1100.
* Text sizes: chips and DEMO/SELECTED tags are 9.5-10 px (token floor is 11 px); headline key numbers are 23 px (2D) and 21 px (3D) vs the 24-44 px rule; there is no big-number element.
* 2D lens: Connecting ridge's dashed ring overlaps the rank-25 dot (centres ~21 px apart); the 20 km scale bar touches the terminator (FURN s20 = -0.86).
* 2D relief legend promises an umber height ramp but the map reads grey (umber weight 0.2); either strengthen the tint or relabel.
* 2D vs 3D whole-Moon insets use different orientations (2D north-up from lon 300 / 45 deg; 3D south-up from lon 180 / 35 deg); common.js CAM is stale for the 3D.
* No chip on the Earth column; rows 11/25 show 0.0 % with no "never in view" cue.
* 3D how-to box is solid-outlined (2D and the product use dashed); 3D headline does not carry the multi-site message (gold = sunnier; 88.3 % ... 3.8 %).
* 3D scale/compass note straddles the limb ("50 km" crossed by the limb line); credit line touches the bottom edge and a ring line crosses it.
* 2D Earth card touches the 80 S rim; "88.3 %" in the headline has a wide gap before the percent sign.
* SVG code uses raw hex (#ffd166, #6cc3ff, #f4f7fa ...) where tokens exist (--sun, --earth, ...).

## 10-second test
* 2D: PASS. Headline states the takeaway with computed numbers; gold numbered dots, direct labels, ranked list. A non-expert can say it back: "all sites are near the pole but sunlight varies 23x; the selected one gets 73.5 %".
* 3D: borderline. The visible takeaway is "the Sun is very low"; the 27-site message sits in the bottom legend. The terrain/shadow context is real and adds understanding, but the pole cluster is dense.

## 3D value
Adds: real relief and cast shadows, grazing Sun and Earth directions, sphere curvature and day-night line crossing the cap, where the cap sits on the Moon. Not a gimmick, but pin height only repeats colour.
