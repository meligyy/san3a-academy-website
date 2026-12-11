// Maker Journals importer, step 7 (after covers.mjs): link-preview images, public/journals/<slug>/og.jpg.
// Link-preview images for the journal pages: a 1200x630 crop of the cover (or of the larger original the
// importer downloaded), centred on the busiest part; covers smaller than 600x315 get none (the brand card is used).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const require = createRequire(path.join(REPO, 'package.json'));
const sharp = require('sharp');

let n = 0, none = 0;
for (const f of fs.readdirSync(`${REPO}/src/content/journals`)) {
  const cf = `${REPO}/src/content/journals/${f}`;
  const j = JSON.parse(fs.readFileSync(cf, 'utf8'));
  delete j.og;
  if (j.cover) {
    const src = `${REPO}/public${j.cover.src}`;
    const m = await sharp(src).metadata();
    if (m.width >= 600 && m.height >= 315) {
      const out = `/journals/${j.slug}/og.jpg`;
      await sharp(src).resize(1200, 630, { fit: 'cover', position: sharp.strategy.attention }).jpeg({ quality: 74, progressive: true, mozjpeg: true }).toFile(`${REPO}/public${out}`);
      j.og = out; n++;
    } else none++;
  } else none++;
  fs.writeFileSync(cf, JSON.stringify(j, null, 1) + '\n');
}
console.log('og images', n, 'without (brand card)', none);
