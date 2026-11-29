/* San3a Academy — live stats. Reads the public Live API (aggregates only: counts, round dates and status).
   Falls back to /live/snapshot.json (refreshed hourly by GitHub Actions). Never handles personal data.
   Rolling counts older than maxAgeHours (or with no generatedAt) are not shown. */
(function () {
  'use strict';
  var C = window.SAN3A_LIVE || {};
  var lang = C.lang || document.documentElement.lang || 'en';
  var MIN = typeof C.min === 'number' ? C.min : 3;
  var KEY = 'san3a-live-v1';
  var d = document;

  function hasTargets() { return d.querySelector('[data-live-strip],[data-live-badge],[data-live-ticker]'); }
  if (!hasTargets()) return;

  function timeout(ms) { return new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); }); }
  function getJSON(u, ms) {
    // normal HTTP caching: the snapshot changes at most hourly and the Live API sends its own no-cache headers
    return Promise.race([fetch(u, { redirect: 'follow' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), timeout(ms)]);
  }
  function fmt(n) { return Number(n).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US'); }
  function ago(iso) {
    var t = Date.parse(iso); if (isNaN(t)) return '';
    var s = Math.max(0, (Date.now() - t) / 1000);
    var rtf = new Intl.RelativeTimeFormat(lang === 'ar' ? 'ar' : 'en', { numeric: 'auto' });
    if (s < 3600) return rtf.format(-Math.max(1, Math.round(s / 60)), 'minute');
    if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
    return rtf.format(-Math.round(s / 86400), 'day');
  }
  function day(iso) {
    var t = Date.parse(iso); if (isNaN(t)) return iso || '';
    // a YYYY-MM-DD date parses as UTC midnight, so format it in UTC to keep the same calendar day everywhere
    return new Date(t).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  }
  function show(el, on) { if (el) el.hidden = !on; }
  var plural = (function () { try { var pr = new Intl.PluralRules(lang); return function (n) { return pr.select(n); }; } catch (e) { return function () { return 'other'; }; } })();
  // Numbers roll up (first time from 0, later from the previous value) via site.js's counter engine.
  function setNum(el, v) {
    if (!el) return;
    if (window.San3aCount) window.San3aCount.to(el, v, fmt); else el.textContent = fmt(v);
  }
  function spark(svg, arr) {
    if (!svg || !arr || arr.length < 2) return false;
    var max = Math.max.apply(null, arr) || 1, w = 96, h = 28, step = w / (arr.length - 1);
    var pts = arr.map(function (v, i) { return (i * step).toFixed(1) + ',' + (h - 2 - (v / max) * (h - 6)).toFixed(1); });
    svg.innerHTML = '<polyline pathLength="100" class="spark-line" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="' + pts.join(' ') + '"/>' +
      '<polygon class="spark-fill" fill="currentColor" opacity=".12" points="0,' + h + ' ' + pts.join(' ') + ' ' + w + ',' + h + '"/>';
    svg.style.color = 'var(--red)';
    return true;
  }

  function apply(data) {
    if (!data || !data.products) return;
    var maxAge = (typeof C.maxAgeHours === 'number' ? C.maxAgeHours : 6) * 36e5;
    var gen = Date.parse(data.generatedAt || '');
    var maxStale = (typeof C.maxStaleDays === 'number' ? C.maxStaleDays : 7) * 864e5;
    var age = Date.now() - gen;
    var fresh = !isNaN(gen) && age < maxAge;      // shown as LIVE
    var usable = !isNaN(gen) && age < maxStale;   // older: shown as "Updated <date>", not as live
    // too old (or undated): hide every period count; a page's own data-next round can still show
    var P = usable ? (data.products || {}) : {};
    d.querySelectorAll('.live-tag').forEach(function (tag) {
      var txt = tag.lastChild; if (!txt || txt.nodeType !== 3) return;
      if (!tag.dataset.liveLabel) tag.dataset.liveLabel = txt.textContent; // pages render data-live-label
      txt.textContent = fresh ? tag.dataset.liveLabel : (C.updatedLabel || 'Updated') + ' ' + day(data.generatedAt);
    });
    d.querySelectorAll('[data-live-strip],[data-live-ticker],[data-live-badge]').forEach(function (el) { el.classList.toggle('is-stale', !fresh); });

    d.querySelectorAll('[data-live-strip]').forEach(function (strip) {
      var p = P[strip.dataset.liveKey] || {}, any = false;
      var setField = function (f, v) {
        var el = strip.querySelector('[data-f="' + f + '"]'); if (!el) return;
        var ok = typeof v === 'number' && v >= MIN;
        if (ok) { setNum(el.querySelector('[data-v]'), v); any = true; }
        show(el, ok);
      };
      setField('d7', p.d7); setField('d30', p.d30);
      var lastEl = strip.querySelector('[data-f="last"]');
      if (lastEl && p.lastSignupAt && (p.d30 || 0) >= MIN) { lastEl.querySelector('[data-v]').textContent = ago(p.lastSignupAt); show(lastEl, true); any = true; } else show(lastEl, false);
      setField('govs', p.governorates30);
      var gEl = strip.querySelector('[data-f="govs"]'), gLab = gEl && gEl.querySelector('[data-l]');
      if (gLab && gEl.dataset.few && typeof p.governorates30 === 'number') {
        if (!gLab.dataset.other) gLab.dataset.other = gLab.textContent; // pages render data-other
        gLab.textContent = plural(p.governorates30) === 'few' ? gEl.dataset.few : gLab.dataset.other;
      }
      var sp = strip.querySelector('[data-f="spark"]');
      if (sp) { var okS = (p.d30 || 0) >= MIN && spark(sp, p.daily); show(sp, okS); }
      // next round: live data first, then the page's own content (data-next).
      // Only a status is public (open / few / full), never seat numbers.
      var nr = p.nextRound || null;
      if (!nr && strip.dataset.next) { try { nr = JSON.parse(strip.dataset.next); } catch (e) { nr = null; } }
      var seatsEl = strip.querySelector('[data-f="seats"]'), fullEl = strip.querySelector('[data-f="full"]');
      var st = nr && nr.start && Date.parse(nr.start) > Date.now() - 864e5 ? nr.status : null;
      if (st === 'full' || st === 'waitlist') { show(seatsEl, false); show(fullEl, true); any = true; }
      else if (st === 'few' && seatsEl) {
        seatsEl.querySelector('[data-v-date]').textContent = day(nr.start);
        show(seatsEl, true); show(fullEl, false); any = true;
      } else { show(seatsEl, false); show(fullEl, false); }
      strip.hidden = !any;
    });

    d.querySelectorAll('[data-live-badge]').forEach(function (b) {
      var p = P[b.dataset.liveKey] || {}; var v = p[b.dataset.f || 'd30'];
      if (typeof v === 'number' && v >= MIN) { setNum(b.querySelector('[data-v]'), v); b.hidden = false; } else b.hidden = true;
      var wrap = b.closest('[data-live-wrap]'); if (wrap) wrap.hidden = b.hidden;
    });

    var T = usable ? (data.totals || {}) : {};
    d.querySelectorAll('[data-live-ticker]').forEach(function (t) {
      var ok = typeof T.d30 === 'number' && T.d30 >= MIN;
      if (ok) {
        setNum(t.querySelector('[data-v="d30"]'), T.d30);
        var w = t.querySelector('[data-wrap="d7"]');
        if (w) { if (typeof T.d7 === 'number' && T.d7 >= MIN) { setNum(w.querySelector('[data-v="d7"]'), T.d7); w.hidden = false; } else w.hidden = true; }
      }
      t.hidden = !ok;
    });
  }

  var TTL = Math.max(120, C.refresh || 600) * 1000; // reuse a fetch across pages for 10 minutes (or the refresh interval)
  function cached() { try { var c = JSON.parse(sessionStorage.getItem(KEY) || 'null'); return c && Date.now() - c.at < TTL ? c.data : null; } catch (e) { return null; } }
  function store(data) { try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) {} }

  function load() {
    var tries = [];
    if (C.api) tries.push(function () { return getJSON(C.api, 6000); });
    if (C.snapshot) tries.push(function () { return getJSON(C.snapshot, 6000); });
    var i = 0;
    var next = function () {
      if (i >= tries.length) return Promise.resolve(null);
      return tries[i++]().then(function (j) { return j && j.ok !== false && j.products ? j : next(); }, next);
    };
    return next().then(function (data) { if (data) { store(data); apply(data); } });
  }

  var c = cached(); if (c) apply(c); else load();
  if (C.refresh) setInterval(function () { if (!d.hidden) load(); }, C.refresh * 1000);
})();
