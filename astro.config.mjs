// @ts-check
import { defineConfig } from 'astro/config';
import rehypeTableScroll from './src/lib/rehype-table-scroll.mjs';

// GitHub Actions passes BASE_PATH / SITE_ORIGIN from actions/configure-pages.
// Locally (or on a custom domain) they default to the site root.
const base = process.env.BASE_PATH && process.env.BASE_PATH !== '' ? process.env.BASE_PATH : '/';
// A CI build without SITE_ORIGIN would ship canonicals, hreflang, og:url and schema @ids on the wrong
// origin, so fail loudly instead of guessing. Local builds keep the old default (they are never deployed).
if (process.env.CI && !process.env.SITE_ORIGIN) {
  throw new Error('SITE_ORIGIN is not set. In GitHub Actions it comes from actions/configure-pages (steps.pages.outputs.origin).');
}
const site = process.env.SITE_ORIGIN || 'https://meligyy.github.io';
// Astro doesn't add the base path to redirect targets, so do it here (a no-op once base is '/').
const to = (p) => base.replace(/\/$/, '') + p;

export default defineConfig({
  site,
  base,
  // OUT_DIR lets a preview build go somewhere other than ./dist (CI uses the default).
  outDir: process.env.OUT_DIR || './dist',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  compressHTML: true,
  // blog tables scroll sideways inside a keyboard-reachable, labelled region (see the plugin)
  markdown: { rehypePlugins: [rehypeTableScroll] },
  // URLs of the previous san3aacademy.com site (its sitemap, Jan 2026), so old links, bios and QR codes
  // land on the matching page after the domain cutover. Static builds write a 0-second meta-refresh
  // with a canonical to the target, which search engines treat as a permanent redirect.
  // Add any other old URL that still gets traffic here (README → "Domain cutover").
  redirects: {
    '/edumakers-diploma': to('/programs/edumakers/'),
    '/get-in-touch': to('/contact/'),
    '/learning-experiences': to('/programs/'),
    // Kids, Youth and Educators became one path, For Learners (2026-12); the old pages open it at the matching stage
    '/kids': to('/learners/?stage=school'),
    '/youth': to('/learners/?stage=university'),
    '/ar/kids': to('/ar/learners/?stage=school'),
    '/ar/youth': to('/ar/learners/?stage=university'),
    '/educators': to('/learners/?stage=teaching'),
    '/ar/educators': to('/ar/learners/?stage=teaching'),
  },
});
