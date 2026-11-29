// SEO checks on the built site (CI runs this after the build; a failure stops the deploy).
//   OUT_DIR=dist BASE_PATH=/repo SITE_ORIGIN=https://example.org node scripts/check-seo.mjs
// Errors (exit 1): a page missing from sitemap.xml or a sitemap URL with no page; a canonical that is
// missing, duplicated or not the page's own URL (e.g. the wrong origin); hreflang that doesn't point
// back; lang/dir not matching the /ar/ prefix; a missing <title>/description; JSON-LD that doesn't
// parse; an og:image that doesn't exist in the build.
// Warnings (printed only): titles over 65 characters, descriptions outside 70–170, og:image without size.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const DIST = resolve(process.env.OUT_DIR || 'dist');
const BASE = (process.env.BASE_PATH || '/').replace(/\/$/, '');
const ORIGIN = (process.env.SITE_ORIGIN || 'https://meligyy.github.io').replace(/\/$/, '');
const ROOT = ORIGIN + BASE + '/';

const errors = [], warnings = [];
const err = (page, msg) => errors.push(`${page}: ${msg}`);
const warn = (page, msg) => warnings.push(`${page}: ${msg}`);
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`)); return m ? decode(m[1]) : null; };
const tags = (html, re) => [...html.matchAll(re)].map((m) => m[0]);

// ---- pages ----------------------------------------------------------------------------------
const pages = new Map(); // absolute URL → { file, html }
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f === 'index.html') {
      const html = readFileSync(p, 'utf8');
      if (/http-equiv="refresh"/i.test(html)) continue; // redirect stubs (astro.config.mjs → redirects)
      const route = p.slice(DIST.length).replace(/\\/g, '/').replace(/index\.html$/, '');
      pages.set(ORIGIN + BASE + route, { file: p, html, route });
    }
  }
})(DIST);

// ---- sitemap parity -------------------------------------------------------------------------
const sitemapFile = join(DIST, 'sitemap.xml');
const locs = existsSync(sitemapFile) ? [...readFileSync(sitemapFile, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1])) : [];
if (!locs.length) err('sitemap.xml', 'missing or empty');
const inSitemap = new Set(locs);
for (const u of locs) if (!pages.has(u)) err('sitemap.xml', `lists ${u}, which is not a built page`);

// ---- per page -------------------------------------------------------------------------------
const alternates = new Map(); // url → { lang: href }
for (const [u, { html, route }] of pages) {
  const head = html.split('</head>')[0];
  const noindex = /<meta name="robots" content="[^"]*noindex/i.test(head);
  if (!noindex && !inSitemap.has(u)) err(route, 'not in sitemap.xml');

  const canon = tags(head, /<link rel="canonical"[^>]*>/g);
  if (canon.length !== 1) err(route, `${canon.length} canonical links`);
  else if (!noindex && attr(canon[0], 'href') !== u) err(route, `canonical is ${attr(canon[0], 'href')}, expected ${u}`);
  const ogUrl = tags(head, /<meta property="og:url"[^>]*>/g)[0];
  if (!noindex && ogUrl && attr(ogUrl, 'content') !== u) err(route, `og:url is ${attr(ogUrl, 'content')}`);

  const isAr = route.startsWith('/ar/');
  const htmlTag = (html.match(/<html[^>]*>/) || [''])[0];
  if (attr(htmlTag, 'lang') !== (isAr ? 'ar' : 'en') && route !== '/404.html') err(route, `lang="${attr(htmlTag, 'lang')}"`);
  if (attr(htmlTag, 'dir') !== (isAr ? 'rtl' : 'ltr') && route !== '/404.html') err(route, `dir="${attr(htmlTag, 'dir')}"`);

  const title = (head.match(/<title>([^<]*)<\/title>/) || [])[1];
  if (!title) err(route, 'no <title>');
  else if (decode(title).length > 65) warn(route, `title is ${decode(title).length} characters: "${decode(title)}"`);
  const desc = tags(head, /<meta name="description"[^>]*>/g)[0];
  const d = desc ? attr(desc, 'content') : '';
  if (!d) err(route, 'no meta description');
  else if (!noindex && (d.length < 70 || d.length > 170)) warn(route, `description is ${d.length} characters`);

  const alts = {};
  for (const t of tags(head, /<link rel="alternate" hreflang="[^"]*"[^>]*>/g)) alts[attr(t, 'hreflang')] = attr(t, 'href');
  if (Object.keys(alts).length) alternates.set(u, alts);

  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { err(route, `JSON-LD does not parse (${e.message})`); }
  }

  const ogImg = tags(head, /<meta property="og:image"[^>]*>/g)[0];
  if (!noindex) {
    if (!ogImg) err(route, 'no og:image');
    else {
      const src = attr(ogImg, 'content');
      if (!src.startsWith(ORIGIN + BASE + '/')) err(route, `og:image is not on ${ORIGIN + BASE}: ${src}`);
      else if (!existsSync(join(DIST, decodeURIComponent(src.slice((ORIGIN + BASE).length))))) err(route, `og:image ${src} is not in the build`);
      if (!/og:image:width/.test(head)) warn(route, 'og:image has no width/height');
    }
  }
}

// ---- hreflang reciprocity -------------------------------------------------------------------
for (const [u, alts] of alternates) {
  for (const [lang, href] of Object.entries(alts)) {
    if (lang === 'x-default') continue;
    const back = alternates.get(href);
    if (!pages.has(href)) err(new URL(u).pathname, `hreflang ${lang} → ${href} is not a built page`);
    else if (!back || !Object.values(back).includes(u)) err(new URL(u).pathname, `hreflang ${lang} → ${href} does not link back`);
  }
}

for (const w of warnings) console.log('warn ', w);
for (const e of errors) console.log('ERROR', e);
console.log(`${errors.length ? 'FAILED' : 'OK'} — ${pages.size} pages, ${locs.length} sitemap URLs checked against ${ROOT}; ${errors.length} errors, ${warnings.length} warnings.`);
process.exit(errors.length ? 1 : 0);
