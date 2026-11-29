// Headline program figures (site.figures) as {{tokens}} in content, so a figure is changed in one place.
// Tokens: {{girlsMake}} {{girlsMakePeriod}} {{makerDiploma}} {{makerDiplomaSince}} {{eduMakers}}.
// Digits: English is always Western. Arabic prose gets Arabic-Indic digits, except stat numbers (`n`) and
// stat headlines (case-study `title`), which stay Western so they match the big counters beside them.
import { site } from '../data/site.js';

const AR = '٠١٢٣٤٥٦٧٨٩';
export const arDigits = (s) => String(s).replace(/[0-9]/g, (d) => AR[+d]);

const F = site.figures || {};
const TOKENS = {
  girlsMake: F.girlsMake?.n,
  girlsMakePeriod: F.girlsMake?.period,
  makerDiploma: F.makerDiploma?.n,
  makerDiplomaSince: F.makerDiploma?.since,
  eduMakers: F.eduMakers?.n,
};
// stat numbers stay Western on Arabic pages; titles follow the Arabic prose around them
const LATIN_KEYS = new Set(['n']);

/** Replace {{tokens}} in one string. `latin` keeps Western digits on Arabic pages. */
export function fill(str, lang = 'en', latin = false) {
  if (typeof str !== 'string' || str.indexOf('{{') < 0) return str;
  return str.replace(/\{\{(\w+)\}\}/g, (m, k) => {
    if (TOKENS[k] == null) return m;
    const v = String(TOKENS[k]);
    return lang === 'ar' && !latin ? arDigits(v) : v;
  });
}

/** Fill every string in a content object. Keys `en`/`ar` set the language of their subtree;
 *  `lang` is the language for strings outside them (null: shared fields, treated as English). */
export function fillDeep(value, lang = null, key = '') {
  if (typeof value === 'string') return fill(value, lang || 'en', LATIN_KEYS.has(key));
  if (Array.isArray(value)) return value.map((v) => fillDeep(v, lang, key));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = fillDeep(v, k === 'en' || k === 'ar' ? k : lang, k === 'en' || k === 'ar' ? key : k);
    return out;
  }
  return value;
}
