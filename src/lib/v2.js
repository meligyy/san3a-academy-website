// v2 information architecture (adults first): which programs lead, and which sit together in the
// "Scholarships & youth" hub. Content is unchanged; only where it appears changes.
import { programs } from './content.js';

const byOrder = (a, b) => (a.order ?? 99) - (b.order ?? 99);

/** Funded programs, kids' and educators' programs: the "Scholarships & youth" hub. */
export const isHub = (p) => !!p.funded || p.audience === 'kids' || p.audience === 'educators';

/** Paid courses, bootcamps and workshops for students and professionals (the Maker Diploma has its own place). */
export const coursePrograms = () => programs.filter((p) => !isHub(p) && p.slug !== 'maker-diploma').sort(byOrder);

/** The hub's programs: funded first, then kids, then educators. */
export const hubPrograms = () => {
  const rank = (p) => (p.funded ? 0 : p.audience === 'kids' ? 1 : 2);
  return programs.filter(isHub).sort((a, b) => rank(a) - rank(b) || byOrder(a, b));
};
