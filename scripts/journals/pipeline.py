# Maker Journals importer, step 3: fetch each published page fresh, parse it and download its photos at once
# (Google Sites image links expire within minutes). Output: $JOURNALS_WORK/out/*.json and img/*.jpg.
# For each published journal: fetch the page fresh, parse it, pick images, download them at once (their links expire).
import json, re, os, sys, subprocess, concurrent.futures, html
sys.path.insert(0, os.path.dirname(__file__))
import parse as P
SP = P.SP
# keys.json: one entry per published row of the index (made by index.py from index.json)
keys = json.load(open(SP + '/keys.json'))
os.makedirs(SP + '/img', exist_ok=True); os.makedirs(SP + '/out', exist_ok=True)
CAPS = {'construction': 3, 'electronics': 2, 'programming': 1, 'integration': 3, 'challenges': 1}
CAPS_SHOWCASE = {'integration': 6, 'ideation': 1}

def pick(idxs, n):
    if len(idxs) <= n: return idxs
    if n == 1: return [idxs[0]]
    return [idxs[round(i * (len(idxs) - 1) / (n - 1))] for i in range(n)]

def run(key):
    meta = keys[key]
    url = 'https://sites.google.com' + meta['page']
    raw = f'{SP}/raw/{key}.html'
    r = subprocess.run(['curl', '-s', '-L', '--max-time', '40', '-o', raw, '-w', '%{http_code}', url], capture_output=True, text=True)
    if r.stdout != '200': return key, 'page ' + r.stdout
    d = P.parse_html(key, open(raw, encoding='utf-8', errors='ignore').read())
    showcase = 'showcase' in key
    caps = CAPS_SHOWCASE if showcase else CAPS
    keep = {}
    for p in d['parts']:
        idx = [i for i, b in enumerate(p['blocks']) if b['t'] == 'img']
        for i in pick(idx, caps.get(p['key'], 0)): keep[(id(p), i)] = True
    # cover: first image of integration, else last kept construction image, else first image anywhere
    cover = None
    for p in d['parts']:
        if p['key'] == 'integration':
            im = [b for b in p['blocks'] if b['t'] == 'img']
            if im: cover = im[0]['src']; break
    if not cover:
        for p in reversed(d['parts']):
            im = [b for b in p['blocks'] if b['t'] == 'img']
            if im and p['key'] != 'ideation': cover = im[-1]['src']; break
    if not cover:
        im = [b for p in d['parts'] for b in p['blocks'] if b['t'] == 'img']
        if im: cover = im[0]['src']
    n = 0; dl = {}
    def fetch(src, name):
        out = f'{SP}/img/{key}--{name}.jpg'
        if os.path.exists(out) and os.path.getsize(out) > 2000: return name
        rr = subprocess.run(['curl', '-s', '-L', '--max-time', '40', '-o', out, '-w', '%{http_code}', src + '=w1200'], capture_output=True, text=True)
        return name if rr.stdout == '200' and os.path.getsize(out) > 2000 else None
    if cover:
        dl[cover] = fetch(cover, 'cover')
    for p in d['parts']:
        nb = []
        for i, b in enumerate(p['blocks']):
            if b['t'] != 'img': nb.append(b); continue
            if (id(p), i) not in keep or b['src'] == cover: continue
            n += 1
            name = dl.get(b['src']) if b['src'] in dl and b['src'] != cover else fetch(b['src'], f'{n:02d}')
            if name: nb.append({'t': 'img', 'file': name})
        p['blocks'] = nb
    d['cover'] = 'cover' if cover and dl.get(cover) else None
    d['meta'] = meta
    json.dump(d, open(f'{SP}/out/{key}.json', 'w'), ensure_ascii=False)
    return key, f"ok imgs={sum(1 for p in d['parts'] for b in p['blocks'] if b['t']=='img')} cover={bool(d['cover'])}"

only = sys.argv[1:] or list(keys)
res = {}
with concurrent.futures.ThreadPoolExecutor(5) as ex:
    for k, st in ex.map(run, only): res[k] = st
bad = {k: v for k, v in res.items() if not v.startswith('ok')}
print('done', len(res), 'bad', len(bad), bad)
nocover = [k for k, v in res.items() if 'cover=False' in v]
print('no cover', len(nocover), nocover[:10])
