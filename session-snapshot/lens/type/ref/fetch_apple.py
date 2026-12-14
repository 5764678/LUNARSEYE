import re, subprocess, sys, time, json, os
OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/type/ref"
def get(url, to):
    r = subprocess.run(["curl", "-sS", "-m", "40", "-L", "-o", to, "-w", "%{http_code}", url], capture_output=True, text=True)
    return r.stdout.strip()
pages = ["https://www.apple.com/", "https://www.apple.com/mac/", "https://www.apple.com/ipad/", "https://www.apple.com/apple-vision-pro/"]
found = {}
for i, u in enumerate(pages):
    html = f"{OUT}/p{i}.html"
    code = get(u, html); time.sleep(1.2)
    if code != "200": print(u, code); continue
    h = open(html, encoding="utf-8", errors="replace").read()
    links = [l for l in re.findall(r'href="([^"]+\.css[^"]*)"', h) if "global" not in l and "footer" not in l and "modal" not in l]
    print(u, "css links:", links[:4])
    for j, l in enumerate(links[:3]):
        url = l if l.startswith("http") else "https://www.apple.com" + l
        to = f"{OUT}/p{i}_{j}.css"
        c = get(url, to); time.sleep(1.2)
        if c != "200": continue
        css = open(to, encoding="utf-8", errors="replace").read()
        for sel, body in re.findall(r"([^{}]*typography-[^{}]*)\{([^{}]*)\}", css):
            fs = re.search(r"font-size:\s*([\d.]+)px", body)
            if fs and float(fs.group(1)) >= 56:
                lh = re.search(r"line-height:\s*([^;]+)", body); ls = re.search(r"letter-spacing:\s*([^;]+)", body); fw = re.search(r"font-weight:\s*([^;]+)", body); ff = re.search(r"font-family:\s*([^;,]+)", body)
                key = (fs.group(1), lh and lh.group(1)[:7], ls and ls.group(1), fw and fw.group(1))
                found.setdefault(key, set()).add(sel.strip()[:60] + " @ " + u.replace("https://www.apple.com", "") )
for k in sorted(found, key=lambda k: -float(k[0])):
    print(k, "|", sorted(found[k])[0])
