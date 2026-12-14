import json, glob, os, sys, time, subprocess
ids = """PIA23646 PIA23647 PIA26276 PIA25433 PIA13005 PIA13932 PIA03653 PIA15427 PIA15817 PIA14106 PIA09962 iss072e159172 iss071e564695 iss072e147691 PIA12071 GSFC_20171208_Archive_e002183 GSFC_20171208_Archive_e002168 carina_nebula PIA09108 GSFC_20171208_Archive_e000842 PIA13014 PIA15413""".split()
found = {}
for f in glob.glob('search/*.json'):
    d = json.load(open(f))
    for it in d['collection']['items']:
        nid = it['data'][0]['nasa_id']
        if nid in ids and nid not in found:
            thumb = next((l['href'] for l in it.get('links', []) if l.get('rel') == 'preview'), None)
            found[nid] = {'thumb': thumb, 'title': it['data'][0]['title'], 'credit': it['data'][0].get('secondary_creator'), 'center': it['data'][0].get('center'), 'date': it['data'][0]['date_created'][:10]}
json.dump(found, open('candidates.json', 'w'), indent=1)
print(len(found), 'found; missing:', [i for i in ids if i not in found])
for nid, v in found.items():
    out = f'thumbs/{nid}.jpg'
    if not os.path.exists(out) and v['thumb']:
        subprocess.run(['curl', '-sS', '--max-time', '40', '-o', out, v['thumb']], check=False)
        time.sleep(0.4)
    print(nid, os.path.getsize(out) if os.path.exists(out) else 'NA')
