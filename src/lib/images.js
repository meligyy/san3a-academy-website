// Responsive cover images: covers are published at <name>.jpg (1600w) plus <name>-1200.jpg and
// <name>-800.jpg. coverSet() returns a srcset string listing only the sizes that exist at build time.
import fs from 'node:fs';
import path from 'node:path';
import { url } from './url.js';

const PUBLIC_DIR = path.resolve('public');

export function coverSet(cover) {
  if (!cover) return undefined;
  const m = cover.match(/^(.*)\.(jpe?g|png|webp)$/i);
  if (!m) return undefined;
  const sizes = [[`${m[1]}-800.${m[2]}`, 800], [`${m[1]}-1200.${m[2]}`, 1200]]
    .filter(([p]) => fs.existsSync(path.join(PUBLIC_DIR, p)));
  if (!sizes.length) return undefined;
  return [...sizes.map(([p, w]) => `${url(p)} ${w}w`), `${url(cover)} 1600w`].join(', ');
}
