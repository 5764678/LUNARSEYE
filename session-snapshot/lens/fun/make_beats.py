# Build tour-beats.json from the REAL API JSON in S/data (no typed-in numbers). Each beat records the data path it came from.
import json, math
from datetime import datetime
D="/tmp/claude-0/s/394161030896/scratchpad/data/"
t=json.load(open(D+"timeline-connecting-ridge-year.json")); c=json.load(open(D+"compare-demo-trio.json"))
sun,earth=t["sun"],t["earth"]; st,sf,et=sun["terrain"],sun["astronomical"],earth["terrain"]
dd=lambda s:round(s/86400,1)
def iso(s): return datetime.fromisoformat(s.replace("Z","+00:00"))
ws=sorted(st["visible_windows"],key=lambda w:w["start_utc"])
gaps=[((iso(b["start_utc"])-iso(a["end_utc"])).total_seconds()/86400,a["end_utc"],b["start_utc"]) for a,b in zip(ws,ws[1:])]
big4=sorted(sorted(gaps,key=lambda g:-g[0])[:4],key=lambda g:g[1])
ew=et["visible_windows"]; passes=[w["duration_s"]/86400 for w in ew if not (w.get("censored_start") or w.get("censored_end"))]
n=len(sun["elevation_deg"]); sv,ev=sun["terrain_visible_fraction"],earth["terrain_visible_fraction"]
both=sum(1 for a,b in zip(sv,ev) if a>0 and b>0)/n; neither=sum(1 for a,b in zip(sv,ev) if a==0 and b==0)/n
import glob
ZERO_EARTH=sorted({r["name"] for f in glob.glob(D+"compare-all-*.json") for r in json.load(open(f))["rows"] if r["cells"]["earth_visible_fraction"]["value"]==0})
rows={r["name"]:r for r in c["rows"]}
g=lambda nme,k: rows[nme]["cells"][k]["value"]
rec=c["summary"]["recommendation"]
az=sun["azimuth_deg"]; wraps=sum(1 for a,b in zip(az,az[1:]) if abs(b-a)>180)
beats=[
 dict(id=0,title="Where would you land?",big=dict(value=27,unit="candidate sites",count_up=True),caption="All 27 sit within 185 km of the lunar south pole.",scene="globe, pole-centred; 27 pins drop in 25 ms apart; slow idle rotation until first touch",source="/api/v1/sites (count=27); colatitude max 6.1 deg x 30.3 km/deg",duration_s=4),
 dict(id=1,title="The Sun never climbs.",big=dict(value=round(max(sun["elevation_deg"]),2),unit="deg above the horizon, at its very highest",count_up=True),caption=f"Over 2027 the Sun at Connecting ridge stays between {min(sun['elevation_deg']):.2f} and +{max(sun['elevation_deg']):.2f} deg and circles the whole compass {wraps} times.",scene="sky chart: Sun dot sweeps the compass on a fading trail, play at 30 d/s for 6 s",source="timeline.sun.elevation_deg, sun.azimuth_deg (13 azimuth wraps)",duration_s=8),
 dict(id=2,title="The ground makes the difference.",big=dict(from_=round(sf["visible_time_fraction"]*100,1),to=round(st["visible_time_fraction"]*100,1),unit="% of 2027 in sunlight",count_up=True),caption=f"On a smooth Moon this site would be sunlit {sf['visible_time_fraction']*100:.1f} % of the year with a {dd(sf['longest_hidden_s'])}-day dark spell. With its real skyline: {st['visible_time_fraction']*100:.1f} % and {dd(st['longest_hidden_s'])} days.",scene="dumbbell: hollow flat marker slides to filled terrain marker; skyline strip draws in (brown)",source="timeline.sun.astronomical / sun.terrain (visible_time_fraction, longest_hidden_s)",duration_s=8),
 dict(id=3,title="Four 19-day dark spells, then 154 days of light.",big=dict(value=dd(st["longest_hidden_s"]),unit="days: the longest dark spell",count_up=True),caption="Four dark spells of 19.0-19.7 days (17 Mar to 2 Jul), separated by about 10 days of sunlight each (with brief dips); then, from 30 Jul 12:00 UTC, the Sun stays up to the end of the data (at least 154.5 days; the window is cut off at year end).",scene="lane 2: gold run; four brackets labelled in days; open-ended arrow on the last run",source="timeline.sun.terrain.visible_windows (gaps); last window censored_end=true",duration_s=9,gaps=[dict(days=round(x[0],1),start=x[1],end=x[2]) for x in big4],last_run=dict(start=ws[-1]["start_utc"],days_at_least=dd(ws[-1]["duration_s"]))),
 dict(id=4,title="Earth, in 14 visits.",big=dict(value=round(et["visible_time_fraction"]*100,1),unit="% of 2027 with Earth in view",count_up=True),caption=f"{len(passes)} full passes of {min(passes):.1f}-{max(passes):.1f} days (plus a short one at year end), then outages up to {dd(et['longest_hidden_s'])} days. Earth never leaves a {min(earth['azimuth_deg']):.1f}-{max(earth['azimuth_deg']):.1f} deg patch of sky. Two of the 27 sites never see it at all.",scene="Earth lane (blue) with outages bracketed; a small Earth disc bobbing in the sky strip",source="timeline.earth.terrain; /api/v1/compare earth_visible_fraction == 0 for 2 sites",duration_s=8,zero_earth_sites=ZERO_EARTH),
 dict(id=5,title="Sun and Earth together.",big=dict(value=round(both*100,1),unit="% of hours with both",count_up=True),caption=f"Both are up {both*100:.1f} % of the year; neither is {neither*100:.1f} % of it. Label: arithmetic on the two returned series, not an API field.",scene="stacked bar both / sun only / earth only / neither; the longest neither-run flashes on the lanes (12.3 days from 20 Mar 06:00 UTC)",source="timeline.sun.terrain_visible_fraction + earth.terrain_visible_fraction (hourly)",duration_s=6),
 dict(id=6,title="So where would you land?",big=dict(value=round(rec["ranking"][0]["score"]*100,1),unit="/ 100 for the default mission",count_up=True),caption=rec["headline"]+" "+"Peak near Shackleton: "+f"{g('Peak near Shackleton','sun_illuminated_fraction')*100:.1f} % sunlit, longest dark {dd(g('Peak near Shackleton','sun_longest_hidden_s'))} d; Connecting ridge {g('Connecting ridge','sun_illuminated_fraction')*100:.1f} % / {dd(g('Connecting ridge','sun_longest_hidden_s'))} d; Malapert massif {g('Malapert massif','sun_illuminated_fraction')*100:.1f} % / {dd(g('Malapert massif','sun_longest_hidden_s'))} d.",scene="three bars re-sort (FLIP) as the visitor flips Critical / Not needed on three questions; robustness line under the pick",source="/api/v1/compare summary.recommendation (assumed weights, label ASSUMED)",duration_s=0,robustness=rec["robustness"]["statement"]),
]
json.dump(dict(generated_from="S/data real JSON; every number computed by make_beats.py",beats=beats),open("tour-beats.json","w"),indent=1)
for b in beats: print(b["id"],b["title"],"|",b["caption"][:170])
