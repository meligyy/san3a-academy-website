// San3a Academy: the Sign in page (/login/). One card for signing in and creating an account, with Google,
// Apple, Facebook and email. How people are signed in comes from site.auth (src/data/site.js), passed in the
// page's #auth-config JSON:
//   'soon'     every option works up to the last step, which shows "accounts open with our LMS" + the waitlist
//   'lms'      each option goes to the learning platform's own sign-in (Odoo), so there is one account everywhere
//   'firebase' Firebase Authentication signs people in on this page (popup, or redirect where popups are blocked)
// Smart touches: the last method used is marked, Gmail/iCloud addresses suggest Google/Apple, common email
// typos are caught ("Did you mean …?"), password show/hide, Caps Lock warning, live strength meter on sign-up,
// passwordless sign-in links, password reset, specific error messages, and ?next= to return where you were.
(function () {
  'use strict';
  var d = document;
  var root = d.querySelector('[data-auth]');
  if (!root) return;
  var cfg = {};
  try { cfg = JSON.parse(d.getElementById('auth-config').textContent) || {}; } catch (e) { cfg = {}; }
  var W = cfg.words || {}, M = cfg.msg || {}, lang = cfg.lang || 'en';
  var mode = cfg.mode === 'firebase' && cfg.firebase ? 'firebase' : cfg.mode === 'lms' && cfg.lms && cfg.lms.signin ? 'lms' : 'soon';
  var LAST = 'san3a.auth.last', LINK_EMAIL = 'san3a.auth.linkEmail';
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } },
  };
  var $ = function (s) { return root.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };

  var form = $('[data-auth-form]');
  var f = form ? { name: form.querySelector('[name="name"]'), email: form.querySelector('[name="email"]'), password: form.querySelector('[name="password"]') } : {};
  var submit = $('[data-auth-submit]'), submitLabel = $('[data-auth-submit-label]');
  var statusEl = $('[data-auth-status]'), soon = $('[data-auth-soon]');
  var heading = $('[data-auth-h]'), sub = $('[data-auth-sub]');
  var pwField = $('[data-pw-field]'), magicBtn = $('[data-auth-magic]'), forgotBtn = $('[data-auth-forgot]');
  var socials = $('.auth-socials'), orLine = $('.auth-or');

  // where to go once signed in: ?next=/path on this site, else the configured page (e.g. the LMS)
  var next = (function () {
    var n = new URLSearchParams(location.search).get('next') || '';
    return /^\/(?!\/)/.test(n) ? n : '';
  })();

  // ---------- modes: signin | signup | reset | link ----------
  var view = new URLSearchParams(location.search).get('mode') === 'signup' ? 'signup' : 'signin';
  // what a view shows (fields, words, buttons); setView adds the URL, focus and clean-up
  function applyView(v) {
    var isUp = v === 'signup', isIn = v === 'signin', isReset = v === 'reset', isLink = v === 'link';
    $$('[data-auth-tab]').forEach(function (b) { if (b.closest('.auth-tabs')) b.setAttribute('aria-pressed', String(b.getAttribute('data-auth-tab') === (isUp ? 'signup' : 'signin'))); });
    $$('[data-only="signup"]').forEach(function (el) { el.hidden = !isUp; });
    var meter = $('.auth-meter'); if (meter) meter.hidden = !(isUp && f.password && f.password.value);
    $$('[data-only="signin"]').forEach(function (el) { el.hidden = !isIn; });
    if (heading) heading.textContent = isReset ? W.reset_title : isUp ? W.h_up : W.h_in;
    if (sub) sub.textContent = isReset ? W.reset_sub : isUp ? W.sub_up : W.sub_in;
    if (pwField) pwField.hidden = isReset || isLink;
    if (socials) socials.hidden = isReset;
    if (orLine) orLine.hidden = isReset;
    if (f.password) {
      f.password.required = !(isReset || isLink);
      f.password.setAttribute('autocomplete', isUp ? 'new-password' : 'current-password');
    }
    if (f.name) f.name.required = isUp;
    if (submitLabel) submitLabel.textContent = isReset ? W.submit_reset : isLink ? W.submit_link : isUp ? W.submit_up : W.submit_in;
    // the passwordless link is for signing in (not in 'lms' mode, where the platform has its own)
    if (magicBtn) {
      magicBtn.hidden = mode === 'lms' || isUp;
      magicBtn.textContent = isLink || isReset ? (isReset ? (lang === 'ar' ? 'رجوع لتسجيل الدخول' : 'Back to sign in') : W.usePassword) : W.magic;
    }
  }
  function setView(v, focusHeading) {
    view = v;
    var isUp = v === 'signup';
    applyView(v);
    clearErrors(); hideStatus();
    if (soon && !soon.hidden) { soon.hidden = true; if (form) form.hidden = false; }
    try {
      var u = new URL(location.href);
      if (isUp) u.searchParams.set('mode', 'signup'); else u.searchParams.delete('mode');
      history.replaceState(null, '', u);
    } catch (e) { /* old browsers */ }
    if (focusHeading && heading) heading.focus({ preventScroll: true });
  }
  $$('[data-auth-tab]').forEach(function (b) {
    b.addEventListener('click', function () { setView(b.getAttribute('data-auth-tab'), !b.closest('.auth-tabs')); });
  });
  if (forgotBtn) forgotBtn.addEventListener('click', function () { setView('reset', true); if (f.email) f.email.focus(); });
  if (magicBtn) magicBtn.addEventListener('click', function () { setView(view === 'signin' ? 'link' : 'signin', false); if (f.email) f.email.focus(); });

  // ---------- messages ----------
  function setErr(name, msg) {
    var p = root.querySelector('[data-err-for="' + name + '"]'), input = f[name];
    if (p) { p.textContent = msg || ''; p.hidden = !msg; }
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function clearErrors() { ['name', 'email', 'password'].forEach(function (n) { setErr(n, ''); }); }
  function showStatus(text, isError, action) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.toggle('is-error', !!isError);
    if (action) {
      var b = d.createElement('button'); b.type = 'button'; b.className = 'auth-link'; b.textContent = action.label;
      b.addEventListener('click', action.run); statusEl.appendChild(d.createTextNode(' ')); statusEl.appendChild(b);
    }
    statusEl.hidden = false;
  }
  function hideStatus() { if (statusEl) { statusEl.hidden = true; statusEl.textContent = ''; } }
  function busy(on) { if (submit) { submit.classList.toggle('is-busy', on); submit.setAttribute('aria-busy', String(on)); } }
  // coming soon takes the form's place (the card keeps its size, so the page still fits one screen)
  function showSoon() {
    if (!soon) return;
    [socials, orLine, form].forEach(function (el) { if (el) el.hidden = true; });
    soon.hidden = false;
    soon.focus({ preventScroll: true });
  }
  function hideSoon() {
    if (!soon) return;
    soon.hidden = true;
    if (form) form.hidden = false;
    setView(view, false);
    var first = view === 'signup' && f.name ? f.name : f.email; if (first) first.focus();
  }
  var backBtn = $('[data-auth-back]');
  if (backBtn) backBtn.addEventListener('click', hideSoon);

  // ---------- email: typo fixes and provider hints ----------
  var DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'live.com', 'googlemail.com', 'me.com', 'msn.com', 'yahoo.co.uk', 'aucegypt.edu'];
  function lev(a, b) {
    var m = a.length, n = b.length, dp = [], i, j;
    for (i = 0; i <= m; i++) { dp[i] = [i]; }
    for (j = 0; j <= n; j++) { dp[0][j] = j; }
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[m][n];
  }
  function suggest(email) {
    var at = email.lastIndexOf('@'); if (at < 1) return '';
    var dom = email.slice(at + 1).toLowerCase(); if (!dom || DOMAINS.indexOf(dom) >= 0) return '';
    var fixed = dom.replace(/\.(con|cmo|cm|om|comm|vom|xom)$/, '.com').replace(/\.co$/, dom.indexOf('gmail') === 0 ? '.com' : '.co');
    if (DOMAINS.indexOf(fixed) >= 0) return email.slice(0, at + 1) + fixed;
    var best = '', bestD = 3;
    DOMAINS.forEach(function (c) { var dd = lev(dom, c); if (dd < bestD) { bestD = dd; best = c; } });
    return best && bestD <= 2 ? email.slice(0, at + 1) + best : '';
  }
  var tip = $('[data-email-tip]'), tipKey = '';
  // a tap on the tip's button must not first blur the field (which redraws the tip and loses the tap)
  if (tip) tip.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('button')) e.preventDefault(); });
  function emailHints() {
    if (!f.email || !tip) return;
    var v = f.email.value.trim(), s = suggest(v), dom = (v.split('@')[1] || '').toLowerCase();
    var key = s ? 's:' + s : 'd:' + dom;
    if (key === tipKey) return; // same advice already showing
    tipKey = key;
    $$('[data-auth-provider]').forEach(function (b) { b.classList.remove('is-suggested'); });
    tip.textContent = ''; tip.hidden = true;
    if (s) {
      var em = d.createElement('bdi'); em.textContent = s; em.dir = 'ltr';
      tip.appendChild(d.createTextNode((W.typo || 'Did you mean') + ' ')); tip.appendChild(em); tip.appendChild(d.createTextNode(lang === 'ar' ? '؟' : '?'));
      var yes = d.createElement('button'); yes.type = 'button'; yes.className = 'auth-link'; yes.textContent = W.yes || 'Yes';
      yes.addEventListener('click', function () { f.email.value = s; setErr('email', ''); tipKey = ''; emailHints(); f.email.focus(); });
      tip.appendChild(yes); tip.hidden = false; return;
    }
    var hint = '', target = '';
    if (/^(gmail|googlemail)\.com$/.test(dom)) { hint = W.hint_google; target = 'google'; }
    else if (/^(icloud|me|mac)\.com$/.test(dom)) { hint = W.hint_apple; target = 'apple'; }
    var btn = target && root.querySelector('[data-auth-provider="' + target + '"]');
    if (btn && view !== 'reset') { btn.classList.add('is-suggested'); tip.textContent = hint; tip.hidden = false; }
  }
  if (f.email) {
    var tEmail;
    f.email.addEventListener('input', function () { setErr('email', ''); clearTimeout(tEmail); tEmail = setTimeout(emailHints, 350); });
    f.email.addEventListener('blur', emailHints);
  }
  var validEmail = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };

  // ---------- password: show/hide, Caps Lock, strength ----------
  var eye = $('[data-auth-eye]');
  if (eye && f.password) eye.addEventListener('click', function () {
    var show = f.password.type === 'password';
    f.password.type = show ? 'text' : 'password';
    eye.textContent = show ? W.hide : W.show; eye.setAttribute('aria-pressed', String(show));
    f.password.focus();
  });
  var caps = $('[data-auth-caps]');
  if (caps && f.password) ['keydown', 'keyup'].forEach(function (ev) {
    f.password.addEventListener(ev, function (e) { if (e.getModifierState) caps.hidden = !e.getModifierState('CapsLock'); });
  });
  if (f.password) f.password.addEventListener('blur', function () { if (caps) caps.hidden = true; });
  function strength(pw) {
    var r = { len: pw.length >= 8, num: /\d/.test(pw), case: /[a-z]/.test(pw) && /[A-Z]/.test(pw) };
    var score = (r.len ? 1 : 0) + (r.num ? 1 : 0) + (r.case ? 1 : 0) + (/[^A-Za-z0-9]/.test(pw) ? 1 : 0) + (pw.length >= 12 ? 1 : 0);
    r.score = score; return r;
  }
  var bar = $('[data-auth-bar]'), sLabel = $('[data-auth-strength]');
  if (f.password) f.password.addEventListener('input', function () {
    setErr('password', '');
    var meterEl = $('.auth-meter'); if (meterEl) meterEl.hidden = !(view === 'signup' && f.password.value);
    if (view !== 'signup') return;
    var r = strength(f.password.value);
    ['len', 'num', 'case'].forEach(function (k) { var li = root.querySelector('[data-req="' + k + '"]'); if (li) li.classList.toggle('is-ok', r[k]); });
    var pct = Math.min(100, r.score * 20), word = !f.password.value ? '—' : r.score <= 2 ? W.weak : r.score === 3 ? W.ok : W.strong;
    if (bar) { bar.style.width = pct + '%'; bar.style.background = r.score <= 2 ? '#B3261E' : r.score === 3 ? '#C77700' : '#1E7A43'; }
    if (sLabel) sLabel.textContent = word;
  });

  // ---------- "Last used" ----------
  var last = store.get(LAST);
  if (last) { var lb = root.querySelector('[data-auth-provider="' + last + '"] [data-auth-last]'); if (lb) lb.hidden = false; }

  // ---------- validation ----------
  function validate() {
    clearErrors();
    var ok = true, first = null;
    var email = f.email ? f.email.value.trim() : '';
    if (view === 'signup' && f.name && !f.name.value.trim()) { setErr('name', M.name); ok = false; first = first || f.name; }
    if (!validEmail(email)) { setErr('email', M.email); ok = false; first = first || f.email; }
    if (view === 'signin' && f.password && !f.password.value) { setErr('password', M.password); ok = false; first = first || f.password; }
    if (view === 'signup' && f.password) { var r = strength(f.password.value); if (!r.len || !r.num) { setErr('password', M.weakpw); ok = false; first = first || f.password; } }
    if (first) first.focus();
    return ok;
  }

  // ---------- after signing in ----------
  function finish(user, method) {
    if (method) store.set(LAST, method);
    var to = next || cfg.afterSignIn || '';
    if (to) { location.assign(to); return; }
    showDone(user);
  }
  var done = $('[data-auth-done]'), bodyEl = $('[data-auth-body]');
  function showDone(user) {
    if (!done || !user) return;
    var name = user.displayName || (user.email || '').split('@')[0];
    done.querySelector('[data-auth-done-name]').textContent = name;
    var av = done.querySelector('[data-auth-avatar]');
    if (user.photoURL) { av.style.backgroundImage = 'url("' + user.photoURL.replace(/"/g, '') + '")'; av.textContent = ''; }
    else av.textContent = (name || '?').trim().charAt(0).toUpperCase();
    var cont = done.querySelector('[data-auth-continue]');
    if (cont && cfg.afterSignIn) { cont.href = cfg.afterSignIn; cont.hidden = false; }
    done.hidden = false; if (bodyEl) bodyEl.hidden = true;
    var tabs = $('.auth-tabs'); if (tabs) tabs.hidden = true;
    if (heading) heading.hidden = true; if (sub) sub.hidden = true;
  }

  // ---------- 'lms': hand off to the learning platform's own sign-in ----------
  function withParams(base, params) {
    try { var u = new URL(base, location.href); Object.keys(params).forEach(function (k) { if (params[k]) u.searchParams.set(k, params[k]); }); return u.toString(); }
    catch (e) { return base; }
  }
  function lmsGo(method, params) {
    var L2 = cfg.lms || {}, base = (method && L2[method]) || (view === 'signup' && L2.signup) || (view === 'reset' && L2.reset) || L2.signin;
    store.set(LAST, method || 'email');
    showStatus(M.redirecting, false);
    location.assign(withParams(base, params || {}));
  }

  // ---------- 'firebase': Firebase Authentication (loaded only when someone acts, or to finish a redirect) ----------
  var FB_URL = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var fbP = null, pendingLink = false; // pendingLink: an emailed link opened where we don't know the email yet
  function fb() {
    if (fbP) return fbP;
    fbP = Promise.all([import(FB_URL + 'firebase-app.js'), import(FB_URL + 'firebase-auth.js')]).then(function (m) {
      var app = m[0].initializeApp(cfg.firebase), A = m[1], auth = A.getAuth(app);
      auth.languageCode = lang;
      return { A: A, auth: auth };
    });
    return fbP;
  }
  function errText(e) {
    var c = (e && e.code) || '';
    if (/popup-closed-by-user|cancelled-popup-request|user-cancelled/.test(c)) return '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login-credentials/.test(c)) return M.wrong;
    if (/email-already-in-use/.test(c)) return M.exists;
    if (/account-exists-with-different-credential/.test(c)) return M.other;
    if (/too-many-requests/.test(c)) return M.many;
    if (/network-request-failed/.test(c)) return M.network;
    if (/unauthorized-domain|operation-not-allowed|configuration-not-found/.test(c)) return M.domain;
    if (/weak-password/.test(c)) return M.weakpw;
    if (/invalid-email/.test(c)) return M.email;
    return M.generic;
  }
  function fail(e) {
    busy(false);
    var t = errText(e); if (!t) return;
    var action = /email-already-in-use/.test((e && e.code) || '') ? { label: M.existsA, run: function () { setView('signin', false); if (f.password) f.password.focus(); } } : null;
    showStatus(t, true, action);
  }
  function provider(A, m) {
    if (m === 'google') { var g = new A.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); return g; }
    if (m === 'facebook') { var fbp = new A.FacebookAuthProvider(); fbp.addScope('email'); return fbp; }
    var ap = new A.OAuthProvider('apple.com'); ap.addScope('email'); ap.addScope('name'); ap.setCustomParameters({ locale: lang === 'ar' ? 'ar_EG' : 'en_US' }); return ap;
  }
  function fbProvider(m) {
    hideStatus();
    fb().then(function (x) {
      var p = provider(x.A, m);
      // small screens and in-app browsers handle a full-page redirect better than a popup
      var redirect = window.matchMedia && window.matchMedia('(max-width: 600px)').matches;
      if (redirect) { store.set(LAST, m); return x.A.signInWithRedirect(x.auth, p); }
      return x.A.signInWithPopup(x.auth, p).then(function (r) { finish(r.user, m); }).catch(function (e) {
        if (/popup-blocked|operation-not-supported-in-this-environment/.test(e.code || '')) { store.set(LAST, m); return x.A.signInWithRedirect(x.auth, p); }
        fail(e);
      });
    }).catch(fail);
  }
  function fbEmail() {
    var email = f.email.value.trim(), pw = f.password ? f.password.value : '';
    busy(true); hideStatus();
    fb().then(function (x) {
      var A = x.A, auth = x.auth;
      if (view === 'signin') return A.signInWithEmailAndPassword(auth, email, pw).then(function (r) { finish(r.user, 'email'); });
      if (view === 'signup') return A.createUserWithEmailAndPassword(auth, email, pw).then(function (r) {
        var name = f.name ? f.name.value.trim() : '';
        return (name ? A.updateProfile(r.user, { displayName: name }) : Promise.resolve())
          .then(function () { return A.sendEmailVerification(r.user).catch(function () {}); })
          .then(function () { showStatus(M.verify + ' ' + email, false); finish(r.user, 'email'); });
      });
      if (view === 'reset') return A.sendPasswordResetEmail(auth, email, { url: location.origin + location.pathname }).then(function () { busy(false); showStatus(M.resetSent + ' ' + email, false); });
      if (view === 'link' && pendingLink) return A.signInWithEmailLink(auth, email, location.href).then(function (r) { pendingLink = false; store.del(LINK_EMAIL); finish(r.user, 'email'); });
      if (view === 'link') return A.sendSignInLinkToEmail(auth, email, { url: location.origin + location.pathname + '?finish=link', handleCodeInApp: true }).then(function () { store.set(LINK_EMAIL, email); busy(false); showStatus(M.linkSent + ' ' + email, false); });
    }).catch(fail);
  }

  // ---------- actions ----------
  $$('[data-auth-provider]').forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-auth-provider');
      if (mode === 'firebase') return fbProvider(m);
      if (mode === 'lms') return lmsGo(m, {});
      showSoon();
    });
  });
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate()) return;
    if (mode === 'firebase') return fbEmail();
    if (mode === 'lms') {
      var email = f.email.value.trim(), name = f.name && view === 'signup' ? f.name.value.trim() : '';
      return lmsGo('', { login: email, name: name });
    }
    showSoon();
  });

  // ---------- on load (firebase): finish a redirect or an email link; show who is signed in ----------
  if (mode === 'firebase') {
    var qs = new URLSearchParams(location.search);
    fb().then(function (x) {
      var A = x.A, auth = x.auth;
      A.getRedirectResult(auth).then(function (r) { if (r && r.user) finish(r.user, store.get(LAST)); }).catch(fail);
      if (qs.get('finish') === 'link' && A.isSignInWithEmailLink(auth, location.href)) {
        var email = store.get(LINK_EMAIL);
        if (!email) { pendingLink = true; setView('link', true); showStatus(M.confirmEmail, false); return; }
        A.signInWithEmailLink(auth, email, location.href).then(function (r) { store.del(LINK_EMAIL); finish(r.user, 'email'); }).catch(fail);
      }
      A.onAuthStateChanged(auth, function (user) { if (user && !next) showDone(user); });
      var out = $('[data-auth-signout]');
      if (out) out.addEventListener('click', function () { A.signOut(auth).then(function () { location.reload(); }); });
    }).catch(function () { /* the SDK could not load (offline): the form still validates */ });
  }

  setView(view, false);

  // ---------- one card size for both tabs ----------
  // Beside the dark panel (wide screens) the card keeps the height of the taller tab, so switching between
  // Sign in and Create account doesn't resize both panels or move the page. Phones keep their own fit.
  var card = $('.auth-card');
  var wide = window.matchMedia ? window.matchMedia('(min-width: 901px)') : null;
  function lockHeight() {
    if (!card) return;
    card.style.minHeight = '';
    if (!wide || !wide.matches || (form && form.hidden)) return;
    var h = 0;
    ['signin', 'signup'].forEach(function (v) { applyView(v); h = Math.max(h, card.offsetHeight); });
    applyView(view);
    card.style.minHeight = h + 'px';
  }
  lockHeight();
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(lockHeight);
  var lockT;
  window.addEventListener('resize', function () { clearTimeout(lockT); lockT = setTimeout(lockHeight, 150); });
})();
