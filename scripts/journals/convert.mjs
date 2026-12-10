// Maker Journals importer, step 4: pipeline output -> src/content/journals/<slug>.json + public/journals/<slug>/.
// Turn the pipeline output (out/*.json + img/*.jpg) into the site's journal content and images.
// Writes src/content/journals/<slug>.json and public/journals/<slug>/{cover.jpg, NN.webp}.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const require = createRequire(path.join(REPO, 'package.json'));
const sharp = require('sharp');

const SP = path.resolve(process.env.JOURNALS_WORK || path.join(REPO, '.journals-work'));
const CONTENT = `${REPO}/src/content/journals`;
const PUB = `${REPO}/public/journals`;
const CAPS = { construction: 2, electronics: 1, integration: 2, challenges: 1 };
const CAPS_SHOWCASE = { integration: 4 };
// students' own contact lines ("Get in touch at …", emails, phone numbers, WhatsApp links) stay on their own site
const CONTACT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|(?<!\d)(?:\+?20\s?|0)1[0125](?:[\s-]?\d){8}(?!\d)|wa\.me|mailto:|api\.whatsapp/;
const ORPHAN = /^\W*(get in touch|contact( me| us)?|feel free to contact( me)?|reach (me|out)|my (email|e-mail|phone|number|contacts?)|e-?mail|phone|whats ?app)\W*(at|on|:)?\W*$/i;
const TEMPLATE_Q = /^(\d+\s*[-.)]\s*)?(tell us about the idea|explain the cad process|explain the fabrication|describe your electronic circuit|what is your power source|describe the code|demonstrate with text and visuals|did you ask for feedback|when you got stuck|if you had more time)/i;

const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
const words = (s) => (strip(s).match(/[\p{L}\p{N}]+/gu) || []).length;
const pick = (arr, n) => (arr.length <= n ? arr : n === 1 ? [arr[0]] : Array.from({ length: n }, (_, i) => arr[Math.round((i * (arr.length - 1)) / (n - 1))]));
const roundKey = (r) => { const m = r.match(/(Winter|Summer)\s+(\d{4})/); return m ? +m[2] * 10 + (m[1] === 'Winter' ? 1 : 2) : 0; };

fs.mkdirSync(CONTENT, { recursive: true });
fs.mkdirSync(PUB, { recursive: true });
const files = fs.readdirSync(`${SP}/out`).filter((f) => f.endsWith('.json')).sort();
const used = new Set();
const report = [];
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(`${SP}/out/${f}`, 'utf8'));
  const m = d.meta;
  const key = d.key;
  const showcase = /showcase/.test(key);
  let slug = slugify(`${m.name} ${m.project || 'final project'}`) || slugify(key);
  while (used.has(slug)) slug += '-2';
  used.add(slug);
  const dir = `${PUB}/${slug}`;
  fs.mkdirSync(dir, { recursive: true });
  const siteHome = 'https://sites.google.com' + (m.site || '').replace(/\/$/, '');
  const source = 'https://sites.google.com' + m.page;
  // cover
  let cover = null;
  if (d.cover && fs.existsSync(`${SP}/img/${key}--cover.jpg`)) {
    const buf = await sharp(`${SP}/img/${key}--cover.jpg`).rotate().resize({ width: 1000, withoutEnlargement: true }).jpeg({ quality: 72, progressive: true, mozjpeg: true }).toBuffer();
    fs.writeFileSync(`${dir}/cover.jpg`, buf);
    const mm = await sharp(buf).metadata();
    cover = { src: `/journals/${slug}/cover.jpg`, w: mm.width, h: mm.height };
  }
  const caps = showcase ? CAPS_SHOWCASE : CAPS;
  const parts = [];
  let n = 0;
  for (const p of d.parts) {
    const imgs = p.blocks.filter((b) => b.t === 'img');
    const keep = new Set(pick(imgs, caps[p.key] || 0));
    const out = [];
    let last = '';
    for (const b of p.blocks) {
      if (b.t === 'q') continue;
      if ((b.t === 'h' || b.t === 'li' || b.t === 'p') && TEMPLATE_Q.test(strip(b.text || b.html || ''))) continue;
      if (b.t === 'img') {
        if (!keep.has(b)) continue;
        const srcf = `${SP}/img/${key}--${b.file}.jpg`;
        if (!fs.existsSync(srcf)) continue;
        n += 1;
        const name = String(n).padStart(2, '0') + '.webp';
        try {
          const buf = await sharp(srcf).rotate().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 58, effort: 5 }).toBuffer();
          fs.writeFileSync(`${dir}/${name}`, buf);
          const mm = await sharp(buf).metadata();
          out.push({ t: 'img', src: `/journals/${slug}/${name}`, w: mm.width, h: mm.height });
        } catch (e) { n -= 1; }
        continue;
      }
      if (b.t === 'video') { out.push(b.yt ? { t: 'video', yt: b.yt } : { t: 'video', drive: b.drive }); continue; }
      const txt = b.t === 'h' ? b.text : b.html;
      if (!txt) continue;
      if (CONTACT.test(txt) || ORPHAN.test(strip(txt).trim())) continue;
      const plain = strip(txt).trim();
      if (!plain || plain === last) continue;
      if (b.t === 'h' && (plain.toLowerCase() === m.name.toLowerCase() || /^(final project (journal|showcase))$/i.test(plain))) continue;
      last = plain;
      out.push(b.t === 'h' ? { t: 'h', text: plain } : { t: b.t, html: txt });
    }
    while (out.length && out[out.length - 1].t === 'h') out.pop(); // a heading with nothing under it
    // a part that kept only headings is empty
    if (out.some((b) => b.t !== 'h')) parts.push({ key: p.key, blocks: out });
  }
  // pages of the student's own site (weekly journals etc.), for "More from this journal"
  const pages = [];
  for (const x of d.nav || []) {
    if (!x.href.startsWith(siteHome) || x.href.replace(/\/$/, '') === source.replace(/\/$/, '')) continue;
    if (x.title.toLowerCase() === m.name.toLowerCase()) continue;
    if (pages.some((y) => y.url === x.href)) continue;
    pages.push({ title: x.title.replace(/\s+-\s*/g, ' – ').replace(/\s+/g, ' ').trim(), url: x.href });
  }
  const allText = parts.flatMap((p) => p.blocks.filter((b) => b.html).map((b) => b.html)).join(' ');
  const wc = words(allText);
  const firstP = (parts.find((p) => p.key === 'ideation') || parts[0] || { blocks: [] }).blocks.find((b) => b.t === 'p' && words(b.html) > 8);
  let excerpt = firstP ? strip(firstP.html).replace(/\s+/g, ' ').trim() : '';
  if (excerpt.length > 200) excerpt = excerpt.slice(0, 200).replace(/\s+\S*$/, '') + '…';
  const videos = (d.videos || []).map((v) => (v.startsWith('d:') ? { drive: v.slice(2) } : { yt: v }));
  const j = {
    slug, name: m.name.trim(), project: (m.project || '').trim(), round: m.round, roundKey: roundKey(m.round),
    theme: m.theme || '', type: m.type || '', tech: m.tech || '', kind: showcase ? 'showcase' : 'journal',
    source, site: siteHome, pages, cover, videos, words: wc, thin: wc < 150, excerpt, parts,
  };
  fs.writeFileSync(`${CONTENT}/${slug}.json`, JSON.stringify(j, null, 1) + '\n');
  report.push([slug, wc, parts.length, n, !!cover, videos.length]);
}
const sz = (dirp) => fs.readdirSync(dirp, { recursive: true }).map((f) => path.join(dirp, f)).filter((p) => fs.statSync(p).isFile()).reduce((a, p) => a + fs.statSync(p).size, 0);
console.log('journals', report.length, 'images MB', (sz(PUB) / 1048576).toFixed(1), 'content MB', (sz(CONTENT) / 1048576).toFixed(1));
console.log('no cover', report.filter((r) => !r[4]).map((r) => r[0]));
console.log('thin (<150 words)', report.filter((r) => r[1] < 150).length, '| with video', report.filter((r) => r[5]).length);
