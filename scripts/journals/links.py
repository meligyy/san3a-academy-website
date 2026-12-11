# Maker Journals importer, step 3b: check the links and videos the journals point to, without signing in.
# Google Drive / Docs / Sites links that need sign-in, are deleted or malformed lose their link (the text stays),
# and YouTube videos that are private or removed are left out (convert.mjs reads links.json).
import json, os, re, glob, subprocess, concurrent.futures
SP = os.path.abspath(os.environ.get('JOURNALS_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.journals-work')))
cache_f = SP + '/links.json'
cache = json.load(open(cache_f)) if os.path.exists(cache_f) else {}

hrefs, vids = set(), set()
for f in glob.glob(SP + '/out/*.json'):
    d = json.load(open(f))
    for p in d['parts']:
        for b in p['blocks']:
            for h in re.findall(r'href="([^"]+)"', b.get('html', '')): hrefs.add(h.replace('&amp;', '&'))
            if b.get('href'): hrefs.add(b['href'])
            if b.get('t') == 'video' and b.get('yt'): vids.add('yt:' + b['yt'])
    for v in d.get('videos', []):
        if not v.startswith('d:'): vids.add('yt:' + v)

GOOGLE = re.compile(r'^https?://(drive|docs|sites)\.google\.com/')
def check(u):
    if u in cache: return u, cache[u]
    if u.startswith('yt:'):
        r = subprocess.run(['curl', '-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '25',
                            f'https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={u[3:]}&format=json'], capture_output=True, text=True)
        return u, 'ok' if r.stdout == '200' else 'bad ' + r.stdout
    if not re.match(r'^https?://[^/\s]+\.[a-z]{2,}(/|$)', u, re.I) or u.count('https://') + u.count('http://') > 1:
        return u, 'bad malformed'
    if not GOOGLE.match(u): return u, 'ok'  # other sites are left as the maker linked them
    r = subprocess.run(['curl', '-s', '-o', '/dev/null', '-w', '%{http_code} %{redirect_url}', '--max-time', '25', u], capture_output=True, text=True)
    code, _, loc = r.stdout.partition(' ')
    if code == '200': return u, 'ok'
    if code in ('301', '302', '303', '307') and 'accounts.google.com' not in loc and 'ServiceLogin' not in loc:
        r2 = subprocess.run(['curl', '-s', '-L', '-o', '/dev/null', '-w', '%{http_code} %{url_effective}', '--max-time', '25', u], capture_output=True, text=True)
        c2, _, eff = r2.stdout.partition(' ')
        return u, 'ok' if c2 == '200' and 'accounts.google.com' not in eff else 'bad ' + c2
    return u, 'bad ' + code

todo = sorted(hrefs | vids)
with concurrent.futures.ThreadPoolExecutor(8) as ex:
    for u, st in ex.map(check, todo): cache[u] = st
json.dump(cache, open(cache_f, 'w'), indent=1)
bad = [u for u in todo if cache[u] != 'ok']
print(len(todo), 'checked;', len(bad), 'not reachable without sign-in, removed or malformed')
print('videos unavailable:', sum(1 for u in bad if u.startswith('yt:')))
