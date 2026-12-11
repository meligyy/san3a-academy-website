/* Maker Journal pages (src/views/JournalView.astro): the reading bar under the header, the chapter rail (a chapter
   menu on phones) that follows the reader, each chapter's timeline filling as it is read, the hero's cover and
   numbers, code boxes (Copy, Show all), the photo viewer and YouTube in place. Without this script the page is
   complete and still; with reduced motion nothing leans or counts, and the bar and chapters still follow along. */
(function () {
  'use strict';
  var d = document, w = window;
  var art = d.querySelector('[data-journal]');
  if (!art) return;
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ar = d.documentElement.lang === 'ar';
  var digits = function (s) { return ar ? String(s).replace(/\d/g, function (x) { return '٠١٢٣٤٥٦٧٨٩'[x]; }) : String(s); };
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var each = function (sel, fn, root) { Array.prototype.forEach.call((root || art).querySelectorAll(sel), fn); };
  var live = art.querySelector('[data-jr-live]');
  var say = function (t) { if (!live) return; live.textContent = ''; setTimeout(function () { live.textContent = t; }, 60); };

  // ---- the reading bar, at the foot of the site header ----
  var header = d.querySelector('.site-header');
  var bar = null;
  if (header) {
    bar = d.createElement('div');
    bar.className = 'jr-progress';
    bar.setAttribute('aria-hidden', 'true');
    bar.appendChild(d.createElement('i'));
    header.appendChild(bar);
  }

  // ---- chapters: the one being read, how far into each, how far overall ----
  var parts = Array.prototype.slice.call(art.querySelectorAll('[data-jr-part]'));
  var rail = {}, menu = {};
  each('.jr-rail a[href^="#"]', function (a) { rail[a.getAttribute('href').slice(1)] = a; });
  each('.jr-now a[href^="#"]', function (a) { menu[a.getAttribute('href').slice(1)] = a; });
  var now = art.querySelector('[data-jr-now]');
  var nowK = now && now.querySelector('.jr-now-k'), nowT = art.querySelector('[data-jr-now-t]'), nowBar = now && now.querySelector('.jr-now-bar');
  var nowK0 = nowK ? nowK.textContent : '', nowT0 = nowT ? nowT.textContent : '';
  var meter = art.querySelector('[data-jr-meter]'), pct = art.querySelector('[data-jr-pct]');
  if (meter) meter.hidden = false;
  var hero = art.querySelector('[data-jr-hero]'), cover = art.querySelector('[data-jr-cover]');
  var active = null, frame = 0;
  // a chapter you jump to (from the rail, the menu or a shared #link) stays the current one until the page moves on
  // from where the jump lands it (by any means: wheel, keys, Tab, the scrollbar): a short chapter's top lands under the
  // header, above the line that otherwise decides. The jump has landed once the chapter's top reaches its spot under
  // the header (or the page can go no further); a jump that never lands (the reader scrolled on) lets go.
  var pinned = null, pinTop = null, pinT = 0;
  var pinTo = function (id) {
    pinned = id; pinTop = null;
    clearTimeout(pinT);
    pinT = setTimeout(function () { if (pinned === id && pinTop === null) { pinned = null; sched(); } }, 1600);
    sched();
  };
  var pinHash = function () {
    var id = decodeURIComponent(location.hash.slice(1));
    if (id && parts.some(function (p) { return p.id === id; })) pinTo(id); else { pinned = null; sched(); }
  };
  var mark = function (sec, on) {
    [rail[sec.id], menu[sec.id]].forEach(function (a) {
      if (!a) return;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  };
  var update = function () {
    frame = 0;
    var vh = w.innerHeight;
    var hb = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
    var line = hb + vh * 0.3; // a chapter is "being read" once its top passes this line
    var p = 0;
    if (parts.length) {
      var top = parts[0].getBoundingClientRect().top, end = parts[parts.length - 1].getBoundingClientRect().bottom;
      p = clamp((line - top) / Math.max(1, end - top));
    }
    var ps = p.toFixed(4);
    if (bar) bar.style.setProperty('--p', ps);
    if (nowBar) nowBar.style.setProperty('--p', ps);
    if (meter) {
      meter.style.setProperty('--p', ps);
      if (pct) pct.textContent = digits(Math.round(p * 100)) + (ar ? '٪' : '%');
    }
    var cur = null;
    var pin = pinned && d.getElementById(pinned);
    if (pin) {
      var pt = pin.getBoundingClientRect().top;
      if (pinTop === null) {
        var spot = parseFloat(getComputedStyle(d.documentElement).scrollPaddingTop) || 0;
        if (Math.abs(pt - spot) < 3 || w.innerHeight + w.scrollY >= d.documentElement.scrollHeight - 2) pinTop = pt;
      } else if (Math.abs(pt - pinTop) > 8) { pinned = null; pinTop = null; pin = null; }
    }
    // the open chapter menu closes once its bar has left the screen (past the end of the journal)
    if (now && now.open) { var nr = now.getBoundingClientRect(); if (nr.bottom < 0 || nr.top > vh) now.open = false; }
    parts.forEach(function (sec) {
      var r = sec.getBoundingClientRect();
      var f = clamp((line - r.top) / Math.max(1, r.height));
      sec.style.setProperty('--fill', f.toFixed(4));
      var reached = r.top <= line;
      sec.classList.toggle('is-reached', reached);
      if (reached) cur = sec;
      var a = rail[sec.id];
      if (a) { a.style.setProperty('--f', f.toFixed(4)); a.classList.toggle('is-done', f > 0.995); }
    });
    if (pin && parts.indexOf(pin) >= 0) cur = pin;
    if (cur !== active) {
      if (active) mark(active, false);
      active = cur;
      if (cur) mark(cur, true);
      if (nowT) {
        var k = cur && cur.querySelector('.jr-part-k'), h = cur && cur.querySelector('.jr-part-h');
        if (nowK) nowK.textContent = k ? k.textContent : nowK0;
        nowT.textContent = h ? h.textContent : nowT0;
      }
    }
    // the hero's cover straightens as the hero scrolls away, and its blueprint grid drifts a little slower
    if (hero && !reduce) {
      var hr = hero.getBoundingClientRect();
      if (hr.bottom > 0) {
        if (cover) cover.style.setProperty('--lean', (1 - clamp(-hr.top / Math.max(1, hr.height * 0.55))).toFixed(3));
        hero.style.setProperty('--hy', (Math.max(0, -hr.top) * 0.3).toFixed(1));
      }
    }
  };
  var sched = function () { if (!frame) frame = requestAnimationFrame(update); };
  w.addEventListener('scroll', sched, { passive: true });
  // the reader scrolling while a jump is still under way: the jump is over
  ['wheel', 'touchmove'].forEach(function (ev) { w.addEventListener(ev, function () { if (pinned && pinTop === null) { pinned = null; sched(); } }, { passive: true }); });
  w.addEventListener('resize', sched);
  w.addEventListener('load', sched);
  w.addEventListener('hashchange', pinHash);
  // a chapter picked from the rail or the menu: it is the current one, and the keyboard goes to its title, so the keys
  // that scroll the page (Space, Page Down, arrows) scroll the page and not the list (a link to the chapter already in
  // the address still counts as a jump)
  each('.jr-rail a[href^="#"], .jr-now a[href^="#"]', function (a) {
    a.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // a new tab or window: this page stays
      var id = a.getAttribute('href').slice(1), h = d.getElementById('h-' + id);
      pinTo(id);
      // after the browser's own jump to the chapter, which would otherwise leave the keyboard nowhere
      if (h) setTimeout(function () { h.focus({ preventScroll: true }); }, 0);
    });
  });
  if (location.hash) pinHash();
  update();

  // Back to top: the page's very top, with the keyboard on the journal's title
  var topLink = art.querySelector('[data-jr-top]'), h1 = art.querySelector('.jr-title');
  if (topLink && h1) topLink.addEventListener('click', function (e) {
    e.preventDefault();
    pinned = null;
    w.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    h1.focus({ preventScroll: true });
  });

  // the chapter menu (phones) lies over the article while open: it closes when a chapter is picked, when the keyboard
  // leaves it, on Escape, and on a tap outside it (that tap only closes it: what lies under the menu stays as it is)
  if (now) {
    var summary = now.querySelector('summary'), byPointer = false, ptrT = 0;
    // a tap or click moves focus before its click arrives: that click (below) decides, not the focus change
    d.addEventListener('pointerdown', function () { byPointer = true; clearTimeout(ptrT); ptrT = setTimeout(function () { byPointer = false; }, 800); }, true);
    d.addEventListener('keydown', function () { byPointer = false; }, true); // a key (Tab) moves focus by keyboard
    now.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) now.open = false; });
    now.addEventListener('focusout', function (e) { if (!byPointer && now.open && e.relatedTarget && !now.contains(e.relatedTarget)) now.open = false; });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && now.open) { now.open = false; if (summary) summary.focus(); } });
    d.addEventListener('click', function (e) {
      if (!now.open || now.contains(e.target)) return;
      var r = now.getBoundingClientRect(), shown = !!now.offsetParent && r.bottom > 0 && r.top < w.innerHeight;
      now.open = false;
      // a tap on the journal around the open menu only closes it (the photo, video or link there stays as it is); a
      // tap anywhere else (the site header, the footer), or with the menu out of sight, does what it does
      if (shown && e.target.closest && e.target.closest('.jr-body')) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    // the menu is for phones and tablets: a wider screen (a tablet turned) closes it
    var mqNow = w.matchMedia && w.matchMedia('(max-width: 1023px)');
    if (mqNow) { var shut = function () { now.open = false; }; if (mqNow.addEventListener) mqNow.addEventListener('change', shut); else if (mqNow.addListener) mqNow.addListener(shut); }
  }

  // (the journal in numbers count up through site.js, like every [data-count] number on the site)

  // ---- code boxes: long ones open folded with "Show all"; Copy puts the code on the clipboard ----
  var pres = [];
  each('[data-code]', function (fig) {
    var pre = fig.querySelector('pre'), more = fig.querySelector('[data-more]'), btn = fig.querySelector('[data-copy-btn]');
    if (!pre) return;
    pres.push(pre);
    if (more && pre.hasAttribute('data-fold')) {
      var all = more.getAttribute('data-all'), less = more.textContent;
      var fold = function (on) {
        fig.classList.toggle('is-folded', on);
        more.setAttribute('aria-expanded', on ? 'false' : 'true');
        more.textContent = on ? all : less;
      };
      fold(true);
      more.hidden = false;
      more.addEventListener('click', function () {
        var on = !fig.classList.contains('is-folded');
        fold(on);
        focusable(pre);
        // folding a long box back: bring its start into view if it went above the screen
        if (on && fig.getBoundingClientRect().top < 0) fig.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
        sched();
      });
    }
    if (btn && navigator.clipboard && w.isSecureContext) {
      btn.hidden = false;
      var label = btn.querySelector('[data-copy-t]'), t0 = label ? label.textContent : '', timer = 0;
      btn.addEventListener('click', function () {
        // the text of the code only: line numbers are drawn by CSS and are not in it
        navigator.clipboard.writeText(pre.textContent.replace(/\n+$/, '')).then(function () {
          var done = art.getAttribute('data-copied') || 'Copied';
          btn.classList.add('is-done');
          if (label) label.textContent = done;
          say(done);
          clearTimeout(timer);
          timer = setTimeout(function () { btn.classList.remove('is-done'); if (label) label.textContent = t0; }, 2000);
        }, function () {});
      });
    }
  });
  // a box takes keyboard focus only when it has code to scroll to
  var focusable = function (pre) {
    var scrolls = pre.scrollWidth > pre.clientWidth + 1 || (getComputedStyle(pre).overflowY !== 'hidden' && pre.scrollHeight > pre.clientHeight + 1);
    if (scrolls) pre.setAttribute('tabindex', '0'); else pre.removeAttribute('tabindex');
  };
  var fitBoxes = function () { pres.forEach(focusable); };
  fitBoxes();
  var fitT = 0;
  w.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(fitBoxes, 150); });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitBoxes);

  // ---- the photo viewer: every photo in the journal, Previous / Next, arrow keys, Escape ----
  var dlg = art.querySelector('[data-lb-dialog]');
  var shots = Array.prototype.slice.call(art.querySelectorAll('a[data-lb]'));
  if (dlg && typeof dlg.showModal === 'function' && shots.length) {
    var img = dlg.querySelector('[data-lb-img]'), cap = dlg.querySelector('[data-lb-cap]'), fig = dlg.querySelector('[data-lb-fig]');
    var prevB = dlg.querySelector('[data-lb-prev]'), nextB = dlg.querySelector('[data-lb-next]');
    var of = cap ? cap.getAttribute('data-of') : '/', at = 0, opener = null;
    if (shots.length < 2) { prevB.hidden = true; nextB.hidden = true; }
    var show = function (k) {
      at = (k + shots.length) % shots.length;
      var a = shots[at], im = a.querySelector('img');
      img.src = a.getAttribute('href');
      img.alt = im ? im.alt : '';
      if (cap) cap.textContent = shots.length > 1 ? digits(at + 1) + ' ' + of + ' ' + digits(shots.length) : '';
    };
    shots.forEach(function (a, k) {
      a.addEventListener('click', function (e) {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // a new tab still opens the photo
        e.preventDefault();
        opener = a;
        show(k);
        d.documentElement.style.overflow = 'hidden';
        dlg.showModal();
      });
    });
    dlg.querySelector('[data-lb-close]').addEventListener('click', function () { dlg.close(); });
    prevB.addEventListener('click', function () { show(at - 1); });
    nextB.addEventListener('click', function () { show(at + 1); });
    dlg.addEventListener('keydown', function (e) {
      if (shots.length < 2) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); show(at + (ar ? -1 : 1)); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(at + (ar ? 1 : -1)); }
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target === fig) dlg.close(); });
    dlg.addEventListener('close', function () {
      d.documentElement.style.overflow = '';
      img.removeAttribute('src');
      if (opener) opener.focus();
    });
  }

  // ---- YouTube plays in place (youtube-nocookie) after a click; without JavaScript the link opens YouTube ----
  each('a[data-yt]', function (a) {
    // with JavaScript the link plays the video here, so it is a button and doesn't announce a new tab
    a.setAttribute('role', 'button');
    var nt = a.querySelector('[data-newtab]');
    if (nt) nt.remove();
    a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); a.click(); } });
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var f = d.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + a.getAttribute('data-yt') + '?autoplay=1&rel=0';
      f.title = a.getAttribute('data-yt-title');
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      f.allowFullscreen = true;
      f.className = 'jr-iframe';
      a.replaceWith(f);
      f.focus();
      sched();
    });
  });
})();
