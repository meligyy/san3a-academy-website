// Responsive images.
// - imgInfo(): every JPG/PNG under public/images gets WebP copies at several widths from
//   scripts/images.mjs (run before each build). It returns the original URL (fallback), the
//   intrinsic size and the WebP srcset; with no manifest (plain `astro build`) only the original.
// - coverSet(): blog covers are also published at <name>-1200.jpg and <name>-800.jpg; it returns a
//   srcset string listing only the sizes that exist at build time.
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

const MANIFEST = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'images', '_w', 'manifest.json'), 'utf8')); } catch { return {}; }
})();

export function imgInfo(src) {
  const m = src && MANIFEST[src];
  if (!m) return { src: src ? url(src) : '', w: undefined, h: undefined, webp: undefined };
  const base = src.replace(/^\/images\//, '/images/_w/').replace(/\.(jpe?g|png)$/i, '');
  return { src: url(src), w: m.w, h: m.h, webp: m.v.map((w) => `${url(`${base}-${w}.webp`)} ${w}w`).join(', ') };
}
