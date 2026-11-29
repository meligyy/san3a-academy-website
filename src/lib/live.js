// Build-time copy of the live stats (public/live/snapshot.json, refreshed by GitHub Actions), so the
// live widgets are in the HTML from the first paint instead of appearing after a fetch and pushing
// the page around. public/js/live.js then updates the same elements in place (no count-up when the
// number hasn't changed). The rules mirror live.js: counts under liveMinCount are never shown, and
// a snapshot older than liveMaxStaleDays shows nothing.
import fs from 'node:fs';
import path from 'node:path';
import { site } from '../data/site.js';

const snap = (() => {
  try { return JSON.parse(fs.readFileSync(path.resolve('public/live/snapshot.json'), 'utf8')); } catch { return null; }
})();

export function liveNow() {
  if (!snap || !snap.products) return null;
  const gen = Date.parse(snap.generatedAt || '');
  if (isNaN(gen)) return null;
  const age = Date.now() - gen;
  if (age >= site.liveMaxStaleDays * 864e5) return null;
  return { fresh: age < site.liveMaxAgeHours * 36e5, generatedAt: snap.generatedAt, products: snap.products || {}, totals: snap.totals || {} };
}
export const liveOk = (v) => typeof v === 'number' && v >= site.liveMinCount;
export const liveNum = (n, lang) => Number(n).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
export const liveDay = (iso, lang) => {
  const t = Date.parse(iso); if (isNaN(t)) return iso || '';
  return new Date(t).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
};
// the text the live tag shows: "Live" while fresh, otherwise "Updated <day>"
export const liveTagText = (live, lang, liveLabel) => (live && !live.fresh ? `${lang === 'ar' ? 'آخر تحديث' : 'Updated'} ${liveDay(live.generatedAt, lang)}` : liveLabel);
// same polyline as live.js spark()
export function sparkSvg(arr) {
  if (!arr || arr.length < 2) return '';
  const max = Math.max(...arr) || 1, w = 96, h = 28, step = w / (arr.length - 1);
  const pts = arr.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 6)).toFixed(1)}`);
  return `<polyline pathLength="100" class="spark-line" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${pts.join(' ')}"/>` +
    `<polygon class="spark-fill" fill="currentColor" opacity=".12" points="0,${h} ${pts.join(' ')} ${w},${h}"/>`;
}
