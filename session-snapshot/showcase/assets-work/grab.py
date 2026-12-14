import sys, re, html, subprocess, time, hashlib, os
W = '/tmp/claude-0/s/394161030896/scratchpad/showcase/assets-work/pages/'
def fetch(url):
    h = hashlib.md5(url.encode()).hexdigest()[:10]
    p = W + h + '.html'
    r = subprocess.run(['curl', '-sSL', '--max-time', '45', '-A', 'Mozilla/5.0 (compatible; showcase-fact-check)', '-o', p, '-w', '%{http_code} %{url_effective}', url], capture_output=True, text=True)
    code = r.stdout.strip()
    try:
        raw = open(p, encoding='utf-8', errors='replace').read()
    except Exception:
        raw = ''
    t = re.sub(r'(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>', ' ', raw)
    t = re.sub(r'(?s)<[^>]+>', ' ', t); t = html.unescape(t); t = re.sub(r'\s+', ' ', t)
    open(W + h + '.txt', 'w').write(t)
    return code, t
def show(url, pats, ctx=170, maxm=3):
    code, t = fetch(url)
    print(f'##### {url}\n##### {code}  textlen={len(t)}')
    for pat in pats:
        ms = list(re.finditer(pat, t, re.I))
        print(f'  [{pat}] {len(ms)} matches')
        for m in ms[:maxm]:
            s = max(0, m.start() - ctx); e = min(len(t), m.end() + ctx)
            print('    ...' + t[s:e] + '...')
    time.sleep(1.0)
if __name__ == '__main__':
    url = sys.argv[1]; pats = sys.argv[2:]
    show(url, pats)
