import json, re
OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/assets-out/'
R = '2026-12-13'
def S(label, url, retrieved=R): return {'label': label, 'url': url, 'retrieved': retrieved}

# ---- sources
iss_oem = S('NASA JSC ISS Trajectory Data, public OEM ephemeris 11-26 Dec 2026 (altitude, speed, inclination, period derived by this project)', 'https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.xml')
iss_ref = S('NASA: International Space Station reference page (altitude band 370-460 km, inclination 51.6 deg; page updated 27 Nov 2025)', 'https://www.nasa.gov/reference/international-space-station/')
iss_fact = S('NASA: Space Station Facts and Figures (about every 90 minutes, 16 orbits a day; page updated 16 Jul 2024)', 'https://www.nasa.gov/international-space-station/space-station-facts-and-figures/')

p_kit = S('NASA/JPL Mars 2020 Perseverance Landing Press Kit, Mission (sol = 24 h 39 min 35.244 s; Sol 0; Earth-received times)', 'https://www.jpl.nasa.gov/news/press_kits/mars_2020/landing/mission/')
p_quick = S('NASA/JPL Mars 2020 Landing Press Kit, Quick Facts (Jezero Crater about 18 N, 77 E; 3:53 p.m. local mean solar time at landing)', 'https://www.jpl.nasa.gov/news/press_kits/mars_2020/landing/quick_facts/')
p_ntrs = S('NASA NTRS 20230006978: Mars 2020 Trajectory Reconstruction (touchdown 20:43:49 spacecraft event time UTC)', 'https://ntrs.nasa.gov/citations/20230006978')
p_raw = S('NASA Mars 2020 raw-image feed (latest 100 images, sol 2066, 12 Dec 2026: sol clock calibration and instrument activity)', 'https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&num=100&page=0&order=sol+desc')
p_wx = S("NASA/JPL: NASA's First Weather Report From Jezero Crater on Mars (MEDA, sols 43-44, 3-4 April 2021)", 'https://www.jpl.nasa.gov/news/nasas-first-weather-report-from-jezero-crater-on-mars/')
p_pmsr = S('NASA Planetary Science Division: 2026 Planetary Mission Senior Review Final Report, 2 March 2026 (Mars 2020 instrument status)', 'https://assets.science.nasa.gov/content/dam/science/psd/resources/senior-review/2026/2026PMSR_FinalReport_2Mar26_Public.pdf')
p_moxie = S('NASA: MOXIE Completes Mars Mission (16th and final run, 7 Aug 2023; page updated 22 Jun 2026)', 'https://www.nasa.gov/missions/mars-2020-perseverance/perseverance-rover/nasas-oxygen-generating-experiment-moxie-completes-mars-mission/')
p_instr = S('NASA Science: Perseverance Science Instruments (page updated 27 Oct 2026)', 'https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/')

j_mission = S('NASA Science: James Webb Space Telescope mission page (launched 25 Dec 2021; 1.5 million km from Earth; updated 23 Nov 2026)', 'https://science.nasa.gov/mission/webb/')
j_orbit = S("NASA Science: Webb's Orbit (L2, 1.5 million km, about 6 months per orbit; updated 30 Apr 2025)", 'https://science.nasa.gov/mission/webb/orbit/')
j_faq = S('NASA Webb FAQ (launch 7:20 a.m. ET = 12:20 UTC; operating temperature below 50 K; updated 22 Aug 2024)', 'https://science.nasa.gov/mission/webb/faqs-full/')
j_over = S('NASA Science: Webb Observatory Overview (18 segments covering 6.5 m; NIRCam, NIRSpec, MIRI, FGS/NIRISS; updated 20 Nov 2026)', 'https://science.nasa.gov/mission/webb/spacecraftoverview/')
j_l2 = S('NASA Webb blog, 24 Jan 2022: Orbital Insertion Burn a Success, Webb Arrives at L2 (burn at 2 p.m. EST)', 'https://science.nasa.gov/blogs/webb/2022/01/24/orbital-insertion-burn-a-success-webb-arrives-at-l2/')

v_rel = S('NASA: Voyager 1 Makes History Reaching One Light-Day From Earth (release 26-098, 19 Nov 2026)', 'https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/')
v_light = S('NASA Science: Voyager 1, What Is a Light-Day (Moon 1.3 seconds; Mars 3 to 22 minutes; updated 24 Nov 2026)', 'https://science.nasa.gov/mission/voyager/voyager-1/voyager-1-what-is-a-light-day/')
dsn = S('NASA: What is the Deep Space Network? (three sites about 120 degrees apart; updated 23 May 2025)', 'https://www.nasa.gov/directorates/somd/space-communications-navigation-program/what-is-the-deep-space-network/')

n_sw = S('NOAA Space Weather Prediction Center: Solar Wind (slow wind about 400 km/s; fast wind 500 to 800 km/s)', 'https://www.swpc.noaa.gov/phenomena/solar-wind')
n_mag = S("NOAA Space Weather Prediction Center: Earth's Magnetosphere", 'https://www.swpc.noaa.gov/phenomena/earths-magnetosphere')

c_tot = S('NASA CNEOS Discovery Statistics, Cumulative Totals (data file numbers.dat, newest row 2026-12-11: 43,404 NEAs)', 'https://cneos.jpl.nasa.gov/stats/totals.html')
c_dat = S('NASA CNEOS Discovery Statistics data file numbers.dat (NEA, NEA140, PHA, NEC counts by date)', 'https://cneos.jpl.nasa.gov/stats/numbers.dat')
c_ld = S('NASA CNEOS Glossary: LD (Lunar Distance = 384400 km)', 'https://cneos.jpl.nasa.gov/glossary/LD.html')
c_pha = S('NASA CNEOS Glossary: PHA (MOID 0.05 au or less and H 22.0 or less)', 'https://cneos.jpl.nasa.gov/glossary/PHA.html')
c_neo = S('NASA CNEOS Glossary: NEO (perihelion 1.3 au or less; 99 percent are asteroids)', 'https://cneos.jpl.nasa.gov/glossary/NEO.html')
c_au = S('NASA CNEOS Glossary: au (IAU astronomical unit, 149,597,870,700 m)', 'https://cneos.jpl.nasa.gov/glossary/au.html')

facts = {
 'generated': R,
 'iss': {
  'nominal_altitude_km': 408,
  'nominal_velocity_km_s': 7.66,
  'inclination_deg': 51.63,
  'period_min': 92.9,
  'orbits_per_day': 15.5,
  'note': "408 km and 7.66 km/s are the nominal values the page shows. 408 km is the project spec figure and is approximate: NASA's reference page gives an altitude band of 370 to 460 km, and NASA's own ephemeris for 11 to 26 December 2026 gives (by our calculation) a mean altitude of about 423 km (range 412 to 439 km), speed 7.66 km/s, inclination 51.63 degrees, period 92.9 minutes and 15.5 orbits a day. NASA's facts page rounds this to about every 90 minutes and 16 orbits a day. Live trackers will read a little different from nominal.",
  'sources': [iss_oem, iss_ref, iss_fact]
 },
 'perseverance': {
  'landing_utc': '2021-02-18T20:43:49Z',
  'landing_site': 'Jezero Crater, Mars',
  'lat_deg': 18.44,
  'lon_deg_e': 77.45,
  'sol_length_s': 88775.244,
  'sol0_start_utc': '2021-02-18T04:24:16Z',
  'sol_convention_note': "Touchdown was 20:43:49 UTC on the spacecraft clock; the often-quoted 20:55 UTC (3:55 p.m. EST) is when confirmation reached Earth, 11 min 22 s of light time later. NASA's mission sol N starts at local mean solar midnight at Jezero, not at touchdown. Calibrated on 2026-12-13 against NASA's raw-image feed, Sol 0 began 2021-02-18T04:24:16Z (plus or minus 30 s), so sol = floor((now - Sol 0 start) / 88775.244 s), where the Sol 0 start is also given in the sol0 start field of this object; on 2026-12-13T02:40Z that is Sol 2067. Counting from touchdown instead gives one sol less for about two thirds of every sol. Landing coordinates are approximate: NASA says about 18 N, 77 E.",
  'temperature_reference': {
   'mean_c': -52.5,
   'low_c': -83,
   'high_c': -22,
   'label': 'Reference, not live: MEDA air temperature on sols 43-44 (3-4 Apr 2021, northern spring). The mean is the midpoint of the reported low and high.',
   'source': p_wx
  },
  'instruments': [
   {'name': 'Mastcam-Z', 'short': 'Mastcam-Z', 'status': 'active', 'status_label': 'Active: imaging on sol 2066', 'as_of': '2026-12-12', 'source': p_raw},
   {'name': 'SuperCam', 'short': 'SuperCam', 'status': 'active', 'status_label': 'Active: no anomaly reported', 'as_of': '2026-03-02', 'source': p_pmsr},
   {'name': 'PIXL (Planetary Instrument for X-ray Lithochemistry)', 'short': 'PIXL', 'status': 'active', 'status_label': 'Active: X-ray tube past planned life', 'as_of': '2026-03-02', 'source': p_pmsr},
   {'name': 'SHERLOC (Scanning Habitable Environments with Raman & Luminescence for Organics & Chemicals)', 'short': 'SHERLOC', 'status': 'active', 'status_label': 'Active: dust cover stuck, data not degraded', 'as_of': '2026-03-02', 'source': p_pmsr},
   {'name': 'MEDA (Mars Environmental Dynamics Analyzer)', 'short': 'MEDA', 'status': 'active', 'status_label': 'Active: no anomaly reported', 'as_of': '2026-03-02', 'source': p_pmsr},
   {'name': 'RIMFAX (Radar Imager for Mars Subsurface Experiment)', 'short': 'RIMFAX', 'status': 'active', 'status_label': 'Active: no anomaly reported', 'as_of': '2026-03-02', 'source': p_pmsr},
   {'name': 'MOXIE (Mars Oxygen In-Situ Resource Utilization Experiment)', 'short': 'MOXIE', 'status': 'retired', 'status_label': 'Retired: final run 7 Aug 2023', 'as_of': '2023-08-07', 'source': p_moxie}
  ],
  'sources': [p_kit, p_quick, p_ntrs, p_raw, p_wx, p_pmsr, p_moxie, p_instr]
 },
 'jwst': {
  'launch_utc': '2021-12-25T12:20:00Z',
  'l2_arrival_utc': '2022-01-24T19:00:00Z',
  'distance_from_earth_km': 1500000,
  'orbit_period_days': 182,
  'mirror_m': 6.5,
  'operating_temp_k': 50,
  'instruments': ['NIRCam', 'NIRSpec', 'MIRI', 'FGS/NIRISS'],
  'note': "Webb orbits the Sun, not Earth, about 1.5 million km away at the Sun-Earth L2 point, looping around L2 in a halo orbit about once every 6 months (NASA: about 6 months, so 182 days is approximate). The L2 arrival time is the start of the final 297-second insertion burn at 2 p.m. EST on 24 Jan 2022, about 30 days after launch. The 50 K figure is NASA's upper bound: the telescope is kept below 50 K (-223 C) by its sunshield. The 6.5 m mirror is made of 18 segments.",
  'sources': [j_mission, j_orbit, j_faq, j_over, j_l2]
 },
 'stages': [
  {'id': 1, 'title': 'Deep Space Network & Telemetry Latency', 'fact_big': '24+ h',
   'fact_big_label': 'one-way signal time from Voyager 1, past one light-day since 18 Nov 2026',
   'body': "NASA's Deep Space Network uses three antenna sites spaced about 120 degrees apart, so a spacecraft can stay in contact as Earth turns. Voyager 1 passed one light-day from Earth on 18 November 2026, so a radio signal now needs just over 24 hours to reach us. By comparison the Moon is about 1.3 seconds away and Mars is 3 to 22 minutes, depending on where the planets are.",
   'sources': [v_rel, v_light, dsn]},
  {'id': 2, 'title': 'Solar Wind & Magnetosphere Flux', 'fact_big': '~400 km/s',
   'fact_big_label': 'typical solar wind speed near Earth',
   'body': "The solar wind is a constant stream of charged particles from the Sun, usually moving at about 400 km/s, with fast streams from coronal holes reaching 500 to 800 km/s. Earth's magnetic field carves out a bubble called the magnetosphere, which the wind squeezes on the day side and stretches into a long tail on the night side. That shield is far from impenetrable, so some of the wind's energy still leaks in.",
   'sources': [n_sw, n_mag]},
  {'id': 3, 'title': 'Near-Earth Asteroid Trajectory Tracking', 'fact_big': '43,404',
   'fact_big_label': 'known near-Earth asteroids, NASA CNEOS count on 11 Dec 2026',
   'body': "NASA's Center for Near Earth Object Studies keeps a running count of known near-Earth asteroids, and it grows with every survey. Distances are often given in lunar distances (LD), where one LD is the average Earth-Moon distance of about 384,400 kilometers. Potentially hazardous is a technical label based on an asteroid's size and how close its orbit comes to Earth's.",
   'sources': [c_tot, c_dat, c_ld, c_pha]}
 ],
 'glossary': [
  {'term': 'LD', 'plain': 'Lunar distance: the average Earth-Moon distance, about 384,400 km.'},
  {'term': 'L2', 'plain': 'Sun-Earth Lagrange point 2, about 1.5 million km from Earth, where Webb orbits.'},
  {'term': 'Sol', 'plain': 'A Martian day: 24 hours, 39 minutes and 35 seconds.'},
  {'term': 'NEO', 'plain': 'Near-Earth object: an asteroid or comet whose orbit comes within 1.3 au of the Sun.'},
  {'term': 'NEOs', 'plain': 'More than one NEO. About 99 percent of them are asteroids, the rest comets.'},
  {'term': 'UTC', 'plain': 'Coordinated Universal Time, the standard clock used for mission times worldwide.'},
  {'term': 'DSN', 'plain': "Deep Space Network: NASA's giant radio antennas in California, Spain and Australia."},
  {'term': 'PHA', 'plain': "Potentially hazardous asteroid: large, and can pass within 0.05 au of Earth's orbit."},
  {'term': 'APOD', 'plain': 'Astronomy Picture of the Day: a new space image daily, explained by an astronomer.'},
  {'term': 'NeoWs', 'plain': "Near Earth Object Web Service: NASA's free data feed for asteroid close approaches."},
  {'term': 'LEO', 'plain': 'Low Earth orbit: the region a few hundred kilometers above Earth where the ISS flies.'},
  {'term': 'AU', 'plain': 'Astronomical unit: the average Earth-Sun distance, about 150 million km.'},
  {'term': 'MEDA', 'plain': "Mars Environmental Dynamics Analyzer, Perseverance's weather station."}
 ]
}
json.dump(facts, open(OUT + 'facts.json', 'w'), ensure_ascii=False, indent=2)

# ---- validation against the BUILD-BRIEF section 10 schema
f = json.load(open(OUT + 'facts.json'))
errs = []
def chk(c, m):
    if not c: errs.append(m)
def src_ok(s, where):
    chk(isinstance(s, dict) and set(['label','url','retrieved']) <= set(s), where + ' source keys')
    chk(re.fullmatch(r'\d{4}-\d{2}-\d{2}', s.get('retrieved','')), where + ' retrieved fmt')
    chk(s.get('url','').startswith('https://'), where + ' url https')
chk(isinstance(f['generated'], str), 'generated')
for k, t in [('nominal_altitude_km',(int,float)),('nominal_velocity_km_s',(int,float)),('inclination_deg',(int,float)),('period_min',(int,float)),('orbits_per_day',(int,float)),('note',str)]:
    chk(isinstance(f['iss'][k], t), 'iss.'+k)
for s in f['iss']['sources']: src_ok(s, 'iss')
p = f['perseverance']
for k, t in [('landing_utc',str),('landing_site',str),('lat_deg',(int,float)),('lon_deg_e',(int,float)),('sol_length_s',(int,float)),('sol_convention_note',str)]:
    chk(isinstance(p[k], t), 'p.'+k)
tr = p['temperature_reference']
for k in ('mean_c','low_c','high_c'): chk(isinstance(tr[k],(int,float)), 'tr.'+k)
chk(isinstance(tr['label'], str), 'tr.label'); src_ok(tr['source'], 'tr')
chk(tr['low_c'] <= tr['mean_c'] <= tr['high_c'], 'tr order')
for i in p['instruments']:
    chk(set(['name','short','status','status_label','as_of','source']) <= set(i), 'instr keys '+i['short'])
    chk(i['status'] in ('active','standby','limited','retired'), 'status enum '+i['short']); src_ok(i['source'], 'instr')
    chk(re.fullmatch(r'\d{4}-\d{2}-\d{2}', i['as_of']), 'as_of fmt')
for s in p['sources']: src_ok(s, 'p')
j = f['jwst']
for k, t in [('launch_utc',str),('l2_arrival_utc',str),('distance_from_earth_km',(int,float)),('orbit_period_days',(int,float)),('mirror_m',(int,float)),('operating_temp_k',(int,float)),('instruments',list),('note',str)]:
    chk(isinstance(j[k], t), 'j.'+k)
for s in j['sources']: src_ok(s, 'j')
titles = ['Deep Space Network & Telemetry Latency', 'Solar Wind & Magnetosphere Flux', 'Near-Earth Asteroid Trajectory Tracking']
for st, ti in zip(f['stages'], titles):
    chk(st['title'] == ti, 'stage title '+ti)
    chk(len(re.findall(r'[.!?](?:\s|$)', st['body'])) <= 3, 'body sentences '+str(st['id']))
    chk(len(st['fact_big']) <= 10, 'fact_big length '+st['fact_big'])
    for s in st['sources']: src_ok(s, 'stage')
terms = [g['term'] for g in f['glossary']]
need = ['LD','L2','Sol','NEO','UTC','DSN','PHA','APOD','NeoWs','LEO','AU','MEDA']
chk(all(n in terms for n in need), 'glossary terms')
for g in f['glossary']:
    n = len(g['plain'].split()); chk(n <= 16, f"glossary words {g['term']}={n}")
# plain text: no markdown/HTML characters in any string
def walk(o, path=''):
    if isinstance(o, dict):
        for k, v in o.items(): walk(v, path + '.' + k)
    elif isinstance(o, list):
        for i, v in enumerate(o): walk(v, path + f'[{i}]')
    elif isinstance(o, str):
        if path.endswith('.url'): return
        chk(not re.search(r'[<>*`#_]|\*\*|\]\(', o), f'markdown/html char in {path}: {o[:40]}')
walk(f)
print('ERRORS:', errs if errs else 'none')
print('glossary word counts:', {g['term']: len(g['plain'].split()) for g in f['glossary']})
print('body sentence counts:', [len(re.findall(r'[.!?](?:\s|$)', s['body'])) for s in f['stages']])
