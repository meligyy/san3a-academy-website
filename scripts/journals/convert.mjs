// Maker Journals importer, step 4: pipeline output ($JOURNALS_WORK/out/*.json, img/*.jpg, links.json)
// -> src/content/journals/<slug>.json and public/journals/<slug>/{cover.jpg, NN.webp}. See README.md.
// What it leaves out, on purpose: the template's questions and placeholders, students' contact details and
// personal profile links, links that need sign-in or are gone, private or removed videos, logos and flat
// graphics among the photos (only real photos are kept, a few per section), captions of photos left out, and
// journals that are empty templates. scripts/journals/exclude.json lists journals or lines to leave out by hand.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { groupCode } from './code.mjs';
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
const SOCIAL = /^\W*((facebook|instagram|linked ?in|twitter|tumblr|behance|github|gmail|e-?mail|mail|whats ?app|telegram|tiktok|youtube|x)\W*)+$/i;
// a sentence that ends by inviting the reader to contact the maker (the contact line after it is left out), or a line
// that starts with one ("Get in touch at …"), and a personal profile address written out as text
const LEADIN_END = /\b(get in touch with me|contact me|reach out to me|find me here)\W*$/i;
const LEADIN_START = /^\W*(get in touch|contact me|reach (out to )?me|find me on|follow me on|you can follow my)\b/i;
const PROFILE_TXT = /(?:^|[\s[(<])(?:https?:\/\/)?(?:www\.|m\.)?(facebook\.com\/(?!groups\/|events\/)|instagram\.com\/|twitter\.com\/|x\.com\/|linkedin\.com\/in\/|behance\.net\/|tiktok\.com\/@)\S+/i;
const PROFILE = /^https?:\/\/(www\.|m\.)?(facebook\.com\/(?!groups\/|events\/)|instagram\.com\/|twitter\.com\/|x\.com\/|[a-z0-9-]+\.tumblr\.com|tumblr\.com\/|linkedin\.com\/in\/|behance\.net\/|tiktok\.com\/@|github\.com\/[^/]+\/?$|kaggle\.com\/(?!code\/|datasets\/|competitions\/)[^/?#]+\/?$)/i;
// the template's questions, also when split from their number or only partly kept, and its placeholders
const TEMPLATE_Q = /(tell us about the idea of your project|explain the cad process|explain the fabrication process|describe your electronic circuit|what is your power source|describe the code of your project|demonstrate with text and visuals|did you ask for feedback|when you got stuck|if you had more time|list the softwares?\/tools|at what point did you have to pause|what are some mistakes|include a demo video|describe the project idea and general features|sketch your project|what problem (are you|does your project) solv|include images and videos of similar projects)/i;
const CAPTION_END = /^\W*((final|cover|demo|testing|test|trial)\b|(the )?(problem|solution|result|output)\W*$|(step|fig(ure)?|part|pic|photo|image|video|trial)\s*[.#:-]?\s*\d+\W*$|(first|second|third|fourth|fifth|sixth|last|before|after)\b|(front|back|top|bottom|side)\W*$)|(^|\s)(pic(ture)?s?|photos?|images?|img|videos?|vid|demo|cover|screen ?shots?|snap ?shots?|shots?|views?|left|right|side)\b/i;
const PLACEHOLDER = /^\W*(file name \[format\]|\[format\]|file name)\W*$/i;
const CAPTION = /^\W*(fig(ure)?\.?\s*\d+|in this (screen|picture|image|photo)|before|after|(the )?(front|back|top|bottom|side|right|left) view|(the )?output|(the )?(inspiration|sketch(ing)? the idea|final (look|result|shape))|the 3d|the sketch)\W*$/i;

const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
const strip = (h) => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
const words = (s) => (strip(s).match(/[\p{L}\p{N}]+/gu) || []).length;
const wordsNoUrl = (s) => words(strip(s).replace(/\S*(https?:\/\/|www\.)\S*/gi, ' ')); // a long address isn't words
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
/** A short fingerprint of a photo (8x8 average hash): exclude.json names photos by it, so a list survives renumbering. */
async function ahash(file) {
  try {
    const { data } = await sharp(file).rotate().resize(8, 8, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const mean = data.reduce((a, v) => a + v, 0) / data.length;
    let h = '';
    for (let i = 0; i < 64; i += 4) h += ((data[i] > mean) << 3 | (data[i + 1] > mean) << 2 | (data[i + 2] > mean) << 1 | (data[i + 3] > mean)).toString(16);
    return h;
  } catch { return ''; }
}
const MANIFEST = {};

/** Links: personal profiles and links that need sign-in or are gone lose the link; a bare URL goes with it. */
let removedPersonal = false; // set by cleanLinks when it takes out a personal profile or contact link
function cleanLinks(html) {
  return html.replace(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/g, (all, href, text) => {
    const h = href.replace(/&amp;/g, '&');
    const personal = PROFILE.test(h) || CONTACT.test(h);
    const bad = personal || (LINKS[h] && LINKS[h] !== 'ok');
    if (!bad) return all;
    if (personal) removedPersonal = true;
    return isUrl(strip(text)) || SOCIAL.test(strip(text)) ? '' : text;
  });
}

const AUTHORS = fs.existsSync(`${SP}/yt-authors.json`) ? JSON.parse(fs.readFileSync(`${SP}/yt-authors.json`, 'utf8')) : {};
const TITLES = fs.existsSync(`${SP}/yt-titles.json`) ? JSON.parse(fs.readFileSync(`${SP}/yt-titles.json`, 'utf8')) : {};
const FINAL = /final|demo|showcase|(?<!in)complete|finished|full test/i;
const fold = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Is this YouTube channel the maker's own? A name of theirs (3+ letters) in the channel name, allowing one letter's
 * difference in longer names (Sorour / Srour). */
function ownChannel(author, name) {
  const a = fold(author).replace(/[^a-z\u0600-\u06ff]+/g, ' ');
  const aw = a.split(' ').filter(Boolean);
  const near = (x, y) => {
    if (x === y) return true;
    if (Math.abs(x.length - y.length) > 1 || Math.min(x.length, y.length) < 5) return false;
    let i = 0, j = 0, e = 0;
    while (i < x.length && j < y.length) { if (x[i] === y[j]) { i++; j++; continue; } if (++e > 1) return false; if (x.length > y.length) i++; else if (y.length > x.length) j++; else { i++; j++; } }
    return e + (x.length - i) + (y.length - j) <= 1;
  };
  return fold(name).split(/[^a-z\u0600-\u06ff]+/).filter((w) => w.length >= 3 && !['mohamed', 'mohammed', 'ahmed', 'abdel', 'abdul', 'el'].includes(w)).some((w) => aw.some((x) => x === w || near(x, w) || (w.length >= 4 && x.startsWith(w))));
}
/** The hero's "Watch the demo": a video in the Integration & testing part made by the maker (exclude.json can set one, or 'none'). */
function pickDemo(parts, name, ex, driveNames) {
  if (ex.demo === 'none') return null;
  const vids = parts.filter((p) => p.key === 'integration').flatMap((p) => p.blocks.filter((b) => b.t === 'video'));
  if (ex.demo) return vids.find((v) => v.yt === ex.demo || v.drive === ex.demo) ? (vids.find((v) => v.yt === ex.demo) ? { yt: ex.demo } : { drive: ex.demo }) : null;
  const own = vids.filter((v) => v.drive || (v.yt && AUTHORS[v.yt] && ownChannel(AUTHORS[v.yt], name)));
  // the final demo when one is named so ("final demo.mp4", "Final Project demo"), else the first upload, else the first
  const rank = (v) => {
    const t = v.drive ? driveNames[v.drive] || '' : TITLES[v.yt] || '';
    if (/demo|showcase/i.test(t)) return 3;
    if (FINAL.test(t)) return /test|trial|minimum|week|draft/i.test(t) ? 1 : 2;
    return v.drive ? 0.5 : 0;
  };
  const pick = own.reduce((best, v) => (!best || rank(v) > rank(best) ? v : best), null);
  return pick ? (pick.yt ? { yt: pick.yt } : { drive: pick.drive }) : null;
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
  // the journal's language: Arabic when most of its letters are (for the "Video on YouTube" cards)
  const allText = d.parts.flatMap((p) => p.blocks.map((b) => strip(b.html || b.text || ''))).join(' ');
  const arabicJournal = (allText.match(/[\u0600-\u06ff]/g) || []).length > (allText.match(/[A-Za-z]/g) || []).length;
  const dropImg = new Set(ex.images || []); // photos that aren't the maker's (stock shots, logos, memes), by fingerprint
  const siteHome = 'https://sites.google.com' + (m.site || '').replace(/\/$/, '');
  const source = 'https://sites.google.com' + m.page;
  const caps = showcase ? CAPS_SHOWCASE : CAPS;
  const parts = [];
  const photos = []; // { file, part, score } for the cover choice
  const allPhotos = [];
  let n = 0;
  const dir = `${PUB}/${slug}`;
  for (const p of d.parts) {
    // photos: candidates in order, the ones the text points to first; real photos only, up to the cap
    const cand = p.blocks.filter((b) => b.t === 'img');
    const scored = [];
    for (const b of cand) {
      const file = `${SP}/img/${key}--${b.file}.jpg`;
      const h = await ahash(file);
      scored.push({ b, h, s: dropImg.has(h) ? 0 : await photoScore(file) });
    }
    const good = scored.filter((x) => x.s >= PHOTO);
    const exBlocks = new Set(scored.filter((x) => dropImg.has(x.h)).map((x) => x.b)); // left out by hand (exclude.json)
    report.dropped.logos += scored.length - good.length;
    const order = [...good.filter((x) => x.b.cue), ...good.filter((x) => !x.b.cue)];
    const keep = new Set(order.slice(0, caps[p.key] || 0).map((x) => x.b));
    for (const x of good) photos.push({ file: `${SP}/img/${key}--${x.b.file}.jpg`, part: p.key, score: x.s, h: x.h });
    for (const x of scored) allPhotos.push({ file: `${SP}/img/${key}--${x.b.file}.jpg`, h: x.h }); // incl. renders, for a cover named by hand
    const out = [];
    let last = '';
    for (const b of p.blocks) {
      if (b.t === 'q') { report.dropped.template++; continue; }
      if (b.t === 'gap' || (b.t === 'img' && !keep.has(b))) { out.push({ t: 'gap', ...(exBlocks.has(b) ? { ex: true } : {}) }); continue; }
      if (b.t === 'img') {
        n += 1;
        const name = String(n).padStart(2, '0') + '.webp';
        try {
          const buf = await sharp(`${SP}/img/${key}--${b.file}.jpg`).rotate().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 58, effort: 5 }).toBuffer();
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(`${dir}/${name}`, buf);
          const mm = await sharp(buf).metadata();
          out.push({ t: 'img', src: `/journals/${slug}/${name}`, w: mm.width, h: mm.height });
          (MANIFEST[slug] ||= { images: {} }).images[name] = await ahash(`${SP}/img/${key}--${b.file}.jpg`);
        } catch { n -= 1; out.push({ t: 'gap' }); }
        continue;
      }
      if (b.t === 'video') {
        const ok = b.yt ? (LINKS['yt:' + b.yt] ?? 'ok') === 'ok' : LINKS[`https://drive.google.com/file/d/${b.drive}/view`] === 'ok';
        if (!ok) { report.dropped.videos++; out.push({ t: 'gap' }); continue; }
        out.push(b.yt ? { t: 'video', yt: b.yt } : { t: 'video', drive: b.drive });
        continue;
      }
      let html = b.t === 'h' ? (b.href ? `<a href="${b.href.replace(/"/g, '&quot;')}" rel="nofollow ugc noopener" target="_blank">${b.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</a>` : b.html || b.text) : b.html;
      if (!html) continue;
      const before = html;
      removedPersonal = false;
      if (b.t !== 'h' || b.href || b.html) html = cleanLinks(html);
      if (html !== before) report.dropped.links++;
      if (b.gen && !/<a /.test(html)) continue; // a link line the importer wrote, whose link can't be opened
      if (b.ytcard && arabicJournal) html = html.replace('>Video on YouTube<', '>فيديو على يوتيوب<');
      const plain = strip(html).replace(/\s+/g, ' ').trim();
      // the same line twice in a row goes (the same text with another link is another file, and stays)
      const sig = plain + ' ' + (html.match(/href="[^"]*"/g) || []).join(' ');
      if (!plain || sig === last) continue;
      // what's left of a line once a personal profile or contact link is out (names of accounts, "follow me")
      if (removedPersonal && wordsNoUrl(plain) <= 15) { report.dropped.contact++; continue; }
      if (CONTACT.test(before) || LEADIN.test(plain) || SOCIAL.test(plain) || (LEADIN_END.test(plain) && wordsNoUrl(plain) <= 30) || (LEADIN_START.test(plain) && wordsNoUrl(plain) <= 30) || (PROFILE_TXT.test(plain) && wordsNoUrl(plain) <= 15)) { report.dropped.contact++; continue; }
      if (PLACEHOLDER.test(plain) || (TEMPLATE_Q.test(plain) && (words(plain) <= 40 || /^\d+\s*[-.)]/.test(plain)))) { report.dropped.template++; continue; }
      if (dropRx.some((r) => r.test(plain))) continue;
      if (b.t === 'h' && plain.toLowerCase() === m.name.toLowerCase()) continue;
      if (/^(final project( (journal|showcase|proposal))?|graduation project)$/i.test(plain)) continue; // the template's page title
      last = sig;
      // a heading is a short label; a sentence the maker set in heading type reads as a paragraph
      if (b.t === 'h' && !b.href && words(plain) <= 7) out.push({ t: 'h', text: plain, ...(b.html && /<a /.test(html) ? { html } : {}) });
      else out.push({ t: b.t === 'h' ? 'p' : b.t, html: b.t === 'h' && !b.href && !b.html ? html.replace(/&/g, '&amp;').replace(/</g, '&lt;') : html, ...(b.lvl ? { lvl: b.lvl } : {}) });
    }
    // captions of photos that were left out: a known caption phrase, or a bare photo number, goes. A short line right
    // under a left-out photo and followed by a description (a component, a step, a tool) stays, as a small heading.
    const kept = [];
    const at = new Map(); // kept line -> its place in out (which still has the gaps)
    for (let i = 0; i < out.length; i++) {
      const b = out[i];
      if (b.t === 'gap') continue;
      const nearGap = out[i - 1]?.t === 'gap' || out[i + 1]?.t === 'gap';
      const txt = strip(b.html || b.text || '').trim();
      const linked = /<a /.test(b.html || '');
      if (b.t !== 'img' && b.t !== 'video' && !linked && nearGap && (CAPTION.test(txt) || (b.t === 'p' && !/\p{L}/u.test(txt)))) { report.dropped.caption++; continue; }
      const next = out.slice(i + 1).find((x) => x.t !== 'gap');
      const label = b.t === 'p' && !linked && out[i - 1]?.t === 'gap' && !out[i - 1].ex && words(txt) <= 5 && !/[,:;.!?]\s*$/.test(txt) && next && ((next.t === 'p' && words(next.html) > 5) || next.t === 'li');
      const kb = label ? { t: 'h', text: txt } : b;
      at.set(kb, i);
      kept.push(kb);
    }
    // design files: only the ones with a working link
    const blocks = p.key === 'files' ? kept.filter((b, k) => b.t === 'h' || b.t === 'video' || kept[k + 1]?.t === 'video' || /<a /.test(b.html || '') || words(b.html || '') >= 8) : kept;
    // at the end of a section: a heading with nothing under it, or a short photo/video caption ("Pic.2", "Step 6",
    // "DEMO", "Video testing the pump", "right back") whose photo or video was left out
    const strayEnd = (b) => {
      if (!(b.t === 'p' || b.t === 'h') || /<a /.test(b.html || '')) return false;
      const t = strip(b.html || b.text || '').replace(/[_-]+/g, ' ').trim();
      if (words(t) > 4 || !CAPTION_END.test(t)) return false;
      const i = at.get(b);
      if (i === undefined) return false;
      const prev = out[i - 1], next = out[i + 1];
      const prevShown = prev && (prev.t === 'img' || prev.t === 'video');
      // a video's label usually sits above it, a photo's caption under it
      if (/^(the )?(final |first |project )?(videos?|demo)\b/i.test(t)) return next?.t === 'gap' || (!prevShown && prev?.t === 'gap');
      return !prevShown && (prev?.t === 'gap' || next?.t === 'gap');
    };
    while (blocks.length && (blocks[blocks.length - 1].t === 'h' || strayEnd(blocks[blocks.length - 1]))) {
      if (blocks[blocks.length - 1].t !== 'h') report.dropped.caption++;
      blocks.pop();
    }
    if (blocks.some((b) => b.t !== 'h')) parts.push({ key: p.key, blocks });
  }
  const wc = words(parts.flatMap((p) => p.blocks.filter((b) => b.html).map((b) => b.html)).join(' '));
  if (wc < MIN_WORDS) { report.empty.push(slug); fs.rmSync(dir, { recursive: true, force: true }); continue; }
  // cover: the pipeline's (first integration photo) when it is a real photo, else the best photo of the build
  let cover = null;
  const coverFile = `${SP}/img/${key}--cover.jpg`;
  const best = (photos.filter((x) => x.part === 'integration').sort((a, b) => b.score - a.score)[0] || photos.filter((x) => x.part !== 'ideation').sort((a, b) => b.score - a.score)[0])?.file;
  const named = ex.cover && !['build', 'none', 'showcase'].includes(ex.cover) ? allPhotos.find((x) => x.h === ex.cover)?.file : null;
  const pickCover = ex.cover === 'none' ? null : named || (ex.cover === 'build' ? best : fs.existsSync(coverFile) && !dropImg.has(await ahash(coverFile)) && (await photoScore(coverFile)) >= PHOTO ? coverFile : best);
  if (pickCover) {
    const buf = await sharp(pickCover).rotate().resize({ width: 1000, withoutEnlargement: true }).jpeg({ quality: 72, progressive: true, mozjpeg: true }).toBuffer();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}/cover.jpg`, buf);
    const mm = await sharp(buf).metadata();
    cover = { src: `/journals/${slug}/cover.jpg`, w: mm.width, h: mm.height };
    (MANIFEST[slug] ||= { images: {} }).cover = await ahash(pickCover);
  }
  // pages of the student's own site (weekly journals etc.), for "More pages from this journal"
  const pages = [];
  for (const x of d.nav || []) {
    if (!x.href.startsWith(siteHome) || x.href.replace(/\/$/, '') === source.replace(/\/$/, '')) continue;
    if (x.title.toLowerCase() === m.name.toLowerCase() || /^home$/i.test(x.title)) continue;
    if (pages.some((y) => y.url === x.href)) continue;
    pages.push({ title: x.title.replace(/\s+-\s*/g, ' – ').replace(/\s+/g, ' ').trim(), url: x.href });
  }
  for (const p of parts) p.blocks = groupCode(p.blocks); // the maker's code, in code boxes (code.mjs)
  const firstP = (parts.find((p) => p.key === 'ideation') || parts[0] || { blocks: [] }).blocks.find((b) => b.t === 'p' && words(b.html) > 8);
  let excerpt = firstP ? strip(firstP.html).replace(/\s+/g, ' ').trim() : '';
  if (excerpt.length > 200) excerpt = excerpt.slice(0, 200).replace(/\s+\S*$/, '') + '…';
  const driveNames = Object.fromEntries(d.parts.flatMap((p) => p.blocks.filter((b) => b.t === 'video' && b.drive).map((b) => [b.drive, b.name || ''])));
  const demo = pickDemo(parts, m.name, ex, driveNames);
  const videos = (d.videos || []).filter((v) => v.startsWith('d:') || LINKS['yt:' + v] === undefined || LINKS['yt:' + v] === 'ok').map((v) => (v.startsWith('d:') ? { drive: v.slice(2) } : { yt: v }));
  const j = {
    slug, name: m.name.trim(), project: (m.project || '').trim(), round: m.round, roundKey: roundKey(m.round),
    theme: m.theme || '', type: m.type || '', tech: m.tech || '', kind: showcase ? 'showcase' : 'journal',
    source, site: siteHome, pages, cover, videos, ...(demo ? { demo } : {}), words: wc, thin: wc < THIN, excerpt, parts,
  };
  fs.writeFileSync(`${CONTENT}/${slug}.json`, JSON.stringify(j, null, 1) + '\n');
  report.written++;
  if (j.thin) report.thin++;
  if (videos.length) report.videos++;
  if (demo) report.demos = (report.demos || 0) + 1;
}
fs.writeFileSync(`${SP}/manifest.json`, JSON.stringify(MANIFEST, null, 1)); // photo fingerprints, for exclude.json
const sz = (dirp) => fs.readdirSync(dirp, { recursive: true }).map((f) => path.join(dirp, f)).filter((p) => fs.statSync(p).isFile()).reduce((a, p) => a + fs.statSync(p).size, 0);
console.log(JSON.stringify(report, null, 1));
console.log('images MB', (sz(PUB) / 1048576).toFixed(1), 'content MB', (sz(CONTENT) / 1048576).toFixed(1));
