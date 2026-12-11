// Maker Journals importer, step 4: pipeline output ($JOURNALS_WORK/out/*.json, img/*.jpg, links.json)
// -> src/content/journals/<slug>.json and public/journals/<slug>/{cover.jpg, NN.webp}. See README.md.
// What it leaves out, on purpose: the template's questions and placeholders, students' contact details and
// personal profile links, links that need sign-in or are gone, private or removed videos, logos and flat
// graphics among the photos (only real photos are kept, a few per section), captions of photos left out, and
// journals that are empty templates. scripts/journals/exclude.json lists journals or lines to leave out by hand.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const require = createRequire(path.join(REPO, 'package.json'));
const sharp = require('sharp');

const SP = path.resolve(process.env.JOURNALS_WORK || path.join(REPO, '.journals-work'));
const CONTENT = `${REPO}/src/content/journals`;
const PUB = `${REPO}/public/journals`;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const EXCLUDE = JSON.parse(fs.readFileSync(`${HERE}/exclude.json`, 'utf8'));
const LINKS = fs.existsSync(`${SP}/links.json`) ? JSON.parse(fs.readFileSync(`${SP}/links.json`, 'utf8')) : {};
const CAPS = { construction: 2, electronics: 1, integration: 2, challenges: 1 };
const CAPS_SHOWCASE = { integration: 4 };
const MIN_WORDS = 40; // fewer words of the maker's own: an empty template, left out
const THIN = 150; // fewer: the page is noindex and stays out of the sitemap

// contact details stay on the student's own site
const CONTACT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|(?<!\d)(?:\+?20\s?|0)1[0125](?:[\s-]?\d){8}(?!\d)|wa\.me|mailto:|api\.whatsapp|mail\.google\.com/;
const LEADIN = /^\W*((you can |feel free to )?(contact|reach) (me|us)( on| at| through)?|(let'?s )?get in touch( already| with me| at)?|(here )?where you can find me|find me( on)?|follow me( on)?|my (email|e-mail|phone|number|contacts?|socials?)|if you feel lost,? get in touch with me|contact( info| me)?)\W*$/i;
const SOCIAL = /^\W*((facebook|instagram|linked ?in|twitter|tumblr|behance|github|gmail|e-?mail|mail|whats ?app|telegram|tiktok|x)\W*)+$/i;
const PROFILE = /^https?:\/\/(www\.|m\.)?(facebook\.com\/(?!groups\/|events\/)|instagram\.com\/|twitter\.com\/|x\.com\/|[a-z0-9-]+\.tumblr\.com|tumblr\.com\/|linkedin\.com\/in\/|behance\.net\/|tiktok\.com\/@|github\.com\/[^/]+\/?$)/i;
// the template's questions, also when split from their number or only partly kept, and its placeholders
const TEMPLATE_Q = /(tell us about the idea of your project|explain the cad process|explain the fabrication process|describe your electronic circuit|what is your power source|describe the code of your project|demonstrate with text and visuals|did you ask for feedback|when you got stuck|if you had more time|list the softwares?\/tools|at what point did you have to pause|what are some mistakes|include a demo video|describe the project idea and general features|sketch your project|what problem (are you|does your project) solv)/i;
const PLACEHOLDER = /^\W*(file name \[format\]|\[format\]|file name)\W*$/i;
const CAPTION = /^\W*(fig(ure)?\.?\s*\d+|in this (screen|picture|image|photo)|before|after|(the )?(front|back|top|bottom|side|right|left) view|(the )?output|(the )?(inspiration|sketch(ing)? the idea|final (look|result|shape))|the 3d|the sketch)\W*$/i;

const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
const strip = (h) => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
const words = (s) => (strip(s).match(/[\p{L}\p{N}]+/gu) || []).length;
const roundKey = (r) => { const m = r.match(/(Winter|Summer)\s+(\d{4})/); return m ? +m[2] * 10 + (m[1] === 'Winter' ? 1 : 2) : 0; };
const isUrl = (t) => /^\s*(https?:\/\/|www\.)\S+\s*$/i.test(t);

/** A real photo has varied texture and no large flat area; logos, icons, screenshots of plain UIs do not. */
async function photoScore(file) {
  try {
    const st = await sharp(file).stats();
    const { data } = await sharp(file).resize(64, 64, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const hist = new Map();
    for (const v of data) hist.set(v >> 3, (hist.get(v >> 3) || 0) + 1);
    const top = Math.max(...hist.values()) / data.length;
    const m = await sharp(file).metadata();
    const ratio = m.width / m.height;
    if (m.width < 240 || ratio > 2.6 || ratio < 0.35) return 0;
    return st.entropy - 10 * top;
  } catch { return 0; }
}
const PHOTO = 4.5;

/** Links: personal profiles and links that need sign-in or are gone lose the link; a bare URL goes with it. */
function cleanLinks(html) {
  return html.replace(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/g, (all, href, text) => {
    const h = href.replace(/&amp;/g, '&');
    const bad = PROFILE.test(h) || CONTACT.test(h) || (LINKS[h] && LINKS[h] !== 'ok');
    if (!bad) return all;
    return isUrl(strip(text)) || SOCIAL.test(strip(text)) ? '' : text;
  });
}

fs.rmSync(CONTENT, { recursive: true, force: true });
fs.rmSync(PUB, { recursive: true, force: true });
fs.mkdirSync(CONTENT, { recursive: true });
fs.mkdirSync(PUB, { recursive: true });
const files = fs.readdirSync(`${SP}/out`).filter((f) => f.endsWith('.json')).sort();
const used = new Set();
const report = { written: 0, empty: [], skipped: [], thin: 0, videos: 0, dropped: { contact: 0, template: 0, caption: 0, logos: 0, links: 0, videos: 0 } };
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(`${SP}/out/${f}`, 'utf8'));
  const m = d.meta;
  const key = d.key;
  const showcase = /showcase/.test(key);
  let slug = slugify(`${m.name} ${m.project || 'final project'}`) || slugify(key);
  while (used.has(slug)) slug += '-2';
  used.add(slug);
  const ex = EXCLUDE[slug] || {};
  if (ex.skip) { report.skipped.push(slug); continue; }
  const dropRx = (ex.drop || []).map((r) => new RegExp(r, 'i'));
  const siteHome = 'https://sites.google.com' + (m.site || '').replace(/\/$/, '');
  const source = 'https://sites.google.com' + m.page;
  const caps = showcase ? CAPS_SHOWCASE : CAPS;
  const parts = [];
  const photos = []; // { file, part, score } for the cover choice
  let n = 0;
  const dir = `${PUB}/${slug}`;
  for (const p of d.parts) {
    // photos: candidates in order, the ones the text points to first; real photos only, up to the cap
    const cand = p.blocks.filter((b) => b.t === 'img');
    const scored = [];
    for (const b of cand) scored.push({ b, s: await photoScore(`${SP}/img/${key}--${b.file}.jpg`) });
    const good = scored.filter((x) => x.s >= PHOTO);
    report.dropped.logos += scored.length - good.length;
    const order = [...good.filter((x) => x.b.cue), ...good.filter((x) => !x.b.cue)];
    const keep = new Set(order.slice(0, caps[p.key] || 0).map((x) => x.b));
    for (const x of good) photos.push({ file: `${SP}/img/${key}--${x.b.file}.jpg`, part: p.key, score: x.s });
    const out = [];
    let last = '';
    for (const b of p.blocks) {
      if (b.t === 'q') { report.dropped.template++; continue; }
      if (b.t === 'gap' || (b.t === 'img' && !keep.has(b))) { out.push({ t: 'gap' }); continue; }
      if (b.t === 'img') {
        n += 1;
        const name = String(n).padStart(2, '0') + '.webp';
        try {
          const buf = await sharp(`${SP}/img/${key}--${b.file}.jpg`).rotate().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 58, effort: 5 }).toBuffer();
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(`${dir}/${name}`, buf);
          const mm = await sharp(buf).metadata();
          out.push({ t: 'img', src: `/journals/${slug}/${name}`, w: mm.width, h: mm.height });
        } catch { n -= 1; out.push({ t: 'gap' }); }
        continue;
      }
      if (b.t === 'video') {
        const ok = b.yt ? LINKS['yt:' + b.yt] !== undefined ? LINKS['yt:' + b.yt] === 'ok' : true : true;
        if (!ok) { report.dropped.videos++; continue; }
        out.push(b.yt ? { t: 'video', yt: b.yt } : { t: 'video', drive: b.drive });
        continue;
      }
      let html = b.t === 'h' ? (b.href ? `<a href="${b.href.replace(/"/g, '&quot;')}" rel="nofollow ugc noopener" target="_blank">${b.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</a>` : b.text) : b.html;
      if (!html) continue;
      const before = html;
      if (b.t !== 'h' || b.href) html = cleanLinks(html);
      if (html !== before) report.dropped.links++;
      const plain = strip(html).replace(/\s+/g, ' ').trim();
      if (!plain || plain === last) continue;
      if (CONTACT.test(before) || LEADIN.test(plain) || SOCIAL.test(plain)) { report.dropped.contact++; continue; }
      if (PLACEHOLDER.test(plain) || (TEMPLATE_Q.test(plain) && words(plain) <= 40)) { report.dropped.template++; continue; }
      if (dropRx.some((r) => r.test(plain))) continue;
      if (b.t === 'h' && (plain.toLowerCase() === m.name.toLowerCase() || /^(final project( (journal|showcase|proposal))?|graduation project)$/i.test(plain))) continue;
      last = plain;
      if (b.t === 'h' && !b.href && words(plain) <= 15) out.push({ t: 'h', text: plain });
      else out.push({ t: b.t === 'h' ? 'p' : b.t, html, ...(b.lvl ? { lvl: b.lvl } : {}) });
    }
    // a short caption next to a photo that was left out goes too
    const kept = [];
    for (let i = 0; i < out.length; i++) {
      const b = out[i];
      if (b.t === 'gap') continue;
      const nearGap = out[i - 1]?.t === 'gap' || out[i + 1]?.t === 'gap';
      const txt = strip(b.html || b.text || '').trim();
      const linked = /<a /.test(b.html || '');
      // a caption: a known caption phrase next to a left-out photo, or a short line right under one
      // (not a heading, a list item, a lead-in ending with ':' or the line before a list)
      const shortCaption = b.t === 'p' && out[i - 1]?.t === 'gap' && words(txt) <= 4 && !/:\s*$/.test(txt) && out[i + 1]?.t !== 'li';
      if (b.t !== 'img' && b.t !== 'video' && !linked && ((nearGap && CAPTION.test(txt)) || shortCaption)) { report.dropped.caption++; continue; }
      kept.push(b);
    }
    // design files: only the ones with a working link
    const blocks = p.key === 'files' ? kept.filter((b) => b.t === 'h' || /<a /.test(b.html || '')) : kept;
    while (blocks.length && blocks[blocks.length - 1].t === 'h') blocks.pop(); // a heading with nothing under it
    if (blocks.some((b) => b.t !== 'h')) parts.push({ key: p.key, blocks });
  }
  const wc = words(parts.flatMap((p) => p.blocks.filter((b) => b.html).map((b) => b.html)).join(' '));
  if (wc < MIN_WORDS) { report.empty.push(slug); fs.rmSync(dir, { recursive: true, force: true }); continue; }
  // cover: the pipeline's (first integration photo) when it is a real photo, else the best photo of the build
  let cover = null;
  const coverFile = `${SP}/img/${key}--cover.jpg`;
  const best = (photos.filter((x) => x.part === 'integration').sort((a, b) => b.score - a.score)[0] || photos.filter((x) => x.part !== 'ideation').sort((a, b) => b.score - a.score)[0])?.file;
  const pickCover = ex.cover === 'build' ? best : fs.existsSync(coverFile) && (await photoScore(coverFile)) >= PHOTO ? coverFile : best;
  if (pickCover) {
    const buf = await sharp(pickCover).rotate().resize({ width: 1000, withoutEnlargement: true }).jpeg({ quality: 72, progressive: true, mozjpeg: true }).toBuffer();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}/cover.jpg`, buf);
    const mm = await sharp(buf).metadata();
    cover = { src: `/journals/${slug}/cover.jpg`, w: mm.width, h: mm.height };
  }
  // pages of the student's own site (weekly journals etc.), for "More pages from this journal"
  const pages = [];
  for (const x of d.nav || []) {
    if (!x.href.startsWith(siteHome) || x.href.replace(/\/$/, '') === source.replace(/\/$/, '')) continue;
    if (x.title.toLowerCase() === m.name.toLowerCase() || /^home$/i.test(x.title)) continue;
    if (pages.some((y) => y.url === x.href)) continue;
    pages.push({ title: x.title.replace(/\s+-\s*/g, ' – ').replace(/\s+/g, ' ').trim(), url: x.href });
  }
  const firstP = (parts.find((p) => p.key === 'ideation') || parts[0] || { blocks: [] }).blocks.find((b) => b.t === 'p' && words(b.html) > 8);
  let excerpt = firstP ? strip(firstP.html).replace(/\s+/g, ' ').trim() : '';
  if (excerpt.length > 200) excerpt = excerpt.slice(0, 200).replace(/\s+\S*$/, '') + '…';
  const videos = (d.videos || []).filter((v) => v.startsWith('d:') || LINKS['yt:' + v] === undefined || LINKS['yt:' + v] === 'ok').map((v) => (v.startsWith('d:') ? { drive: v.slice(2) } : { yt: v }));
  const j = {
    slug, name: m.name.trim(), project: (m.project || '').trim(), round: m.round, roundKey: roundKey(m.round),
    theme: m.theme || '', type: m.type || '', tech: m.tech || '', kind: showcase ? 'showcase' : 'journal',
    source, site: siteHome, pages, cover, videos, words: wc, thin: wc < THIN, excerpt, parts,
  };
  fs.writeFileSync(`${CONTENT}/${slug}.json`, JSON.stringify(j, null, 1) + '\n');
  report.written++;
  if (j.thin) report.thin++;
  if (videos.length) report.videos++;
}
const sz = (dirp) => fs.readdirSync(dirp, { recursive: true }).map((f) => path.join(dirp, f)).filter((p) => fs.statSync(p).isFile()).reduce((a, p) => a + fs.statSync(p).size, 0);
console.log(JSON.stringify(report, null, 1));
console.log('images MB', (sz(PUB) / 1048576).toFixed(1), 'content MB', (sz(CONTENT) / 1048576).toFixed(1));
