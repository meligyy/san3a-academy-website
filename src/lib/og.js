// Link-preview image (og:image / twitter:image) for a page: the 1200×630 crop that
// scripts/og-images.mjs makes when the page photo is portrait or heavy, its pixel size
// (og:image:width/height, so the first share already renders a large card) and its alt text.
import path from 'node:path';
import sharp from 'sharp';
import ogImages from '../data/og-images.json';
import { programs, cases, news, posts, altFor } from './content.js';
import { t } from './url.js';

export const OG_DEFAULT = '/images/og-default.jpg';
const DEFAULT_ALT = {
  en: 'San3a Academy logo on the brand’s red stripes',
  ar: 'شعار صنعة أكاديمي على خطوط الهوية الحمراء',
};

const sizes = new Map();
async function sizeOf(src) {
  if (!sizes.has(src)) {
    sizes.set(src, sharp(path.resolve('public' + src)).metadata()
      .then((m) => (m.orientation >= 5 ? { w: m.height, h: m.width } : { w: m.width, h: m.height }))
      .catch(() => ({})));
  }
  return sizes.get(src);
}

// alt text written for each page photo (program, case study, news, blog cover), then the photo manifest
const alts = { en: null, ar: null };
function altIndex(lang) {
  if (alts[lang]) return alts[lang];
  const m = new Map();
  const put = (src, alt) => { if (src && alt && !m.has(src)) m.set(src, alt); };
  for (const p of programs) put(p.image, (p[lang] || p.en || {}).imageAlt);
  for (const c of cases) put(c.image, t(c.imageAlt, lang));
  for (const n of news) { put(n.image, t(n.imageAlt, lang) || altFor(n.image, lang)); put(n.imageWide, t(n.imageAlt, lang) || altFor(n.image, lang)); } // imageWide is a crop of image
  for (const p of posts(lang)) put(p.cover, p.coverAlt);
  return (alts[lang] = m);
}

/** article:published_time / modified_time for a blog post or news page, from its content ('' when unknown). */
export function articleDates(lang, path) {
  const full = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || '')) ? String(d).slice(0, 10) : '');
  const m = path.match(/^\/(blog|news)\/([^/]+)\/$/);
  if (!m) return { published: '', modified: '' };
  if (m[1] === 'blog') {
    const p = posts(lang).find((x) => x.slug === m[2]);
    return { published: full(p?.date), modified: full(p?.updated) };
  }
  const n = news.find((x) => x.slug === m[2]);
  return { published: full(n?.publishedAt) || full(n?.date), modified: full(n?.updatedAt) };
}

/** { src, w, h, alt } for a site-relative image path (default: the brand card). */
export async function ogImage(image, lang, alt) {
  const src = image || OG_DEFAULT;
  const crop = ogImages[src];
  const size = crop && crop.og ? { w: crop.w, h: crop.h } : crop && crop.w ? crop : await sizeOf(src);
  return {
    src: crop && crop.og ? crop.og : src,
    w: size.w,
    h: size.h,
    alt: alt || (src === OG_DEFAULT ? DEFAULT_ALT[lang] : altIndex(lang).get(src) || altFor(src, lang)) || '',
  };
}
