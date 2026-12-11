// Maker Journals importer, step 7 (after covers.mjs): link-preview images, public/journals/<slug>/og.jpg.
// Link-preview images for the journal pages: a 1200x630 crop of the cover centred on the busiest part (a tall
// cover is shown whole on a blurred copy of itself); covers smaller than 600x315 get none (the brand card is used).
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
      if (m.height / m.width > 1.1) {
        // a tall photo: shown whole, on a blurred, darker copy of itself (a 1200x630 crop would keep only a slice)
        const bg = await sharp(src).resize(1200, 630, { fit: 'cover' }).blur(28).modulate({ brightness: 0.72 }).toBuffer();
        const fg = await sharp(src).resize({ width: 1200, height: 630, fit: 'inside' }).toBuffer();
        const fm = await sharp(fg).metadata();
        await sharp(bg).composite([{ input: fg, left: Math.round((1200 - fm.width) / 2), top: Math.round((630 - fm.height) / 2) }])
          .jpeg({ quality: 74, progressive: true, mozjpeg: true }).toFile(`${REPO}/public${out}`);
      } else {
        await sharp(src).resize(1200, 630, { fit: 'cover', position: sharp.strategy.attention }).jpeg({ quality: 74, progressive: true, mozjpeg: true }).toFile(`${REPO}/public${out}`);
      }
      j.og = out; n++;
    } else none++;
  } else none++;
  fs.writeFileSync(cf, JSON.stringify(j, null, 1) + '\n');
}
console.log('og images', n, 'without (brand card)', none);
