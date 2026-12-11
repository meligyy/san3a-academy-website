// Maker Journals (owner, 2026-12): every Maker Diploma graduate documents the final project in a public
// Maker Journal (a Google Site). Each published journal from the "Maker Diploma – Final Project Index" is
// rebuilt here as a page: the maker's own words, a few of their photos (stored under public/journals/, since
// Google's image links expire) and a link back to the full journal with the weekly pages.
// Content: src/content/journals/<slug>.json, made by scripts/journals/ (see README there).

const modules = import.meta.glob('../content/journals/*.json', { eager: true });
const unwrap = (m) => (m && m.default ? m.default : m);

/** Newest round first, then by name. */
export const journals = Object.values(modules)
  .map(unwrap)
  .filter((j) => j && j.slug)
  .sort((a, b) => (b.roundKey || 0) - (a.roundKey || 0) || a.name.localeCompare(b.name));

export const getJournal = (slug) => journals.find((j) => j.slug === slug);

// a journal can repeat a template section (e.g. two "Project Shots" blocks): one section per key, in order
for (const j of journals) {
  const merged = [];
  for (const p of j.parts || []) {
    const same = merged.find((m) => m.key === p.key);
    if (same) same.blocks = same.blocks.concat(p.blocks); else merged.push({ key: p.key, blocks: [...p.blocks] });
  }
  j.parts = merged;
}

const AR_DIGITS = (s) => String(s).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

/** Arabic counted nouns, as programCount does: none / one / two / 3–10 plural / 11+ singular.
 *  forms: [none, one, two, plural, singular] */
export function arCount(n, forms) {
  if (n === 0) return forms[0];
  if (n === 1) return forms[1];
  if (n === 2) return forms[2];
  const m = n % 100;
  return `${AR_DIGITS(n)} ${m >= 3 && m <= 10 ? forms[3] : forms[4]}`;
}
export const AR_PROJECTS = ['مفيش مشاريع', 'مشروع واحد', 'مشروعين', 'مشاريع', 'مشروع'];

/** "Summer 2024" -> "Summer 2024" / "صيف ٢٠٢٤"; the index's extra showcases have no round. */
export function roundLabel(round, lang) {
  if (round === 'Showcase Extras') return lang === 'ar' ? 'مشاريع مختارة' : 'Showcase';
  if (lang !== 'ar') return round;
  const m = String(round).match(/(Winter|Summer)\s+(\d{4})/);
  return m ? `${m[1] === 'Winter' ? 'شتاء' : 'صيف'} ${AR_DIGITS(m[2])}` : round;
}

// The index's own labels (sheet "Labels"), in Arabic
const AR = {
  // main themes
  'Art & Kinetic Sculpture': 'فن ومجسمات متحركة',
  'Education & Kids': 'تعليم وأطفال',
  'Energy & Environment': 'طاقة وبيئة',
  'Furniture & Architecture': 'أثاث وعمارة',
  'Games & Toys': 'ألعاب',
  'Garden & Plants': 'زراعة ونباتات',
  'Health & Assistive': 'صحة وأجهزة مساعدة',
  'Kitchen & Food': 'مطبخ وأكل',
  'Lighting & Decor': 'إضاءة وديكور',
  'Music & Audio': 'موسيقى وصوت',
  'Pet Care': 'رعاية الحيوانات الأليفة',
  'Robotics & Vehicles': 'روبوتات وعربيات',
  'Safety & Security': 'أمان وحماية',
  'Smart Home & Automation': 'بيت ذكي وأتمتة',
  'Time & Productivity': 'وقت وإنتاجية',
  'Tools & Gadgets': 'أدوات وأجهزة صغيرة',
  // product types
  'Accessibility Aid': 'أداة مساعدة لذوي الإعاقة',
  'Arcade & Tabletop Game': 'لعبة أركيد أو ترابيزة',
  'Audio & Music Device': 'جهاز صوت وموسيقى',
  'Camera & Studio Gear': 'معدات تصوير واستوديو',
  'Classroom & Study Aid': 'أداة للفصل والمذاكرة',
  'Cleaning Robot': 'روبوت تنظيف',
  'Clock & Alarm': 'ساعة ومنبّه',
  'Companion & Social Robot': 'روبوت رفيق',
  'Dispenser & Vending': 'موزّع وماكينة بيع',
  'Energy & Water Monitor': 'متابعة الطاقة والمية',
  'Environment Monitor': 'متابعة البيئة',
  'Game Controller & Console': 'يد تحكم وجهاز ألعاب',
  'Greenhouse & Hydroponics': 'صوبة وزراعة مائية',
  'Home Climate Device': 'جهاز لجو البيت',
  'Home Helper Device': 'جهاز مساعد في البيت',
  'Interactive Toy': 'لعبة تفاعلية',
  'Irrigation System': 'نظام ري',
  'Kinetic Art & Installation': 'عمل فني متحرك',
  'Kinetic Facade': 'واجهة متحركة',
  'Kitchen Gadget': 'أداة مطبخ',
  'Lamp & Light': 'لمبة وإضاءة',
  'Learning Game': 'لعبة تعليمية',
  'Lock & Safe': 'قفل وخزنة',
  'Maker Tool & Machine': 'أداة وماكينة ميكر',
  'Medication Aid': 'مساعد لمواعيد الدوا',
  'Organizer & Storage': 'منظّم وتخزين',
  'Outdoor Structure': 'مظلة ومساحة خارجية',
  'Pet Care Device': 'جهاز لرعاية الحيوانات',
  'Rehab & Therapy Device': 'جهاز علاج وتأهيل',
  'Robot Arm': 'ذراع روبوت',
  'STEM & Coding Kit': 'كيت STEM وبرمجة',
  'Safety Detector': 'كاشف أمان',
  'Service Robot': 'روبوت خدمة',
  'Smart Furniture': 'أثاث ذكي',
  'Smart Planter': 'أصيص ذكي',
  'Smart Switch & Remote': 'مفتاح وريموت ذكي',
  'Solar Tracker': 'متتبّع للشمس',
  'Sustainable Materials': 'خامات مستدامة',
  'Timer & Focus Device': 'مؤقّت وجهاز تركيز',
  'Walking Robot': 'روبوت بيمشي',
  'Wellness Device': 'جهاز للراحة والصحة',
  'Wheeled & RC Robot': 'روبوت بعجل وريموت',
  // tech & mechanism
  'App & Wireless Control': 'تحكم لاسلكي وتطبيق',
  'Automation & Scheduling': 'أتمتة وجدولة',
  'Controls & Interaction': 'تحكم وتفاعل',
  'Energy & Power Tech': 'تكنولوجيا الطاقة',
  'Environmental Sensing': 'استشعار البيئة',
  'LED & Display': 'LED وشاشات',
  'Light Sensing': 'استشعار الضوء',
  'Mechanical Linkages': 'وصلات ميكانيكية',
  'Motion & Distance Sensing': 'استشعار الحركة والمسافة',
  'Motors & Pumps': 'موتورات ومضخات',
  'RFID & Access Control': 'RFID والتحكم في الدخول',
  'Servo Motion': 'حركة بالسيرفو',
  'Sound & Audio': 'صوت',
  'Sun-Responsive': 'بيتجاوب مع الشمس',
  'Sustainable Design': 'تصميم مستدام',
};
/** A theme, product type or tech label in the page language. */
export const label = (s, lang) => (lang === 'ar' ? AR[s] || s : s);

/** The journal's sections, named for the reader (the template's ten questions sit under these eight). */
export const PART_TITLES = {
  intro: { en: 'About the project', ar: 'عن المشروع' },
  ideation: { en: 'The idea', ar: 'الفكرة' },
  construction: { en: 'Design & fabrication', ar: 'التصميم والتصنيع' },
  electronics: { en: 'Electronics & power', ar: 'الإلكترونيات والطاقة' },
  programming: { en: 'The code', ar: 'البرمجة' },
  integration: { en: 'Putting it together & testing', ar: 'التجميع والاختبار' },
  sharing: { en: 'Feedback & collaboration', ar: 'الآراء والتعاون' },
  challenges: { en: 'Challenges', ar: 'التحديات' },
  future: { en: 'What’s next', ar: 'الخطوة الجاية' },
  files: { en: 'Design files', ar: 'ملفات التصميم' },
};
export const partTitle = (key, lang) => (PART_TITLES[key] || PART_TITLES.intro)[lang] || PART_TITLES.intro.en;

/** Every round on file, newest first, with its count. */
export const ROUNDS = [...new Set(journals.map((j) => j.round))]
  .map((r) => ({ round: r, key: journals.find((j) => j.round === r).roundKey || 0, n: journals.filter((j) => j.round === r).length }))
  .sort((a, b) => b.key - a.key);
export const THEMES = [...new Set(journals.map((j) => j.theme).filter(Boolean))].sort();
/** Real rounds only (the index's extra showcases are not a round). */
export const ROUND_COUNT = ROUNDS.filter((r) => r.round !== 'Showcase Extras').length;
