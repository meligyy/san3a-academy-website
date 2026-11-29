// Base-path aware URL helpers (GitHub Pages serves the site under /<repo>/ until a custom domain is set).
const RAW = import.meta.env.BASE_URL || '/';
export const BASE = RAW.endsWith('/') ? RAW.slice(0, -1) : RAW;

/** Prefix an absolute site path with the deploy base. */
export function url(path = '/') {
  if (/^(https?:|mailto:|tel:|#)/.test(path)) return path;
  const p = path.startsWith('/') ? path : '/' + path;
  return (BASE + p) || '/';
}

/** Path for a page in a given language. English is the default (no prefix); Arabic lives under /ar. */
export function lp(lang, path = '/') {
  const p = path.startsWith('/') ? path : '/' + path;
  if (lang === 'ar') return url(p === '/' ? '/ar/' : '/ar' + p);
  return url(p);
}

/** Pick a bilingual value: obj.en / obj.ar, or {en, ar} objects, falling back to English. */
export function t(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return value;
  return value[lang] ?? value.en ?? '';
}

export const dir = (lang) => (lang === 'ar' ? 'rtl' : 'ltr');

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** Format a number for display. Arabic pages keep Western digits for numbers in stats (matches brand posts) unless arabicDigits=true. */
export function num(n, lang, arabicDigits = false) {
  if (n == null || n === '') return '';
  const s = typeof n === 'number' ? n.toLocaleString('en-US') : String(n);
  if (lang === 'ar' && arabicDigits) return s.replace(/[0-9]/g, (d) => AR_DIGITS[+d]);
  return s;
}
/** The label under a (Western-digit) stat number: on Arabic pages its digits turn Western too, so one stat
 *  never mixes the two systems ("372 · خريجة، 2022–2026"). Running prose elsewhere keeps Arabic-Indic. */
export const statLabel = (s, lang) => (lang === 'ar' && s ? String(s).replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d)) : s);
/** Index numerals (01, 02 … steps, modules, principles) follow the page's prose digits; Arabic drops the
 *  leading zero (a zero-padded "٠١" reads as a dot before the digit). */
export const idx = (i, lang, pad = 0) => num(pad && lang !== 'ar' ? String(i).padStart(pad, '0') : String(i), lang, true);

// Date label: full date for YYYY-MM-DD, month + year for YYYY-MM (when the exact day isn't known).
export const fmtDate = (d, lang) => {
  if (!d) return '';
  const s = String(d);
  const monthOnly = /^\d{4}-\d{2}$/.test(s);
  return new Date(monthOnly ? s + '-01' : s).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', monthOnly ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' });
};

// Counters: is this stat a percentage, and its fill fraction (0–1) for the progress bar.
const PCT_AR = '٠١٢٣٤٥٦٧٨٩';
export const pctOf = (text) => {
  const latin = String(text || '').replace(/[٠-٩]/g, (c) => String(PCT_AR.indexOf(c))).replace(/[,٬]/g, '');
  const m = latin.match(/^\D{0,3}(\d+(?:\.\d+)?)\s*[%٪]\s*$/);
  return m ? Math.min(1, parseFloat(m[1]) / 100) : null;
};
