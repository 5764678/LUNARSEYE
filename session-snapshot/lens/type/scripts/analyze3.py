import json, collections, re
J = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/json"
pages = ["overview","illumination","terrain","compare","data"]
devs = ["d1440","m390"]
D = {(p,d): json.load(open(f"{J}/census-{p}-{d}.json")) for p in pages for d in devs}

print("=== PARAGRAPH MEASURE (blocks >= 38 chars, with spaces). sorted by maxCPL; desktop ===")
for p in pages:
    ps = D[(p,"d1440")]["paragraphs"]
    print(f"-- {p}: {len(ps)} text blocks")
    for q in ps[:9]:
        print(f"   maxCPL {q['maxCPL']:>3} avg {q['avgCPL']:>5} lines {q['lines']:>2} w {q['widthPx']:>5} px {q['size']}px lh {q['lh']} mb {q['mb']:>6} wrap {q['textWrap']} | {q['sel'][:44]} | {q['txt'][:46]!r}")
print("\n=== MOBILE ===")
for p in pages:
    ps = D[(p,"m390")]["paragraphs"]
    print(f"-- {p}: {len(ps)} text blocks")
    for q in ps[:5]:
        print(f"   maxCPL {q['maxCPL']:>3} avg {q['avgCPL']:>5} lines {q['lines']:>2} w {q['widthPx']:>5} px {q['size']}px lh {q['lh']} | {q['sel'][:44]} | {q['txt'][:40]!r}")

# summary stats of CPL, for blocks with >= 2 lines
for d in devs:
    cpl=[]
    for p in pages:
        for q in D[(p,d)]["paragraphs"]:
            if q["lines"]>=2: cpl.append((q["maxCPL"], q["sel"], p, q["txt"][:40], q["avgCPL"], q["widthPx"], q["size"]))
    cpl.sort()
    import statistics
    mx=[c[0] for c in cpl]
    print(f"\n{d}: multi-line blocks {len(cpl)}; maxCPL min {min(mx)} median {statistics.median(mx)} max {max(mx)}; >75: {sum(1 for x in mx if x>75)}; >90: {sum(1 for x in mx if x>90)}; <45: {sum(1 for x in mx if x<45)}")
    for c in cpl[-8:]: print("    long:", c)
    for c in cpl[:5]: print("    short:", c)

print("\n=== NUMBER + UNIT whitespace kinds ===")
for d in devs:
    cnt = collections.Counter(); br = collections.Counter(); bk = collections.Counter(); ex = {}
    for p in pages:
        for n in D[(p,d)]["numUnits"]:
            cnt[(n["unit"], n["kind"])] += 1
            if n["kind"]=="space" and not n["protectedByNowrap"]: bk[(p, n["unit"])]+=1; ex.setdefault((p,n["unit"]), (n["tok"], n["sel"]))
            if n["broke"]: br[(p,n["unit"])]+=1
    print(d, "unit/kind counts:", sorted(cnt.items(), key=lambda kv:-kv[1])[:20])
    print("   breakable (space, not nowrap-protected):", dict(bk))
    print("   examples:", ex)
    print("   ACTUAL line breaks inside a number+unit token:", dict(br))
    for p in pages:
        for n in D[(p,d)]["numUnits"]:
            if n["broke"]: print("      BROKE:", p, n["tok"], n["sel"][:60])

print("\n=== TRUNCATION / overflow-clipped text ===")
for (p,d),j in D.items():
    for t in j["trunc"][:8]: print(p,d,t)

print("\n=== FORM CONTROLS (font-size) ===")
for (p,d),j in D.items():
    for c in j["controls"]:
        if c["vis"]: print(p,d,c)
