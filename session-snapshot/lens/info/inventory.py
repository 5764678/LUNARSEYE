#!/usr/bin/env python3
"""INFO lens: jargon & term inventory. First-seen is computed from the live DOM text (Overview -> Illumination ->
Terrain -> Compare -> Data, desktop; phone text is identical for these terms). 'Defined' codes are my reading of the
strings: I = inline at first use, T = hover title only (not on touch), E = elsewhere (other page / drawer),
N = never defined in the UI. Plain-words <= 3 words; definitions 15-20 words (validated below)."""
import json, re, pathlib, collections

J = pathlib.Path("/tmp/claude-0/s/394161030896/scratchpad/lens/info/json")
ORDER = ["overview", "illumination", "terrain", "compare", "data"]
PAGE_NAME = {"overview": "Overview", "illumination": "Illumination", "terrain": "Terrain", "compare": "Compare", "data": "Data"}
D = {p: json.load(open(J / f"{p}-desktop.json")) for p in ORDER}
ATTR = {p: [a for a in D[p]["attrs"] if a["attr"] in ("title", "aria-label")] for p in ORDER}

# (term, regex, kind, defined, plain, definition, note)
T = [
 # ---- names, acronyms
 ("SPICE", r"\bSPICE\b", "acronym", "E", "NASA orbit maths", "NASA's toolkit that computes where the Sun, Earth and Moon are, and how the Moon is turned, at any moment.", "Never expanded; Data card 2 describes the kernels only"),
 ("LOLA", r"\bLOLA\b", "acronym", "E", "Laser height map", "Lunar Orbiter Laser Altimeter: an instrument on NASA's LRO spacecraft that measured the Moon's surface heights with laser pulses.", "Expanded only inside a Data-page dataset title"),
 ("LDEM_80S_20MPP_ADJ", r"LDEM_", "identifier", "N", "Height-map name", "A LOLA digital elevation model file; the numbers in the name give the latitude limit and the grid spacing.", "File id shown in a Terrain footnote and Data titles"),
 ("DEM", r"\bDEM\b", "acronym", "N", "Height map", "Digital elevation model: a grid of ground heights; each cell holds the height of the Moon's surface there.", "17+ uses on 5 pages, never expanded anywhere"),
 ("PGDA", r"\bPGDA\b", "acronym", "E", "NASA terrain archive", "NASA Goddard's Planetary Geodesy Data Archive, a public library of lunar height maps and the source of the site list.", "Expanded only on the Data page"),
 ("SVS", r"\bSVS\b", "acronym", "E", "NASA visuals studio", "NASA's Scientific Visualization Studio, maker of the Moon colour picture on the globe; used for looks, never for numbers.", "HUD says '(visualization only)' but not what SVS is"),
 ("UTC", r"\bUTC\b", "acronym", "N", "Universal time", "Coordinated Universal Time, the world's standard clock; every time on this site is UTC, with no local time zone.", "Lane axis shows months with no zone"),
 ("API ready", r"API ready", "internal label", "N", "Data ready", "Application programming interface: the server that computes the numbers; 'ready' means it is running and its data files check out.", "Permanent top-bar chip, developer wording"),
 ("NAIF / JPL / PDS / GSFC", r"\b(NAIF|JPL|GSFC)\b", "acronym", "I", "NASA data centres", "Names of the NASA centres and archives that publish each dataset: navigation facility, jet propulsion lab, planetary data system, Goddard.", "Data page expands most inline"),
 ("Artemis III region (2022)", r"Artemis III region", "label", "N", "NASA landing region", "NASA's 2022 list of candidate regions for the Artemis III landing; rows carrying this note sit inside one of them.", "11 of 14 row notes only repeat the row name"),
 ("demo / demo trio", r"\bdemo\b", "internal label", "N", "Example sites", "Three example sites highlighted as starting points: Connecting ridge, Malapert massif and Peak near Shackleton. It is not a ranking.", "'Compare the demo trio' is the primary button"),
 ("27 cited / Candidate sites", r"27 cited", "label", "I", "Site list", "The 27 places analysed: each a map-tile centre from NASA's list, not a site chosen for landing.", "Caveat sentence is bold and visible; 'cited' is not explained"),
 # ---- evidence tags
 ("CALC", r"\bCALC\b", "evidence tag", "T", "Computed here", "LUNARSEYE worked this number out itself from NASA terrain and orbit data; open the tag for method and limits.", "Hover title 'LUNARSEYE calculation'; intro lists the tag without its meaning"),
 ("DERIVED", r"\bDERIVED\b", "evidence tag", "T", "Processed data", "Taken from a published data product that others processed from raw measurements; LUNARSEYE did not measure it.", "Hover title 'Derived data product'"),
 ("MODEL", r"\bMODEL\b", "evidence tag", "T", "Model output", "Produced by a physics or orbit model, for example NASA's ephemeris giving the Sun's direction, not by direct measurement.", "Hover title 'Model output'"),
 ("ASSUMED", r"\bASSUMED\b", "evidence tag", "T", "Our assumption", "A choice or limit set by the tool or you, such as a weight; not a fact about the Moon.", "Hover title 'Assumption'"),
 ("OBS", r"\bOBS\b", "evidence tag", "N", "Measured", "Observed: read straight from an instrument measurement rather than computed, modelled or assumed. No page shows this tag today.", "Exists in code; zero occurrences on any page reviewed"),
 ("PLACEHOLDER", r"\bPLACEHOLDER\b", "evidence tag", "N", "Stand-in", "A temporary stand-in, not real lunar data and not decision grade; it appears only when real data fails to load.", "Only on a missing globe texture"),
 ("N/C", r"\bN/C\b", "evidence tag", "T", "Not computed", "Not computed: the tool could not or did not calculate this value, so nothing is shown rather than a guess.", "Also shown while data is still loading (Terrain HUD)"),
 ("≥ / ≤", r"[≤≥] ", "notation", "E", "At least", "A run that touches the edge of the period is cut off, so the true length is at least this.", "Explained under the Illumination tables, not on Overview"),
 ("± 1.0 h", r"±", "notation", "I", "Give or take", "Start and end times are only known to the hour because the calculation steps one hour at a time.", "Overview: 'Run lengths are ± 1.0 h'"),
 # ---- concepts
 ("Terrain vs Flat", r"\bFlat\b", "concept", "N", "Real vs flat", "Terrain uses the real skyline of hills and craters; Flat pretends the Moon is smooth, horizon at zero degrees.", "Illumination calls the same column 'No hills (0°)'"),
 ("Terrain horizon / skyline / horizon mask", r"[Tt]errain horizon|skyline|horizon mask", "concept", "N", "Skyline", "The hills' outline against the sky from the site: its angle above flat ground in each compass direction.", "Three names for one thing: horizon, skyline, mask"),
 ("azimuth", r"[Aa]zimuth", "concept", "E", "Compass direction", "Compass direction of a body or skyline point, counted clockwise from north: 0° north, 90° east, 180° south.", "Used 7x on Overview; defined only on Illumination"),
 ("elevation", r"[Ee]levation", "concept", "N", "Angle above horizon", "How high something is in the sky as an angle: 0° on the flat horizon, 90° straight up.", "Also used for skyline angle ('Horizon elevation') and ground height"),
 ("Sun disc / visible disc", r"[Dd]isc|disk", "concept", "T", "Sun's face", "The Sun's round face as seen from the site; 'visible disc' is the share of that face above the skyline.", "Spelled 'disc' and 'disk'; Compare hover titles define it"),
 ("Time with direct sunlight", r"Time with direct sunlight|illuminated", "measure", "T", "Sunlit time", "The share of all hourly readings in 2027 in which any part of the Sun's disc is above the skyline.", "Three labels: 'Time with direct sunlight', 'Sun: illuminated', 'sunlit ... of the time'"),
 ("Mean visible Sun disc", r"[Mm]ean visible", "measure", "T", "Average sunlight", "Average share of the Sun's disc visible over the year: 0 % when hidden, 100 % when whole.", "Reads as a near-duplicate of 'Time with direct sunlight'"),
 ("Longest darkness", r"Longest darkness|longest darkness", "measure", "T", "Longest dark spell", "The longest unbroken stretch when the Sun's disc is entirely hidden below the skyline; shorter means smaller battery needs.", "Mission-critical row, third in the table"),
 ("Longest sunlit run", r"Longest sunlit (run|period)", "measure", "T", "Longest sunny stretch", "The longest unbroken stretch with any Sun above the skyline; '≥' means it was still going at year end.", "'run' on Overview, 'period' on Compare"),
 ("Earth line of sight / in view", r"Earth line of sight|Earth in view", "measure", "T", "Earth in view", "Whether the centre of Earth is above the skyline, so a straight line from the site to Earth is clear.", ""),
 ("Earth pass / outage", r"Earth (pass|outage)", "measure", "T", "Earth up/gap", "A pass is an unbroken stretch with Earth in view; an outage is an unbroken stretch without it.", ""),
 ("geometric line of sight", r"[Gg]eometric", "concept", "I", "Straight-line view", "Only geometry is checked: nothing blocks a straight line to Earth. Radio power, antennas and signal strength are not modelled.", "Caveat sentence present but uses 'geometric'"),
 ("Line of sight states", r"below the horizon|blocked by terrain", "concept", "N", "View status", "Clear: Earth is in view. Blocked: a hill is in the way. Below the horizon: the Moon itself hides it.", "Shown only in the cursor readout"),
 ("windows", r"windows?\b", "concept", "N", "Sunlit periods", "A window is one unbroken period when the Sun (or Earth) is visible, listed with its start, end and length.", "'13 windows' in a card subtitle"),
 ("analysis window (Year / 90 d / 30 d)", r"90 days", "control", "N", "Time span", "The stretch of time analysed; '90 days' and '30 days' mean the first 90 and 30 days of 2027.", "Aria label only says 'Analysis window'"),
 ("1 h/s … 5 d/s", r"\dh/s|\d h/s", "control", "N", "Playback speed", "Simulated time per real second while playing: 1 h/s is one hour each second, 1 d/s one day.", ""),
 ("sub-solar point", r"sub-solar", "concept", "N", "Sun's overhead point", "The spot on the Moon where the Sun is straight overhead; it moves around the Moon as time passes.", "HUD, Overview only"),
 ("1440 azimuths / 200 km / truncated", r"1440 azimuths|truncated", "internal label", "E", "Skyline scan", "The skyline is scanned in 1,440 directions (every 0.25°) out to 200 km; 'truncated' means a ray left the map.", "Compare hover title gives the truncation meaning"),
 ("samples / every 1 h", r"samples", "internal label", "N", "Hourly readings", "Sun and Earth positions are computed hourly through 2027 (8,761 readings), so times are good to about an hour.", "'8761 samples' in the Overview caption"),
 ("not interpolated", r"interpolated", "internal label", "N", "Exact samples", "Values shown are the hourly calculated points themselves; the readout never estimates between two hours.", "At-cursor header"),
 ("baseline 40 m / 100 m", r"baseline", "concept", "N", "Measuring distance", "The distance over which slope or roughness is measured: slope over 40 m, roughness over 100 m by default.", "9x on Compare, 6x on Terrain, never defined"),
 ("footprint", r"[Ff]ootprint", "concept", "I", "Landing area", "The circle around the site (default radius 50 m) over which slope and roughness are summarised.", "Form hint says '2 × radius' but not what a footprint is"),
 ("Slope / p95 / Horn slope", r"[Ss]lope|95th", "measure", "T", "Steepness", "Ground tilt in degrees; 'p95' means 95 % of the landing area is flatter than this value.", "'Horn slope' appears only in Compare hover titles"),
 ("Roughness (RMS about best-fit plane)", r"Roughness|RMS", "measure", "T", "Bumpiness", "How much the ground bumps up and down around a flat tilted plane fitted to it, in metres.", ""),
 ("relief 1× / 2× / 4×", r"relief \d", "control", "I", "Height exaggeration", "Stretches heights in the 3D scene so features are easier to see; 1× is true scale, and shadows change too.", "Warning appears only when 2×/4× is chosen"),
 ("Height at site / sphere", r"above the 1737\.4 km sphere|Height at site|Surface height", "measure", "N", "Height above reference", "Ground height above a perfectly round Moon of radius 1,737.4 km; a negative number means below that sphere.", "Overview 1942 m vs Terrain 1944.8 m, both 'height'"),
 ("Mission fit (0–100)", r"Mission fit", "measure", "E", "Match score", "A 0–100 score of how well a site meets your needs; weights are assumptions, so it is a guide only.", "Weights live behind the ASSUMED tag"),
 ("Clear lead / moderate / narrow", r"Clear lead|clear lead", "concept", "E", "Clear winner", "The top site leads the runner-up by 5+ points; 2 to 5 is 'moderate', under 2 is 'narrow'.", "Thresholds are in a dense paragraph"),
 ("Hard limits", r"Hard limits", "concept", "I", "Must-meet limits", "A site that breaks a limit is removed from the ranking and listed with the reason, not just scored lower.", "Explained inline: good"),
 ("directed metric", r"directed", "internal label", "N", "Ranked measure", "A measure where higher or lower is clearly better, so sites can be ranked; height and horizon are not.", "'Best on 7 of 9 directed metrics'"),
 ("Pareto dominance", r"Pareto", "jargon", "N", "Better everywhere", "Site A dominates B when it is at least as good on every measure and better on one.", "Method paragraph"),
 ("one-step changes to the priorities", r"one-step", "jargon", "N", "Pick holds", "Each need was made one level more, then less, important in turn; the recommended site never changed.", "'Stable: the pick stays the same ...'"),
 ("ephemeris / kernel / PCK / DE440", r"ephemeris|kernel", "jargon", "N", "Planet position table", "A table of where the Sun, Earth and Moon are at each moment, computed from orbit models and tracking data.", "Data page card 2"),
 ("SHA-256", r"SHA-256", "jargon", "N", "File fingerprint", "A fixed-length fingerprint of a file; if one byte changes, the fingerprint changes, proving the data is unaltered.", "Data page headline sentence"),
 ("ETag / window cache / byte ranges", r"ETag|window cache|byte ranges", "internal label", "N", "Download details", "Internal download bookkeeping (cache tag, partial downloads); readers do not need it, so it belongs in the evidence drawer.", "Terrain footnote; Data card 4"),
 ("docs/DATA_SOURCES.md, docs/DECISIONS.md, 'LUNARIS'", r"docs/|LUNARIS", "internal label", "N", "(remove)", "Repository file names and an old product name leaked into visitor-facing copy on the Data page; remove them.", "Product is LUNARSEYE everywhere else"),
 ("Illumination & Earth", r"Illumination", "label", "N", "Sun and Earth", "The page showing when the Sun and Earth are visible from a site over the year.", "Tab name; page body says 'Sky from the site'"),
]

# validate
bad = []
for t in T:
    nd = len(t[5].split()); npl = len(t[4].split())
    if not (15 <= nd <= 20) or npl > 3:
        bad.append((t[0], nd, npl))
print("validation (term, def words, plain words) outside 15-20 / <=3:", bad)


def first_seen(rx):
    for p in ORDER:
        d = D[p]
        m = re.search(rx, d["innerText"])
        if m:
            s = d["innerText"]
            ctx = s[max(0, m.start() - 28): m.end() + 28].replace("\n", " / ")
            # nearest visible heading
            head = ""
            for n in d["nodes"]:
                if re.search(rx, n["t"]):
                    head = n["heading"]; break
            return p, ctx.strip(), head
    # hover-title-only?
    for p in ORDER:
        for a in ATTR[p]:
            if re.search(rx, a["val"]):
                return p, "(hover title) " + a["val"][:60], ""
    return None, "", ""


rows = []
counts = collections.Counter()
for term, rx, kind, code, plain, definition, note in T:
    p, ctx, head = first_seen(rx)
    occ = {PAGE_NAME[q]: len(re.findall(rx, D[q]["innerText"])) for q in ORDER}
    total = sum(occ.values())
    rows.append(dict(term=term, kind=kind, defined=code, plain=plain, definition=definition, note=note,
                     first_page=PAGE_NAME.get(p, "?"), first_ctx=ctx, first_heading=head, occurrences=total, by_page=occ))
    counts[code] += 1
n = len(rows)
summary = dict(n_terms=n, inline=counts["I"], hover_only=counts["T"], elsewhere=counts["E"], never=counts["N"],
               kinds=dict(collections.Counter(r["kind"] for r in rows)))
json.dump(dict(summary=summary, rows=rows), open("/tmp/claude-0/s/394161030896/scratchpad/lens/info/term-inventory.json", "w"), indent=1)

CODE = {"I": "inline", "T": "hover only", "E": "elsewhere", "N": "never"}
with open("/tmp/claude-0/s/394161030896/scratchpad/lens/info/term-inventory.md", "w") as f:
    f.write("# Term inventory (INFO lens)\n\nFirst seen = first occurrence in the live DOM text, order Overview, Illumination, Terrain, Compare, Data.\n"
            "Defined: inline = defined next to first use; hover only = `title` tooltip (invisible on touch); elsewhere = only on another page or in the evidence drawer; never = nowhere in the UI.\n\n"
            f"Summary: {n} terms | inline {counts['I']} | hover only {counts['T']} | elsewhere {counts['E']} | never {counts['N']}\n\n")
    f.write("| # | term | kind | first seen | defined? | plain words | definition (15-20 words) | occurrences | note |\n|---|---|---|---|---|---|---|---|---|\n")
    for i, r in enumerate(rows, 1):
        f.write(f"| {i} | {r['term']} | {r['kind']} | {r['first_page']}: {r['first_heading'] or r['first_ctx'][:40]} | {CODE[r['defined']]} | {r['plain']} | {r['definition']} | {r['occurrences']} | {r['note']} |\n")
print(json.dumps(summary, indent=1))
for r in rows[:6] + rows[28:32]:
    print(r["term"], "|", r["first_page"], "|", r["first_heading"], "|", r["first_ctx"][:70], "|", r["occurrences"])
