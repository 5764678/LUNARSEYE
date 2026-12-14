import json, glob, sys, os

D = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/scroll/data/'

def inter(a, b):
    w = min(a['r'], b['r']) - max(a['l'], b['l'])
    h = min(a['b'], b['b']) - max(a['t'], b['t'])
    return (w, h) if w > 0 and h > 0 else None

def union(parts):
    ps = [p for p in parts.values() if p]
    if not ps:
        return None
    return {'l': min(p['l'] for p in ps), 't': min(p['t'] for p in ps), 'r': max(p['r'] for p in ps), 'b': max(p['b'] for p in ps)}

def norm(b):
    return {'l': b['l'], 't': b['t'], 'r': b['r'], 'b': b['b']} if b else None

files = sorted(glob.glob(D + '*-dark.json'), key=lambda f: int(os.path.basename(f).split('x')[0])) + sorted(glob.glob(D + '*-light.json'))
for f in files:
    d = json.load(open(f))
    W, H, TH = d['W'], d['H'], d['THEME']
    rows = d['rows']
    issues = []
    chrome_line = ''
    stage_tops = [r['stageTop'] for r in rows]
    unsettled = [round(r['p'], 3) for r in rows if r['settled'] < 0]
    hb = rows[0]['headerBottom']
    peak = {}
    min_gap_hdr = 1e9
    min_gap_chrome = 1e9
    min_side = 1e9
    min_bottom = 1e9
    for r in rows:
        vis = [c for c in r['callouts'] if c['opacity'] > 0.02]
        for c in vis:
            u = union(c['parts'])
            if not u:
                continue
            # the y transform is already in the client rects
            i = c['i']
            if c['opacity'] > peak.get(i, (0,))[0]:
                peak[i] = (c['opacity'], r['p'], u, c)
            full = c['opacity'] > 0.95
            if full:
                min_gap_hdr = min(min_gap_hdr, u['t'] - hb)
                min_side = min(min_side, u['l'], r['vw'] - u['r'])
                min_bottom = min(min_bottom, r['vh'] - u['b'])
            if u['t'] < hb - 0.5 and c['opacity'] > 0.3:
                issues.append(f"p={r['p']:.3f} callout{i+1} text top {u['t']:.0f} under header bottom {hb:.0f} (op {c['opacity']:.2f})")
            if u['l'] < -0.5 or u['r'] > r['vw'] + 0.5:
                issues.append(f"p={r['p']:.3f} callout{i+1} x-clip l={u['l']:.0f} r={u['r']:.0f} vw={r['vw']}")
            if u['b'] > r['vh'] + 0.5 and c['opacity'] > 0.3:
                issues.append(f"p={r['p']:.3f} callout{i+1} bottom {u['b']:.0f} > vh {r['vh']}")
            # chrome overlap
            if r['chromeOp'] and r['chromeOp'] > 0.3 and r['ticks']:
                t = {'l': r['ticks']['l'], 't': r['ticks']['t'], 'r': r['ticks']['r'], 'b': r['ticks']['b']}
                x = inter(u, t)
                if x and c['opacity'] > 0.1:
                    issues.append(f"p={r['p']:.3f} callout{i+1} overlaps stage ticks by {x[0]:.0f}x{x[1]:.0f}px (op {c['opacity']:.2f})")
                if full:
                    min_gap_chrome = min(min_gap_chrome, u['t'] - t['b'])
            if r['skipOp'] and r['skipOp'] > 0.3 and r['skip']:
                s = norm({'l': r['skip']['l'], 't': r['skip']['t'], 'r': r['skip']['r'], 'b': r['skip']['b']})
                x = inter(u, s)
                if x and c['opacity'] > 0.1:
                    issues.append(f"p={r['p']:.3f} callout{i+1} overlaps skip link by {x[0]:.0f}x{x[1]:.0f}px (op {c['opacity']:.2f})")
                if full:
                    min_gap_chrome = min(min_gap_chrome, u['t'] - s['b']) if u['r'] > s['l'] else min_gap_chrome
            # in-callout part overlap
            names = [k for k, v in c['parts'].items() if v]
            for a in range(len(names)):
                for b in range(a + 1, len(names)):
                    pa, pb = c['parts'][names[a]], c['parts'][names[b]]
                    x = inter(norm(pa), norm(pb))
                    if x and x[1] > 6 and c['opacity'] > 0.5:
                        issues.append(f"p={r['p']:.3f} callout{i+1} {names[a]} overlaps {names[b]} by {x[1]:.1f}px")
        # callout vs callout
        for a in range(len(vis)):
            for b in range(a + 1, len(vis)):
                ua, ub = union(vis[a]['parts']), union(vis[b]['parts'])
                if ua and ub:
                    x = inter(ua, ub)
                    if x and min(vis[a]['opacity'], vis[b]['opacity']) > 0.05:
                        issues.append(f"p={r['p']:.3f} callout{vis[a]['i']+1} x callout{vis[b]['i']+1} overlap {x[0]:.0f}x{x[1]:.0f}px opacities {vis[a]['opacity']:.2f}/{vis[b]['opacity']:.2f}")
    r0 = rows[-1]
    if r0['ticks'] and r0['skip'] and r0['chromeOp'] and r0['chromeOp'] > 0.3:
        t = r0['ticks']; s_ = r0['skip']
        xo = min(t['r'], s_['r']) - max(t['l'], s_['l'])
        yo = min(t['b'], s_['b']) - max(t['t'], s_['t'])
        chrome_line = (f"    chrome: ticks x {t['l']:.0f}-{t['r']:.0f} y {t['t']:.0f}-{t['b']:.0f}; skip link x {s_['l']:.0f}-{s_['r']:.0f} y {s_['t']:.0f}-{s_['b']:.0f} -> ticks/skip horizontal overlap {xo:.0f}px (vertical overlap {yo:.0f}px)")
        if xo > 0 and yo > 0:
            issues.append(f"chrome: stage ticks overlap the Skip-to-telemetry hit area by {xo:.0f}x{yo:.0f}px")
    # dedupe by message type
    summary = {}
    for m in issues:
        k = m.split(' ', 1)[1].split(' by ')[0][:60]
        summary.setdefault(k, []).append(m)
    print(f"=== {W}x{H} {TH}: samples={len(rows)} stageTop min/max={min(stage_tops)}/{max(stage_tops)} unsettled={unsettled} docW={rows[0]['docW']} headerBottom={hb:.0f}")
    print(chrome_line)
    print(f"    track={d['geo']['trackH']} stage={d['geo']['stageH']} span={d['geo']['span']}")
    for i in sorted(peak):
        op, p, u, c = peak[i]
        parts = c['parts']
        print(f"    callout{i+1} peak op={op:.2f} @p={p:.3f} text box top={u['t']:.0f} bottom={u['b']:.0f} left={u['l']:.0f} right={u['r']:.0f} (h={u['b']-u['t']:.0f}) title lines={parts['title']['lines'] if parts.get('title') else None} body={'yes' if parts.get('body') else 'hidden'} boxH={c['box']['h']:.0f}")
    print(f"    full-opacity minima: gap to header={min_gap_hdr:.0f}px, gap to stage chrome={min_gap_chrome if min_gap_chrome<1e8 else None}, side margin={min_side:.0f}px, bottom margin={min_bottom:.0f}px")
    print(f"    issues: {len(issues)} ({len(summary)} kinds)")
    for k, v in summary.items():
        print(f"      [{len(v)}x] {v[0]}  ...  {v[-1] if len(v)>1 else ''}")
    errs = [e for e in d['errors'] if 'ERR_FAILED' not in e]
    if errs:
        print('    console:', errs[:5])
