# Credits

Orbital Telemetry is an independent showcase. It is not affiliated with or endorsed by NASA, JPL, ESA, NOAA or any other agency, and it uses no NASA logo, "meatball" or insignia. The wordmark is an original mark made for this project.

## Code and typefaces

- React, React DOM (MIT) and Framer Motion (MIT) for rendering and scroll-linked motion.
- Lucide icons via `lucide-react` (ISC licence).
- Tailwind CSS (MIT), Vite (MIT), TypeScript (Apache-2.0).
- Inter (c) The Inter Project Authors and JetBrains Mono (c) The JetBrains Mono Project Authors, both under the SIL Open Font License 1.1. Latin subsets are bundled in `public/fonts/` together with their licence texts; no font is requested from a CDN.

## Live data (fetched in the visitor's browser)

- NASA Open APIs, https://api.nasa.gov/ : Astronomy Picture of the Day (APOD) and the Near Earth Object Web Service (NeoWs), via the shared `DEMO_KEY`. APOD images can carry a third-party copyright; the card shows the credit line returned by the API.
- ISS position: https://api.wheretheiss.at/ (HTTPS pages) and http://api.open-notify.org/ (HTTP pages only, because browsers block it as mixed content on HTTPS).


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
