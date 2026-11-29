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
      // numbers already rendered at build time (live widgets) start from what they show, so an
      // unchanged value doesn't roll from 0 and the line doesn't reflow
      var shown = typeof el._val !== 'number' && el.textContent.trim() ? parseNum(el.textContent.trim()) : null;
      var from = typeof el._val === 'number' ? el._val : (shown ? shown.v : 0);
      el._val = v;
      var p = { v: v, fmt: fmt || function (n) { return String(n); } };
      if (reduceMotion || from === v) { el.textContent = p.fmt(v); return; }
      el.textContent = p.fmt(from);
      queueCount(el, p, from);
    }
  };

  // ---- header menus: Programs mega menu + Blog dropdown (one open at a time) ----
  var menus = [];
  d.querySelectorAll('[data-mega-toggle], [data-menu-toggle]').forEach(function (btn) {
    var panel = d.getElementById(btn.getAttribute('aria-controls'));
    if (panel) menus.push({ btn: btn, panel: panel, dd: btn.hasAttribute('data-menu-toggle') });
  });
  function setMenu(m, open) { m.panel.classList.toggle('is-open', open); m.btn.setAttribute('aria-expanded', String(open)); }
  function menuLinks(m) { return Array.prototype.slice.call(m.panel.querySelectorAll('a[href]')); }
  menus.forEach(function (m) {
    m.btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = !m.panel.classList.contains('is-open');
      menus.forEach(function (o) { if (o !== m) setMenu(o, false); });
      setMenu(m, open);
    });
    if (!m.dd) return;
    // dropdown keyboard: ↓ opens and focuses the first link, ↑/↓ move, focus leaving the dropdown closes it
    m.btn.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      menus.forEach(function (o) { if (o !== m) setMenu(o, false); });
      setMenu(m, true);
      var l = menuLinks(m); if (l[0]) l[0].focus();
    });
    m.panel.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var l = menuLinks(m), i = l.indexOf(d.activeElement);
      if (i < 0) return;
      e.preventDefault();
      l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus();
    });
    m.btn.parentNode.addEventListener('focusout', function (e) {
      if (!e.relatedTarget || !m.btn.parentNode.contains(e.relatedTarget)) setMenu(m, false);
    });
  });
  if (menus.length) {
    d.addEventListener('click', function (e) {
      menus.forEach(function (m) { if (!m.panel.contains(e.target) && !m.btn.contains(e.target)) setMenu(m, false); });
    });
    d.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      menus.forEach(function (m) { if (m.panel.classList.contains('is-open')) { setMenu(m, false); m.btn.focus(); } });
    });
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

  // ---- Tally widget script: one shared loader (application embeds + newsletter popup) ----
  var TALLY_JS = 'https://tally.so/widgets/embed.js';
  var tallyState = window.Tally ? 'ok' : null; // null | 'loading' | 'ok' | 'error'
  function tallyFallback() { d.querySelectorAll('iframe[data-tally-src]').forEach(function (f) { if (!f.src) f.src = f.dataset.tallySrc; }); }
  function loadTallyJs() {
    if (window.Tally) { tallyState = 'ok'; return; }
    if (tallyState) return; // already loading, or failed
    tallyState = 'loading';
    var sc = d.createElement('script'); sc.src = TALLY_JS; sc.async = true;
    // embed.js loads any [data-tally-src] embeds already on the page by itself; if it fails, plain iframes take over
    sc.onload = function () { tallyState = window.Tally ? 'ok' : 'error'; if (!window.Tally) tallyFallback(); };
    sc.onerror = function () { tallyState = 'error'; tallyFallback(); };
    d.body.appendChild(sc);
  }

  // ---- Tally embeds (load when near the viewport) ----
  var tallyFrames = d.querySelectorAll('iframe[data-tally-src]');
  if (tallyFrames.length) {
    var showEmbeds = function () {
      if (window.Tally) window.Tally.loadEmbeds();
      else if (tallyState === 'error') tallyFallback();
      else loadTallyJs();
    };
    if ('IntersectionObserver' in window) {
      var tio = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { showEmbeds(); tio.disconnect(); } }, { rootMargin: '600px 0px' });
      tallyFrames.forEach(function (f) { tio.observe(f); });
    } else { showEmbeds(); }
  }

  // ---- newsletter (footer): opens the Tally sign-up popup pre-filled with the typed email.
  // Without the popup script the form itself opens tally.so/r/<id>?email=… in a new tab (works without JS too).
  var nl = d.querySelector('form[data-newsletter]');
  var NL_ID = nl ? nl.getAttribute('data-newsletter') : null;
  var nlDone = function () {};
  if (nl) {
    var nlInput = nl.querySelector('input[type="email"]');
    var nlStatus = nl.querySelector('[data-nl-status]');
    // load the popup script once the visitor gets near the footer or starts typing
    nlInput.addEventListener('focus', loadTallyJs);
    if ('IntersectionObserver' in window) {
      var nio = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { loadTallyJs(); nio.disconnect(); } }, { rootMargin: '400px 0px' });
      nio.observe(nl);
    }
    nlInput.addEventListener('input', function () { nl.classList.remove('is-invalid'); });
    nlInput.addEventListener('invalid', function () { nl.classList.add('is-invalid'); });
    nlDone = function () {
      if (nl.classList.contains('is-done')) return;
      nl.classList.add('is-done');
      nlStatus.textContent = '';
      var ok = d.createElement('span'); ok.className = 'nl-ok';
      ok.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7"/></svg>';
      var tx = d.createElement('span'), b = d.createElement('b');
      b.textContent = nlStatus.getAttribute('data-done-title');
      tx.appendChild(b); tx.appendChild(d.createTextNode(nlStatus.getAttribute('data-done-text')));
      nlStatus.appendChild(ok); nlStatus.appendChild(tx);
    };
    // Tally's overlay closes the popup on any click. The 2nd click of a double click / double tap lands on it
    // while the form is still loading, so ignore overlay clicks for a moment after opening.
    var nlOpenedAt = -1e9;
    window.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.tally-overlay') && Date.now() - nlOpenedAt < 700) e.stopPropagation();
    }, true);
    var nlInert = [];
    nl.addEventListener('submit', function (e) {
      if (!nlInput.checkValidity()) { e.preventDefault(); nl.classList.add('is-invalid'); nlInput.reportValidity(); return; }
      if (!window.Tally || typeof window.Tally.openPopup !== 'function') return; // native submit → new tab, pre-filled
      e.preventDefault();
      var opener = d.activeElement;
      var q = new URLSearchParams(location.search);
      var hidden = { email: nlInput.value.trim(), lang: d.documentElement.lang, source: 'footer', originPage: location.pathname };
      ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (q.get(k)) hidden[k] = q.get(k); });
      nlStatus.textContent = nlStatus.getAttribute('data-opening');
      nlOpenedAt = Date.now();
      window.Tally.openPopup(NL_ID, {
        layout: 'modal', width: 560, hiddenFields: hidden, autoClose: 2500,
        onOpen: function () {
          if (!nl.classList.contains('is-done')) nlStatus.textContent = '';
          // keep keyboard and screen-reader focus inside the popup: everything behind it becomes inert
          nlInert = [].filter.call(d.body.children, function (el) { return !el.inert && !el.classList.contains('tally-overlay') && el.tagName !== 'SCRIPT'; });
          nlInert.forEach(function (el) { el.inert = true; });
        },
        onClose: function () {
          nlInert.forEach(function (el) { el.inert = false; }); nlInert = [];
          if (nl.classList.contains('is-done')) { nlStatus.focus(); return; }
          nlStatus.textContent = '';
          (opener && nl.contains(opener) && opener.offsetParent ? opener : nlInput).focus();
        },
        onSubmit: function () { nlDone(); },
      });
    });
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
      else if (name === 'sign_up') window.fbq('trackCustom', 'NewsletterSignup', data);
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
    // the newsletter is a sign-up, not a program lead: report it separately
    if (NL_ID && formId === NL_ID) { if (m.event === 'Tally.FormSubmitted') { track('sign_up', { method: 'newsletter', form_id: formId }); nlDone(); } return; }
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
