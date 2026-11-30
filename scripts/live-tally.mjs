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

// snapshot key (what the site reads) -> Tally form id
const FORMS = {
  'bootcamps-all': site.tally.bootcamps,
  'learning-studios': site.tally.studios,
  'maker-diploma': site.tally.makerDiploma,
  'girls-make': site.tally.girlsMake,
  edumakers: site.tally.eduMakers,
};

if (!KEY) { console.error('live-tally: TALLY_API_KEY is not set'); process.exit(1); }

const now = Date.now();
const since = new Date(now - 30 * DAY).toISOString();
const cairoDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); // YYYY-MM-DD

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
      if (!isNaN(t) && t >= now - 30 * DAY && t <= now + 5 * 60e3) out.push(t); // timestamps only; answers are dropped here
    }
    if (!j.hasMore) return out;
  }
  throw new Error(`form ${formId}: too many pages`);
}

function aggregate(ts) {
  const d7 = ts.filter((t) => t >= now - 7 * DAY).length;
  const d30 = ts.length;
  const days = Array.from({ length: TREND_DAYS }, (_, i) => cairoDay(now - (TREND_DAYS - 1 - i) * DAY));
  const perDay = Object.fromEntries(days.map((k) => [k, 0]));
  for (const t of ts) { const k = cairoDay(t); if (k in perDay) perDay[k]++; }
  const last = ts.length ? Math.max(...ts) : null;
  return {
    d7, d30,
    // rounded down to 5 minutes, and only when the form has enough sign-ups to say nothing about one person
    lastSignupAt: last && d30 >= MIN ? new Date(Math.floor(last / 3e5) * 3e5).toISOString() : null,
    governorates30: null,
    daily: d7 >= MIN ? days.map((k) => perDay[k]) : null,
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
    source: 'Tally API: completed submissions per application form in the last 30 days (aggregate counts only, no personal data). Refreshed hourly by GitHub Actions.',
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
