import { seo } from '../lib/seo.js';
// Crawlers only read /robots.txt at the domain root, so this file takes effect once the site is served
// from san3aacademy.com (on meligyy.github.io/<repo>/ it is ignored; the sitemap is submitted directly).
export function GET({ site }) {
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${seo(site).home}sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain' } });
}
