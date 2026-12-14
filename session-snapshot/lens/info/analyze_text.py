#!/usr/bin/env python3
"""INFO lens: reading level + number-format inventory + chip/number counts, from the live-DOM extraction (lens/info/json)."""
import json, re, sys, collections, statistics, pathlib

J = pathlib.Path("/tmp/claude-0/s/394161030896/scratchpad/lens/info/json")
PAGES = ["overview", "illumination", "terrain", "compare", "data"]
VPS = ["desktop", "phone"]
D = {(p, v): json.load(open(J / f"{p}-{v}.json")) for p in PAGES for v in VPS}

ACR = {"SPICE": 1, "LOLA": 2, "NASA": 2, "NAIF": 1, "PGDA": 4, "DEM": 3, "UTC": 3, "CALC": 1, "MODEL": 2, "DERIVED": 2,
       "ASSUMED": 3, "PDS": 3, "SVS": 3, "LRO": 3, "GDR": 3, "SHA": 3, "JPL": 3, "CGI": 3, "PCK": 3, "FK": 2, "OBS": 3,
       "PLACEHOLDER": 4, "RMS": 3, "ETAG": 2, "HTTP": 4, "API": 3, "III": 3}


def syl(word: str) -> int:
    raw = re.sub(r"[^A-Za-z]", "", word)
    if not raw:
        return 0
    if raw.isupper() and len(raw) >= 2:
        return ACR.get(raw, len(raw))
    w = raw.lower()
    if len(w) <= 3:
        return 1
    w = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", w)
    w = re.sub(r"^y", "", w)
    return max(1, len(re.findall(r"[aeiouy]{1,2}", w)))


def words(text):
    return re.findall(r"[A-Za-z][A-Za-z'\-]*", text)


def sentences(text):
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9“\"(])", text.strip())
    # protect common abbreviations
    out, buf = [], ""
    for p in parts:
        buf = (buf + " " + p).strip() if buf else p
        if re.search(r"(e\.g\.|i\.e\.|et al\.|vs\.|approx\.)$", buf):
            continue
        out.append(buf)
        buf = ""
    if buf:
        out.append(buf)
    return [s for s in out if words(s)]


def fk(text):
    ss = sentences(text)
    ws = words(text)
    if not ss or not ws:
        return None
    sy = sum(syl(w) for w in ws)
    wps = len(ws) / len(ss)
    spw = sy / len(ws)
    grade = 0.39 * wps + 11.8 * spw - 15.59
    ease = 206.835 - 1.015 * wps - 84.6 * spw
    complex_ = sum(1 for w in ws if syl(w) >= 3) / len(ws)
    return dict(sentences=len(ss), words=len(ws), words_per_sentence=round(wps, 1), syll_per_word=round(spw, 2),
                fk_grade=round(grade, 1), flesch_ease=round(ease, 1), complex_share=round(100 * complex_, 1),
                longest_sentence_words=max(len(words(s)) for s in ss))


SITE_ROW = re.compile(r"^(Artemis III region \(2022\)|\d{2}\.\d{3}°S)")


def prose_lines(p, v="desktop"):
    d = D[(p, v)]
    out = []
    for line in d["innerText"].split("\n"):
        line = line.strip()
        if "\t" in line:
            continue
        if SITE_ROW.match(line):
            continue
        if len(words(line)) >= 8:
            out.append(line)
    return out


report = {}
# ---- reading level
allprose = []
for p in PAGES:
    ls = prose_lines(p)
    txt = "\n".join(l if re.search(r"[.!?:…)]$", l) else l + "." for l in ls)
    r = fk(txt)
    report[f"prose_{p}"] = dict(lines=len(ls), **(r or {}))
    allprose += ls
ui = [l for p in ["overview", "illumination", "terrain", "compare"] for l in prose_lines(p)]
txt_ui = "\n".join(l if re.search(r"[.!?:…)]$", l) else l + "." for l in ui)
report["prose_ui_4pages"] = dict(lines=len(ui), **fk(txt_ui))
# per-line grade distribution (unit = line, because most lines are one sentence)
grades = []
for l in ui:
    r = fk(l if re.search(r"[.!?:…)]$", l) else l + ".")
    if r:
        grades.append((r["fk_grade"], r["words"], l))
report["ui_line_grade_median"] = statistics.median(g for g, _, _ in grades)
report["ui_lines_grade_ge_12_share"] = round(100 * sum(1 for g, _, _ in grades if g >= 12) / len(grades), 1)
report["ui_lines_grade_ge_16_share"] = round(100 * sum(1 for g, _, _ in grades if g >= 16) / len(grades), 1)
report["worst_lines"] = [dict(grade=g, words=w, text=l[:170]) for g, w, l in sorted(grades, reverse=True)[:8]]

# ---- evidence drawer text from API json (statements, methods, limitations)
ev_text = []
DATA = pathlib.Path("/tmp/claude-0/s/394161030896/scratchpad/data")


def walk(o, acc):
    if isinstance(o, dict):
        if "statement" in o and ("kind" in o or "sources" in o):
            acc.append(o)
        for v in o.values():
            walk(v, acc)
    elif isinstance(o, list):
        for v in o:
            walk(v, acc)


evs = []
for f in ["timeline-connecting-ridge-year.json", "sun-year.json", "sites.json", "terrain-connecting-ridge.json", "compare-demo-trio.json"]:
    try:
        walk(json.load(open(DATA / f)), evs)
    except Exception as e:
        print("skip", f, e, file=sys.stderr)
uniq = {}
for e in evs:
    key = (e.get("kind"), e.get("statement"))
    uniq[key] = e
ev_stmts, ev_methods, ev_limits = [], [], []
for (k, s), e in uniq.items():
    ev_stmts.append(s)
    if e.get("method"):
        ev_methods.append(e["method"])
    for l in e.get("limitations", []) or []:
        ev_limits.append(l)
ev_all = "\n".join(x if re.search(r"[.!?]$", x.strip()) else x + "." for x in set(ev_stmts + ev_methods + ev_limits))
report["evidence_text"] = dict(unique_evidence_objects=len(uniq), unique_strings=len(set(ev_stmts + ev_methods + ev_limits)), **fk(ev_all))
report["evidence_kinds_in_api"] = collections.Counter(k for (k, s) in uniq)

# ---- number formats, desktop+phone union (unique strings)
numfmt = collections.OrderedDict()
PATTERNS = {
    "pct_space_before_sign  '73.5 %'": r"\d(?:\.\d+)? %",
    "pct_no_space '73.5%'": r"\d(?:\.\d+)?%",
    "deg_no_space '1.42°'": r"\d°(?![SENW])",
    "deg_with_space '5.45 °'": r"\d °",
    "coord_hemisphere '89.463°S'": r"\d+\.\d+°[SNEW]",
    "coord_signed_lat  '−89.46° / 222.51°E'": r"−\d+\.\d+° / \d+\.\d+°E",
    "dur_days '19.7 d'": r"\d(?:\.\d+)? d\b",
    "dur_hours '27.0 h'": r"\d(?:\.\d+)? h\b",
    "word_days '90 days'": r"\b\d+ days\b",
    "rate '1 h/s' '1 d/s'": r"\d [hd]/s",
    "lower_bound '≥ 154.5 d'": r"≥ ",
    "upper_bound '≤ '": r"≤ ",
    "plus_minus '±'": r"±",
    "arrow '→'": r"→",
    "ellipsis_range '…'": r"…",
    "iso_datetime '2027-01-01 00:00'": r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}",
    "iso_date '2027-01-01'": r"\d{4}-\d{2}-\d{2}(?! \d)",
    "UTC_word": r"UTC",
    "month_tick 'Jan'": r"\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b",
    "score '71.3 / 100' (spaced)": r"\d(?:\.\d+)? / 100",
    "score '71.3/100' (tight)": r"\d(?:\.\d+)?/100",
    "metres '1942 m'": r"\d(?:\.\d+)? m\b",
    "km '200 km'": r"\d(?:[.,]\d+)? km\b",
    "thousands_sep_comma": r"\b\d{1,3},\d{3}\b",
    "bare_4plus_digits (no sep, excl. years/dates)": r"(?<![\d\-:.])\d{4,6}(?![\d\-:])",
    "minus_unicode '−'": r"−\d",
    "minus_hyphen '-5'": r"(?<![\w\-])-\d",
    "dim_cross '3° × 3°' '14×14'": r"\d ?× ?\d",
    "per_sec_unit 'm/pixel'": r"m/pixel",
}
per_page_counts = {}
alltext = {}
for p in PAGES:
    t = D[(p, "desktop")]["innerText"] + "\n" + D[(p, "phone")]["innerText"]
    # strip the site list for pattern counts so coordinates repeated 27x do not dominate
    alltext[p] = t
for name, pat in PATTERNS.items():
    row = {}
    for p in PAGES:
        t = D[(p, "desktop")]["innerText"]
        row[p] = len(re.findall(pat, t))
    per_page_counts[name] = row
report["number_formats"] = per_page_counts

# precision: decimals used per unit
dec = collections.defaultdict(collections.Counter)
for p in PAGES:
    t = D[(p, "desktop")]["innerText"]
    for m in re.finditer(r"(−?\d+(?:\.(\d+))?) ?(%|°|d\b|h\b|m\b|km\b)", t):
        unit = m.group(3)
        dec[unit][len(m.group(2)) if m.group(2) else 0] += 1
report["decimals_by_unit"] = {u: dict(c) for u, c in dec.items()}

# ---- chips and inspectable numbers
chips = {}
for p in PAGES:
    for v in VPS:
        d = D[(p, v)]
        ev_nodes = [n for n in d["nodes"] if "ev " in (n["cls"] + " ") or n["cls"].startswith("ev")]
        tags = collections.Counter(n["t"] for n in ev_nodes)
        inspect = [a for a in d["attrs"] if a["attr"] == "aria-label" and "Show source, method and limits" in a["val"]]
        chipbtn = [a for a in d["attrs"] if a["attr"] == "title" and "show source, method and limits" in a["val"]]
        chips[f"{p}:{v}"] = dict(chip_tags=dict(tags), chip_total=sum(tags.values()), inspectable_numbers=len(inspect),
                                 chip_buttons_with_title=len(chipbtn),
                                 chip_font_px=sorted({n["fs"] for n in ev_nodes}))
report["chips"] = chips

# ---- fold stats
fold = {}
for p in PAGES:
    for v in VPS:
        d = D[(p, v)]
        fn = [n for n in d["nodes"] if n["fold"]]
        wcount = sum(len(n["t"].split()) for n in fn)
        nums = sum(len(re.findall(r"\d+(?:\.\d+)?", n["t"])) for n in fn)
        fold[f"{p}:{v}"] = dict(text_nodes=len(fn), words=wcount, numerals=nums,
                                distinct_font_px=len({n["fs"] for n in fn}),
                                min_font_px=min((n["fs"] for n in fn), default=None),
                                font_px_hist=dict(sorted(collections.Counter(round(n["fs"]) for n in fn).items())),
                                buttons_links_inputs=sum(1 for c in d["controls"] if c["fold"] and c["tag"] in ("a", "button", "input", "select", "summary")),
                                canvases=sum(1 for c in d["canvases"] if c["y"] < d["vh"]))
report["fold"] = fold

# ---- smallest type on the site
small = {}
for p in PAGES:
    for v in VPS:
        d = D[(p, v)]
        c = collections.Counter()
        tot = 0
        for n in d["nodes"]:
            tot += 1
            c[int(n["fs"])] += 1
        small[f"{p}:{v}"] = dict(total_nodes=tot, hist=dict(sorted(c.items())),
                                 lt12=sum(v_ for k, v_ in c.items() if k < 12), lt13=sum(v_ for k, v_ in c.items() if k < 13))
report["font_hist"] = small

json.dump(report, open("/tmp/claude-0/s/394161030896/scratchpad/lens/info/analysis-text.json", "w"), indent=1, default=str)
print(json.dumps(report, indent=1, default=str)[:12000])
