// sitemap.xml: every page in both languages, with hreflang pairs and a <lastmod> wherever a real date
// exists. Dates come from the content itself first (blog `updated`/`date`, news `updatedAt`/
// `publishedAt`, an optional `updated` on program and case JSON), then from the last commit that
// touched the page's content file (CI checks out the full history for this; a shallow clone would give
// every file the same date, so then no git dates are used at all). Hub pages take the newest date of
// what they list. A page with no date gets no <lastmod> — never the build date.
import { execFileSync } from 'node:child_process';
import { listedPrograms as programs, news, posts, cases } from '../lib/content.js'; // unlisted programs stay out
import { seo } from '../lib/seo.js';
import { journals } from '../lib/journals.js';

// Top-level pages: every non-dynamic src/pages/**/index.astro (English routes; Arabic twins under /ar/)
const STATIC = Object.keys(import.meta.glob('./**/index.astro'))
  .map((f) => f.replace(/^\.\//, '/').replace(/index\.astro$/, ''))
  .filter((p) => !p.startsWith('/ar/') && !p.includes('[') && p !== '/login/') // the sign-in page is noindex
  .sort();
const AR_STATIC = new Set(Object.keys(import.meta.glob('./ar/**/index.astro')).map((f) => f.replace(/^\.\/ar\//, '/').replace(/index\.astro$/, '')));

// --- dates -----------------------------------------------------------------------------------------
const day = (d) => { const m = String(d || '').match(/^\d{4}-\d{2}-\d{2}/); return m ? m[0] : ''; }; // full dates only
const newest = (...ds) => ds.flat().map(day).filter(Boolean).sort().pop() || '';

/** Last-commit date (YYYY-MM-DD) per repository file under src/, or {} when history isn't available. */
function gitDates() {
  try {
    const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
    if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') return {};
    const out = {};
    let date = '';
    for (const line of git('log', '--format=>%cs', '--name-only', '--', 'src/content', 'src/views').split('\n')) {
      if (line.startsWith('>')) date = line.slice(1);
      else if (line && !out[line]) out[line] = date; // newest commit comes first
    }
    return out;
  } catch {
    return {};
  }
}
const GIT = gitDates();
const fileDate = (f) => GIT[f] || '';
const programFile = Object.fromEntries(Object.entries(import.meta.glob('../content/programs/*.json', { eager: true })).map(([f, m]) => [(m.default || m).slug, f.replace('../', 'src/')]));
const caseFile = Object.fromEntries(Object.entries(import.meta.glob('../content/cases/*.json', { eager: true })).map(([f, m]) => [(m.default || m).slug, f.replace('../', 'src/')]));
const storyFiles = Object.keys(import.meta.glob('../content/stories/*.json')).map((f) => f.replace('../', 'src/'));

const progDate = (p) => newest(p.updated, fileDate(programFile[p.slug]));
const caseDate = (c) => newest(c.updated, fileDate(caseFile[c.slug]));
const newsDate = (n) => newest(n.updatedAt || n.publishedAt || n.date);
const postDate = (p) => newest(p.updated || p.date);
const page = (name) => fileDate(`src/content/pages/${name}.json`);
const view = (name) => fileDate(`src/views/${name}.astro`); // pages whose copy lives in the template

const allPosts = [...posts('en'), ...posts('ar')];
const HUB = {
  '/': () => newest(page('home'), allPosts.map(postDate).sort().slice(-3), news.slice(0, 1).map(newsDate), programs.filter((p) => p.featured).map(progDate)),
  '/programs/': () => newest(programs.map(progDate)),
  '/learners/': () => newest(page('audiences'), programs.map(progDate)),
  '/about/': () => page('about'),
  '/impact/': () => page('impact'),
  '/partners/': () => newest(page('partners'), cases.map(caseDate)),
  '/partners/cases/': () => newest(cases.map(caseDate)),
  '/stories/': () => newest(storyFiles.map(fileDate)),
  '/news/': () => newest(news.map(newsDate)),
  '/blog/': () => newest(allPosts.map(postDate)),
  '/contact/': () => view('ContactView'),
};

export function GET({ site }) {
  const S = seo(site);
  const en = (p) => S.page('en', p);
  const ar = (p) => S.page('ar', p);
  const entry = (loc, alts, lastmod) => `<url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}${alts.map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${h}"/>`).join('')}</url>`;
  const pair = (p, dEn, dAr = dEn, hasAr = true) => {
    const alts = hasAr ? [['en', en(p)], ['ar', ar(p)], ['x-default', en(p)]] : [];
    return [entry(en(p), alts, dEn), ...(hasAr ? [entry(ar(p), alts, dAr)] : [])];
  };

  const urls = [];
  for (const p of STATIC) urls.push(...pair(p, HUB[p] ? HUB[p]() : '', undefined, AR_STATIC.has(p)));
  for (const p of programs) urls.push(...pair(`/programs/${p.slug}/`, progDate(p)));
  for (const n of news) urls.push(...pair(`/news/${n.slug}/`, newsDate(n)));
  for (const c of cases) urls.push(...pair(`/partners/cases/${c.slug}/`, caseDate(c)));
  // blog posts: each language has its own dates; a post without a translation has no hreflang pair
  const enPosts = posts('en'), arPosts = posts('ar');
  for (const p of enPosts) {
    const twin = arPosts.find((a) => a.slug === p.slug);
    urls.push(...pair(`/blog/${p.slug}/`, postDate(p), twin ? postDate(twin) : '', !!twin));
  }
  for (const a of arPosts.filter((a) => !enPosts.some((e) => e.slug === a.slug))) urls.push(entry(ar(`/blog/${a.slug}/`), [], postDate(a)));
  // Maker Journals: every journal page except the very short ones (noindex)
  for (const j of journals.filter((x) => !x.thin)) urls.push(...pair(`/blog/journals/${j.slug}/`, ''));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('')}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
}
