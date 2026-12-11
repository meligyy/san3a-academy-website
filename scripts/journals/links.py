# Maker Journals importer, step 3b: check the links and videos the journals point to, without signing in.
# Google Drive / Docs / Sites links that need sign-in, are deleted or malformed lose their link (the text stays),
# YouTube videos that are private or removed are left out, and so are YouTube links in the text to videos that
# are gone (convert.mjs reads links.json). Embedded YouTube videos also get their channel name (yt-authors.json),
# so the page's "Watch the demo" button only opens a video from the maker's own channel.
# --recheck: check again every link that failed last time (a failure can be a passing rate limit).
import json, os, re, sys, glob, subprocess, concurrent.futures
SP = os.path.abspath(os.environ.get('JOURNALS_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.journals-work')))
cache_f = SP + '/links.json'
cache = json.load(open(cache_f)) if os.path.exists(cache_f) else {}
authors_f = SP + '/yt-authors.json'
authors = json.load(open(authors_f)) if os.path.exists(authors_f) else {}
titles_f = SP + '/yt-titles.json'  # video titles: "Watch the demo" prefers the maker's final demo
titles = json.load(open(titles_f)) if os.path.exists(titles_f) else {}
RECHECK = '--recheck' in sys.argv
yt_checked = set(cache.get('_yt_checked', []))

hrefs, vids = set(), set()
for f in glob.glob(SP + '/out/*.json'):
    d = json.load(open(f))
    for p in d['parts']:
        for b in p['blocks']:
            for h in re.findall(r'href="([^"]+)"', b.get('html', '')): hrefs.add(h.replace('&amp;', '&'))
            if b.get('href'): hrefs.add(b['href'])
            if b.get('t') == 'video' and b.get('yt'): vids.add('yt:' + b['yt'])
            if b.get('t') == 'video' and b.get('drive'): hrefs.add(f"https://drive.google.com/file/d/{b['drive']}/view")
    for v in d.get('videos', []):
        if not v.startswith('d:'): vids.add('yt:' + v)

GOOGLE = re.compile(r'^https?://(drive|docs|sites)\.google\.com/')
YT_LINK = re.compile(r'^https?://(www\.|m\.)?(youtube\.com/(watch\?(.*&)?v=|shorts/|live/|embed/)|youtu\.be/)([A-Za-z0-9_-]{11})', re.I)

def oembed(vid):
    r = subprocess.run(['curl', '-s', '-w', '\n%{http_code}', '--max-time', '25',
                        f'https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json'], capture_output=True, text=True)
    body, _, code = r.stdout.rpartition('\n')
    author = title = ''
    if code == '200':
        try: j = json.loads(body); author, title = j.get('author_name', ''), j.get('title', '')
        except Exception: pass
    return code, author, title

def check(u):
    if u.startswith('yt:'):
        if u in cache and ((u[3:] in authors and u[3:] in titles) or cache[u] != 'ok') and not (RECHECK and cache[u] != 'ok'): return u, cache[u]
        code, author, title = oembed(u[3:])
        if author: authors[u[3:]] = author
        if title: titles[u[3:]] = title
        return u, 'ok' if code == '200' else 'bad ' + code
    m = YT_LINK.match(u)
    if m:  # a YouTube link in the text: gone (403/404) loses its link; 401 (embedding off) still plays on YouTube
        if u in cache and u in yt_checked and not (RECHECK and cache[u] != 'ok'): return u, cache[u]
        code, _, _ = oembed(m.group(5))
        return u, 'bad ' + code if code in ('403', '404') else 'ok'
    if u in cache and not (RECHECK and cache[u].startswith('bad') and cache[u] != 'bad malformed'): return u, cache[u]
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
cache['_yt_checked'] = sorted(yt_checked | {u for u in todo if YT_LINK.match(u)})
json.dump(cache, open(cache_f, 'w'), indent=1)
json.dump(authors, open(authors_f, 'w'), indent=1, ensure_ascii=False)
json.dump(titles, open(titles_f, 'w'), indent=1, ensure_ascii=False)
bad = [u for u in todo if cache[u] != 'ok']
print(len(todo), 'checked;', len(bad), 'not reachable without sign-in, removed or malformed')
print('videos unavailable:', sum(1 for u in bad if u.startswith('yt:')), '· YouTube links in the text gone:', sum(1 for u in bad if YT_LINK.match(u)),
      '· Drive videos not public:', sum(1 for u in bad if re.match(r'https://drive\.google\.com/file/d/[^/]+/view$', u)))
