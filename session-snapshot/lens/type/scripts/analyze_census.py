import json, glob, collections, os, re
J = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/json"
pages = ["overview","illumination","terrain","compare","data"]
devs = ["d1440","m390"]
D = {}
for p in pages:
    for d in devs:
        D[(p,d)] = json.load(open(f"{J}/census-{p}-{d}.json"))

# 1. aggregate census across everything
agg = collections.OrderedDict()
for (p,d),j in D.items():
    for r in j["censusRows"]:
        k = (r["fam"], r["size"], r["weight"], r["style"], r["lh"], r["ls_em"], r["tt"], r["fvn"])
        a = agg.setdefault(k, {"nodes":0,"chars":0,"pages":set(),"sample":r["sample"],"sel":r["sel"],"best":0})
        a["nodes"] += r["nodes"]; a["chars"] += r["chars"]; a["pages"].add(f"{p}/{d}")
        if r["chars"]>a["best"]: a["best"]=r["chars"]; a["sample"]=r["sample"]; a["sel"]=r["sel"]
rows = sorted(agg.items(), key=lambda kv: -kv[1]["chars"])
print("DISTINCT (family,size,weight,style,lh,ls_em,tt,fvn) combos across 10 page-views:", len(rows))
print("fam | size | wt | lh | ls_em | tt | fvn | nodes | chars | sample | sel")
for k,a in rows[:70]:
    print(" | ".join(str(x) for x in k), "|", a["nodes"], a["chars"], "|", a["sample"][:34], "|", a["sel"][:60])

# 2. size histogram (chars) desktop vs mobile
for d in devs:
    h = collections.Counter(); n = collections.Counter()
    for p in pages:
        for r in D[(p,d)]["censusRows"]:
            h[r["size"]] += r["chars"]; n[r["size"]] += r["nodes"]
    tot = sum(h.values())
    print("\nSIZE SHARE", d, "total chars", tot)
    for s in sorted(h): print(f"  {s:>5} px  chars {h[s]:>6}  {100*h[s]/tot:5.1f}%  nodes {n[s]}")

# per-page distinct sizes + distinct combos
print("\nPER PAGE distinct sizes / combos")
for (p,d),j in D.items():
    print(f"  {p:13s} {d}: sizes={j['distinctSizes']} combos={len(j['censusRows'])} textNodes={j['textNodes']}")

# families / weights
fw = collections.Counter()
for (p,d),j in D.items():
    for r in j["censusRows"]: fw[(r["fam"], r["weight"], r["style"])] += r["chars"]
print("\nFAMILY x WEIGHT x STYLE (chars across all):")
for k,v in sorted(fw.items(), key=lambda kv:-kv[1]): print("  ", k, v)
