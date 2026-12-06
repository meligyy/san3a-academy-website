// Content loaders. Files are plain JSON / Markdown so the team can edit them in Pages CMS (/.pages.yml)
// or directly on GitHub; every commit triggers a cloud build.

import photoAlts from '../data/photo-alts.json';
import { fillDeep } from './figures.js';

const programModules = import.meta.glob('../content/programs/*.json', { eager: true });
const newsModules = import.meta.glob('../content/news/*.json', { eager: true });
const storyModules = import.meta.glob('../content/stories/*.json', { eager: true });
const caseModules = import.meta.glob('../content/cases/*.json', { eager: true });
const postModules = import.meta.glob('../content/blog/*/*.md', { eager: true });

const unwrap = (m) => (m && m.default ? m.default : m);

/** Approved alt text for a photo path ({en, ar} from the photo manifests); '' when none is on file. */
export const altFor = (path, lang) => {
  const a = path ? photoAlts[path] : null;
  return a ? a[lang] || a.en || '' : '';
};

export const AUDIENCES = ['kids', 'youth', 'educators'];
// What visitors see: one path for everyone who learns. Kids, youth and educator programs sit together under
// "For Learners" (/learners/), split only by stage (school age, university & careers, teachers), so a stage with
// nothing running simply disappears. Organisations have their own path (/partners/).
export const PATHS = ['learners'];
export const pathOf = (audience) => (audience === 'kids' || audience === 'youth' || audience === 'educators' ? 'learners' : audience);
export const STAGES = ['school', 'university', 'teaching'];
export const stageOf = (p) => p.stage || (p.audience === 'kids' ? 'school' : p.audience === 'educators' ? 'teaching' : 'university');

export const programs = Object.values(programModules)
  .map(unwrap)
  .map((p) => fillDeep(p)) // {{figure}} tokens from site.figures
  .filter((p) => p && p.slug && p.published !== false)
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

export const getProgram = (slug) => programs.find((p) => p.slug === slug);
/** Listed programs are on the grid: menus, catalog, home, Learners, footer, sitemap. An unlisted one
 *  (listed: false, owner 2026-12: the donor-funded calls and the kids' studios) keeps its page for campaigns,
 *  reachable by its link only, and is hidden from search engines (noindex) and from every list. */
export const isListed = (p) => !!p && p.listed !== false;
export const listedPrograms = programs.filter(isListed);
export const programsFor = (audience) => listedPrograms.filter((p) => p.audience === audience);
/** Programs on a path (learners or educators); closed programs leave the path's lists. */
export const programsOnPath = (path) => listedPrograms.filter((p) => pathOf(p.audience) === path && p.status !== 'closed');
export const featuredPrograms = () => listedPrograms.filter((p) => p.featured);

export const news = Object.values(newsModules)
  .map(unwrap)
  .filter((n) => n && n.slug && n.published !== false)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)));

export const stories = Object.values(storyModules)
  .map(unwrap)
  .filter((s) => s && s.slug && s.published !== false)
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

/** Blog posts for a language: src/content/blog/<lang>/<slug>.md */
export function posts(lang) {
  return Object.entries(postModules)
    .map(([path, mod]) => {
      const m = path.match(/blog\/(en|ar)\/([^/]+)\.md$/);
      if (!m) return null;
      const fm = mod.frontmatter || {};
      return { lang: m[1], slug: fm.slug || m[2], ...fm, Content: mod.Content, raw: mod };
    })
    .filter((p) => p && p.lang === lang && p.draft !== true)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export const BLOG_CATEGORIES = {
  electronics: { en: 'Electronics & IoT', ar: 'الإلكترونيات وإنترنت الأشياء' },
  ai: { en: 'AI & Robotics', ar: 'الذكاء الاصطناعي والروبوتات' },
  fabrication: { en: 'Digital Fabrication', ar: 'التصنيع الرقمي' },
  careers: { en: 'Careers & Skills', ar: 'الوظائف والمهارات' },
  kids: { en: 'Kids & Parents', ar: 'الأطفال وأولياء الأمور' },
  educators: { en: 'Teaching & Educators', ar: 'التعليم والمدرسين' },
  community: { en: 'Community & Impact', ar: 'المجتمع والأثر' },
};

/** Rough reading time in minutes from a Markdown module. */
export function readingTime(post) {
  if (post.readingTime) return post.readingTime;
  try {
    const raw = post.raw && post.raw.rawContent ? post.raw.rawContent() : '';
    const words = raw.split(/\s+/).filter(Boolean).length;
    return Math.max(3, Math.round(words / 200));
  } catch {
    return 5;
  }
}

/** Partner case studies: src/content/cases/<slug>.json (EN + AR), shown at /partners/cases/<slug>/ */
export const cases = Object.values(caseModules)
  .map((m) => fillDeep(m.default || m)) // {{figure}} tokens from site.figures
  .filter((c) => c && c.slug && c.published !== false)
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
export const getCase = (slug) => cases.find((c) => c.slug === slug);
