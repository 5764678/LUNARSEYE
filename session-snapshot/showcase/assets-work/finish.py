import json, os, io, base64, re, sys
from PIL import Image
OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/assets-out/'
credits = """# Credits fragment (append to CREDITS.md). All facts retrieved 2026-12-13.

## Fallback image

- Image: "The Helix Nebula: Unraveling at the Seams" (PIA15817). Credit: NASA/JPL-Caltech (combined data from NASA's Spitzer Space Telescope and the Galaxy Evolution Explorer, GALEX). Source: NASA Photojournal, https://science.nasa.gov/photojournal/the-helix-nebula-unraveling-at-the-seams/ (also NASA Image and Video Library, nasa_id PIA15817). Edge-trimmed, resized to 1920 px and recompressed; otherwise unaltered. Shown only as a reference image when the live APOD is unavailable.
- Licence: NASA Images and Media Usage Guidelines, https://www.nasa.gov/nasa-brand-center/images-and-media/ ("NASA content ... generally are not subject to copyright in the United States ... NASA should be acknowledged as the source of the material."). No NASA endorsement is implied. No NASA logo is used.

## ISS facts

- ISS speed, inclination, orbital period and altitude: calculated by this project from NASA Johnson Space Center's public ISS trajectory data (OEM ephemeris for 11-26 December 2026), https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.xml
- ISS altitude band 370-460 km and 51.6 degree inclination: NASA, International Space Station reference page, https://www.nasa.gov/reference/international-space-station/
- ISS "about every 90 minutes" and 16 orbits a day: NASA, Space Station Facts and Figures, https://www.nasa.gov/international-space-station/space-station-facts-and-figures/
- The 408 km nominal altitude is the project specification's figure, not a NASA-published value.

## Perseverance facts

- Sol length 24 h 39 min 35.244 s, Sol 0, Earth-received times: NASA/JPL, Mars 2020 Perseverance Landing Press Kit, https://www.jpl.nasa.gov/news/press_kits/mars_2020/landing/mission/
- Landing site "about 18 degrees north latitude, 77 degrees longitude" and 3:53 p.m. local time at landing: NASA/JPL, Mars 2020 Landing Press Kit quick facts, https://www.jpl.nasa.gov/news/press_kits/mars_2020/landing/quick_facts/
- Touchdown at 20:43:49 UTC (spacecraft event time): NASA Technical Reports Server, Mars 2020 Perseverance Trajectory Reconstruction, https://ntrs.nasa.gov/citations/20230006978
- Sol clock calibration and instrument imaging activity (sol 2066, 12 December 2026): NASA Mars 2020 raw-image feed, https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&num=100&page=0&order=sol+desc
- Jezero air temperature, high -22 C and low -83 C on sols 43-44 (MEDA): NASA/JPL, NASA's First Weather Report From Jezero Crater on Mars, https://www.jpl.nasa.gov/news/nasas-first-weather-report-from-jezero-crater-on-mars/
- Instrument health (SHERLOC dust cover, PIXL X-ray tube): NASA Planetary Science Division, 2026 Planetary Mission Senior Review Final Report, 2 March 2026, https://assets.science.nasa.gov/content/dam/science/psd/resources/senior-review/2026/2026PMSR_FinalReport_2Mar26_Public.pdf
- MOXIE completed its mission (16th and final run 7 August 2023): NASA, https://www.nasa.gov/missions/mars-2020-perseverance/perseverance-rover/nasas-oxygen-generating-experiment-moxie-completes-mars-mission/
- Instrument list: NASA Science, Perseverance Science Instruments, https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/

## James Webb Space Telescope facts

- Launch 25 December 2021 and 1.5 million km distance: NASA Science, Webb mission page, https://science.nasa.gov/mission/webb/
- Orbit about 6 months, L2: NASA Science, Webb's Orbit, https://science.nasa.gov/mission/webb/orbit/
- Launch time 12:20 UTC and operating temperature below 50 K: NASA Webb FAQ, https://science.nasa.gov/mission/webb/faqs-full/
- 6.5 m mirror (18 segments) and instruments NIRCam, NIRSpec, MIRI, FGS/NIRISS: NASA Science, Webb Observatory Overview, https://science.nasa.gov/mission/webb/spacecraftoverview/
- L2 arrival 24 January 2022: NASA Webb blog, https://science.nasa.gov/blogs/webb/2022/01/24/orbital-insertion-burn-a-success-webb-arrives-at-l2/

## Scrub stage facts

- Voyager 1 one light-day (18 November 2026) and 24 hour signal time: NASA, https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/
- Light time to the Moon (1.3 seconds) and Mars (3 to 22 minutes): NASA Science, Voyager 1: What Is a Light-Day, https://science.nasa.gov/mission/voyager/voyager-1/voyager-1-what-is-a-light-day/
- Deep Space Network (three sites about 120 degrees apart): NASA, What is the Deep Space Network?, https://www.nasa.gov/directorates/somd/space-communications-navigation-program/what-is-the-deep-space-network/
- Solar wind speeds (about 400 km/s slow, 500 to 800 km/s fast): NOAA Space Weather Prediction Center, Solar Wind, https://www.swpc.noaa.gov/phenomena/solar-wind
- Magnetosphere description: NOAA Space Weather Prediction Center, Earth's Magnetosphere, https://www.swpc.noaa.gov/phenomena/earths-magnetosphere
- Known near-Earth asteroids (43,404 on 11 December 2026): NASA CNEOS Discovery Statistics, https://cneos.jpl.nasa.gov/stats/totals.html (data file https://cneos.jpl.nasa.gov/stats/numbers.dat)
- Definitions of LD (384,400 km), PHA, NEO and au: NASA CNEOS Glossary, https://cneos.jpl.nasa.gov/glossary/

This site is not affiliated with or endorsed by NASA, JPL, ESA or NOAA.
"""
open(OUT + 'CREDITS-fragment.md', 'w').write(credits)

sizes = {n: os.path.getsize(OUT + n) for n in ('apod-fallback.jpg', 'fallback-meta.json', 'facts.json', 'CREDITS-fragment.md')}
status = f"""# STATUS: assets and facts agent, 2026-12-13

Result: COMPLETE. Nothing is missing. Items flagged APPROX, DERIVED or DEVIATION below are flagged on purpose so the builder and QA can challenge them.

## Files (all in assets-out/)
- apod-fallback.jpg: {sizes['apod-fallback.jpg']:,} bytes, 1920x1920 progressive JPEG (q73, optimize). Cropped/object-fit safe for 16:10 and 4:5.
- fallback-meta.json: {sizes['fallback-meta.json']:,} bytes. Exactly the contract keys. LQIP is a 24x24 JPEG q40 (366 bytes, data URI 511 chars). average_rgb [23,29,45]. object_position "37% 40%".
- facts.json: {sizes['facts.json']:,} bytes. Contract schema plus ONE extra key: perseverance.sol0_start_utc (see deviation 1). Extra keys are harmless to a typed import; add it to your type or ignore it.
- CREDITS-fragment.md: {sizes['CREDITS-fragment.md']:,} bytes, one line per asset/fact source.
- DONE: empty marker, created last.

## 1. Fallback image
Chosen: NASA Photojournal PIA15817, "The Helix Nebula: Unraveling at the Seams". Credit line is "NASA/JPL-Caltech" only (GALEX + Spitzer). Original: 6019x6019 JPEG from images-api.nasa.gov (asset PIA15817~orig.jpg).
- Why: striking on pure black (cobalt blue ring, magenta core, echoes the #0071E3 accent); not muddy on #F5F5F7 (mean luma 0.11, 53 % near-black sky but strong saturated subject); no text or watermark; the WHOLE nebula stays visible in a 16:10 and a 4:5 crop with object-position 37% 40% (simulated and viewed on #0E0E11 and #F5F5F7); simplest licence (NASA-only credit).
- Process: trimmed 4 px from every edge (the original has a 1 px bright artefact on its last row/column), Lanczos resize to 1920x1920, progressive JPEG optimize q73 = 437,236 bytes (under 450,000). Viewed at 1:1: no blocking in nebula or sky.
- DEVIATION 5 (size): long edge is 1920 px, not 2400. At 2400 px the file was 805 KB at q82 and still 644 KB at q74, so the brief's fallback rule applied (keep >= 1800 px, q about 74). 1920 px at q73 is the largest size that fits under 450,000 bytes (1920 px at q74 is 453,572 bytes). Display widths up to about 960 CSS px stay sharp at 2x.
- Candidates: about 22 thumbnails viewed on contact sheets; 5 finalists compared at full resolution with simulated 16:10 / 4:5 crops on black and #F5F5F7: PIA15817 (chosen), PIA09962 Helix by Spitzer only (more detailed, but the ring is cut at the sides in a 4:5 crop and it compresses worse: 993 KB vs 805 KB at q82), PIA03653 Milky Way center in dust (all orange, reads as lava, no stars), PIA25433 Eagle Nebula by WISE (garish green/yellow), PIA12071 M17 (muddy brown). Not pursued: Webb Cosmic Cliffs (joint NASA, ESA, CSA, STScI credit; 2.2:1 wide so a 4:5 crop loses the subject), Hubble Pillars (joint NASA/ESA credit), Cassiopeia A composite (several observatories, credit line unclear), ISS aurora photos (about 95 % black, or station hardware in frame).
- Licence: the guideline passage is quoted VERBATIM (776 characters) in fallback-meta.json from https://www.nasa.gov/nasa-brand-center/images-and-media/ (page says "Last Updated: Oct 27, 2026"), fetched raw 2026-12-13. Item credit "Credits: NASA/JPL-Caltech" and the caption facts (650 light-years, Aquarius, NGC 7293, GALEX = blue, Spitzer = infrared) were read from the Photojournal page text. NASA's wording is "generally are not subject to copyright", so say "NASA/JPL-Caltech" next to the image and do not call it today's APOD: label it "Reference image".

## 2. What was verified, and where (all read from fetched page text or computed from NASA data on 2026-12-13)
| Item | Value used | Verified from |
|---|---|---|
| ISS speed | 7.66 km/s | NASA JSC public OEM ephemeris 11-26 Dec 2026 (5,403 state vectors): mean 7.660, range 7.645-7.670 |
| ISS inclination | 51.63 deg | same file, precession-corrected: mean 51.633 (51.610-51.655). NASA text: 51.6 |
| ISS period / orbits per day | 92.9 min / 15.5 | same file: 92.845 min node to node (232 orbits in 14.958 d, from the file header), 92.92 min Kepler. NASA text: about 90 min, 16 orbits |
| ISS altitude | nominal 408 (spec); real about 423 | same file: mean 423.2 km, range 411.8-439.4. NASA reference page: 370-460 km |
| Landing time | 2021-02-18T20:43:49Z | NASA NTRS 20230006978 (spacecraft event time). 20:55 UTC is Earth-received time (press kit: 11 min 22 s light time) |
| Sol length | 88,775.244 s | JPL press kit: "24 hours, 39 minutes, 35.244 seconds"; "Sol 0" is the first day |
| Sol 0 start | 2021-02-18T04:24:16Z (+/- 30 s) | derived from NASA's raw-image feed (100 images, sol 2066, local-time stamps); consistent with the press kit's 3:53 p.m. local time at landing |
| Jezero air temperature | low -83 C, high -22 C | JPL first weather report, MEDA sols 43-44 (3-4 Apr 2021) |
| Instruments | see facts.json | NASA review of 2 Mar 2026 (suite "in good condition with only minor anomalies"; SHERLOC dust cover "no longer operational, but its status does not degrade data collection"; PIXL X-ray tube "past its planned lifetime" but sufficient through the first extended mission); NASA raw feed shows Mastcam-Z, PIXL (MCC) and SHERLOC (WATSON, ACI) imaging on 2026-12-12; MOXIE "16th and final" run 7 Aug 2023 |
| Webb | launch 2021-12-25 12:20 UTC; L2 burn 2022-01-24 2 p.m. EST (19:00 UTC); 1.5 million km; about 6 months per orbit; 6.5 m (18 segments); below 50 K; NIRCam, NIRSpec, MIRI, FGS/NIRISS | NASA Webb FAQ, orbit page, observatory overview, 24 Jan 2022 blog |
| Voyager 1 | one light-day on 2026-11-18; signal 24 h one way | NASA release of 19 Nov 2026 ("heard from the probe 24 hours later") |
| Moon / Mars light time | 1.3 s / 3 to 22 min | NASA "Voyager 1: What Is a Light-Day" (24 Nov 2026). Own check: 384,400 km / c = 1.28 s; Mars 54.6-401 million km = 3.0-22.3 min |
| DSN | three sites, about 120 deg apart | NASA "What is the Deep Space Network?" |
| Solar wind | about 400 km/s slow; 500-800 km/s fast | NOAA SWPC Solar Wind page |
| Known NEAs | 43,404 on 2026-12-11 | CNEOS numbers.dat (same data the Cumulative Totals chart draws). Also 11,741 larger than 140 m, 883 larger than 1 km, 2,537 PHAs, 125 near-Earth comets, 43,529 NEOs. NEA orbit classes sum to the total (41+3,555+24,768+15,040) |
| LD, PHA, NEO, au | 384,400 km; MOID <= 0.05 au and H <= 22; perihelion <= 1.3 au, 99 % asteroids; 149,597,870,700 m | CNEOS glossary pages |

## 3. DEVIATIONS from the brief (builder: read these)
1. SOL. The brief's formula (count from 20:55 UTC) gives Sol 2066 on 2026-12-13T02:40Z. NASA's official mission clock gives Sol 2067 (sols turn over at local midnight at Jezero, not at touchdown; NASA's own feed showed Sol 2066 starting 2026-12-11T23:32Z). Use sol = floor((now - perseverance.sol0_start_utc) / 88,775.244 s). I checked this formula against NASA's feed at three instants. A count from touchdown is one sol too low for about 66 % of every sol.
2. LANDING TIME. landing_utc is the real touchdown, 20:43:49Z, not 20:55 (which is when the confirmation reached Earth).
3. ISS ALTITUDE AND INCLINATION. nominal_altitude_km stays 408 because SPEC.md says 408 km, but it is APPROX: NASA's own data for Dec 2026 show about 423 km (and NASA publishes only a 370-460 km band). The live tracker will read about 417-423 km. inclination_deg is 51.63 (NASA data), not 51.64.
4. COORDINATES. lat_deg 18.44, lon_deg_e 77.45 are APPROX (2 decimals). NASA's pages say only "about 18 degrees north latitude, 77 degrees longitude"; I could not tie 18.4446 / 77.4509 to a NASA or USGS page (Wikipedia gives 18.44 N, 77.45 E). Show at most 2 decimals.
5. IMAGE SIZE: 1920 px instead of 2400 (see section 1).

## 4. Uncertain, approximate or derived (QA: challenge these)
- temperature_reference.mean_c (-52.5) is the midpoint of the reported low and high, not a measured daily mean. The range comes from just two sols in April 2021. "Northern spring" is DERIVED (my Mars solar-longitude calculation: Ls about 27 degrees then; it gives 5.6 at landing; Mars is at Ls about 35 now, also northern spring), so the range is a fair seasonal guide only. Present it as "Reference", never "Live".
- Instrument statuses: Mastcam-Z, PIXL, SHERLOC are confirmed active by raw-image activity on 2026-12-12. SuperCam, MEDA and RIMFAX rely only on the March 2026 review's blanket statement (as_of 2026-03-02). SHERLOC and PIXL are 'active' (not 'limited') because NASA's wording says data collection is not degraded and the tube is sufficient through the first extended mission; show the caveat text. Show the as_of date beside each status.
- Voyager "24+ h" is NASA's figure on 18 Nov; "just over 24 hours" on 13 Dec is an inference (the probe keeps receding). NASA's live Voyager status page is JavaScript-driven and could not be read.
- 43,404 grows almost daily (the page says "11 Dec 2026"). Do not remove the date.
- jwst.orbit_period_days 182 approximates NASA's "about 6 months"; l2_arrival_utc is the start of the 297 s insertion burn; operating_temp_k 50 is an upper bound ("less than 50 degrees above absolute zero").
- Glossary entries UTC, APOD, NeoWs, LEO and MEDA are descriptive and contain no numbers; they are not individually sourced. The L2 entry deliberately says nothing about "opposite the Sun" because that was not in the NASA page text I read.
- Moon 1.3 s and Mars 3 to 22 min are NASA's rounded figures (the Moon varies about 1.2 to 1.4 s with its distance).

## 5. Builder / QA double-checks
- Perseverance sol is computed; temperature and instrument status are reference values: label them so. No live Perseverance data exists without a key.
- Put the credit "NASA/JPL-Caltech" and the "Reference image" label near the fallback image. LQIP fill color: average_rgb [23,29,45].
- Stage text is plain; render it as text. Titles match SPEC.md exactly.
- Expect real ISS altitude (about 420 km) to differ from the 408 km caption; keep the caption "nominal".
- Re-check at integration: the numbers that go stale (CNEOS count, Voyager light time).

## 6. Process notes
- About 70 tool calls, above the 40-60 guide, because several primary pages had to be read as raw text to verify numbers. Web-search summaries were used only to find URLs; every number in facts.json was read from page text or computed from NASA data.
- Requests were spaced and few per host (images-api.nasa.gov about 20, images-assets.nasa.gov 8, nasa.gov / science.nasa.gov / jpl.nasa.gov pages about 25, cneos.jpl.nasa.gov 6, NOAA 2, one 2.9 MB NASA public data file, three small mars.nasa.gov feed requests). No api.nasa.gov DEMO_KEY request was made (one plain GET of the https://api.nasa.gov/ landing page without a key, which returned only a JavaScript shell).
- Scratch files are in assets-work/ (originals, contact sheets, crop previews, scripts). Nothing was written to app/.
"""
open(OUT + 'STATUS.md', 'w').write(status)

# ------- verification gate
errs = []
im = Image.open(OUT + 'apod-fallback.jpg'); b = os.path.getsize(OUT + 'apod-fallback.jpg')
if im.format != 'JPEG': errs.append('not jpeg')
if not (im.info.get('progressive') or im.info.get('progression')): errs.append('not progressive')
if im.size != (1920, 1920): errs.append(f'size {im.size}')
if b > 450000: errs.append(f'bytes {b}')
m = json.load(open(OUT + 'fallback-meta.json'))
want = ['id','title','credit','source_url','license','date_retrieved','width','height','average_rgb','lqip','alt','caption','object_position']
if list(m.keys()) != want: errs.append(f'meta keys {list(m.keys())}')
if not m['lqip'].startswith('data:image/jpeg;base64,') or len(m['lqip']) > 1600: errs.append('lqip')
lq = Image.open(io.BytesIO(base64.b64decode(m['lqip'].split(',', 1)[1])))
if lq.size[0] != 24: errs.append(f'lqip width {lq.size}')
if (m['width'], m['height']) != im.size: errs.append('meta dims')
if not all(isinstance(v, int) and 0 <= v <= 255 for v in m['average_rgb']) or len(m['average_rgb']) != 3: errs.append('avg')
if m['date_retrieved'] != '2026-12-13': errs.append('date')
f = json.load(open(OUT + 'facts.json'))
for k in ('generated','iss','perseverance','jwst','stages','glossary'):
    if k not in f: errs.append('facts missing ' + k)
for n in ('CREDITS-fragment.md', 'STATUS.md'):
    if os.path.getsize(OUT + n) < 500: errs.append(n + ' too small')
print('LQIP', lq.size, len(m['lqip']), 'chars | image', im.size, b, 'bytes, progressive=', bool(im.info.get('progressive') or im.info.get('progression')))
print('GATE ERRORS:', errs if errs else 'none')
if not errs:
    open(OUT + 'DONE', 'w').close()
    print('DONE marker created')
