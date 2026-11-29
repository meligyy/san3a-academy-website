// WhatsApp click-to-chat links with a pre-filled greeting (optionally naming what the visitor asks about).
import { site } from '../data/site.js';

export function waHref(lang, about = '') {
  if (!site.whatsapp) return '';
  const ar = lang === 'ar';
  const text = about
    ? (ar ? `أهلًا صنعة أكاديمي! عندي سؤال عن: ${about}` : `Hi San3a Academy! I have a question about: ${about}`)
    : (ar ? 'أهلًا صنعة أكاديمي! عندي سؤال.' : 'Hi San3a Academy! I have a question.');
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
}
