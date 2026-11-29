// Shared SEO plumbing: the site origin, absolute URLs, entity @ids and small JSON-LD builders.
// Everything that needs the origin goes through here, so the move to san3aacademy.com (SITE_ORIGIN +
// BASE_PATH from actions/configure-pages) changes canonicals, hreflang and schema in one place.
import { url, lp } from './url.js';
import { site } from '../data/site.js';

// astro.config.mjs always sets `site` (and a CI build without SITE_ORIGIN fails), so this is only a
// last-resort default for tools that call seo() without Astro.site.
export const ORIGIN_FALLBACK = 'https://meligyy.github.io';

// The one name of the organisation entity, in every language; the Arabic name is an alternateName.
// (Google shows one site name per domain, so title suffixes, og:site_name and schema must agree.)
export const BRAND = site.name.en;
export const BRAND_ALT = [site.name.ar, 'San3a'];

/** JSON for a <script type="application/ld+json">: '<' escaped so CMS text can never close the tag. */
export const ldjson = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');

/**
 * <title> text: the brand suffix only when it fits. Google cuts titles at ~600px (≈60 Latin
 * characters), so on a long title the suffix would push the page's own words (city, audience) out
 * of view; the site name is shown separately in results anyway.
 */
export const TITLE_MAX = 60;
export function pageTitle(title, lang) {
  if (title.includes(site.name.en) || title.includes(site.name.ar)) return title;
  const full = `${title} | ${site.name[lang] || BRAND}`;
  return full.length <= TITLE_MAX ? full : title;
}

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
    home,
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
    /** The organisation (#org), built only from published facts in src/data/site.js. */
    orgNode() {
      const v = site.venue;
      const phone = site.phone || (site.whatsapp ? `+${site.whatsapp}` : '');
      const parentUrl = site.parent.url && !/\.workers\.dev\b/.test(site.parent.url) ? site.parent.url : ''; // preview hosts are not an identity
      return {
        '@type': 'EducationalOrganization',
        '@id': orgId,
        name: BRAND,
        alternateName: BRAND_ALT,
        url: home,
        logo: { '@type': 'ImageObject', '@id': `${home}#logo`, url: abs(url('/images/brand/logo-full-colour.png')), width: 900, height: 506, caption: BRAND },
        image: { '@id': `${home}#logo` },
        description: site.description.en,
        email: site.email,
        ...(phone ? { telephone: phone } : {}),
        address: {
          '@type': 'PostalAddress',
          streetAddress: v.street.en,
          addressLocality: v.locality.en,
          addressRegion: v.region.en,
          addressCountry: v.country,
        },
        ...(site.mapUrl ? { hasMap: site.mapUrl } : {}),
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'admissions',
          email: site.email,
          ...(phone ? { telephone: phone } : {}),
          url: abs(lp('en', '/contact/')),
          availableLanguage: ['ar', 'en'],
        },
        knowsLanguage: ['ar', 'en'],
        parentOrganization: { '@type': 'Organization', name: site.parent.name, ...(parentUrl ? { url: parentUrl } : {}) },
        sameAs: Object.values(site.socials).filter(Boolean),
      };
    },
    /** The website (#website): the input Google's site-name system reads. No SearchAction: the site has no search results URL. */
    websiteNode() {
      return {
        '@type': 'WebSite',
        '@id': websiteId,
        url: home,
        name: BRAND,
        alternateName: BRAND_ALT,
        inLanguage: ['en', 'ar'],
        publisher: { '@id': orgId },
      };
    },
  };
}
