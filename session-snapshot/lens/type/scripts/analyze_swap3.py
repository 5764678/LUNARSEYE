import json, sys, collections, glob, os
J = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/json"
rows = []
for f in sorted(glob.glob(J + "/swap3-*-*.json")):
    j = json.load(open(f))
    b, a = j["before"]["items"], j["after"]["items"]
    n = min(len(b), len(a))
    # match by order + text prefix
    moved = resized = rewrapped = 0; dx_max = dy_max = dw_max = 0; ok = 0
    wr = []; lines_changed = []
    totw_b = totw_a = 0
    for i in range(n):
        x, y = b[i], a[i]
        if x["txt"] != y["txt"]: continue
        ok += 1
        dw = y["w"] - x["w"]; dh = y["h"] - x["h"]; dx = y["x"] - x["x"]; dy = y["y"] - x["y"]
        if abs(dx) > 1 or abs(dy) > 1: moved += 1
        if abs(dw) > 1 or abs(dh) > 1: resized += 1
        if x["lines"] != y["lines"]: rewrapped += 1; lines_changed.append((x["txt"][:36], x["lines"], y["lines"], x["fam"]))
        dx_max = max(dx_max, abs(dx)); dy_max = max(dy_max, abs(dy)); dw_max = max(dw_max, abs(dw))
        if x["w"] > 0 and y["w"] > 0 and x["lines"] == 1 and y["lines"] == 1:
            wr.append((y["w"] / x["w"], x["fam"], x["txt"][:30], x["size"], x["w"], y["w"]))
        totw_b += x["w"]; totw_a += y["w"]
    sans = [r for r in wr if r[1].startswith("plexSans")]; mono = [r for r in wr if r[1].startswith("plexMono")]
    def stat(rs):
        if not rs: return "n/a"
        v = sorted(r[0] for r in rs)
        return f"n={len(v)} median x{v[len(v)//2]:.3f} min x{v[0]:.3f} max x{v[-1]:.3f}"
    print(f"{j['page']:13s} {j['dev']}: matched {ok}/{n}  moved>1px {moved}  resized>1px {resized}  re-wrapped(line count changed) {rewrapped}  max|dx| {dx_max:.0f} max|dy| {dy_max:.0f} max|dw| {dw_max:.0f}  swapCLS {j['swapCLS']:.4f}  allCLS {j['allShiftsTotal']:.4f}")
    print(f"     single-line width ratio plex/fallback  SANS {stat(sans)}")
    print(f"     single-line width ratio plex/fallback  MONO {stat(mono)}")
    for lc in lines_changed[:6]: print("       rewrap:", lc)
    # worst widths
    for r in sorted(wr, key=lambda r: -abs(r[0]-1))[:4]: print(f"       worst: x{r[0]:.3f} {r[1]} {r[3]}px {r[2]!r} {r[4]} -> {r[5]}")
