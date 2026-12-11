# Maker Journals importer, step 2: parse a Google Sites final-project page into parts and blocks.
# Imported by pipeline.py and covers.py; see README.md in this folder.
# Parse each raw Google Sites final-project page into structured parts/blocks (text + image refs + videos).
import json, re, glob, html, os, unicodedata
from bs4 import BeautifulSoup, NavigableString, Tag
SP = os.path.abspath(os.environ.get('JOURNALS_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.journals-work')))
keys = json.load(open(SP + '/keys.json')) if os.path.exists(SP + '/keys.json') else {}

PARTS = [  # template part titles -> key (checked in this order)
    ('files', r'design files'),
    ('ideation', r'project ideation|project description'),
    ('construction', r'project construction'),
    ('electronics', r'electronics'),
    ('programming', r'programming'),
    ('integration', r'integration|project shots|project demo'),
    ('sharing', r'sharing'),
    ('challenges', r'challenges'),
    ('future', r'future work'),
]
# a part title is a short heading that is exactly one of the template's titles (never body text that mentions one)
TITLE_RX = re.compile(r'^\s*(?:\d+\s*[-.)]\s*)?(project (ideation|description|construction|electronics( (&|and) power management)?|programming|integration( (&|and) testing)?|shots|demo( video)?)|sharing (&|and) collaboration|overcoming challenges|future work|(final project )?design files)\W*$', re.I)
def part_key(t):
    t = re.sub(r'\s+', ' ', t or '').strip()
    if not t or len(t.split()) > 7 or not TITLE_RX.match(t): return None
    tl = t.lower()
    for k, rx in PARTS:
        if re.search(rx, tl): return k
    return None

def clean(t):
    t = unicodedata.normalize('NFC', t).replace('\u00a0', ' ').replace('\u200b', '')
    t = re.sub(r'[ \t\r\f\v]+', ' ', t)
    t = re.sub(r' *\n *', '\n', t).strip()
    return t

def unwrap(href):
    """Google's redirect wrapper (http or https) -> the real address."""
    from urllib.parse import urlparse, parse_qs
    u = urlparse(href)
    if u.netloc.endswith('google.com') and u.path == '/url':
        q = parse_qs(u.query)
        for k in ('q', 'url'):
            if q.get(k) and q[k][0].startswith(('http://', 'https://')): return q[k][0]
    return href

def link(href, inner):
    return f'<a href="{html.escape(unwrap(href), quote=True)}" rel="nofollow ugc noopener" target="_blank">{inner}</a>'

def inline_html(el, wrap=None):
    """Text of a block element with safe inline links (http/https only); everything else escaped.
    A nested list inside a list item is left out (its items are blocks of their own). `wrap`: the address of a
    button link around the whole element (Google Sites buttons are an <a> around a <p>)."""
    out = []
    def walk(n):
        if isinstance(n, NavigableString):
            out.append(html.escape(str(n), quote=False)); return
        if not isinstance(n, Tag): return
        if n.name in ('script', 'style'): return
        if n.name in ('ul', 'ol') and n is not el: return
        if n.name == 'br': out.append('\n'); return
        if n.name == 'a' and n.get('href', '').startswith(('http://', 'https://')):
            raw = n.get_text('')
            txt = clean(unwrap(raw.strip()) if raw.strip().startswith('http') else raw)
            if txt:
                lead = raw[:len(raw) - len(raw.lstrip())]; trail = raw[len(raw.rstrip()):]
                out.append(html.escape(lead, quote=False) + link(n['href'], html.escape(txt, quote=False)) + html.escape(trail, quote=False))
            return
        for c in n.children: walk(c)
    walk(el)
    s = ''.join(out)
    s = s.replace('\u00a0', ' ').replace('\u200b', '')
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r' *\n *', '\n', s).strip()
    s = re.sub(r'\n{2,}', '\n', s)
    if wrap and s and '<a ' not in s:
        s = link(wrap, s)
    return s

def heading_text(el):
    for br in el.find_all('br'): br.replace_with(' ')
    return clean(el.get_text(''))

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

CUE = re.compile(r'(shown|see|attached|following|picture|photo|image|figure|fig\.?)\s*(below|above|here)?|below|above', re.I)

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
    def start(k, t):
        nonlocal cur
        if cur['blocks'] or cur['key'] != 'intro': parts.append(cur)
        cur = {'key': k, 'title': t, 'blocks': []}
    for s in secs:
        cls = s.get('class') or []
        for el in s.find_all(['h1', 'h2', 'h3', 'p', 'li', 'img', 'iframe']):
            # elements nested in one we take whole
            if el.name == 'p' and el.find_parent('li'): continue
            if el.name == 'p' and el.find_parent(['h1', 'h2', 'h3']): continue
            if el.name == 'img':
                if 'CENy8b' not in (el.get('class') or []): continue
                src = el.get('src', '')
                if 'sitesv-images' not in src and 'googleusercontent' not in src: continue
                base = re.sub(r'=w\d+(-h\d+)?(-[a-z0-9-]+)?$', '', src)
                if base in seen_img: continue
                seen_img.add(base)
                # an image right after "as shown below" / "the picture below" is the one the text points to
                prev = next((b for b in reversed(cur['blocks'][-2:]) if b['t'] in ('p', 'li', 'h')), None)
                cue = bool(prev and CUE.search(re.sub(r'<[^>]+>', '', prev.get('html') or prev.get('text') or '')))
                cur['blocks'].append({'t': 'img', 'src': base, **({'cue': True} if cue else {})})
                continue
            if el.name == 'iframe':
                y = yt_id(el.get('src', ''))
                if y and y not in videos:
                    videos.append(y); cur['blocks'].append({'t': 'video', 'yt': y})
                dv = drive_id(el.get('src', ''))
                if dv and ('d:' + dv) not in videos:
                    videos.append('d:' + dv); cur['blocks'].append({'t': 'video', 'drive': dv})
                continue
            if el.name in ('h1', 'h2', 'h3'):
                txt = heading_text(el)
                if not txt: continue
                k = part_key(txt)
                if k: start(k, txt); continue
                if re.match(r'^\d+\s*[-.)]', txt) and len(txt.split()) > 5:
                    cur['blocks'].append({'t': 'q', 'text': re.sub(r'^\d+\s*[-.)]\s*', '', txt)})
                else:
                    a = el.find_parent('a', href=re.compile(r'^https?://'))
                    cur['blocks'].append({'t': 'h', 'text': txt, **({'href': unwrap(a['href'])} if a else {})})
                continue
            plain = clean(el.get_text(''))
            if not plain: continue
            if el.name == 'p' and 'lQAHbd' in cls and part_key(plain):  # a title set as a paragraph in a title band
                start(part_key(plain), plain); continue
            a = el.find_parent('a', href=re.compile(r'^https?://'))
            h = inline_html(el, a['href'] if a else None)
            if not re.sub(r'<[^>]+>', '', h).strip(): continue  # an item that only held a nested list
            if el.name == 'li':
                lvl = len(el.find_parents('li'))
                cur['blocks'].append({'t': 'li', 'html': h, **({'lvl': lvl} if lvl else {})})
            else:
                cur['blocks'].append({'t': 'p', 'html': h})
    parts.append(cur)
    # drop the page-title block (first h1 = "Final Project Journal") and empty parts
    for p in parts:
        p['blocks'] = [b for b in p['blocks'] if not (b['t'] == 'h' and re.fullmatch(r'(final project (journal|showcase|proposal)?|graduation project)', b.get('text', '').lower()))]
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
