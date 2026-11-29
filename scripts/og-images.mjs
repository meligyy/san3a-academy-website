// Link-preview images (og:image) for WhatsApp, Facebook, LinkedIn and X.
// Pages use their hero photo as the preview. Previews are shown as 1.91:1 cards, so a portrait or
// 4:3 photo gets centre-cropped (often through someone's face), and WhatsApp drops thumbnails over
// ~300 KB. For those photos this script writes a 1200×630 JPG crop:
//   public/images/<dir>/<name>.jpg  →  public/images/og/<dir>/<name>.jpg
// cropped at the page's own focus point (imageFocus, the same object-position the hero uses) or,
// without one, at the most salient region. src/data/og-images.json maps each preview source to its
// crop (or records its size when no crop is needed); src/lib/og.js reads it in Base.astro.
// Runs before every build (npm run build); only new or changed sources are re-cropped, so the
// committed crops are reused and a new hero picked in the CMS gets its crop in CI automatically.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PUB = path.join(ROOT, 'public');
const SRC = path.join(ROOT, 'src');
const MANIFEST = path.join(SRC, 'data', 'og-images.json');
const W = 1200, H = 630;
const MIN_RATIO = 1.45;        // narrower than ~3:2 (portrait, square, 4:3) → crop
const MAX_BYTES = 300 * 1024;  // WhatsApp skips heavier thumbnails → crop (re-encode)
// Where the hero's focus (or the automatic one) frames a 1.91:1 card badly, e.g. a tall photo whose
// face and project can't both fit. A content file can also set `ogFocus` next to its `image`.
const FOCUS = {
  '/images/photos/kids-girl-proud-with-project.jpg': '50% 58%',     // face and her project
  '/images/photos/bc-jewelry-learners-ring-mandrel.jpg': '50% 51%', // faces, not just hands
  '/images/photos/edu-trainer-teaching-3d-design.jpg': '50% 34%',   // trainer and screen
};

// ---- 1. collect every image a page passes to Base as `image` -------------------------------
const found = new Map(); // src → focus ('' = none)
const add = (src, focus = '', explicit = false) => {
  if (typeof src !== 'string' || !/^\/images\/.+\.(jpe?g|png)$/i.test(src) || src.startsWith('/images/og/')) return;
  if (FOCUS[src] && !explicit) focus = FOCUS[src];
  if (!found.has(src) || (!found.get(src) && focus)) found.set(src, focus || '');
};
const focusOf = (j) => (typeof j.ogFocus === 'string' ? j.ogFocus : typeof j.imageFocus === 'string' ? j.imageFocus : '');
// a ready-made 16:9 version (`imageWide`) is what the page uses as its preview when there is one
const addFrom = (j) => (typeof j.imageWide === 'string' ? add(j.imageWide) : add(j.image, focusOf(j), typeof j.ogFocus === 'string'));
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const filesIn = (dir, re) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f)) : []);

// programs, case studies and news: the top-level `image` (+ `ogFocus` or `imageFocus`)
for (const kind of ['programs', 'cases', 'news']) {
  for (const f of filesIn(path.join(SRC, 'content', kind), /\.json$/)) {
    const j = readJson(f);
    if (j) addFrom(j);
  }
}
// editable pages: a page-level `image` (home.hero.image, audiences.<kids|youth|educators>.image),
// not the card and slide images inside lists
const pageImage = (x) => {
  if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.image === 'string') addFrom(x);
};
for (const f of filesIn(path.join(SRC, 'content', 'pages'), /\.json$/)) {
  const j = readJson(f);
  if (!j) continue;
  pageImage(j);
  Object.values(j).forEach(pageImage);
}
// blog covers (already 16:9, only cropped if heavy)
for (const lang of ['en', 'ar']) {
  for (const f of filesIn(path.join(SRC, 'content', 'blog', lang), /\.md$/)) {
    const m = fs.readFileSync(f, 'utf8').match(/^cover:\s*["']?([^"'\n]+)["']?\s*$/m);
    if (m) add(m[1].trim());
  }
}
// fixed hero photos in the page templates: const HERO = '/images/...'
for (const f of filesIn(path.join(SRC, 'views'), /\.astro$/)) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/\bHERO\s*=\s*['"](\/images\/[^'"]+)['"]/g)) add(m[1]);
}
add('/images/og-default.jpg');

// ---- 2. crop what needs it --------------------------------------------------------------
const old = readJson(MANIFEST) || {};
const manifest = {};
let made = 0, kept = 0;
const pct = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) / 100 : d; };

for (const [src, focus] of [...found].sort()) {
  const file = path.join(PUB, src);
  if (!fs.existsSync(file)) { console.warn(`[og] missing ${src}`); continue; }
  const buf = fs.readFileSync(file);
  const hash = crypto.createHash('sha1').update(buf).update(focus).digest('hex').slice(0, 16);
  const meta = await sharp(buf).metadata();
  const swap = meta.orientation && meta.orientation >= 5;
  const w = swap ? meta.height : meta.width, h = swap ? meta.width : meta.height;
  const needs = w / h < MIN_RATIO || buf.length > MAX_BYTES;
  if (!needs) { manifest[src] = { w, h }; continue; }

  const rel = src.replace(/^\/images\//, '').replace(/\.(jpe?g|png)$/i, '.jpg');
  const out = `/images/og/${rel}`;
  const dest = path.join(PUB, out);
  if (old[src] && old[src].hash === hash && old[src].og === out && fs.existsSync(dest)) { manifest[src] = old[src]; kept++; continue; }

  let img = sharp(buf).rotate();
  if (focus) {
    // same maths as CSS object-fit: cover + object-position: X% Y%
    const scale = Math.max(W / w, H / h);
    const sw = Math.round(w * scale), sh = Math.round(h * scale);
    const [fx, fy] = focus.trim().split(/\s+/);
    const left = Math.round((sw - W) * pct(fx, 0.5)), top = Math.round((sh - H) * pct(fy ?? fx, 0.5));
    img = img.resize(sw, sh).extract({ left: Math.min(left, sw - W), top: Math.min(top, sh - H), width: W, height: H });
  } else {
    img = img.resize(W, H, { fit: 'cover', position: sharp.strategy.attention });
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await img.jpeg({ quality: 78, mozjpeg: true, chromaSubsampling: '4:2:0' }).toFile(dest);
  manifest[src] = { og: out, w: W, h: H, hash };
  made++;
}

// remove crops nothing points to any more
const live = new Set(Object.values(manifest).map((m) => m.og).filter(Boolean));
const ogDir = path.join(PUB, 'images', 'og');
const sweep = (d) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) sweep(p); else if (!live.has('/' + path.relative(PUB, p).split(path.sep).join('/'))) fs.rmSync(p); } };
sweep(ogDir);

const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
const next = JSON.stringify(sorted, null, 1) + '\n';
if (next !== (fs.existsSync(MANIFEST) ? fs.readFileSync(MANIFEST, 'utf8') : '')) fs.writeFileSync(MANIFEST, next);
console.log(`[og] ${found.size} preview images: ${made} cropped, ${kept} crops reused, ${Object.keys(manifest).length - made - kept} used as they are.`);
