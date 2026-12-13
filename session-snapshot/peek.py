import json, sys, glob, os, time
base='/root/.claude/projects/-home-user-LUNARSEYE/186040e9-073c-55d2-af93-35ca6ef6ed50/subagents/workflows/'
for wf in sys.argv[1:]:
    for meta in sorted(glob.glob(base+wf+'/agent-*.meta.json')):
        m=json.load(open(meta)); jl=meta.replace('.meta.json','.jsonl')
        n_tools=0; last=''; last_tool=''
        try:
            for line in open(jl):
                try: d=json.loads(line)
                except: continue
                msg=d.get('message') or {}
                c=msg.get('content')
                if d.get('type')=='assistant' and isinstance(c,list):
                    for part in c:
                        if part.get('type')=='tool_use':
                            n_tools+=1
                            inp=part.get('input',{})
                            last_tool=part.get('name','')+': '+(inp.get('command') or inp.get('file_path') or inp.get('pattern') or '')[:140].replace('\n',' ')
                        elif part.get('type')=='text' and part.get('text','').strip():
                            last=part['text'].strip().replace('\n',' ')[:260]
        except Exception as e:
            last='ERR '+str(e)
        age=int(time.time()-os.path.getmtime(jl))
        print(f"[{wf[-7:]}] {m.get('description','?'):28} tools={n_tools:3} idle={age}s\n    last text: {last}\n    last tool: {last_tool}")
