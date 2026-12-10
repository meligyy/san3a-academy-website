# Maker Journals importer, step 2: parse a Google Sites final-project page into parts and blocks.
# Imported by pipeline.py and covers.py; see README.md in this folder.
# Parse each raw Google Sites final-project page into structured parts/blocks (text + image refs + videos).
import json, re, glob, html, os, unicodedata
from bs4 import BeautifulSoup, NavigableString, Tag
SP = os.path.abspath(os.environ.get('JOURNALS_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.journals-work')))
keys = json.load(open(SP + '/keys.json')) if os.path.exists(SP + '/keys.json') else {}

PARTS = [  # template part titles -> key
    ('ideation', r'project ideation|project description'),
    ('construction', r'project construction'),
    ('electronics', r'electronics'),
    ('programming', r'programming'),
    ('integration', r'integration|project shots|project demo'),
    ('sharing', r'sharing'),
    ('challenges', r'challenges'),
    ('future', r'future work'),
    ('files', r'design files'),
]
def part_key(t):
    t = t.lower()
    for k, rx in PARTS:
        if re.search(rx, t): return k
    return None

def clean(t):
    t = unicodedata.normalize('NFC', t).replace(' ', ' ').replace('​', '')
    t = re.sub(r'[ \t\r\f\v]+', ' ', t)
    t = re.sub(r' *\n *', '\n', t).strip()
    return t

def inline_html(el):
    """Text of a block element with safe inline links (http/https only); everything else escaped."""
    out = []
    def walk(n):
        if isinstance(n, NavigableString):
            out.append(html.escape(str(n), quote=False)); return
        if not isinstance(n, Tag): return
        if n.name in ('script', 'style'): return
        if n.name == 'br': out.append('\n'); return
        if n.name == 'a' and n.get('href', '').startswith(('http://', 'https://')):
            href = n['href']
            m = re.match(r'https://www\.google\.com/url\?q=([^&]+)', href)
            if m:
                from urllib.parse import unquote
                href = unquote(m.group(1))
            inner = []
            sub = []
            for c in n.children:
                tmp = out; 
            txt = n.get_text('')
            if clean(txt):
                out.append(f'<a href="{html.escape(href, quote=True)}" rel="nofollow ugc noopener" target="_blank">{html.escape(clean(txt), quote=False)}</a>')
            return
        for c in n.children: walk(c)
    walk(el)
    s = ''.join(out)
    s = s.replace(' ', ' ').replace('​', '')
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r' *\n *', '\n', s).strip()
    s = re.sub(r'\n{2,}', '\n', s)
    return s

def yt_id(src):
    m = re.search(r'youtube(?:-nocookie)?\.com/embed/([A-Za-z0-9_-]{11})', src) or re.search(r'youtu\.be/([A-Za-z0-9_-]{11})', src)
    return m.group(1) if m else None

def parse(key):
    f = f'{SP}/raw/{key}.html'
    if not os.path.exists(f) or os.path.getsize(f) < 20000: return None
    return parse_html(key, open(f, encoding='utf-8', errors='ignore').read())

def drive_id(src):
    m = re.search(r'drive\.google\.com/file/d/([A-Za-z0-9_-]{20,})', src)
    return m.group(1) if m else None

def parse_html(key, text):
    soup = BeautifulSoup(text, 'html.parser')
    # site nav: page titles + links of the student's site
    nav = []
    for a in soup.select('nav a, header a'):
        href = a.get('href', ''); t = clean(a.get_text(' '))
        if href.startswith('/') and t and not any(x['href'] == href for x in nav):
            nav.append({'title': t, 'href': 'https://sites.google.com' + href})
    parts = []; cur = {'key': 'intro', 'title': '', 'blocks': []}
    seen_img = set(); videos = []
    secs = [s for s in soup.find_all('section') if 'yaqOZd' in (s.get('class') or [])]
    for s in secs:
        cls = s.get('class') or []
        if 'lQAHbd' in cls:  # template part title
            h = s.find(['h1', 'h2', 'h3'])
            t = clean(h.get_text(' ')) if h else clean(s.get_text(' '))
            k = part_key(t)
            if k:
                if cur['blocks'] or cur['key'] != 'intro': parts.append(cur)
                cur = {'key': k, 'title': t, 'blocks': []}
                continue
        for el in s.find_all(['h1', 'h2', 'h3', 'p', 'li', 'img', 'iframe']):
            # skip elements nested in an element we already take whole
            if el.name == 'p' and el.find_parent('li'): continue
            if el.name in ('h1', 'h2', 'h3', 'p', 'li') and el.find_parent(['h1', 'h2', 'h3']) and el.name == 'p': continue
            if el.name == 'img':
                if 'CENy8b' not in (el.get('class') or []): continue
                src = el.get('src', '')
                if 'sitesv-images' not in src and 'googleusercontent' not in src: continue
                base = re.sub(r'=w\d+(-h\d+)?(-[a-z0-9-]+)?$', '', src)
                if base in seen_img: continue
                seen_img.add(base)
                cur['blocks'].append({'t': 'img', 'src': base})
                continue
            if el.name == 'iframe':
                y = yt_id(el.get('src', ''))
                if y and y not in videos:
                    videos.append(y); cur['blocks'].append({'t': 'video', 'yt': y})
                dv = drive_id(el.get('src', ''))
                if dv and ('d:' + dv) not in videos:
                    videos.append('d:' + dv); cur['blocks'].append({'t': 'video', 'drive': dv})
                continue
            txt = clean(el.get_text(''))
            if not txt: continue
            if el.name in ('h1', 'h2', 'h3'):
                if 'qeLZfd' in cls and re.match(r'^\d+\s*[-.)]', txt):
                    cur['blocks'].append({'t': 'q', 'text': re.sub(r'^\d+\s*[-.)]\s*', '', txt)})
                else:
                    cur['blocks'].append({'t': 'h', 'text': txt})
            elif el.name == 'li':
                cur['blocks'].append({'t': 'li', 'html': inline_html(el)})
            else:
                cur['blocks'].append({'t': 'p', 'html': inline_html(el)})
    parts.append(cur)
    # drop the page-title block (first h1 = "Final Project Journal") and empty parts
    for p in parts:
        p['blocks'] = [b for b in p['blocks'] if not (b['t'] == 'h' and re.fullmatch(r'(final project (journal|showcase)|graduation project)', b.get('text', '').lower()))]
    parts = [p for p in parts if p['blocks']]
    return {'key': key, 'nav': nav, 'parts': parts, 'videos': videos}

if __name__ != '__main__':
    pass
else:
  out = {}
  for k in keys:
    r = parse(k)
    if r: out[k] = r
  json.dump(out, open(SP + '/parsed.json', 'w'), ensure_ascii=False)
  print('parsed', len(out), 'of', len(keys))
