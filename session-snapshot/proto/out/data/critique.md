# Critique of unit `data` (independent critic, fresh eyes)

Verdict: PASS. There is no blocker or major problem. There are 11 minor fixes, listed below.

C1-C4 from the restart notes, checked literally:
- C1 is met. The worked example is Connecting ridge, 73.5 % = 6,441 of 8,760 hours. The two inputs are the horizon mask (LDEM) and the Sun direction (SPICE).
- C2 is met. I zoomed into every text-dense region of both pictures. Nothing is clipped, there is no ellipsis, and the badges are whole. The "/v1/sites/{id}/timeline" line in the "Sun & Earth visibility" box sits only about 4 css px from the box edge, but it is not clipped.
- C3 is met. 3d.html is a three.js stack with a perspective camera, the gold path, trust tags and the verify strip.
- C4 is met. out/data holds four PNGs and notes.json, with no stale or debug files. The 3D is 1400x1000 instead of 1400x860, and the builder said so.

## Numbers recomputed from /data (all match the pictures)

| Claim | My result |
|---|---|
| 4 datasets, 9 files, 8 pinned, 87.9 MB | 2+5+1+1 = 9 files; 8 have a sha256 (the 2.70 GB PGDA file has none); 29,067,678 + 45,745,465 + 13,095,388 + 0 = 87,908,531 B |
| 73.5 % = 6,441 of 8,760 h | Samples 0..8759 with sun terrain_visible_fraction > 0 = 6,441. API visible_time_fraction = 0.735274 = 6,441 / 8,760 |
| Longest dark spell 19.7 d, 15 Apr to 4 May | Gap between visible windows: 2027-04-15T05Z to 05-04T21Z = 19.667 d. longest_hidden_s = 1,699,200 s |
| Earth in view 54.2 % | earth.terrain.visible_time_fraction = 0.54178 |
| 5.5 deg slope, 40 m baseline | slope_deg 5.454, baseline_m 40 |
| 0.02-0.14 % of the PGDA file | bytes_requested / 2,696,082,051 = 0.0218 %, 0.0197 %, 0.1383 % (3 demo sites only) |
| 351 CALC values, 27 ASSUMED | 3 compare batches x 9 rows x 13 cells = 351, all "calculation", 0 null. 27 ranking entries, all scored |
| 58.2 fit score | Connecting ridge ranking score 0.58187 in batch 0 |
| 27 of 27 sites within 185 km, 22 inside the 250 km square | geo.js latLonToMap gives max radius 185.0 km (Amundsen 1) and 22 sites with \|x\|,\|y\| <= 125 km |
| 915 km tile, 7.5 % area | 3,812 x 240 m = 914.9 km; (250/915)^2 = 7.5 % |
| Compare thumbnail: the outlined bar is Connecting ridge | It is 3rd of 27 by sun_illuminated_fraction (0.883, 0.829, 0.735). The outlined bar is the 3rd bar |
| Lineage edges and kinds | Horn (1981) slope, ray-march, bilinear resample, SPICE spkcpo and the lat/lon conversion are all in the evidence `method` text. Kinds match: terrain CALC, scene DERIVED, horizon CALC, sun MODEL, coordinates DERIVED |
| Ladder wording | Matches packages/science provenance.py and evidence.tsx. The N/C text says "plain text" there |
| Verify commands | `lunaris-data acquire` and `verify` exist in cli.py. Pinned hash d031efe2...7697c490 matches datasets.json. 29,062,688 B matches |

Geometry: 0 deg E is at the top and 90 deg E on the right, as in geo.js. Connecting ridge (222.5 deg E, 89.46 deg S, offset (-11.0, -12.0) km) sits lower-left of the pole in both pictures. The 80 deg S ring (304 km) and the 185 km ring are in proportion.

## What is good
- The 2D headline, the four KPI tiles and the "follow one number" sentence give the takeaway in 10 seconds.
- The lineage diagram uses only edges the evidence blocks state.
- The ladder uses the product's own wording and real counts.
- The unhashed PGDA file is called out with its ETag.
- The picture admits the site catalogue is not in the registry.
- The 3D adds real information. Each file shows what it looks like. The 915 km raw tile is shown against the 250 km window. The numbers sit on three layers. The compare bars, the dark-spell calendar and the verify strip are all drawn from real data.
- Hues keep one meaning. Evidence chips use the product's classes. Both pictures carry the "PLANNED DESIGN" chip and an illustration chip.

## Fixes (all minor)
See the structured result. In short:
1. 3D layer 1: label the schematic glyphs (PGDA windows, catalogue bars and dots).
2. 3D omits the Slope & roughness and Globe colour map planes, which blurs where 5.5 deg comes from.
3. 3D: the "HILLSHADE = ILLUSTRATION" chip must also cover the raw LOLA tile.
4. Headline and lede overclaim slightly ("every number ... 4 datasets", "each site reads").
5. Ladder: header scope, N/C drawn as a pill, rotated label crossing the row rules.
6. 12 px secondary text is below the BRIEF's 13 px body minimum.
7. 3D calendar has no month labels and no brightness key.
8. Gold is used for "selected site" on the map and for the layer-2 rail bar.
9. 2D and 3D wording differs: "verified" vs "ok", "DERIVED x3" vs 4 chips, "visual only" vs "visual".
10. 2D dead space in the right column and the lower right of the lineage panel; a line-colour key is missing.
11. The per-dataset "source page" link and one-line purpose from the live page are gone.
