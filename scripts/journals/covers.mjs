// Maker Journals importer, step 6: write the showcase covers (from covers.py) and a contact sheet to check them.
// Replace covers with the showcase photo where one was found; update the cover size in the content file.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const require = createRequire(path.join(REPO, 'package.json'));
const sharp = require('sharp');
const SP = path.resolve(process.env.JOURNALS_WORK || path.join(REPO, '.journals-work'));
const HERE = path.dirname(new URL(import.meta.url).pathname);
const EXCLUDE = JSON.parse(fs.readFileSync(`${HERE}/exclude.json`, 'utf8'));
// the same test as convert.mjs: a real photo, not a logo, icon or flat graphic
async function photoScore(file) {
  try {
    const st = await sharp(file).stats();
    const { data } = await sharp(file).resize(64, 64, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const hist = new Map();
    for (const v of data) hist.set(v >> 3, (hist.get(v >> 3) || 0) + 1);
    const top = Math.max(...hist.values()) / data.length;
    const m = await sharp(file).metadata();
    const ratio = m.width / m.height;
    if (m.width < 400 || ratio > 2.6 || ratio < 0.35) return 0;
    return st.entropy - 10 * top;
  } catch { return 0; }
}
let n = 0, skipped = 0;
for (const f of fs.readdirSync(`${SP}/showcase`)) {
  const slug = f.replace(/\.jpg$/, '');
  const cf = `${REPO}/src/content/journals/${slug}.json`;
  if (!fs.existsSync(cf)) continue;
  // exclude.json's "cover" wins: 'showcase' always takes this photo; build, none or a photo's fingerprint never do
  const want = (EXCLUDE[slug] || {}).cover;
  if ((want && want !== 'showcase') || (want !== 'showcase' && (await photoScore(`${SP}/showcase/${f}`)) < 4.5)) { skipped++; continue; }
  const j = JSON.parse(fs.readFileSync(cf, 'utf8'));
  let buf;
  try { buf = await sharp(`${SP}/showcase/${f}`).rotate().resize({ width: 1000, withoutEnlargement: true }).jpeg({ quality: 72, progressive: true, mozjpeg: true }).toBuffer(); } catch { continue; }
  const m = await sharp(buf).metadata();
  fs.mkdirSync(`${REPO}/public/journals/${slug}`, { recursive: true });
  fs.writeFileSync(`${REPO}/public/journals/${slug}/cover.jpg`, buf);
  j.cover = { src: `/journals/${slug}/cover.jpg`, w: m.width, h: m.height };
  fs.writeFileSync(cf, JSON.stringify(j, null, 1) + '\n');
  n++;
}
console.log('showcase covers kept out (not a photo of the build):', skipped);
console.log('covers replaced', n);
// card thumbnails (hub, blog row, related): 480 px WebP next to each cover
let t = 0;
for (const f of fs.readdirSync(`${REPO}/src/content/journals`)) {
  const cf = `${REPO}/src/content/journals/${f}`;
  const j = JSON.parse(fs.readFileSync(cf, 'utf8'));
  if (!j.cover) continue;
  const thumb = `/journals/${j.slug}/thumb.webp`;
  const buf = await sharp(`${REPO}/public${j.cover.src}`).resize({ width: 480, withoutEnlargement: true }).webp({ quality: 60, effort: 5 }).toBuffer();
  fs.writeFileSync(`${REPO}/public${thumb}`, buf);
  const m = await sharp(buf).metadata();
  j.cover.thumb = { src: thumb, w: m.width, h: m.height };
  fs.writeFileSync(cf, JSON.stringify(j, null, 1) + '\n');
  t++;
}
console.log('thumbnails', t);
// contact sheet of all covers (for a visual check)
const files = fs.readdirSync(`${REPO}/src/content/journals`).map((f) => JSON.parse(fs.readFileSync(`${REPO}/src/content/journals/${f}`, 'utf8'))).filter((j) => j.cover);
const W = 160, H = 120, cols = 16;
const tiles = [];
for (const [i, j] of files.entries()) {
  const t = await sharp(`${REPO}/public${j.cover.src}`).resize(W, H, { fit: 'cover' }).toBuffer();
  tiles.push({ input: t, left: (i % cols) * W, top: Math.floor(i / cols) * H });
}
await sharp({ create: { width: cols * W, height: Math.ceil(files.length / cols) * H, channels: 3, background: '#fff' } }).composite(tiles).jpeg({ quality: 70 }).toFile(`${SP}/contact.jpg`);
console.log('sheet', files.length);
