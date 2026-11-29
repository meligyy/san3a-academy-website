// Date helpers for the blog and News & Events (run at build time).
// Content dates are Cairo calendar dates: 'YYYY-MM-DD', or 'YYYY-MM' when only the month is known
// (month-only dates are never padded with a guessed day).

const FULL = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;
const locale = (lang) => (lang === 'ar' ? 'ar-EG' : 'en-GB');

/** UTC offset of Cairo on a given day ('+02:00', or '+03:00' in Egyptian summer time). */
function cairoOffset(day) {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', timeZoneName: 'longOffset' })
      .formatToParts(new Date(day + 'T12:00:00Z')).find((p) => p.type === 'timeZoneName')?.value || '';
    const m = name.match(/[+-]\d{2}:\d{2}/);
    return m ? m[0] : '+02:00';
  } catch {
    return '+02:00';
  }
}

/** ISO 8601 with Cairo's offset for structured data: '2026-11-18' → '2026-11-18T00:00:00+02:00'. Month-only → undefined. */
export function isoCairo(d) {
  const s = String(d || '');
  return FULL.test(s) ? `${s}T00:00:00${cairoOffset(s)}` : undefined;
}

/** 'upcoming' | 'today' | 'past' for an event day in Cairo, or null without a full date. */
export function eventState(d, now = new Date()) {
  const iso = isoCairo(d);
  if (!iso) return null;
  const start = new Date(iso).getTime();
  const t = now.getTime();
  if (t < start) return 'upcoming';
  return t < start + 864e5 ? 'today' : 'past';
}

/** Compact card date: '26 Nov 2026', or 'Nov 2026' for month-only dates (Arabic: Arabic-Indic digits). */
export function shortDate(d, lang) {
  const s = String(d || '');
  if (FULL.test(s)) return new Date(s + 'T12:00:00Z').toLocaleDateString(locale(lang), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  if (MONTH.test(s)) return new Date(s + '-01T12:00:00Z').toLocaleDateString(locale(lang), { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return '';
}

/** Event date with weekday: 'Monday 14 December 2026' / 'الاتنين ١٤ ديسمبر ٢٠٢٦'. */
export function longDate(d, lang) {
  const s = String(d || '');
  if (!FULL.test(s)) return '';
  return new Date(s + 'T12:00:00Z').toLocaleDateString(locale(lang), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Day and month for the calendar block on event cards. */
export function dayMonth(d, lang) {
  const s = String(d || '');
  if (!FULL.test(s)) return null;
  const dt = new Date(s + 'T12:00:00Z');
  return {
    day: dt.toLocaleDateString(locale(lang), { day: 'numeric', timeZone: 'UTC' }),
    month: dt.toLocaleDateString(locale(lang), { month: 'short', timeZone: 'UTC' }),
  };
}

/** '8 min read' / '٨ دقائق قراءة' (Arabic: Arabic-Indic digits, like the dates beside it; دقيقة from 11 up). */
export function readingLabel(min, lang) {
  if (lang !== 'ar') return `${min} min read`;
  const n = Number(min);
  const digits = String(min).replace(/[0-9]/g, (c) => '٠١٢٣٤٥٦٧٨٩'[+c]);
  return `${digits} ${n >= 3 && n <= 10 ? 'دقائق' : 'دقيقة'} قراءة`;
}
