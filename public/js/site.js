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
      // screen readers read the final value from an sr-only copy, never the in-between frames
      if (!el._sr && !reduceMotion && from !== v && el.parentNode) {
        el._sr = d.createElement('span'); el._sr.className = 'sr-only';
        el.parentNode.insertBefore(el._sr, el);
        el.setAttribute('aria-hidden', 'true');
      }
      if (el._sr) el._sr.textContent = p.fmt(v);
      if (reduceMotion || from === v) { el.textContent = p.fmt(v); return; }
      el.textContent = p.fmt(from);
      queueCount(el, p, from);
    }
  };

  // ---- header menus: Programs mega menu + dropdowns (one open at a time, same keyboard model) ----
  var menus = [];
  d.querySelectorAll('[data-mega-toggle], [data-menu-toggle]').forEach(function (btn) {
    var panel = d.getElementById(btn.getAttribute('aria-controls'));
    if (panel) menus.push({ btn: btn, panel: panel, dd: btn.hasAttribute('data-menu-toggle') });
  });
  function setMenu(m, open) {
    clearTimeout(m.hoverT); m.hoverT = 0;
    if (!open) m.byHover = false;
    m.panel.classList.toggle('is-open', open); m.btn.setAttribute('aria-expanded', String(open));
  }
  // with a mouse, menus also open on hover (a short delay so passing over the bar doesn't flash them)
  // and close a moment after the pointer leaves both the trigger and its panel
  var canHover = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  function menuLinks(m) { return Array.prototype.slice.call(m.panel.querySelectorAll('a[href]')); }
  menus.forEach(function (m) {
    if (canHover) {
      var wrap = m.btn.parentNode;
      wrap.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(m.hoverT);
        if (m.panel.classList.contains('is-open')) return;
        m.hoverT = setTimeout(function () {
          menus.forEach(function (o) { if (o !== m) setMenu(o, false); });
          setMenu(m, true); m.byHover = true;
        }, 90);
      });
      wrap.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(m.hoverT);
        if (!m.panel.classList.contains('is-open')) return;
        m.hoverT = setTimeout(function () { setMenu(m, false); }, 260);
      });
    }
    // remember what pressed the trigger: iPad Safari's click event doesn't say (no pointerType), and a tap
    // there must open the menu, never jump to the page (tablets have no hover to open it)
    m.btn.addEventListener('pointerdown', function (e) { m.pressedBy = e.pointerType || ''; });
    m.btn.addEventListener('touchstart', function () { m.pressedBy = 'touch'; }, { passive: true });
    m.btn.addEventListener('click', function (e) {
      e.stopPropagation();
      // a mouse click on the trigger goes to its page (Programs, About); touch, pen and keyboard toggle the
      // menu, whose panel has the same page as its "view all" link
      var href = m.btn.getAttribute('data-href');
      var by = m.pressedBy || e.pointerType || ''; m.pressedBy = '';
      if (href && canHover && e.detail > 0 && by === 'mouse') { window.location.href = href; return; }
      var open = !m.panel.classList.contains('is-open');
      menus.forEach(function (o) { if (o !== m) setMenu(o, false); });
      setMenu(m, open);
    });
    // keyboard: ↓ opens and focuses the first link, ↑/↓ move, focus leaving the menu closes it
    m.btn.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      menus.forEach(function (o) { if (o !== m) setMenu(o, false); });
      setMenu(m, true);
      var l = menuLinks(m); if (l[0]) l[0].focus({ preventScroll: true });
    });
    m.panel.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var l = menuLinks(m), i = l.indexOf(d.activeElement);
      if (i < 0) return;
      e.preventDefault();
      l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus({ preventScroll: true });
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
      menus.forEach(function (m) { if (m.panel.classList.contains('is-open')) { setMenu(m, false); m.btn.focus({ preventScroll: true }); } });
    });
  }

  // ---- mobile drawer: a modal menu. Everything outside the header is inert while it is open; the
  // toggle (an X), Escape or any link closes it; focus moves in on open and back to the toggle on close.
  var drawerBtn = d.querySelector('[data-drawer-toggle]');
  var drawer = d.querySelector('[data-drawer]');
  if (drawerBtn && drawer) {
    var drawerLabel = drawerBtn.querySelector('[data-drawer-label]');
    var drawerInert = [];
    // the drawer starts where the header ends: below the announcement bar at the top of the page, under the header once scrolled
    var siteHeader = d.querySelector('.site-header');
    var placeDrawer = function () { if (siteHeader) drawer.style.top = Math.max(0, Math.round(siteHeader.getBoundingClientRect().bottom)) + 'px'; };
    window.addEventListener('scroll', function () { if (drawer.classList.contains('is-open')) placeDrawer(); }, { passive: true });
    var setDrawer = function (open, refocus) {
      if (open === drawer.classList.contains('is-open')) return;
      if (open) placeDrawer();
      drawer.classList.toggle('is-open', open);
      drawerBtn.setAttribute('aria-expanded', String(open));
      if (drawerLabel) drawerLabel.textContent = drawerBtn.getAttribute(open ? 'data-label-close' : 'data-label-open') || drawerLabel.textContent;
      d.body.classList.toggle('no-scroll', open);
      if (open) {
        drawerInert = [].filter.call(d.body.children, function (el) { return !el.contains(drawer) && !el.inert && el.tagName !== 'SCRIPT'; });
        drawerInert.forEach(function (el) { el.inert = true; });
        var first = drawer.querySelector('a[href], summary');
        if (first) first.focus({ preventScroll: true });
      } else {
        drawerInert.forEach(function (el) { el.inert = false; }); drawerInert = [];
        if (refocus) drawerBtn.focus({ preventScroll: true });
      }
    };
    drawerBtn.addEventListener('click', function () { setDrawer(!drawer.classList.contains('is-open'), true); });
    drawer.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href]')) setDrawer(false, false); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('is-open')) setDrawer(false, true); });
    // the drawer only exists up to 1080px: growing past that (rotation, resize) must not leave the page inert
    var mqDrawer = window.matchMedia && window.matchMedia('(max-width: 1080px)');
    if (mqDrawer) {
      var onMq = function (e) { if (!e.matches) setDrawer(false, false); };
      if (mqDrawer.addEventListener) mqDrawer.addEventListener('change', onMq); else if (mqDrawer.addListener) mqDrawer.addListener(onMq);
    }
  }

  // ---- language switch: when it opens the same page in the other language, keep the reader's place
  // (catalog/blog filters and the online view in ?query, the section in #hash). The href is kept in step with
  // the address, so opening it in a new tab or copying it carries the same state; the click is a fallback ----
  var keepLinks = d.querySelectorAll('a[data-keep-state]');
  var syncKeep = function () {
    keepLinks.forEach(function (a) { a.href = a.href.split(/[?#]/)[0] + location.search + location.hash; });
  };
  keepLinks.forEach(function (a) {
    a.addEventListener('click', function () { a.href = a.href.split(/[?#]/)[0] + location.search + location.hash; });
    // right before a middle-click, long-press, right-click or keyboard focus, too
    ['pointerdown', 'contextmenu', 'focus'].forEach(function (ev) { a.addEventListener(ev, syncKeep); });
  });
  syncKeep();
  window.addEventListener('hashchange', syncKeep);
  window.addEventListener('popstate', syncKeep);
  // other scripts change the address too (the journals filters, the sign-in tabs): follow every change
  if (keepLinks.length && window.history && history.replaceState) {
    ['replaceState', 'pushState'].forEach(function (k) {
      var orig = history[k];
      history[k] = function () { var r = orig.apply(history, arguments); try { syncKeep(); } catch (err) {} return r; };
    });
  }

  // ---- program pages: the How-to-join steps stay in view beside the form, when the whole column fits ----
  var applySteps = d.querySelector('.apply-steps');
  if (applySteps && window.matchMedia) {
    var wideMq = window.matchMedia('(min-width: 1024px)');
    var fitSteps = function () {
      applySteps.classList.remove('is-sticky', 'is-compact', 'is-titles');
      if (!wideMq.matches || !applySteps.offsetHeight) return;
      var root = getComputedStyle(d.documentElement);
      var room = window.innerHeight - (parseFloat(root.getPropertyValue('--header-h')) || 0) - (parseFloat(root.getPropertyValue('--subnav-h')) || 0) - 16 - 12;
      // the fullest version of the steps that fits beside the form, kept in view; none fits: the full steps, in place
      var levels = [[], ['is-compact'], ['is-compact', 'is-titles']];
      for (var k = 0; k < levels.length; k++) {
        levels[k].forEach(function (c) { applySteps.classList.add(c); });
        if (applySteps.offsetHeight <= room) { applySteps.classList.add('is-sticky'); return; }
      }
      applySteps.classList.remove('is-compact', 'is-titles');
    };
    fitSteps();
    window.addEventListener('resize', fitSteps);
    window.addEventListener('load', fitSteps);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitSteps);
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

  // ---- sliding rows (home stories, How we teach): arrows step one card (wrapping at the ends); it also slides on its
  // own while on screen. A mouse resting on it or keyboard focus inside it holds it; using the arrows, the tabs or a
  // swipe hands control to the visitor and stops it for good; reduced motion never starts it. The pause button is
  // hidden from view (owner, 2026-12) and shows only when reached with the Tab key (WCAG 2.2.2). ----
  d.querySelectorAll('[data-rail]').forEach(function (track) {
    var name = track.getAttribute('data-rail');
    var ctrl = d.querySelector('[data-rail-ctrl="' + name + '"]');
    var ms = +track.getAttribute('data-rail-interval') || 5000;
    var tabs = [].slice.call(d.querySelectorAll('[data-rail-tabs="' + name + '"] [data-rail-go]'));
    var rtl = getComputedStyle(track).direction === 'rtl';
    var max = function () { return track.scrollWidth - track.clientWidth; };
    var pos = function () { return Math.abs(track.scrollLeft); }; // RTL scrollLeft runs negative
    var step = function () {
      var c = track.firstElementChild; if (!c) return track.clientWidth;
      return c.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0);
    };
    var go = function (dir) {
      var m = max(), x = pos();
      if (m <= 2) return;
      if (dir > 0 && x >= m - 4) track.scrollTo({ left: 0, behavior: 'smooth' });
      else if (dir < 0 && x <= 4) track.scrollTo({ left: rtl ? -m : m, behavior: 'smooth' });
      else track.scrollBy({ left: (rtl ? -1 : 1) * dir * step(), behavior: 'smooth' });
    };
    var update = function () { if (ctrl) ctrl.classList.toggle('is-static', max() <= 2); };
    var rm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var paused = !!(rm && rm.matches), hover = false, focusIn = false, seen = false, timer = null;
    var restart = function () { clearInterval(timer); timer = setInterval(function () { if (!paused && !hover && !focusIn && seen && !d.hidden) go(1); }, ms); };
    var pb = ctrl ? ctrl.querySelector('[data-rail-pause]') : null;
    // a toggle button: its label stays "Pause sliding" and aria-pressed says whether it is paused
    var setPaused = function (on) {
      paused = on;
      if (pb) pb.setAttribute('aria-pressed', on ? 'true' : 'false');
      restart();
    };
    if (paused && pb) pb.setAttribute('aria-pressed', 'true');
    // reduced motion switched on while the page is open stops the row too
    // reduced motion switched on while the page is open stops the row; switched off, the row runs again unless the
    // visitor stopped it themselves
    var rmStopped = paused, userStopped = false;
    if (rm) {
      var onRm = function (e) {
        if (e.matches) { if (!paused) { rmStopped = true; setPaused(true); } }
        else if (rmStopped && !userStopped) { rmStopped = false; setPaused(false); }
      };
      if (rm.addEventListener) rm.addEventListener('change', onRm); else if (rm.addListener) rm.addListener(onRm);
    }
    var takeOver = function () { userStopped = true; if (!paused) setPaused(true); };
    // numbered tabs (optional): jump to a card; the tab of the card in view is marked as current
    var goTo = function (i) {
      var f = track.children[0], c = track.children[i];
      if (!f || !c) return;
      var x = rtl ? -((f.offsetLeft + f.offsetWidth) - (c.offsetLeft + c.offsetWidth)) : c.offsetLeft - f.offsetLeft;
      track.scrollTo({ left: x, behavior: 'smooth' });
    };
    var markT;
    var mark = function () {
      if (!tabs.length) return;
      var i = max() - pos() <= 4 ? track.children.length - 1 : Math.round(pos() / step());
      tabs.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    };
    tabs.forEach(function (b) { b.addEventListener('click', function () { goTo(+b.getAttribute('data-rail-go')); takeOver(); }); });
    track.addEventListener('scroll', function () { clearTimeout(markT); markT = setTimeout(mark, 80); }, { passive: true });
    if (ctrl) {
      ctrl.querySelectorAll('[data-rail-nav]').forEach(function (b) {
        b.addEventListener('click', function () { go(+b.getAttribute('data-rail-nav')); takeOver(); });
      });
      if (pb) pb.addEventListener('click', function () { userStopped = !paused; rmStopped = false; setPaused(!paused); });
    }
    var box = track.closest('section') || track;
    // a mouse resting on the section holds it (touch has no "leave", so a tap doesn't); a swipe on the row stops it
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
    box.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hover = false; });
    box.addEventListener('focusin', function () { focusIn = true; });
    box.addEventListener('focusout', function (e) { focusIn = !!(e.relatedTarget && box.contains(e.relatedTarget)); });
    track.addEventListener('pointerdown', takeOver, { passive: true });
    track.addEventListener('touchstart', takeOver, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }, { threshold: 0.5 }).observe(track);
    else seen = true;
    window.addEventListener('resize', update);
    update(); restart();
  });

  // ---- home: Find your pathway, the "I'm a…" row: one line that scrolls sideways when it doesn't fit ----
  d.querySelectorAll('[data-pw-scroll]').forEach(function (box) {
    var row = box.querySelector('.pw-chips');
    if (!row) return;
    var prev = box.querySelector('[data-pw-nav="-1"]'), next = box.querySelector('[data-pw-nav="1"]');
    var rtl = getComputedStyle(row).direction === 'rtl';
    var update = function () {
      var max = row.scrollWidth - row.clientWidth, x = Math.abs(row.scrollLeft); // RTL scrollLeft runs negative
      var canPrev = max > 2 && x > 2, canNext = max > 2 && x < max - 2;
      box.classList.toggle('can-prev', canPrev); box.classList.toggle('can-next', canNext);
      if (prev) prev.hidden = !canPrev;
      if (next) next.hidden = !canNext;
    };
    [prev, next].forEach(function (b) {
      if (!b) return;
      b.addEventListener('click', function () {
        var step = row.clientWidth * 0.7 * +b.getAttribute('data-pw-nav');
        row.scrollBy({ left: rtl ? -step : step, behavior: 'smooth' });
      });
    });
    // a picked option scrolls fully into view
    row.addEventListener('click', function (e) {
      var c = e.target.closest && e.target.closest('.pw-chip');
      if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    });
    row.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(update);
    update();
  });

  // ---- home: Find your pathway (one road of stops per "I'm a…" chip) ----
  d.querySelectorAll('.pw').forEach(function (sec) {
    var chips = sec.querySelectorAll('[data-pw]'), roads = sec.querySelectorAll('[data-pw-panel]');
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var id = c.getAttribute('data-pw');
        chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
        roads.forEach(function (r) {
          var on = r.getAttribute('data-pw-panel') === id;
          r.hidden = !on;
          r.classList.remove('pw-anim');
          if (on) { void r.offsetWidth; r.classList.add('pw-anim'); }
        });
      });
    });
  });

  // ---- /learners/: stage chips (All / School age / University & careers) filter the program cards; ?stage= preselects ----
  d.querySelectorAll('[data-stage-chips]').forEach(function (bar) {
    var grid = bar.parentNode.querySelector('[data-stage-grid]');
    if (!grid) return;
    var chips = bar.querySelectorAll('[data-stage]');
    var pick = function (v) {
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-stage') === v)); });
      Array.prototype.forEach.call(grid.children, function (el) {
        var show = v === 'all' || el.getAttribute('data-stage') === v;
        el.hidden = !show;
        if (show) el.classList.add('is-in');
      });
    };
    chips.forEach(function (c) { c.addEventListener('click', function () { pick(c.getAttribute('data-stage')); }); });
    var want = new URLSearchParams(location.search).get('stage');
    if (want && bar.querySelector('[data-stage="' + want.replace(/[^a-z]/g, '') + '"]')) pick(want.replace(/[^a-z]/g, ''));
  });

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
    // Slides 2+ ship without src (data-src / data-srcset, see Img.astro `deferred`) so they don't
    // compete with the first photo; they load once the page has loaded, or as soon as one is picked.
    var hLoad = function (k) {
      var sl = hSlides[k];
      if (!sl || sl._loaded) return;
      sl._loaded = true;
      sl.querySelectorAll('source[data-srcset]').forEach(function (e) { e.srcset = e.getAttribute('data-srcset'); e.removeAttribute('data-srcset'); });
      sl.querySelectorAll('img[data-src]').forEach(function (e) { e.src = e.getAttribute('data-src'); e.removeAttribute('data-src'); });
    };
    var hLoadAll = function () { for (var k = 0; k < hN; k++) hLoad(k); };
    if (d.readyState === 'complete') setTimeout(hLoadAll, 800);
    else window.addEventListener('load', function () { setTimeout(hLoadAll, 800); });
    setTimeout(function () { hLoad(1); }, 4500); // slow page load: still have slide 2 ready for the first rotation (6 s)
    var restartFill = function () {
      var f = hTabs[hCur] && hTabs[hCur].querySelector('.fill');
      if (!f) return;
      f.style.animation = 'none'; void f.offsetWidth; f.style.animation = '';
    };
    var heroGo = function (i) {
      i = (i + hN) % hN;
      hLoad(i);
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
    var hMedia = hero.querySelector('.hero-grid') || hero.querySelector('.hero-media'); // copy and photo: the rotating headline word too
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

  // ---- "Sign up": a small "our LMS is coming soon" message (header and phone menu) until the LMS opens ----
  d.querySelectorAll('[data-lms-soon]').forEach(function (btn) {
    var pop = d.getElementById(btn.getAttribute('aria-controls'));
    if (!pop) return;
    var timer;
    var close = function () { pop.hidden = true; pop.textContent = ''; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!pop.hidden) { close(); return; }
      pop.hidden = false;
      pop.textContent = pop.getAttribute('data-msg'); // set after showing, so screen readers announce it
      btn.setAttribute('aria-expanded', 'true');
      clearTimeout(timer); timer = setTimeout(close, 4500);
    });
    d.addEventListener('click', function (e) { if (!pop.hidden && e.target !== btn && !pop.contains(e.target)) close(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { close(); btn.focus(); } });
  });

  // ---- /stories/#name: the home page's "Full story" link opens that person's full story ----
  var openStory = function () {
    var id = ''; try { id = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { return; }
    var card = id && d.getElementById(id);
    var det = card && card.querySelector('[data-story-journey]');
    if (det) det.open = true;
  };
  openStory();
  window.addEventListener('hashchange', openStory);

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

  // ---- program sub-nav: scroll spy (keeps the active tab in view), edge fades, header tuck + mobile apply bar ----
  var subnav = d.querySelector('[data-subnav]');
  var subStrip = subnav && subnav.querySelector('.container');
  var heroEnd = d.querySelector('[data-hero-end]');
  if (subnav && subStrip) {
    var spyItems = Array.prototype.slice.call(subStrip.querySelectorAll('a[href^="#"]:not(.btn)'))
      .map(function (a) { return { a: a, sec: d.getElementById(a.getAttribute('href').slice(1)) }; })
      .filter(function (x) { return x.sec; });
    var activeTab = null, spyRaf = 0;
    // visual edges (works the same in LTR and RTL): fade the side that still has tabs hidden behind it
    var edges = function () {
      if (!spyItems.length) return;
      var c = subStrip.getBoundingClientRect();
      var a = spyItems[0].a.getBoundingClientRect(), b = spyItems[spyItems.length - 1].a.getBoundingClientRect();
      subStrip.classList.toggle('fade-l', Math.min(a.left, b.left) < c.left - 2);
      subStrip.classList.toggle('fade-r', Math.max(a.right, b.right) > c.right + 2);
    };
    var showTab = function (a) {
      var c = subStrip.getBoundingClientRect(), r = a.getBoundingClientRect();
      if (r.left >= c.left + 24 && r.right <= c.right - 24) return;
      subStrip.scrollBy({ left: (r.left + r.width / 2) - (c.left + c.width / 2), behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    // the active section is the last one whose top has passed a line a quarter of the way below the sub-nav
    var spy = function () {
      spyRaf = 0;
      var line = subnav.getBoundingClientRect().bottom + window.innerHeight * 0.25, cur = null;
      spyItems.forEach(function (x) { if (x.sec.getBoundingClientRect().top <= line) cur = x.a; });
      if (cur === activeTab) return;
      if (activeTab) { activeTab.classList.remove('is-active'); activeTab.removeAttribute('aria-current'); }
      activeTab = cur;
      if (cur) { cur.classList.add('is-active'); cur.setAttribute('aria-current', 'true'); showTab(cur); }
    };
    var spySched = function () { if (!spyRaf) spyRaf = requestAnimationFrame(spy); };
    window.addEventListener('scroll', spySched, { passive: true });
    window.addEventListener('resize', function () { spySched(); edges(); });
    subStrip.addEventListener('scroll', edges, { passive: true });
    spy(); edges();

    // Phones: the site header slides away while scrolling down past the hero and comes back on scroll-up,
    // so only the sub-nav (and the bottom apply bar) stay on screen. Focus in the header brings it back.
    var header = d.querySelector('.site-header');
    var mqTuck = window.matchMedia ? window.matchMedia('(max-width: 760px)') : null;
    if (header && heroEnd && mqTuck) {
      d.body.classList.add('hdr-tuck');
      var lastY = window.scrollY, tuckRaf = 0;
      var tuck = function () {
        tuckRaf = 0;
        var y = window.scrollY, dy = y - lastY;
        if (!mqTuck.matches || heroEnd.getBoundingClientRect().top > 0 || d.body.classList.contains('no-scroll')) {
          d.body.classList.remove('hdr-tucked'); lastY = y; return;
        }
        if (Math.abs(dy) < 8) return;
        d.body.classList.toggle('hdr-tucked', dy > 0);
        lastY = y;
      };
      window.addEventListener('scroll', function () { if (!tuckRaf) tuckRaf = requestAnimationFrame(tuck); }, { passive: true });
      header.addEventListener('focusin', function () { d.body.classList.remove('hdr-tucked'); });
    }
  }
  // ---- program pages: In person / Online toggle (html[data-delivery]). ?mode=online opens the online view (set in
  // <head> before first paint); the toggle keeps the address in step, and Back / Forward bring the view with it ----
  var modeInputs = d.querySelectorAll('input[data-mode-set]');
  if (modeInputs.length) {
    var modeStatus = d.querySelector('[data-mode-status]');
    var urlMode = function () { return /[?&]mode=online(&|$)/.test(location.search) ? 'online' : 'inperson'; };
    var setMode = function (m, user) {
      if (m === 'online') d.documentElement.setAttribute('data-delivery', 'online'); else d.documentElement.removeAttribute('data-delivery');
      modeInputs.forEach(function (r) { r.checked = r.value === m; });
      if (user) {
        if (modeStatus) modeStatus.textContent = modeStatus.getAttribute(m === 'online' ? 'data-online' : 'data-inperson') || '';
        try { var u = new URL(location.href); if (m === 'online') u.searchParams.set('mode', 'online'); else u.searchParams.delete('mode'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (err) {}
      }
      syncKeep();
      if (fitSteps) fitSteps(); // the steps show only in the in-person view
    };
    modeInputs.forEach(function (r) { r.addEventListener('change', function () { if (r.checked) setMode(r.value, true); }); });
    window.addEventListener('popstate', function () { setMode(urlMode(), false); });
    setMode(urlMode(), false);
  }
  var mobileApply = d.querySelector('[data-mobile-apply]');
  // the bar steps aside when its own section is on screen: #apply on program pages, #enquire on /partners/
  var applySec = d.getElementById((mobileApply && mobileApply.getAttribute('data-hide-at')) || 'apply');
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

  // ---- phones: swipe rails (.m-rail) get dots that follow the card in view; a dot scrolls to its card ----
  d.querySelectorAll('[data-rail-dots]').forEach(function (dots) {
    var rail = dots.previousElementSibling;
    if (!rail || !rail.classList.contains('m-rail')) return;
    var items = Array.prototype.slice.call(rail.children);
    if (items.length < 2 || items.length > 8) { dots.hidden = true; return; } // long rails (logos): the peek is enough
    var spans = items.map(function (it) {
      var s = d.createElement('span');
      // scroll the row sideways only (scrollIntoView would also move the page); the relative delta works in RTL too
      s.addEventListener('click', function () {
        var cs = getComputedStyle(rail), rr = rail.getBoundingClientRect(), r = it.getBoundingClientRect(), pad = parseFloat(cs.scrollPaddingInlineStart) || 0;
        rail.scrollBy({ left: cs.direction === 'rtl' ? r.right - (rr.right - pad) : r.left - (rr.left + pad), behavior: reduceMotion ? 'auto' : 'smooth' });
      });
      dots.appendChild(s);
      return s;
    });
    var setOn = function (i) { spans.forEach(function (s, k) { s.classList.toggle('is-on', k === i); }); };
    setOn(0);
    if (!('IntersectionObserver' in window)) return;
    var seen = items.map(function () { return 0; });
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen[items.indexOf(e.target)] = e.intersectionRatio; });
      var best = 0;
      seen.forEach(function (v, k) { if (v > seen[best] + 0.01) best = k; });
      setOn(best);
    }, { root: rail, threshold: [0, 0.25, 0.5, 0.75, 1] });
    items.forEach(function (it) { rio.observe(it); });
  });
  // A swipe row whose cards hold nothing focusable (the logo wall) can't be scrolled from the keyboard. While it
  // actually scrolls (phones) it becomes a named, focusable region, so Tab reaches it and the arrow keys scroll it.
  var keyRails = Array.prototype.filter.call(d.querySelectorAll('.m-rail'), function (r) { return !r.querySelector('a[href], button, input, select, textarea, [tabindex]'); });
  if (keyRails.length) {
    var railKeys = function () {
      keyRails.forEach(function (r) {
        var on = r.scrollWidth > r.clientWidth + 1;
        if (on === r.hasAttribute('tabindex')) return;
        if (on) {
          var h = r.closest('section');
          h = h && h.querySelector('h2[id]');
          r.tabIndex = 0;
          r.setAttribute('role', 'region');
          if (h) r.setAttribute('aria-labelledby', h.id);
        } else ['tabindex', 'role', 'aria-labelledby'].forEach(function (a) { r.removeAttribute(a); });
      });
    };
    railKeys();
    window.addEventListener('resize', railKeys);
  }

  // ---- catalog filters ----
  // Each chip shows how many programs it would leave, given the other filters and the search, and
  // is aria-disabled at 0, so no combination dead-ends. The count is a role="status" line written
  // once per change (no rolling number, so screen readers hear the final value). Search matches
  // word starts in each card's data-search index (src/lib/catalog.js; normQ mirrors its norm()).
  var grid = d.querySelector('[data-catalog]');
  if (grid) {
    var KEYS = ['stage', 'type', 'format', 'cost'], MORE = ['type', 'format', 'cost'];
    var isAr = d.documentElement.lang === 'ar';
    var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-card]'));
    var chips = Array.prototype.slice.call(d.querySelectorAll('[data-filter]'));
    var chipFor = function (k, v) { return chips.filter(function (b) { return b.dataset.filter === k && b.dataset.value === v; })[0]; };
    var fresh = function () { return { stage: 'all', type: 'all', format: 'all', cost: 'all', q: '' }; };
    var state = fresh();
    var params = new URLSearchParams(location.search);
    // old links (?audience=kids / youth / educators) open the matching stage
    var oldAud = { kids: 'school', youth: 'university', educators: 'teaching' }[params.get('audience')];
    if (oldAud && !params.get('stage')) params.set('stage', oldAud);
    KEYS.forEach(function (k) { var v = params.get(k); if (v && chipFor(k, v)) state[k] = v; });
    if (params.get('q')) state.q = params.get('q');
    var filtersEl = d.querySelector('[data-filters]');
    var resultsEl = d.querySelector('[data-results]');
    var emptyEl = d.querySelector('[data-empty]');
    var emptyActive = d.querySelector('[data-empty-active]');
    var emptyHint = d.querySelector('[data-empty-hint]');
    var input = d.querySelector('[data-search]');
    var moreBtn = d.querySelector('[data-more-toggle]');
    var moreN = d.querySelector('[data-more-n]');
    if (input) input.value = state.q;
    var forms = {};
    try { forms = JSON.parse(resultsEl.getAttribute('data-forms')) || {}; } catch (e) { /* keep defaults */ }
    var plural = null;
    try { plural = new Intl.PluralRules(isAr ? 'ar-EG' : 'en'); } catch (e) { /* 'other' for all */ }
    var digits = function (n) { return isAr ? String(n).replace(/\d/g, function (g) { return AR_D[+g]; }) : String(n); };
    var countText = function (n) {
      var cat = n === 0 ? 'zero' : plural ? plural.select(n) : 'other';
      return (forms[cat] || forms.other || '{n}').replace('{n}', digits(n));
    };
    var normQ = function (s) {
      return String(s || '').toLowerCase()
        .replace(/[٠-٩]/g, function (c) { return String(AR_D.indexOf(c)); })
        .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // harakat, dagger alef, tatweel
        .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
        .replace(/چ/g, 'ج').replace(/گ/g, 'ك').replace(/ڤ/g, 'ف');
    };
    var SPLIT;
    try { SPLIT = new RegExp('[^\\p{L}\\p{N}]+', 'u'); } catch (e) { SPLIT = /[^0-9a-z\u0621-\u064A]+/; }
    var AL = /^(وال|بال|فال|كال|لل|ال)(?=..)/;
    // each typed word, plus its form without an Arabic article / an English plural ending
    var tokens = function (q) {
      return normQ(q).split(SPLIT).filter(Boolean).map(function (t) {
        var alt = [t], m = t.match(AL);
        if (m) alt.push(t.slice(m[1].length));
        if (/^[a-z]{4,}$/.test(t)) { if (/es$/.test(t)) alt.push(t.slice(0, -2)); if (/s$/.test(t)) alt.push(t.slice(0, -1)); }
        return alt;
      });
    };
    // a word start matches ("robot" → robotics); a one- or two-letter word must match whole ("ai" ≠
    // "aided") whenever some program has it as a word, so short queries don't flash an empty grid
    var idxOf = function (c) { return c.getAttribute('data-search') || ''; };
    var found = function (c, toks) {
      var idx = idxOf(c);
      return toks.every(function (alt) { return alt.some(function (t) { return idx.indexOf(' ' + t + alt.end) !== -1; }); });
    };
    var shortWords = function (toks) {
      toks.forEach(function (alt) {
        alt.end = '';
        if (alt[0].length > 2) return;
        var whole = ' ' + alt[0] + ' ';
        if (cards.some(function (c) { return idxOf(c).indexOf(whole) !== -1; })) alt.end = ' ';
      });
      return toks;
    };
    // does card c pass every chip filter except `skip`?
    var pass = function (c, skip) {
      return KEYS.every(function (k) { return k === skip || state[k] === 'all' || c.dataset[k] === state[k]; });
    };
    var setMore = function (open) {
      if (!moreBtn) return;
      filtersEl.classList.toggle('more-open', open);
      moreBtn.setAttribute('aria-expanded', String(open));
    };
    // the empty state's buttons disappear when they work: keep focus on what's left, else the result line
    var settle = function () {
      var f = !emptyEl.hidden && emptyActive.querySelector('button');
      if (f) { f.focus(); return; }
      resultsEl.setAttribute('tabindex', '-1');
      resultsEl.focus({ preventScroll: true });
    };
    var removable = function (label, onRemove) {
      var b = d.createElement('button');
      b.type = 'button'; b.className = 'chip-x';
      b.setAttribute('aria-label', (emptyActive.getAttribute('data-remove') || '') + ': ' + label);
      b.textContent = label;
      var x = d.createElement('span'); x.setAttribute('aria-hidden', 'true'); x.textContent = '×';
      b.appendChild(x);
      b.addEventListener('click', function () { onRemove(); render(); settle(); });
      emptyActive.appendChild(b);
    };
    function render() {
      var toks = shortWords(tokens(state.q)), n = 0;
      var hit = cards.map(function (c) { return found(c, toks); });
      cards.forEach(function (c, i) { var ok = hit[i] && pass(c); c.parentElement.hidden = !ok; if (ok) n++; });
      chips.forEach(function (b) {
        var k = b.dataset.filter, v = b.dataset.value, on = state[k] === v;
        b.setAttribute('aria-pressed', String(on));
        if (v === 'all') return;
        var cnt = 0;
        cards.forEach(function (c, i) { if (hit[i] && c.dataset[k] === v && pass(c, k)) cnt++; });
        var nEl = b.querySelector('[data-n]'), sr = b.querySelector('[data-n-sr]');
        if (nEl) nEl.textContent = digits(cnt);
        if (sr) sr.textContent = (isAr ? '، ' : ', ') + countText(cnt);
        if (!on && cnt === 0) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
      });
      if (resultsEl && resultsEl._n !== n) {
        var phrase = countText(n), num = digits(n), at = phrase.indexOf(num), bEl = d.createElement('b');
        resultsEl.textContent = '';
        if (at > -1) {
          resultsEl.appendChild(d.createTextNode(phrase.slice(0, at)));
          bEl.textContent = num; resultsEl.appendChild(bEl);
          resultsEl.appendChild(d.createTextNode(phrase.slice(at + num.length)));
        } else { bEl.textContent = phrase; resultsEl.appendChild(bEl); }
        if (resultsEl._n !== undefined) bEl.className = 'count-done';
        resultsEl.classList.toggle('is-zero', n === 0); // the empty state says it on screen; this stays for screen readers
        resultsEl._n = n;
      }
      var moreOn = MORE.filter(function (k) { return state[k] !== 'all'; }).length;
      if (moreN) { moreN.hidden = !moreOn; moreN.textContent = digits(moreOn); }
      if (emptyEl) {
        emptyEl.hidden = n !== 0;
        if (emptyActive) {
          emptyActive.textContent = '';
          if (n === 0) {
            KEYS.forEach(function (k) {
              var chip = state[k] !== 'all' && chipFor(k, state[k]);
              if (chip) removable(chip.dataset.label, function () { state[k] = 'all'; });
            });
            if (state.q.trim()) removable('“' + state.q.trim() + '”', function () { state.q = ''; if (input) input.value = ''; });
          }
          if (emptyHint) emptyHint.hidden = !emptyActive.firstChild;
        }
      }
      // keep every other query param (utm_*, gclid, fbclid…) and the hash
      var p = new URLSearchParams(location.search);
      p.delete('audience'); // an old ?audience= link has already been turned into ?stage=
      KEYS.forEach(function (k) { if (state[k] !== 'all') p.set(k, state[k]); else p.delete(k); });
      if (state.q) p.set('q', state.q); else p.delete('q');
      var qs = p.toString();
      var next = location.pathname + (qs ? '?' + qs : '') + location.hash;
      if (next !== location.pathname + location.search + location.hash) { history.replaceState(null, '', next); syncKeep(); }
    }
    // phones: after a choice, bring the result line into view if it has scrolled out of sight
    var phone = window.matchMedia ? window.matchMedia('(max-width: 680px)') : null;
    var reveal = function () {
      var el = emptyEl && !emptyEl.hidden ? emptyEl : resultsEl;
      if (!phone || !phone.matches || !el) return;
      var r = el.getBoundingClientRect();
      if (r.top > window.innerHeight - 140 || r.bottom < 0) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    };
    chips.forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-disabled') === 'true') return;
        state[b.dataset.filter] = b.dataset.value;
        render(); reveal();
      });
    });
    if (input) {
      input.addEventListener('input', function () { state.q = input.value; render(); });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { input.blur(); reveal(); } });
    }
    if (moreBtn) moreBtn.addEventListener('click', function () { setMore(moreBtn.getAttribute('aria-expanded') !== 'true'); });
    setMore(MORE.some(function (k) { return state[k] !== 'all'; }) || filtersEl.classList.contains('more-open'));
    var clear = d.querySelector('[data-clear]');
    if (clear) clear.addEventListener('click', function () { state = fresh(); if (input) input.value = ''; render(); settle(); });
    render();
  }

  // ---- blog category filter ----
  var blog = d.querySelector('[data-blog]');
  if (blog) {
    var posts = Array.prototype.slice.call(blog.querySelectorAll('[data-post]'));
    var feat = blog.querySelector('[data-blog-featured]');
    var topics = Array.prototype.slice.call(blog.querySelectorAll('[data-topic]'));
    var cat = new URLSearchParams(location.search).get('topic') || 'all';
    if (!topics.some(function (b) { return b.dataset.topic === cat; })) cat = 'all';
    var search = blog.querySelector('[data-blog-search]'), none = blog.querySelector('[data-blog-none]'), term = '';
    function renderBlog() {
      // "All" shows the featured row on its own; a topic or a search hides it and filters one grid (featured copies included)
      var looking = term.length > 0;
      if (feat) feat.hidden = cat !== 'all' || looking;
      var jband = blog.querySelector('[data-blog-journals]');
      if (jband) jband.hidden = cat !== 'all' || looking;
      var shown = 0;
      posts.forEach(function (p) {
        var inTopic = cat === 'all' ? (looking || !p.hasAttribute('data-featured')) : p.dataset.cat === cat;
        var hit = !looking || (p.dataset.q || '').indexOf(term) !== -1;
        p.hidden = !(inTopic && hit);
        if (!p.hidden) shown++;
      });
      if (none) none.hidden = shown > 0;
      topics.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.topic === cat)); });
    }
    if (search) search.addEventListener('input', function () { term = search.value.trim().toLowerCase(); renderBlog(); });
    // phones show the topics as one swipeable row: bring a topic chosen by link (?topic=) into view
    var picked = cat !== 'all' && topics.filter(function (b) { return b.dataset.topic === cat; })[0];
    if (picked && picked.parentNode.scrollWidth > picked.parentNode.clientWidth) picked.scrollIntoView({ block: 'nearest', inline: 'center' });
    topics.forEach(function (b) {
      b.addEventListener('click', function () {
        cat = b.dataset.topic; renderBlog();
        var bp = new URLSearchParams(location.search);
        if (cat === 'all') bp.delete('topic'); else bp.set('topic', cat);
        var bqs = bp.toString();
        history.replaceState(null, '', location.pathname + (bqs ? '?' + bqs : '') + location.hash);
        syncKeep();
      });
    });
    renderBlog();
  }

  // ---- sideways scrollers can be focused and scrolled from the keyboard, but only while they overflow
  // (no empty tab stop when everything fits): article tables (a labelled region around each, see
  // src/lib/rehype-table-scroll.mjs) and, with reduced motion, the hero's still row of partner logos ----
  var scrollers = [].filter.call(d.querySelectorAll('.prose .table-scroll, .prose table'), function (el) {
    return !(el.tagName === 'TABLE' && el.parentNode.classList.contains('table-scroll'));
  });
  // partner logos: a tap (touch or pen) holds or releases the moving row; a mouse holds it by resting on it (CSS)
  var hpM = d.querySelector('[data-hp-marquee]');
  if (hpM) hpM.addEventListener('pointerup', function (e) { if (e.pointerType && e.pointerType !== 'mouse') hpM.classList.toggle('is-held'); });
  var hpRow = reduceMotion && hpM;
  if (hpRow && window.matchMedia) {
    var hpRm = window.matchMedia('(prefers-reduced-motion: reduce)');
    var hpRmOff = function (e) { if (!e.matches) { ['tabindex', 'role', 'aria-label'].forEach(function (a) { hpRow.removeAttribute(a); }); scrollers = scrollers.filter(function (el) { return el !== hpRow; }); } };
    if (hpRm.addEventListener) hpRm.addEventListener('change', hpRmOff); else if (hpRm.addListener) hpRm.addListener(hpRmOff);
  }
  if (hpRow) scrollers.push(hpRow);
  var fitScrollers = function () {
    scrollers.forEach(function (el) {
      var over = el.scrollWidth > el.clientWidth + 1;
      if (over) el.tabIndex = 0; else el.removeAttribute('tabindex');
      if (el === hpRow) {
        if (over) { el.setAttribute('role', 'region'); el.setAttribute('aria-label', el.querySelector('ul').getAttribute('aria-label') || ''); }
        else { el.removeAttribute('role'); el.removeAttribute('aria-label'); }
      }
    });
  };
  if (scrollers.length) {
    fitScrollers();
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitScrollers); // web fonts change the widths
    var fitT = 0;
    window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(fitScrollers, 150); });
  }

  // ---- News & Events: Upcoming / Today / Past against the visitor's clock (pages are static builds) ----
  d.querySelectorAll('[data-event-start]').forEach(function (b) {
    var start = Date.parse(b.getAttribute('data-event-start'));
    if (isNaN(start)) return;
    var now = Date.now(), st = now < start ? 'upcoming' : now < start + 864e5 ? 'today' : 'past';
    if (b.getAttribute('data-state') === st) return;
    b.setAttribute('data-state', st);
    b.textContent = b.getAttribute('data-l-' + st) || b.textContent;
  });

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
      // warm up the connection to tally.so a little earlier, so the form appears sooner after "Apply"
      var pio = new IntersectionObserver(function (es) {
        if (!es.some(function (e) { return e.isIntersecting; })) return;
        pio.disconnect();
        var pl = d.createElement('link'); pl.rel = 'preconnect'; pl.href = 'https://tally.so'; d.head.appendChild(pl);
      }, { rootMargin: '1800px 0px' });
      tallyFrames.forEach(function (f) { pio.observe(f); });
    } else { showEmbeds(); }
    // an "Apply" tap starts loading the form right away, before the scroll gets there (in person or online)
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href="#apply-form"], a[href="#apply-form-online"]');
      if (a) showEmbeds();
    });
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
    // Errors: a visible, localised message under the field (tied to it with aria-describedby, announced
    // by role="alert") instead of the browser's short-lived bubble, which follows the browser's language.
    var nlErr = nl.querySelector('[data-nl-error]');
    var nlNote = nlInput.getAttribute('aria-describedby') || '';
    if (nlErr) nl.noValidate = true; // without JS the browser's own check still runs
    var nlClearError = function () {
      nl.classList.remove('is-invalid');
      nlInput.removeAttribute('aria-invalid');
      if (nlNote) nlInput.setAttribute('aria-describedby', nlNote); else nlInput.removeAttribute('aria-describedby');
      if (nlErr) nlErr.textContent = '';
    };
    var nlShowError = function () {
      nl.classList.add('is-invalid');
      nlInput.setAttribute('aria-invalid', 'true');
      if (!nlErr) { nlInput.reportValidity(); return; }
      nlErr.textContent = '';
      nlErr.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>');
      var msg = d.createElement('span');
      msg.textContent = nlErr.getAttribute(nlInput.validity.valueMissing ? 'data-missing' : 'data-invalid');
      nlErr.appendChild(msg);
      nlInput.setAttribute('aria-describedby', (nlErr.id + ' ' + nlNote).trim());
      nlInput.focus();
    };
    // the message stays until the address is valid (it doesn't vanish on the first keystroke)
    nlInput.addEventListener('input', function () { if (nl.classList.contains('is-invalid') && nlInput.checkValidity()) nlClearError(); });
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
      if (!nlInput.checkValidity()) { e.preventDefault(); nlShowError(); return; }
      nlClearError();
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
    if (a) track(a.getAttribute('data-track'), { link_text: (((a.labels && a.labels[0]) || a).textContent || '').trim().slice(0, 60) });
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

  // ---- Tally forms as popups: a[data-tally-popup="<formId>"] opens the form over the page; without JS, or
  // while Tally's script can't load, the link itself opens the form in a new tab. Submits are reported by
  // the Tally message listener above. ----
  d.querySelectorAll('a[data-tally-popup]').forEach(function (a) {
    var fid = a.getAttribute('data-tally-popup');
    var warm = function () { loadTallyJs(); };
    a.addEventListener('pointerenter', warm, { once: true });
    a.addEventListener('focus', warm, { once: true });
    a.addEventListener('touchstart', warm, { once: true, passive: true });
    // data-tally-lazy (the announcement bar, on every page): load Tally's script only when someone reaches for the link
    if (!a.hasAttribute('data-tally-lazy') && 'IntersectionObserver' in window) {
      var tio = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { warm(); tio.disconnect(); } }, { rootMargin: '300px 0px' });
      tio.observe(a);
    }
    var ready = function () { return window.Tally && typeof window.Tally.openPopup === 'function'; };
    var open = function () {
      var q = new URLSearchParams(location.search), hf = { lang: d.documentElement.lang || 'en', source: a.getAttribute('data-source') || 'site', originPage: location.pathname };
      // data-product: pre-selects the program in the form (its product question defaults to the `product` hidden field)
      if (a.getAttribute('data-product')) hf.product = a.getAttribute('data-product');
      ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (q.get(k)) hf[k] = q.get(k); });
      window.Tally.openPopup(fid, {
        layout: 'modal', width: 680, overlay: true, hiddenFields: hf,
        // focus goes back to the link, or to the menu button when the link was in the phone menu (closed by now)
        onClose: function () { try { var back = a.getClientRects().length ? a : (a.closest('[data-drawer]') && d.querySelector('[data-drawer-toggle]')); if (back) back.focus({ preventScroll: true }); } catch (err) {} },
      });
    };
    a.addEventListener('click', function (e) {
      if (ready()) { e.preventDefault(); open(); return; }
      if (tallyState === 'error') return; // Tally can't load: the link opens the form in a new tab
      // clicked before the script arrived: wait for it (up to 6 s) and open the popup, instead of leaving the page
      e.preventDefault();
      loadTallyJs();
      var t0 = Date.now();
      (function wait() {
        if (ready()) { open(); return; }
        if (tallyState === 'error' || Date.now() - t0 > 6000) { window.open(a.href, '_blank', 'noopener'); return; }
        setTimeout(wait, 80);
      })();
    });
  });

  // ---- floating WhatsApp button: slides in 30 s after the page opens and leaves after a minute; a swipe
  // (or the ×, or Escape) dismisses it for the rest of the visit (sessionStorage). It never vanishes
  // while it's hovered, focused or its chat panel is open. A tap opens the chat panel: quick topics and
  // a message box whose Send hands the message over to WhatsApp, pre-filled. ----
  var wa = d.querySelector('[data-wa]');
  if (wa) {
    var WA_KEY = 'san3a-wa-dismissed', WA_SHOW = 30000, WA_STAY = 60000;
    var waRtl = d.documentElement.dir === 'rtl';
    var waGone = false;
    try { waGone = sessionStorage.getItem(WA_KEY) === '1'; } catch (e) {}
    var waShowT = 0, waHideT = 0, waHold = false, waOpen = false;
    var waLink = wa.querySelector('.wa-fab');
    var waPanel = wa.querySelector('.wa-panel'), waForm = wa.querySelector('[data-wa-form]');
    var waText = waForm && waForm.querySelector('textarea'), waLog = wa.querySelector('[data-wa-log]');
    var waTopic = '';
    var waFine = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
    var waGrow = function () { if (!waText) return; waText.style.height = 'auto'; waText.style.height = Math.min(120, waText.scrollHeight + 2) + 'px'; };
    var waSetOpen = function (open, refocus) {
      if (!waPanel) return;
      waOpen = open;
      waPanel.hidden = !open;
      wa.classList.toggle('is-open', open);
      waLink.setAttribute('aria-expanded', String(open));
      if (open) { if (waFine && waText) waText.focus(); else waPanel.focus(); }
      else if (refocus) { try { waLink.focus({ preventScroll: true }); } catch (e) {} }
    };
    var waReset = function () { wa.classList.remove('is-dragging'); wa.style.removeProperty('--wa-dx'); wa.style.removeProperty('--wa-dy'); };
    var waHide = function (dismiss, dirX, dirY) {
      clearTimeout(waShowT); clearTimeout(waHideT);
      if (dismiss) { try { sessionStorage.setItem(WA_KEY, '1'); } catch (e) {} }
      wa.style.setProperty('--wa-dir-x', String(dirX == null ? (waRtl ? -1 : 1) : dirX));
      wa.style.setProperty('--wa-dir-y', String(dirY || 0));
      if (wa.contains(d.activeElement)) d.activeElement.blur();
      if (waOpen) waSetOpen(false);
      waReset();
      wa.classList.add('is-out'); wa.classList.remove('is-in');
    };
    var waTimeUp = function () { if (waHold || waOpen) { waHideT = setTimeout(waTimeUp, 2000); return; } waHide(false); };
    if (!waGone) waShowT = setTimeout(function () { wa.classList.add('is-in'); waHideT = setTimeout(waTimeUp, WA_STAY); }, WA_SHOW);
    wa.addEventListener('pointerenter', function () { waHold = true; });
    wa.addEventListener('pointerleave', function () { waHold = false; });
    wa.addEventListener('focusin', function () { waHold = true; });
    wa.addEventListener('focusout', function (e) { if (!wa.contains(e.relatedTarget)) waHold = false; });
    var waX = wa.querySelector('[data-wa-x]');
    if (waX) waX.addEventListener('click', function () { waHide(true); track('whatsapp_dismiss', { method: 'close' }); });
    wa.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' && e.key !== 'Esc') return;
      if (waOpen) { waSetOpen(false, true); return; } // Escape closes the chat first
      waHide(true); track('whatsapp_dismiss', { method: 'escape' });
    });
    // swipe: the button follows the finger; past 56px sideways or downwards it flies out that way
    var wsx = 0, wsy = 0, wDown = false, wMoved = false, wPid = null;
    waLink.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      wPid = e.pointerId; wsx = e.clientX; wsy = e.clientY; wDown = true; wMoved = false;
    });
    waLink.addEventListener('pointermove', function (e) {
      if (!wDown || e.pointerId !== wPid) return;
      var dx = e.clientX - wsx, dy = Math.max(0, e.clientY - wsy);
      if (!wMoved && Math.abs(dx) < 8 && dy < 8) return;
      if (!wMoved) { wMoved = true; wa.classList.add('is-dragging'); try { waLink.setPointerCapture(wPid); } catch (err) {} }
      wa.style.setProperty('--wa-dx', dx + 'px'); wa.style.setProperty('--wa-dy', dy + 'px');
    });
    waLink.addEventListener('pointerup', function (e) {
      if (!wDown || e.pointerId !== wPid) return;
      wDown = false;
      if (!wMoved) return;
      var dx = e.clientX - wsx, dy = e.clientY - wsy;
      if (Math.abs(dx) > 56 || dy > 56) {
        var side = Math.abs(dx) >= dy;
        waHide(true, side ? (dx > 0 ? 1 : -1) : 0, side ? 0 : 1);
        track('whatsapp_dismiss', { method: 'swipe' });
      } else waReset();
    });
    waLink.addEventListener('pointercancel', function () { if (wDown) { wDown = false; wMoved = false; waReset(); } });
    // a mouse drag on a link would start the browser's own link drag (and cancel the swipe)
    waLink.addEventListener('dragstart', function (e) { e.preventDefault(); });
    // a swipe is not a tap: swallow the click that follows a drag (before the analytics listener sees it)
    waLink.addEventListener('click', function (e) { if (wMoved) { e.preventDefault(); e.stopImmediatePropagation(); wMoved = false; } }, true);
    // a tap opens (or closes) the chat panel instead of leaving for WhatsApp straight away
    if (waPanel && waForm && waText) {
      waLink.addEventListener('click', function (e) { e.preventDefault(); waSetOpen(!waOpen, false); });
      wa.querySelector('[data-wa-close]').addEventListener('click', function () { waSetOpen(false, true); });
      d.addEventListener('click', function (e) { if (waOpen && !wa.contains(e.target)) waSetOpen(false); });
      wa.querySelectorAll('[data-wa-topic]').forEach(function (b) {
        b.addEventListener('click', function () {
          waTopic = b.textContent.trim();
          waText.value = b.getAttribute('data-wa-topic');
          waGrow(); waText.focus();
          try { waText.setSelectionRange(waText.value.length, waText.value.length); } catch (err) {}
        });
      });
      waText.addEventListener('input', waGrow);
      waText.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && waFine) { e.preventDefault(); if (waForm.requestSubmit) waForm.requestSubmit(); else waForm.dispatchEvent(new Event('submit', { cancelable: true })); }
      });
      waForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = waText.value.trim();
        if (!msg) { waText.focus(); return; }
        var about = wa.getAttribute('data-about');
        var full = msg + (about ? '\n\n(' + waForm.getAttribute('data-from') + ': ' + about + ')' : '');
        var url = 'https://wa.me/' + wa.getAttribute('data-num') + '?text=' + encodeURIComponent(full);
        window.open(url, '_blank', 'noopener');
        var out = d.createElement('p'); out.className = 'wa-msg wa-msg--out'; out.textContent = msg;
        var note = d.createElement('p'); note.className = 'wa-msg wa-msg--note';
        note.appendChild(d.createTextNode(waForm.getAttribute('data-sent-note') + ' '));
        var link = d.createElement('a'); link.href = url; link.target = '_blank'; link.rel = 'noopener'; link.textContent = waForm.getAttribute('data-sent-link');
        note.appendChild(link);
        waLog.appendChild(out); waLog.appendChild(note);
        waLog.scrollTop = waLog.scrollHeight;
        waText.value = ''; waGrow();
        track('whatsapp_click', { method: 'chat', topic: waTopic || undefined });
      });
    }
  }
})();
