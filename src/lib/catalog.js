// Program catalog helpers (build time): the search index each ProgramCard carries in data-search,
// grammatical result counts, and the card's shortlisting facts.
// norm() and the matching rules must stay in step with the catalog search in public/js/site.js.
import { shortDate } from './dates.js';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Lowercase; Arabic-Indic digits → 0-9; drop harakat and tatweel; one spelling for alef, ta marbuta, ya, and چ/گ/ڤ. */
export function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[٠-٩]/g, (c) => String(AR_DIGITS.indexOf(c)))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // harakat, dagger alef, tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/چ/g, 'ج')
    .replace(/گ/g, 'ك')
    .replace(/ڤ/g, 'ف');
}

// Arabic words are also indexed without a leading article or conjunction, so "برمجة" finds "البرمجة"
// and "اطفال" finds "للأطفال"; site.js strips the same articles from what people type.
const AR_PREFIX = /^(وال|بال|فال|كال|لل|ال|و)(?=..)/;

// What people type for each audience / format / cost, in both languages (only true of every program in it).
const SYN = {
  audience: {
    kids: 'kids kid child children parent parents primary school robotics robot coding programming أطفال طفل ولاد أولاد عيال ابتدائي روبوت روبوتات روبوتكس برمجة',
    youth: 'youth young students student university graduates graduate career adults شباب طلبة طلاب طالب جامعة خريجين خريج',
    educators: 'educators educator teacher teachers teaching school schools training facilitators مدرسين مدرس معلم معلمين معلمة مدرسة مدارس تدريب ميسرين',
  },
  format: {
    hybrid: 'hybrid online blended هجين اونلاين أونلاين',
    inperson: 'in-person in person on-site حضوري',
    online: 'online اونلاين أونلاين',
  },
  cost: { funded: 'free funded scholarship grant مجاني مجانا ببلاش منحة ممول' },
};

// Arabic spellings of tools and topics, added only when the program's own text names them.
const TRANSLIT = [
  [/\barduino\b/, 'اردوينو اردينو'],
  [/\besp32/, 'اي اس بي'],
  [/\bcad\b/, 'كاد'],
  [/\bfusion\b/, 'فيوجن'],
  [/\btinkercad\b/, 'تنكركاد'],
  [/\bscratch\b/, 'سكراتش'],
  [/\bmicro ?: ?bit\b|\bmicrobit\b/, 'ميكروبت مايكروبت'],
  [/\blaser\b/, 'ليزر'],
  [/\b3d print/, 'طباعه ثلاثيه ثري دي'],
  [/\biot\b|internet of things/, 'انترنت الاشياء'],
  [/\bai\b|machine.learning|tinyml/, 'ذكاء اصطناعي'],
  [/\belectronics\b/, 'الكترونيات'],
  [/\bdesign thinking\b/, 'تفكير تصميمي'],
  [/\bjewel/, 'مجوهرات'],
];

const words = (s) => norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Space-padded, de-duplicated word list for data-search: ' w1 w2 … '. */
export function searchIndex(p, lang, L, Lother) {
  const own = p[lang] || p.en;
  const other = lang === 'ar' ? p.en : p.ar;
  const parts = [
    own.title, own.h1Desc, own.short, own.level, own.location, own.formatLabel, own.certificate, own.duration,
    ...(own.skills || []), ...(own.learn || []), ...(own.whoFor || []),
    // the other language's name and skills, so people can search in either
    other?.title, other?.short, ...(other?.skills || []),
    L[`audience_${p.audience}`], L[`type_${p.type}`], L[`format_${p.format}`],
    Lother?.[`audience_${p.audience}`], Lother?.[`type_${p.type}`], Lother?.[`format_${p.format}`],
    SYN.audience[p.audience], SYN.format[p.format], p.funded ? SYN.cost.funded : '',
    p.type, p.slug.replace(/-/g, ' '),
    // a program with an online version is found by "online" too ("online soon" only while its online round isn't open)
    ...(p.online ? [SYN.format.online, ...(p.online.status === 'open' ? [] : [L.online_soon, Lother?.online_soon]), p.online[lang]?.formatLabel, p.online[lang]?.h1Desc, (lang === 'ar' ? p.online.en : p.online.ar)?.formatLabel] : []),
  ];
  const text = norm(parts.filter(Boolean).join(' '));
  TRANSLIT.forEach(([re, ar]) => { if (re.test(text)) parts.push(ar); });
  const set = new Set();
  words(parts.filter(Boolean).join(' ')).forEach((w) => {
    set.add(w);
    const m = w.match(AR_PREFIX);
    if (m) set.add(w.slice(m[1].length));
  });
  return ` ${[...set].join(' ')} `;
}

/** "10 programs" / "برنامج واحد" / "٣ برامج": the phrase forms (ui.js results_*) for n, by plural category. */
export function countText(n, lang, L) {
  const cat = n === 0 ? 'zero' : new Intl.PluralRules(lang === 'ar' ? 'ar-EG' : 'en').select(n);
  const tpl = L[`results_${cat}`] || L.results_other;
  const digits = lang === 'ar' ? String(n).replace(/[0-9]/g, (c) => AR_DIGITS[+c]) : String(n);
  return tpl.replace('{n}', digits);
}

export const arDigits = (v) => String(v).replace(/[0-9]/g, (c) => AR_DIGITS[+c]);

const firstPart = (v) => String(v || '').split(/ · |، /)[0].trim(); // Arabic lists use '، '
const AGE_EN = /^((?:adults?|ages?|aged)\s+\d+\s*(?:\+|[–-]\s*\d+)?)/i;
const AGE_AR = /^((?:ال)?سن\s+(?:من\s+)?[٠-٩\d]+\s*(?:سنة\s*فأكتر|لـ?\s*[٠-٩\d]+\s*سنة))/;

/**
 * What a card needs for shortlisting, taken only from the program file:
 * start — the next dated round (or the authored "next start"), never a round that has begun;
 * price — the published price of a paid program (funded ones carry the "Fully funded" badge);
 * who — level/eligibility, with the age limit from the requirements when the level doesn't give one.
 */
export function cardFacts(p, lang, L, today = new Date().toISOString().slice(0, 10)) {
  const c = p[lang] || p.en;
  const roundStart = p.nextRound?.start;
  const roundPast = !!roundStart && roundStart < today;
  let start = '';
  if (p.status !== 'soon' && p.status !== 'closed' && !roundPast) {
    const when = firstPart(c.nextStart) || (roundStart ? shortDate(roundStart, lang) : '');
    if (when) start = (L.card_starts || `${L.starts} {d}`).replace('{d}', when);
    // rolling programs have no single date: say how rounds work (feedback, 2026-12)
    else if (p.status === 'rolling' && L.next_start_rolling) start = L.next_start_rolling;
  }
  const price = !p.funded && c.price ? c.price : '';
  let who = c.eligibility || c.level || '';
  if (!c.eligibility && who && !/[\d٠-٩]/.test(who)) {
    const re = lang === 'ar' ? AGE_AR : AGE_EN;
    const age = (c.requirements || []).map((r) => (String(r).match(re) || [])[1]).find(Boolean);
    if (age) who = `${who} · ${age.trim()}`;
  }
  return { start, price, who };
}
