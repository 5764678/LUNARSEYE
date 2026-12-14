import json, sys, collections
pages=['overview','illumination','terrain','compare','data']
devs=['d1440','m390']
out=[]
for dev in devs:
    for p in pages:
        a=json.load(open(f'json/census-{p}-{dev}.json'))
        b=json.load(open(f'json/census-{p}-{dev}-root200.json'))
        vw=b['vw']
        # match nodes by (txt, sel) occurrence order
        def key(n,cnt):
            k=(n['txt'],n['sel']); cnt[k]+=1; return (k,cnt[k])
        ca=collections.Counter(); cb=collections.Counter()
        ma={key(n,ca):n for n in a['nodesLite']}
        mb={key(n,cb):n for n in b['nodesLite']}
        ratios=collections.Counter(); nonDouble=[]
        for k,n in ma.items():
            m=mb.get(k)
            if not m: continue
            r=round(m['size']/n['size'],2)
            ratios[r]+=1
            if abs(r-2)>0.06:
                nonDouble.append((n['size'],m['size'],n['txt'][:40],n['sel']))
        # overflow culprits: nodes whose right edge > vw at 200%
        over=[(round(n['x']+n['w'],1),n['txt'][:50],n['sel'],n['size']) for n in b['nodesLite'] if n['x']+n['w']>vw+0.5]
        over.sort(reverse=True)
        # min font size at 200 and sizes
        szs=sorted(set(n['size'] for n in b['nodesLite']))
        out.append((p,dev,a['docScrollW'],a['docClientW'],b['docScrollW'],b['docClientW'],a['docScrollH'],b['docScrollH'],dict(ratios),len(nonDouble),over[:6],len(over),szs))
        print(f"== {p} {dev}: 100% scrollW {a['docScrollW']}/{a['docClientW']} H {a['docScrollH']}  |  200% scrollW {b['docScrollW']}/{b['docClientW']} H {b['docScrollH']}")
        print('   size ratios (200%/100%):', dict(ratios), ' non-doubling nodes:', len(nonDouble))
        for t in nonDouble[:8]: print('     nondouble', t)
        print('   nodes overflowing viewport right edge at 200%:', len(over))
        for o in over[:8]: print('     ', o)
