// Responsive WebP copies of every site image, generated before `astro build`.
// public/images/<dir>/<name>.jpg  →  public/images/_w/<dir>/<name>-<width>.webp  (+ _w/manifest.json)
// The originals stay where they are (stable URLs for og:image, the CMS and old links).
// Only missing or changed copies are (re)built (by content hash, so a fresh CI checkout with a
// restored cache doesn't rebuild everything), and repeat runs take about a second.
// src/lib/images.js reads the manifest; when it's missing (e.g. a plain `astro build`), pages
// simply fall back to the original JPG/PNG.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const IMG = path.join(ROOT, 'public', 'images');
const OUT = path.join(IMG, '_w');
const MANIFEST = path.join(OUT, 'manifest.json');

// target widths per folder (never upscaled); logos are sized by height instead
const PLAN = {
  photos: { widths: [480, 800, 1200, 1600], q: 72 },
  stories: { widths: [480, 800, 1200], q: 74 },
  blog: { widths: [480, 800, 1200, 1600], q: 72 },
  team: { widths: [240, 480], q: 78 },
  brand: { widths: [360, 720], q: 90, alpha: true },
  partners: { height: 128, q: 90, alpha: true },
  '': { widths: [600, 1200], q: 78 }, // og-default.jpg etc.
};

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (p !== OUT && p !== path.join(IMG, 'og')) out.push(...walk(p)); } // og/: link-preview crops (scripts/og-images.mjs), never shown on a page
    else if (/\.(jpe?g|png)$/i.test(e.name) && !/-(800|1200)\.(jpe?g|png)$/i.test(e.name)) out.push(p);
  }
  return out;
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

const old = (() => { try { return JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { return {}; } })();
const manifest = {};
let made = 0, kept = 0;
const t0 = Date.now();
const files = walk(IMG);

await pool(files, 4, async (file) => {
  const rel = path.relative(IMG, file).split(path.sep).join('/');
  const dir = rel.includes('/') ? rel.split('/')[0] : '';
  const plan = PLAN[dir] || PLAN.photos;
  const key = `/images/${rel}`;
  const hash = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 16);
  const same = old[key] && old[key].hash === hash;
  let meta = same ? old[key] : null;
  if (!meta) {
    const m = await sharp(file).metadata();
    // EXIF-rotated photos: report the displayed orientation
    const swap = m.orientation && m.orientation >= 5;
    meta = { w: swap ? m.height : m.width, h: swap ? m.width : m.height };
  }
  let widths;
  if (plan.height) widths = [Math.min(meta.w, Math.round(plan.height * meta.w / meta.h))];
  else widths = plan.widths.filter((w) => w < meta.w);
  if (!plan.height && (widths.length === 0 || meta.w <= Math.max(...plan.widths))) widths.push(meta.w);
  widths = [...new Set(widths)].sort((a, b) => a - b);
  const base = rel.replace(/\.(jpe?g|png)$/i, '');
  for (const w of widths) {
    const dest = path.join(OUT, `${base}-${w}.webp`);
    if (same && fs.existsSync(dest)) { kept++; continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    await sharp(file).rotate().resize({ width: w, withoutEnlargement: true })
      .webp({ quality: plan.q, effort: 5, alphaQuality: plan.alpha ? 100 : undefined, smartSubsample: true })
      .toFile(dest);
    made++;
  }
  manifest[key] = { w: meta.w, h: meta.h, v: widths, hash };
});

fs.mkdirSync(OUT, { recursive: true });
const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
fs.writeFileSync(MANIFEST, JSON.stringify(sorted));
console.log(`images: ${files.length} sources, ${made} WebP written, ${kept} up to date (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
