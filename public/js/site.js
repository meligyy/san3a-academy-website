/* San3a Academy — site interactions (no framework). */
(function () {
  'use strict';
  var d = document;

  // ---- number counters ----------------------------------------------------------
  // [data-count] elements count up from 0 when they scroll into view, keeping their
  // original formatting (1,000+ / 42% / Arabic digits). Screen readers get the final
  // value; prefers-reduced-motion shows it straight away. window.San3aCount.to() lets
  // other scripts (live stats, catalog) roll a number from its current value to a new one.
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var AR_D = '٠١٢٣٤٥٦٧٨٩';
  var toLatin = function (t) { return t.replace(/[٠-٩]/g, function (c) { return String(AR_D.indexOf(c)); }); };
  var parseNum = function (text) {
    var m = String(text).match(/^(\D{0,6}?)([\d٠-٩][\d٠-٩,٬.]*)(\D{0,12})$/);
    if (!m) return null;
    var raw = m[2], latin = toLatin(raw).replace(/[,٬]/g, '');
    var v = parseFloat(latin);
    if (!isFinite(v)) return null;
    return {
      pre: m[1], suf: m[3], v: v,
      dec: latin.indexOf('.') > -1 ? latin.split('.')[1].length : 0,
      arabic: /[٠-٩]/.test(raw), sep: raw.indexOf('٬') > -1 ? '٬' : (raw.indexOf(',') > -1 ? ',' : '')
    };
  };
  var renderNum = function (p, x) {
    if (p.fmt) return p.fmt(Math.round(x));
    var parts = x.toFixed(p.dec).split('.');
    if (p.sep) parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, p.sep);
    var str = parts.join(p.arabic ? '٫' : '.');
    if (p.arabic) str = str.replace(/\d/g, function (g) { return AR_D[+g]; });
    return p.pre + str + p.suf;
  };
  var easeOut = function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
  var runCount = function (el, p, from) {
    var dist = Math.abs(p.v - from);
    var dur = Math.min(2200, 800 + Math.log(Math.max(1, dist)) / Math.LN10 * 420);
    var bar = el.parentNode ? el.parentNode.querySelector('.count-bar > i') : null;
    var t0 = 0, delay = +(el.getAttribute('data-count-delay') || 0);
    if (el._raf) cancelAnimationFrame(el._raf);
    if (!el._held) { // measure the final width once, while visible
      el._held = true;
      var keep = el.textContent;
      el.textContent = p.final || renderNum(p, p.v);
      holdWidth(el);
      el.textContent = keep;
    }
    el.classList.remove('count-done');
    el.classList.add('is-counting');
    var step = function (ts) {
      if (!t0) t0 = ts + delay;
      var k = Math.max(0, Math.min(1, (ts - t0) / dur)), x = from + (p.v - from) * easeOut(k);
      el.textContent = k >= 1 && p.final ? p.final : renderNum(p, x);
      if (bar) bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, x / 100)) + ')';
      if (k < 1) { el._raf = requestAnimationFrame(step); return; }
      el._raf = 0;
      el.classList.remove('is-counting');
      void el.offsetWidth; el.classList.add('count-done');
    };
    el._raf = requestAnimationFrame(step);
  };
  var countIO = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      countIO.unobserve(e.target);
      var el = e.target, job = el._job; el._job = null;
      if (job) runCount(el, job.p, job.from);
    });
  }, { threshold: 0.35, rootMargin: '0px 0px -6% 0px' }) : null;
  var queueCount = function (el, p, from) {
    if (reduceMotion || !countIO) { el.textContent = p.final || renderNum(p, p.v); return; }
    el._job = { p: p, from: from };
    countIO.observe(el);
  };
  // Inline numbers sitting inside a sentence keep their final width while counting,
  // so the words after them don't jump.
  var holdWidth = function (el) {
    if (getComputedStyle(el).display !== 'inline') return;
    var w = el.getBoundingClientRect().width;
    if (w) { el.style.display = 'inline-block'; el.style.minWidth = Math.ceil(w) + 'px'; el.style.textAlign = 'end'; }
  };
  d.querySelectorAll('[data-count]').forEach(function (el) {
    var text = el.textContent.trim(), p = parseNum(text);
    if (!p) return;
    p.final = text;
    var sr = d.createElement('span');
    sr.className = 'sr-only'; sr.textContent = text;
    el.parentNode.insertBefore(sr, el);
    el.setAttribute('aria-hidden', 'true');
    if (reduceMotion || !countIO) return;
    el.textContent = renderNum(p, 0);
    var bar = el.parentNode.querySelector('.count-bar > i');
    if (bar) bar.style.transform = 'scaleX(0)';
    queueCount(el, p, 0);
  });
  window.San3aCount = {
    // Roll el from the number it shows now (or 0 the first time) to v; fmt formats integers.
    to: function (el, v, fmt) {
      var from = typeof el._val === 'number' ? el._val : 0;
      el._val = v;
      var p = { v: v, fmt: fmt || function (n) { return String(n); } };
      if (reduceMotion || from === v) { el.textContent = p.fmt(v); return; }
      el.textContent = p.fmt(from);
      queueCount(el, p, from);
    }
  };

  // ---- mega menu ----
  var megaBtn = d.querySelector('[data-mega-toggle]');
  var mega = d.querySelector('[data-mega]');
  function closeMega() { if (!mega) return; mega.classList.remove('is-open'); megaBtn && megaBtn.setAttribute('aria-expanded', 'false'); }
  if (megaBtn && mega) {
    megaBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = !mega.classList.contains('is-open');
      mega.classList.toggle('is-open', open);
      megaBtn.setAttribute('aria-expanded', String(open));
    });
    d.addEventListener('click', function (e) { if (!mega.contains(e.target)) closeMega(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mega.classList.contains('is-open')) { closeMega(); megaBtn.focus(); } });
  }

  // ---- mobile drawer ----
  var drawerBtn = d.querySelector('[data-drawer-toggle]');
  var drawer = d.querySelector('[data-drawer]');
  if (drawerBtn && drawer) {
    drawerBtn.addEventListener('click', function () {
      var open = !drawer.classList.contains('is-open');
      drawer.classList.toggle('is-open', open);
      drawerBtn.setAttribute('aria-expanded', String(open));
      d.body.classList.toggle('no-scroll', open);
    });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        drawer.classList.remove('is-open');
        drawerBtn.setAttribute('aria-expanded', 'false');
        d.body.classList.remove('no-scroll');
        drawerBtn.focus();
      }
    });
  }

  // ---- reveal on scroll ----
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    d.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    d.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-in'); });
  }

  // ---- home hero: audience carousel ----
  // The active tab's progress-bar animation drives autoplay: when it ends we advance.
  // Pausing that animation (hover, focus, hidden tab, hero off-screen, the pause button) pauses
  // the carousel, and with prefers-reduced-motion there is no animation, so nothing auto-advances.
  // The pause button also stops the partner marquee; picking a tab turns autoplay off.
  var hero = d.querySelector('[data-hero]');
  if (hero) {
    var hSlides = hero.querySelectorAll('.hero-slide');
    var hWords = hero.querySelectorAll('.rot-w');
    var hTabs = hero.querySelectorAll('.hero-tab');
    var hCur = 0, hN = hSlides.length;
    var restartFill = function () {
      var f = hTabs[hCur] && hTabs[hCur].querySelector('.fill');
      if (!f) return;
      f.style.animation = 'none'; void f.offsetWidth; f.style.animation = '';
    };
    var heroGo = function (i) {
      i = (i + hN) % hN;
      if (i === hCur) { restartFill(); return; }
      var prev = hCur; hCur = i;
      hSlides.forEach(function (s, k) {
        var on = k === hCur;
        s.classList.toggle('is-on', on);
        if (on) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
        var a = s.querySelector('a');
        if (a) { if (on) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); }
      });
      hWords.forEach(function (w, k) {
        if (k === hCur) {
          // reset below the line without animating, then slide up into place
          w.style.transition = 'none'; w.classList.remove('is-out'); void w.offsetWidth; w.style.transition = '';
          w.classList.add('is-on');
        } else if (k === prev) { w.classList.remove('is-on'); w.classList.add('is-out'); }
        else { w.classList.remove('is-on', 'is-out'); }
      });
      hTabs.forEach(function (t, k) {
        t.classList.toggle('is-on', k === hCur);
        t.setAttribute('aria-pressed', k === hCur ? 'true' : 'false');
      });
      restartFill();
      hero.classList.remove('bump'); void hero.offsetWidth; hero.classList.add('bump');
    };
    var hPause = hero.querySelector('[data-hero-pause]');
    var setPaused = function (on) {
      hero.classList.toggle('is-paused', on);
      if (hPause) hPause.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    if (hPause) hPause.addEventListener('click', function () { setPaused(!hero.classList.contains('is-paused')); });
    hTabs.forEach(function (t, k) {
      t.addEventListener('click', function () { heroGo(k); setPaused(true); });
      var f = t.querySelector('.fill');
      if (f) f.addEventListener('animationend', function () { if (k === hCur) heroGo(hCur + 1); });
    });
    var hMedia = hero.querySelector('.hero-media');
    if (hMedia && window.matchMedia && window.matchMedia('(hover: hover)').matches) {
      hMedia.addEventListener('mouseenter', function () { hero.classList.add('is-hover'); });
      hMedia.addEventListener('mouseleave', function () { hero.classList.remove('is-hover'); });
    }
    hero.addEventListener('focusin', function (e) {
      var kb = true; try { kb = e.target.matches(':focus-visible'); } catch (err) {}
      if (kb) hero.classList.add('is-focus');
    });
    hero.addEventListener('focusout', function (e) { if (!hero.contains(e.relatedTarget)) hero.classList.remove('is-focus'); });
    d.addEventListener('visibilitychange', function () { hero.classList.toggle('is-hidden', d.hidden); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { hero.classList.toggle('is-offscreen', !e.isIntersecting); });
      }).observe(hero);
    }
  }

  // ---- stories filter (by program) ----
  var storyGrid = d.querySelector('[data-stories]');
  if (storyGrid) {
    var storyBtns = d.querySelectorAll('[data-story-filter]');
    storyBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-story-filter');
        storyBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        storyGrid.querySelectorAll('.story').forEach(function (card) {
          var show = f === 'all' || card.getAttribute('data-program') === f;
          card.hidden = !show;
          if (show) card.classList.add('is-in');
        });
      });
    });
  }

  // ---- program sub-nav scroll spy + mobile apply bar ----
  var subLinks = Array.prototype.slice.call(d.querySelectorAll('[data-subnav] a[href^="#"]'));
  if (subLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    subLinks.forEach(function (a) { var id = a.getAttribute('href').slice(1); var sec = d.getElementById(id); if (sec) map[id] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && map[en.target.id]) {
          subLinks.forEach(function (a) { a.classList.remove('is-active'); });
          map[en.target.id].classList.add('is-active');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) { spy.observe(d.getElementById(id)); });
  }
  var mobileApply = d.querySelector('[data-mobile-apply]');
  var heroEnd = d.querySelector('[data-hero-end]');
  var applySec = d.getElementById('apply');
  if (mobileApply && heroEnd) {
    // pastHero comes from the scroll position (an observer on the zero-height marker misses instant jumps)
    var pastHero = false, atApply = false, raf = 0;
    var upd = function () { mobileApply.classList.toggle('is-visible', pastHero && !atApply); };
    var check = function () { raf = 0; pastHero = heroEnd.getBoundingClientRect().top < 0; upd(); };
    var sched = function () { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener('scroll', sched, { passive: true });
    window.addEventListener('resize', sched);
    check();
    if (applySec && 'IntersectionObserver' in window) new IntersectionObserver(function (e) { atApply = e[0].isIntersecting; upd(); }, { rootMargin: '0px 0px -30% 0px' }).observe(applySec);
  }

  // ---- catalog filters ----
  var grid = d.querySelector('[data-catalog]');
  if (grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-card]'));
    var state = { audience: 'all', type: 'all', format: 'all', cost: 'all', q: '' };
    var params = new URLSearchParams(location.search);
    ['audience', 'type', 'format', 'cost'].forEach(function (k) { if (params.get(k)) state[k] = params.get(k); });
    if (params.get('q')) state.q = params.get('q');
    var countEl = d.querySelector('[data-results-count]');
    var emptyEl = d.querySelector('[data-empty]');
    var input = d.querySelector('[data-search]');
    if (input) input.value = state.q;
    function render() {
      var n = 0, q = state.q.trim().toLowerCase();
      cards.forEach(function (c) {
        var ok = (state.audience === 'all' || c.dataset.audience === state.audience) &&
                 (state.type === 'all' || c.dataset.type === state.type) &&
                 (state.format === 'all' || c.dataset.format === state.format) &&
                 (state.cost === 'all' || c.dataset.cost === state.cost) &&
                 (!q || (c.dataset.search || '').indexOf(q) !== -1);
        c.parentElement.hidden = !ok; if (ok) n++;
      });
      if (countEl) { if (countEl._val === undefined) countEl._val = cards.length; window.San3aCount.to(countEl, n); }
      if (emptyEl) emptyEl.hidden = n !== 0;
      d.querySelectorAll('[data-filter]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(state[b.dataset.filter] === b.dataset.value));
      });
      // keep every other query param (utm_*, gclid, fbclid…) and the hash
      var p = new URLSearchParams(location.search);
      ['audience', 'type', 'format', 'cost'].forEach(function (k) { if (state[k] !== 'all') p.set(k, state[k]); else p.delete(k); });
      if (state.q) p.set('q', state.q); else p.delete('q');
      var qs = p.toString();
      var next = location.pathname + (qs ? '?' + qs : '') + location.hash;
      if (next !== location.pathname + location.search + location.hash) history.replaceState(null, '', next);
    }
    d.querySelectorAll('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () { state[b.dataset.filter] = b.dataset.value; render(); });
    });
    if (input) input.addEventListener('input', function () { state.q = input.value; render(); });
    var clear = d.querySelector('[data-clear]');
    if (clear) clear.addEventListener('click', function () { state = { audience: 'all', type: 'all', format: 'all', cost: 'all', q: '' }; if (input) input.value = ''; render(); });
    render();
  }

  // ---- blog category filter ----
  var blog = d.querySelector('[data-blog]');
  if (blog) {
    var posts = Array.prototype.slice.call(blog.querySelectorAll('[data-cat]'));
    var cat = new URLSearchParams(location.search).get('topic') || 'all';
    function renderBlog() {
      posts.forEach(function (p) { p.hidden = !(cat === 'all' || p.dataset.cat === cat); });
      d.querySelectorAll('[data-topic]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.topic === cat)); });
    }
    d.querySelectorAll('[data-topic]').forEach(function (b) {
      b.addEventListener('click', function () {
        cat = b.dataset.topic; renderBlog();
        var bp = new URLSearchParams(location.search);
        if (cat === 'all') bp.delete('topic'); else bp.set('topic', cat);
        var bqs = bp.toString();
        history.replaceState(null, '', location.pathname + (bqs ? '?' + bqs : '') + location.hash);
      });
    });
    renderBlog();
  }

  // ---- Tally embeds (load when near the viewport) ----
  var tallyFrames = d.querySelectorAll('iframe[data-tally-src]');
  if (tallyFrames.length) {
    var W = 'https://tally.so/widgets/embed.js';
    var loadTally = function () {
      if (typeof window.Tally !== 'undefined') { window.Tally.loadEmbeds(); return; }
      if (!d.querySelector('script[src="' + W + '"]')) {
        var sc = d.createElement('script'); sc.src = W; sc.async = true;
        sc.onload = function () { window.Tally ? window.Tally.loadEmbeds() : fallback(); };
        sc.onerror = fallback; d.body.appendChild(sc);
      }
    };
    var fallback = function () { tallyFrames.forEach(function (f) { if (!f.src) f.src = f.dataset.tallySrc; }); };
    if ('IntersectionObserver' in window) {
      var tio = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { loadTally(); tio.disconnect(); } }, { rootMargin: '600px 0px' });
      tallyFrames.forEach(function (f) { tio.observe(f); });
    } else { loadTally(); }
  }

  // ---- analytics: funnel events (no personal data is ever sent) ----
  var program = d.body.getAttribute('data-program') || undefined;
  function track(name, extra) {
    var data = Object.assign({ program: program, page_language: d.documentElement.lang }, extra || {});
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: name }, data));
    if (typeof window.gtag === 'function') window.gtag('event', name, data);
    if (typeof window.fbq === 'function') {
      if (name === 'generate_lead') window.fbq('track', 'Lead', { content_name: program });
      else if (name === 'form_start') window.fbq('track', 'InitiateCheckout', { content_name: program });
      else window.fbq('trackCustom', name, data);
    }
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-track]');
    if (a) track(a.getAttribute('data-track'), { link_text: (a.textContent || '').trim().slice(0, 60) });
  });
  var seen = {};
  window.addEventListener('message', function (e) {
    if (typeof e.data !== 'string' || e.origin !== 'https://tally.so') return;
    var m; try { m = JSON.parse(e.data); } catch (err) { return; }
    if (!m || !m.event) return;
    var formId = m.payload && m.payload.formId; // only the form id — answers are never read
    if (m.event === 'Tally.FormLoaded' && !seen.load) { seen.load = 1; track('form_view', { form_id: formId }); }
    // Tally sends FormPageView page 1 together with FormLoaded, so only a later page counts as a start
    if (m.event === 'Tally.FormPageView' && m.payload && m.payload.page > 1 && !seen.start) { seen.start = 1; track('form_start', { form_id: formId }); }
    if (m.event === 'Tally.FormSubmitted') track('generate_lead', { form_id: formId });
  });
  // Single-page forms never reach page 2: the first focus into the form iframe counts as a start.
  window.addEventListener('blur', function () {
    var a = d.activeElement;
    if (!seen.start && a && a.matches && a.matches('iframe[data-tally-src]')) {
      seen.start = 1;
      var fid = ((a.getAttribute('data-tally-src') || '').split('/embed/')[1] || '').split('?')[0];
      track('form_start', { form_id: fid || undefined });
    }
  });
})();
