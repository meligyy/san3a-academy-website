// RSS 2.0 feeds of the blog (posts + news), one per language: /blog/rss.xml and /ar/blog/rss.xml.
// For feed readers, aggregators and newsletter tools (e.g. RSS-to-email); every page links its
// language's feed from <head>. Dates come from the content, so the feed only changes when it does.
import fs from 'node:fs';
import path from 'node:path';
import { posts, news, BLOG_CATEGORIES } from './content.js';
import { seo, BRAND } from './seo.js';
import { url, t } from './url.js';
import { site } from '../data/site.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fullDay = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || '')) ? String(d).slice(0, 10) : '');
const rfc822 = (d) => new Date(`${d}T00:00:00Z`).toUTCString();

export function feed(astroSite, lang) {
  const S = seo(astroSite);
  const ar = lang === 'ar';
  const enclosure = (src) => {
    if (!src) return '';
    try {
      const size = fs.statSync(path.resolve('public' + src)).size;
      return `<enclosure url="${esc(S.abs(url(src)))}" length="${size}" type="${/\.png$/i.test(src) ? 'image/png' : 'image/jpeg'}"/>`;
    } catch { return ''; }
  };
  const items = [
    ...posts(lang).map((p) => ({
      title: p.title,
      link: S.page(lang, `/blog/${p.slug}/`),
      date: fullDay(p.date),
      description: p.description,
      category: BLOG_CATEGORIES[p.category] ? BLOG_CATEGORIES[p.category][lang] : '',
      image: p.cover,
    })),
    ...news.map((n) => ({
      title: t(n.title, lang),
      link: S.page(lang, `/news/${n.slug}/`),
      date: fullDay(n.publishedAt) || fullDay(n.date),
      description: t(n.summary, lang),
      category: ar ? 'أخبار وفعاليات' : 'News & events',
      image: n.imageWide || n.image,
    })),
  ].filter((i) => i.title && i.date).sort((a, b) => b.date.localeCompare(a.date));

  const self = S.page(lang, '/blog/rss.xml').replace(/\/$/, '');
  const title = ar ? `مدونة ${site.name.ar}` : `${BRAND} blog`;
  const description = ar
    ? 'أدلة ومقالات وأخبار من صنعة أكاديمي عن التصنيع الرقمي والإلكترونيات والبرمجة والتعلّم بالتصنيع.'
    : 'Guides, articles and news from San3a Academy on digital fabrication, electronics, code and learning by making.';
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${esc(title)}</title>
<link>${esc(S.page(lang, '/blog/'))}</link>
<atom:link href="${esc(self)}" rel="self" type="application/rss+xml"/>
<description>${esc(description)}</description>
<language>${ar ? 'ar' : 'en'}</language>
${items[0] ? `<lastBuildDate>${rfc822(items[0].date)}</lastBuildDate>\n` : ''}<image><url>${esc(S.abs(url('/icon-512.png')))}</url><title>${esc(title)}</title><link>${esc(S.page(lang, '/blog/'))}</link></image>
${items.map((i) => `<item><title>${esc(i.title)}</title><link>${esc(i.link)}</link><guid isPermaLink="true">${esc(i.link)}</guid><pubDate>${rfc822(i.date)}</pubDate>${i.category ? `<category>${esc(i.category)}</category>` : ''}<description>${esc(i.description)}</description>${enclosure(i.image)}</item>`).join('\n')}
</channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
