import json, collections, re
J = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/json"
pages = ["overview","illumination","terrain","compare","data"]
devs = ["d1440","m390"]
D = {(p,d): json.load(open(f"{J}/census-{p}-{d}.json")) for p in pages for d in devs}

print("=== SMALL TEXT < 12px (all pages/devices), grouped by (size,wt,fam,ls) ===")
g = collections.defaultdict(list)
for (p,d),j in D.items():
    for s in j["small"]:
        if s["size"] < 12: g[(s["size"], s["weight"], s["fam"], s["ls"])].append((p,d,s))
for k,v in sorted(g.items()):
    cr = [x[2]["contrast"] for x in v]
    print(k, "count", len(v), "contrast min/med/max", min(cr), sorted(cr)[len(cr)//2], max(cr))
    seen=set()
    for p,d,s in v:
        key=(s["txt"],s["sel"])
        if key in seen: continue
        seen.add(key)
        if len(seen) <= 14: print("    ", p, d, repr(s["txt"][:38]), s["sel"][:60], "cr", s["contrast"], "under", s["under"])
# ex-sample unique text strings at 11px, desktop
print("\n=== unique 11px strings on desktop ===")
u = collections.OrderedDict()
for p in pages:
    for s in D[(p,"d1440")]["small"]:
        if s["size"] < 12: u.setdefault((s["txt"], s["weight"], s["fam"]), []).append(p)
for (t,w,f),ps in list(u.items())[:70]: print("  ", f, w, repr(t), sorted(set(ps)))
print("total unique:", len(u))

print("\n=== 12px 400/500 muted text contrast distribution (desktop) ===")
vals = collections.Counter()
for p in pages:
    for s in D[(p,"d1440")]["small"]:
        if s["size"] == 12: vals[round(s["contrast"],1)] += 1
print(sorted(vals.items()))

print("\n=== text over imagery (canvas/gradient) ===")
for (p,d),j in D.items():
    for s in j["overImagery"][:12]:
        print(p,d,s["size"],s["contrast"],s["under"],s["bgflag"],repr(s["txt"][:40]),s["sel"][:50])

print("\n=== low contrast < 4.5 at < 18px ===")
for (p,d),j in D.items():
    if d!="d1440": continue
    for s in j["lowContrast"][:15]: print(p,d,s)

print("\n=== headings ===")
for p in pages:
    for h in D[(p,"d1440")]["headings"][:12]: print(p, h)
