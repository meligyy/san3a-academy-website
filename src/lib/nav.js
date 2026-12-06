// Navigation helpers shared by the header, footer and 404 page.
import { AUDIENCES, PATHS, STAGES, stageOf, listedPrograms as programs, programsFor, programsOnPath } from './content.js';
import { site } from '../data/site.js';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const arDigits = (n) => String(n).replace(/[0-9]/g, (d) => AR_DIGITS[+d]);

/** Short program name for menus. Arabic titles drop a trailing Latin parenthetical such as
 *  "(IoT Explorers)": it doubles the length and splits across lines in RTL. `navTitle` in the
 *  program JSON overrides this. */
export function navTitle(p, lang) {
  const c = p[lang] || p.en;
  if (c.navTitle) return c.navTitle;
  if (lang === 'ar') return c.title.replace(/\s*\([A-Za-z0-9][^()]*\)\s*$/, '');
  return c.title;
}

/** "7 programs" / "٧ برامج" (Arabic: 1 واحد · 2 dual · 3–10 plural · 11+ singular). */
export function programCount(n, lang) {
  if (lang !== 'ar') return `${n} ${n === 1 ? 'program' : 'programs'}`;
  if (n === 0) return 'مفيش برامج';
  if (n === 1) return 'برنامج واحد';
  if (n === 2) return 'برنامجين';
  const m = n % 100;
  return `${arDigits(n)} ${m >= 3 && m <= 10 ? 'برامج' : 'برنامج'}`;
}

/** One-line menu meta: "Diploma · 3 months". */
export function programMeta(p, lang, L) {
  const c = p[lang] || p.en;
  const len = String(c.duration || '').split(/\s[·+]\s/)[0].trim();
  return [L[`type_${p.type}`], len].filter(Boolean).join(' · ');
}

/** Does the program take applications through an embedded form (vs. registering interest)? */
export function hasApplyForm(p, lang) {
  const entry = p && p.tally ? (site.tally[p.tally.form] ?? p.tally.form) : null;
  if (!entry) return false;
  return typeof entry === 'object' ? !!(entry[lang] || entry.en || entry.ar) : true;
}

/** Product types in menu order: the flagship diploma, then bootcamps, courses and workshops (owner, 2026-12). */
export const TYPES = ['diploma', 'bootcamp', 'course', 'workshop'];
const typeRank = (p) => { const i = TYPES.indexOf(p.type); return (i < 0 ? TYPES.length : i) * 1000 + (p.order ?? 99); };
/** Programs menu columns: one per product type; a type with nothing listed has no column. */
export const audienceGroups = () => {
  const list = programsOnPath('learners');
  const types = [...TYPES, ...new Set(list.map((p) => p.type).filter((t) => !TYPES.includes(t)))];
  return types.map((key) => ({ key, items: list.filter((p) => p.type === key).sort((a, b) => typeRank(a) - typeRank(b)) })).filter((g) => g.items.length);
};
/** Phone menu: one group per path (Learners), its programs in the same type order as the Programs menu. */
export const pathGroups = () => PATHS.map((key) => ({ key, items: [...programsOnPath(key)].sort((a, b) => typeRank(a) - typeRank(b)) })).filter((g) => g.items.length);

/** Footer program list: at least one program per audience, then the next featured ones,
 *  shown grouped by audience (kids → youth → educators). */
export function footerPrograms(max = 6) {
  const featured = programs.filter((p) => p.featured && p.status !== 'closed');
  const pick = AUDIENCES.map((a) => featured.find((p) => p.audience === a)).filter(Boolean);
  for (const p of featured) { if (pick.length >= max) break; if (!pick.includes(p)) pick.push(p); }
  const rank = (p) => AUDIENCES.indexOf(p.audience) * 1000 + (p.order ?? 99);
  return pick.sort((a, b) => rank(a) - rank(b));
}

/** aria-current for a link: 'page' on the page itself, 'true' inside its section
 *  (e.g. Blog on a blog post). Pass the sibling hrefs so only the most specific one matches. */
export function currentFor(path, href, siblings = []) {
  if (path === href) return 'page';
  if (href === '/' || !path.startsWith(href)) return undefined;
  const longer = siblings.some((h) => h !== href && h.length > href.length && path.startsWith(h));
  return longer ? undefined : 'true';
}
