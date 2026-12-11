# Maker Journals importer, step 3: fetch each published page fresh, parse it and download its photos at once
# (Google Sites image links expire within minutes). Output: $JOURNALS_WORK/out/*.json and img/*.jpg.
# For each published journal: fetch the page fresh, parse it, pick images, download them at once (their links expire).
import json, re, os, sys, subprocess, concurrent.futures, html
sys.path.insert(0, os.path.dirname(__file__))
import parse as P
SP = P.SP
# keys.json: one entry per published row of the index (made by index.py from index.json)
keys = json.load(open(SP + '/keys.json'))
# --cached: parse the pages fetched last time (raw/) and use the photos already downloaded, without going online;
# for re-running the importer after a change to parse.py
CACHED = '--cached' in sys.argv
ARGS = [a for a in sys.argv[1:] if a != '--cached']
os.makedirs(SP + '/img', exist_ok=True); os.makedirs(SP + '/out', exist_ok=True)
# candidates to download per part; convert.mjs keeps the best real photos among them (logos and flat graphics out)
CAPS = {'construction': 6, 'electronics': 3, 'integration': 6, 'challenges': 2}
CAPS_SHOWCASE = {'integration': 8}

def pick(idxs, n, cues=()):
    """Images the text points to ("as shown below") first, then evenly spaced ones."""
    first = [i for i in idxs if i in cues][:n]
    rest = [i for i in idxs if i not in first]
    m = n - len(first)
    if m <= 0: return first
    if len(rest) <= m: return sorted(first + rest)
    spread = [rest[0]] if m == 1 else [rest[round(i * (len(rest) - 1) / (m - 1))] for i in range(m)]
    return sorted(set(first + spread))

def run(key):
    meta = keys[key]
    url = 'https://sites.google.com' + meta['page']
    raw = f'{SP}/raw/{key}.html'
    if CACHED:
        if not os.path.exists(raw) or os.path.getsize(raw) < 20000: return key, 'no cached page'
    else:
        r = subprocess.run(['curl', '-s', '-L', '--max-time', '40', '-o', raw, '-w', '%{http_code}', url], capture_output=True, text=True)
        if r.stdout != '200': return key, 'page ' + r.stdout
    d = P.parse_html(key, open(raw, encoding='utf-8', errors='ignore').read())
    showcase = 'showcase' in key
    caps = CAPS_SHOWCASE if showcase else CAPS
    keep = {}
    for p in d['parts']:
        idx = [i for i, b in enumerate(p['blocks']) if b['t'] == 'img']
        cues = {i for i in idx if p['blocks'][i].get('cue')}
        for i in pick(idx, caps.get(p['key'], 0), cues): keep[(id(p), i)] = True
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
        if CACHED: return None
        rr = subprocess.run(['curl', '-s', '-L', '--max-time', '40', '-o', out, '-w', '%{http_code}', src + '=w1000'], capture_output=True, text=True)
        return name if rr.stdout == '200' and os.path.getsize(out) > 2000 else None
    if cover:
        dl[cover] = fetch(cover, 'cover')
    for p in d['parts']:
        nb = []
        for i, b in enumerate(p['blocks']):
            if b['t'] != 'img': nb.append(b); continue
            if (id(p), i) not in keep or b['src'] == cover:
                nb.append({'t': 'gap'}); continue  # a photo left out: its caption goes too (convert.mjs)
            n += 1
            name = dl.get(b['src']) if b['src'] in dl and b['src'] != cover else fetch(b['src'], f'{n:02d}')
            if name: nb.append({'t': 'img', 'file': name, **({'cue': True} if b.get('cue') else {})})
            else: nb.append({'t': 'gap'})
        p['blocks'] = nb
    d['cover'] = 'cover' if cover and dl.get(cover) else None
    d['meta'] = meta
    json.dump(d, open(f'{SP}/out/{key}.json', 'w'), ensure_ascii=False)
    return key, f"ok imgs={sum(1 for p in d['parts'] for b in p['blocks'] if b['t']=='img')} cover={bool(d['cover'])}"

only = ARGS or list(keys)
res = {}
with concurrent.futures.ThreadPoolExecutor(5) as ex:
    for k, st in ex.map(run, only): res[k] = st
bad = {k: v for k, v in res.items() if not v.startswith('ok')}
print('done', len(res), 'bad', len(bad), bad)
nocover = [k for k, v in res.items() if 'cover=False' in v]
print('no cover', len(nocover), nocover[:10])
