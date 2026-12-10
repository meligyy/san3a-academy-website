# Maker Journals importer, step 5: the cover is the first photo under "Project Shots" on the showcase page.
# Better covers: the first photo under "Project Shots" on each journal's showcase page (the finished build).
import json, os, sys, glob, subprocess, concurrent.futures
sys.path.insert(0, os.path.dirname(__file__))
import parse as P
SP = P.SP
REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'content', 'journals')
items = [json.load(open(f)) for f in sorted(glob.glob(REPO + '/*.json'))]
def run(j):
    if j['kind'] == 'showcase': return j['slug'], 'skip (showcase page)'
    url = j['site'].rstrip('/') + '/final-project-showcase'
    raw = f"{SP}/raw-sc/{j['slug']}.html"
    r = subprocess.run(['curl', '-s', '-L', '--max-time', '40', '-o', raw, '-w', '%{http_code}', url], capture_output=True, text=True)
    if r.stdout != '200' or os.path.getsize(raw) < 20000: return j['slug'], 'no showcase ' + r.stdout
    d = P.parse_html(j['slug'], open(raw, encoding='utf-8', errors='ignore').read())
    src = None
    for p in d['parts']:
        if p['key'] == 'integration':
            im = [b for b in p['blocks'] if b['t'] == 'img']
            if im: src = im[0]['src']; break
    if not src:
        for p in d['parts']:
            if p['key'] in ('files',): continue
            im = [b for b in p['blocks'] if b['t'] == 'img']
            if im: src = im[0]['src']; break
    if not src: return j['slug'], 'showcase without photos'
    out = f"{SP}/showcase/{j['slug']}.jpg"
    rr = subprocess.run(['curl', '-s', '-L', '--max-time', '40', '-o', out, '-w', '%{http_code}', src + '=w1400'], capture_output=True, text=True)
    return j['slug'], 'ok' if rr.stdout == '200' and os.path.getsize(out) > 4000 else 'img ' + rr.stdout
res = {}
with concurrent.futures.ThreadPoolExecutor(5) as ex:
    for k, st in ex.map(run, items): res[k] = st
import collections
print(collections.Counter(v.split(' ')[0] for v in res.values()))
print({k: v for k, v in res.items() if not v.startswith(('ok', 'skip'))})
