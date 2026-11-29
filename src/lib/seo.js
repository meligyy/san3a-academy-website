// Shared SEO plumbing: the site origin, absolute URLs, entity @ids and small JSON-LD builders.
// Everything that needs the origin goes through here, so the move to san3aacademy.com (SITE_ORIGIN +
// BASE_PATH from actions/configure-pages) changes canonicals, hreflang and schema in one place.
import { url, lp } from './url.js';

export const ORIGIN_FALLBACK = 'https://meligyy.github.io';

// pass Astro.site
export function seo(astroSite) {
  const origin = astroSite ? astroSite.origin : ORIGIN_FALLBACK;
  const abs = (p) => origin + p;                 // p already includes the base path (url()/lp())
  const home = abs(url('/'));
  const orgId = `${home}#org`;
  const websiteId = `${home}#website`;
  return {
    origin,
    abs,
    page: (lang, path) => abs(lp(lang, path)),   // absolute URL of a language-neutral path
    orgId,
    websiteId,
    orgRef: { '@id': orgId },
    websiteRef: { '@id': websiteId },
    // items: [{ label, href? }] with language-neutral hrefs; the last item is the current page
    breadcrumbLd(lang, items) {
      return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((it, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: it.label,
          ...(it.href ? { item: abs(lp(lang, it.href)) } : {}),
        })),
      };
    },
  };
}
