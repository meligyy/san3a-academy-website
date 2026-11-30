// Live application counts straight from Tally, with no commit and no manual step.
// Run by the hourly GitHub Actions job (see .github/workflows/deploy.yml) when the repository secret
// TALLY_API_KEY is set. It asks Tally for the completed submissions of each application form in the
// last 30 days, keeps ONLY their timestamps, and writes aggregate counts to public/live/snapshot.json
// (the file the site already reads). No names, phones, e-mails or answers are stored or printed.
//
//   TALLY_API_KEY=… node scripts/live-tally.mjs
//
// On any error it exits 1 and leaves the existing snapshot untouched.
import fs from 'node:fs';
import path from 'node:path';
import { site } from '../src/data/site.js';

const KEY = process.env.TALLY_API_KEY;
const BASE = process.env.TALLY_API_BASE || 'https://api.tally.so'; // overridable for tests
const OUT = path.resolve('public/live/snapshot.json');
const MIN = site.liveMinCount ?? 3;
const DAY = 864e5;
const TREND_DAYS = 14;
const TZ = 'Africa/Cairo';
// "Last sign-up …" is only worth showing while it is fresh ("12 minutes ago"); "5 days ago" would work against us
const LAST_SIGNUP_MAX_AGE = 24 * 36e5;

// snapshot key (what the site reads) -> Tally form id
const FORMS = {
  'bootcamps-all': site.tally.bootcamps,
  'learning-studios': site.tally.studios,
  'maker-diploma': site.tally.makerDiploma,
  'girls-make': site.tally.girlsMake,
  edumakers: site.tally.eduMakers,
};

if (!KEY) { console.error('live-tally: TALLY_API_KEY is not set'); process.exit(1); }

const now = process.env.LIVE_NOW ? Date.parse(process.env.LIVE_NOW) : Date.now(); // LIVE_NOW only for tests
// One day more than the 30-day window needs, so the Cairo calendar-day boundary never cuts a day short.
const since = new Date(now - 31 * DAY).toISOString();
const cairoDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: TZ }); // YYYY-MM-DD
// Windows are whole Cairo calendar days ending today, exactly what Tally's own 7d / 30d views use, so the
// numbers here match the Tally dashboard. Date arithmetic is done on the date itself, so a daylight-saving
// change can never repeat or skip a day.
const todayKey = cairoDay(now);
const keyBack = (k) => { const d = new Date(todayKey + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - k); return d.toISOString().slice(0, 10); };
const DAYS30 = Array.from({ length: 30 }, (_, i) => keyBack(29 - i)); // oldest first, last one is today
if (new Set(DAYS30).size !== 30) throw new Error('calendar-day window is not 30 distinct days');

async function timestamps(formId) {
  const out = [];
  for (let page = 1; page <= 40; page++) {
    const u = `${BASE}/forms/${formId}/submissions?filter=completed&startDate=${encodeURIComponent(since)}&limit=500&page=${page}`;
    const r = await fetch(u, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`form ${formId}: HTTP ${r.status}`);
    const j = await r.json();
    for (const s of j.submissions || []) {
      if (s.isCompleted === false) continue;
      const t = Date.parse(s.submittedAt || s.createdAt || '');
      if (!isNaN(t) && t <= now + 5 * 60e3) out.push(t); // timestamps only; answers are dropped here
    }
    if (!j.hasMore) return out;
  }
  throw new Error(`form ${formId}: too many pages`);
}

function aggregate(ts) {
  const perDay = Object.fromEntries(DAYS30.map((k) => [k, 0]));
  let last = null;
  for (const t of ts) {
    const k = cairoDay(t);
    if (k in perDay) { perDay[k]++; if (last === null || t > last) last = t; }
  }
  const sum = (keys) => keys.reduce((a, k) => a + perDay[k], 0);
  const d30 = sum(DAYS30), d7 = sum(DAYS30.slice(-7));
  const fresh = last !== null && now - last <= LAST_SIGNUP_MAX_AGE;
  return {
    d7, d30,
    // rounded down to 5 minutes; only while fresh, and only when the form has enough sign-ups that it says nothing about one person
    lastSignupAt: fresh && d30 >= MIN ? new Date(Math.floor(last / 3e5) * 3e5).toISOString() : null,
    governorates30: null,
    daily: d7 >= MIN ? DAYS30.slice(-TREND_DAYS).map((k) => perDay[k]) : null,
  };
}

try {
  const products = {};
  for (const [key, id] of Object.entries(FORMS)) {
    if (!id) continue;
    products[key] = aggregate(await timestamps(id));
  }
  if (!products['bootcamps-all']) throw new Error('bootcamps form missing');
  const sum = (f) => Object.values(products).reduce((a, p) => a + p[f], 0);
  const snapshot = {
    ok: true,
    source: 'Tally API: completed submissions per application form over the last 7 / 30 calendar days, Cairo time, the same windows as Tally\'s own dashboard (aggregate counts only, no personal data). Refreshed hourly by GitHub Actions.',
    generatedAt: new Date(now).toISOString(),
    totals: { d7: sum('d7'), d30: sum('d30'), lastSignupAt: null, governorates30: null, daily: null },
    products,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(snapshot, null, 2) + '\n');
  console.log(`live-tally: ${snapshot.totals.d30} applications in 30 days, ${snapshot.totals.d7} in 7 (` +
    Object.entries(products).map(([k, p]) => `${k} ${p.d30}`).join(', ') + ')');
} catch (e) {
  console.error('live-tally: ' + (e && e.message ? e.message : e));
  process.exit(1);
}
