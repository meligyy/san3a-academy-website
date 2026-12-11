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
# (a short quoted or bracketed note after it is fine: 'Project Construction "CAD"', 'Project Integration & Testing (fun time)')
TITLE_RX = re.compile(r'^\s*(?:\d+\s*[-.)]\s*)?(project (ideation|description|construction|electronics(\s*(,|&|and)\s*power management)?|programming|integration( (&|and) testing)?|shots|demo( video)?)|sharing (&|and) collaboration|overcoming challenges|future work|(final project )?design files)\s*(["\u201c(\[][^"\u201d)\]]{1,30}["\u201d)\]])?\W*$', re.I)
def part_key(t):
    t = re.sub(r'\s+', ' ', t or '').strip()
    if not t or len(t.split()) > 7 or not TITLE_RX.match(t): return None
    tl = t.lower()
    for k, rx in PARTS:
        if re.search(rx, tl): return k
    return None

# the template's questions and the part each one belongs to (from where they sit in 240+ journals); used to start a
# part whose title the maker deleted, so its answers aren't filed under the part before
Q_PART = [
    ('ideation', r'tell us about the idea of your project|include images and videos of similar projects'),
    ('construction', r'explain the cad process|explain the fabrication process'),
    ('electronics', r'describe your electronic circuit|what is your power source'),
    ('programming', r'describe the code of your project'),
    ('integration', r'demonstrate with text and visuals|include a demo video'),
    ('sharing', r'did you ask for feedback'),
    ('challenges', r'when you got stuck|at what point did you have to pause|what are some mistakes'),
    ('future', r'if you had more time'),
]
def q_part(t):
    tl = (t or '').lower()
    for k, rx in Q_PART:
        if re.search(rx, tl): return k
    return None
# the same questions (and the template's other prompts) as convert.mjs's TEMPLATE_Q
TEMPLATE_Q = re.compile(r'(tell us about the idea of your project|explain the cad process|explain the fabrication process|describe your electronic circuit|what is your power source|describe the code of your project|demonstrate with text and visuals|did you ask for feedback|when you got stuck|if you had more time|list the softwares?/tools|at what point did you have to pause|what are some mistakes|include a demo video|describe the project idea and general features|sketch your project|what problem (are you|does your project) solv|include images and videos of similar projects)', re.I)

def clean(t):
    t = unicodedata.normalize('NFC', t).replace('\u00a0', ' ').replace('\u200b', '')
    t = re.sub(r'[ \t\r\f\v]+', ' ', t)
    t = re.sub(r' *\n *', '\n', t).strip()
    return t

def unwrap(href):
    """Google's redirect wrapper (http or https) -> the real address. Two copies of one Drive/Docs link pasted
    together become the first copy (two different files pasted together stay as they are: links.py drops them)."""
    from urllib.parse import urlparse, parse_qs
    u = urlparse(href)
    if u.netloc.endswith('google.com') and u.path == '/url':
        q = parse_qs(u.query)
        for k in ('q', 'url'):
            if q.get(k) and q[k][0].startswith(('http://', 'https://')): href = q[k][0]; break
    cut = [m.start() for m in re.finditer(r'https?://', href)]
    if len(cut) > 1:
        bits = [href[a:b] for a, b in zip(cut, cut[1:] + [len(href)])]
        ids = set()
        for x in bits:
            m = re.search(r'/(?:file/)?d/([A-Za-z0-9_-]{20,})', x) or re.search(r'/folders/([A-Za-z0-9_-]{20,})', x) or re.search(r'[?&]id=([A-Za-z0-9_-]{20,})', x)
            ids.add(m.group(1) if m else x)
        if len(ids) == 1: return re.sub(r'(%20|%2C|[\s,;|-])+$', '', bits[0])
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

VIDEO_EXT = re.compile(r'\.(mp4|mov|m4v|webm|mkv|avi|wmv|3gp|mpe?g)\s*$', re.I)
def embed(src, label):
    """An embedded Google Drive/Docs file: {'drive': id} for a video, else {'href', 'text'} for a link to it
    (Drive images such as GIFs are left out)."""
    name = clean(re.sub(r'^\s*(drive|document|spreadsheet|presentation|drive folder|video)\s*,?\s*', '', label or '', flags=re.I))
    m = re.search(r'drive\.google\.com/file/d/([A-Za-z0-9_-]{20,})', src)
    if m:
        if VIDEO_EXT.search(name): return {'drive': m.group(1), 'name': name}
        if re.search(r'\.(gif|png|jpe?g|webp|heic)\s*$', name, re.I): return None
        return {'href': f'https://drive.google.com/file/d/{m.group(1)}/view', 'text': f'{name or "File"} (Google Drive)'}
    m = re.search(r'docs\.google\.com/(document|spreadsheets|presentation)/d/([A-Za-z0-9_-]{20,})', src)
    if m:
        kind = {'document': 'Google Docs', 'spreadsheets': 'Google Sheets', 'presentation': 'Google Slides'}[m.group(1)]
        return {'href': f'https://docs.google.com/{m.group(1)}/d/{m.group(2)}/edit?usp=sharing', 'text': f'{name or kind} ({kind})'}
    m = re.search(r'drive\.google\.com/embeddedfolderview\?id=([A-Za-z0-9_-]{20,})', src)
    if m: return {'href': f'https://drive.google.com/drive/folders/{m.group(1)}?usp=sharing', 'text': 'Folder on Google Drive' if not name or name.lower() == 'folder' else f'{name} (Google Drive folder)'}
    return None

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
    started = set()
    def start(k, t):
        nonlocal cur
        if cur['blocks'] or cur['key'] != 'intro': parts.append(cur)
        cur = {'key': k, 'title': t, 'blocks': []}
        started.add(k)
    for s in secs:
        cls = s.get('class') or []
        for el in s.find_all(['h1', 'h2', 'h3', 'p', 'li', 'img', 'iframe', 'a']):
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
                src = el.get('src') or el.get('data-src') or ''  # Google Sites keeps Drive and Docs embeds in data-src
                y = yt_id(src)
                if y:
                    if y not in videos: videos.append(y); cur['blocks'].append({'t': 'video', 'yt': y})
                    continue
                emb = embed(src, el.get('aria-label', ''))
                if emb and emb.get('drive'):
                    if ('d:' + emb['drive']) not in videos: videos.append('d:' + emb['drive']); cur['blocks'].append({'t': 'video', 'drive': emb['drive'], 'name': emb['name']})
                elif emb:  # 'gen': a line the importer wrote; it goes if its link can't be opened
                    cur['blocks'].append({'t': 'p', 'gen': True, 'html': link(emb['href'], html.escape(emb['text'], quote=False))})
                continue
            if el.name == 'a':  # a Google Sites link card (a link with its page's title) outside any paragraph
                if 'TqzB8b' not in (el.get('class') or []) or el.find_parent(['p', 'li', 'h1', 'h2', 'h3']): continue
                href = el.get('href', '')
                if not href.startswith(('http://', 'https://')): continue
                t = el.select_one('.nWW5Nb')
                txt = clean(t.get_text(' ') if t else el.get_text(' '))
                if re.match(r'(log ?in|sign ?in)\b', txt, re.I):  # the link opens a sign-in page: it goes, with the line pointing to it
                    prev = cur['blocks'][-1] if cur['blocks'] else None
                    if prev and prev['t'] == 'p' and '<a ' not in prev['html'] and len(re.sub(r'<[^>]+>', '', prev['html']).split()) <= 12 \
                            and re.search(r'(⬇️|⬇|👇|\blink|\bhere|\bbelow|:)\s*$', re.sub(r'<[^>]+>', '', prev['html']).strip(), re.I):
                        cur['blocks'].pop()
                    continue
                if re.search(r'youtu\.?be', unwrap(href)) and (re.match(r'(whatsapp video|vid[_ -]?\d|img[_ -]?\d|\d{6,})', txt, re.I)
                        or re.fullmatch(r'[\d\u0660-\u0669]{1,2}\s+\S+\s+[\d\u0660-\u0669]{4}', txt) or re.match(r'(https?://|www\.)?(m\.)?youtu', txt, re.I)):
                    txt = 'Video on YouTube'  # convert.mjs writes it in Arabic in an Arabic journal
                    cur['blocks'].append({'t': 'p', 'gen': True, 'ytcard': True, 'html': link(href, txt)})
                elif txt: cur['blocks'].append({'t': 'p', 'gen': True, 'html': link(href, html.escape(unwrap(txt) if txt.startswith('http') else txt, quote=False))})
                continue
            if el.name in ('h1', 'h2', 'h3'):
                txt = heading_text(el)
                if not txt: continue
                k = part_key(txt)
                if k: start(k, txt); continue
                qp = q_part(txt)
                if qp and qp != cur['key'] and qp not in started: start(qp, '')
                if TEMPLATE_Q.search(txt) and (len(txt.split()) <= 40 or re.match(r'^\d+\s*[-.)]', txt)):  # a numbered question can be long
                    cur['blocks'].append({'t': 'q', 'text': re.sub(r'^\d+\s*[-.)]\s*', '', txt)})
                else:
                    a = el.find_parent('a', href=re.compile(r'^https?://'))
                    inner = inline_html(el) if not a and el.find('a', href=re.compile(r'^https?://')) else ''
                    cur['blocks'].append({'t': 'h', 'text': txt, **({'href': unwrap(a['href'])} if a else {}), **({'html': inner} if '<a ' in inner else {})})
                continue
            plain = clean(el.get_text(''))
            if not plain: continue
            if el.name == 'p' and 'lQAHbd' in cls and part_key(plain):  # a title set as a paragraph in a title band
                start(part_key(plain), plain); continue
            qp = q_part(plain) if len(plain.split()) <= 60 else None
            if qp and qp != cur['key'] and qp not in started: start(qp, '')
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
