/*
 * The moving parts of missing-hours.app, written by hand (no framework, no dependencies).
 * The HTML from _design/build.mjs already shows a finished state, so every page works without this file.
 *
 *   language    a click on [data-lang] remembers the choice (the home page's inline script reads it)
 *   theme       [data-theme-toggle] switches html.th-light / html.th-dark and remembers it; without a choice the
 *               page follows the system (the inline script in <head> sets the first class)
 *   downloads   [data-os] blocks: the visitor's system is shown (Windows for every other device);
 *               [data-menu-toggle] opens the "other ways to install" menu
 *   hero        [data-hero] fills up block by block, like the app during a day
 *
 * Texts and numbers come from <script type="application/json" id="mh-data">, written per language by the build.
 */
(function () {
  'use strict';

  var dataEl = document.getElementById('mh-data');
  var D = dataEl ? JSON.parse(dataEl.textContent) : null;
  var root = document.documentElement;
  var still = true;
  try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* keep still */ }

  function store(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* not stored */ } }

  // Language choice -------------------------------------------------------------------------------------------
  document.querySelectorAll('a[data-lang]').forEach(function (a) {
    a.addEventListener('click', function () { store((D && D.langKey) || 'mh-lang', a.getAttribute('data-lang')); });
  });

  // Theme -----------------------------------------------------------------------------------------------------
  var THEME_KEY = (D && D.themeKey) || 'mh-theme';
  var chosen = null;
  try { chosen = localStorage.getItem(THEME_KEY); } catch (e) { /* none */ }
  function setTheme(t) { root.classList.remove('th-light', 'th-dark'); root.classList.add('th-' + t); }
  document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = root.classList.contains('th-dark') ? 'light' : 'dark';
      chosen = t;
      setTheme(t);
      store(THEME_KEY, t);
    });
  });
  try {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var follow = function () { if (chosen !== 'dark' && chosen !== 'light') setTheme(mq.matches ? 'dark' : 'light'); };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  } catch (e) { /* no media queries */ }

  // Downloads: the visitor's system ---------------------------------------------------------------------------
  var os = 'win';
  try {
    var ua = navigator.userAgent || '';
    var touchMac = /Mac/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
    if (/Windows/i.test(ua)) os = 'win';
    else if (/Mac/i.test(ua) && !/iPhone|iPad/i.test(ua) && !touchMac) os = 'mac';
    else if (/Linux|X11|CrOS/i.test(ua) && !/Android/i.test(ua)) os = 'linux';
  } catch (e) { /* keep Windows */ }
  if (document.querySelector('[data-os="' + os + '"]')) {
    document.querySelectorAll('[data-os]').forEach(function (el) { el.hidden = el.getAttribute('data-os') !== os; });
  }

  // Downloads: other ways to install --------------------------------------------------------------------------
  var openMenu = null;
  function closeMenu(focusToggle) {
    if (!openMenu) return;
    openMenu.menu.hidden = true;
    openMenu.toggle.setAttribute('aria-expanded', 'false');
    if (focusToggle) openMenu.toggle.focus();
    openMenu = null;
  }
  document.querySelectorAll('[data-menu-toggle]').forEach(function (t) {
    var menu = document.getElementById(t.getAttribute('aria-controls'));
    if (!menu) return;
    t.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var wasOpen = openMenu && openMenu.menu === menu;
      closeMenu(false);
      if (wasOpen) return;
      menu.hidden = false;
      t.setAttribute('aria-expanded', 'true');
      openMenu = { menu: menu, toggle: t };
      var first = menu.querySelector('a');
      if (first) first.focus();
    });
    menu.addEventListener('keydown', function (ev) {
      var items = Array.prototype.slice.call(menu.querySelectorAll('a'));
      var i = items.indexOf(document.activeElement);
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        var n = items.length;
        items[(i + (ev.key === 'ArrowDown' ? 1 : n - 1)) % n].focus();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        closeMenu(true);
      } else if (ev.key === 'Tab') {
        closeMenu(false);
      }
    });
  });
  document.addEventListener('click', function (ev) {
    if (openMenu && !openMenu.menu.contains(ev.target)) closeMenu(false);
  });

  if (!D) return;

  // Hero: the day fills up --------------------------------------------------------------------------------------
  var tl = document.querySelector('[data-hero]');
  if (!tl || still) return;
  var G = D.geo;
  var scr = tl.querySelector('[data-hero-scr]');
  var cnt = tl.querySelector('[data-hero-cnt]');
  var marksEl = tl.querySelector('[data-hero-marks]');
  var lane = tl.querySelector('[data-hero-lane]');
  var run = tl.querySelector('[data-hero-run]');
  var label = tl.querySelector('[data-hero-label]');
  var thumb = tl.querySelector('[data-hero-thumb]');
  var stats = {};
  document.querySelectorAll('[data-hero-stat]').forEach(function (el) { stats[el.getAttribute('data-hero-stat')] = el; });
  var total = D.hero.reduce(function (a, e) { return a + e.n; }, 0);
  var START = 8, k = START, hold = 0, fading = false, phrase = 0;

  function fmt(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return (h ? D.dur.hm.replace('{h}', h) : D.dur.m).replace('{m}', m);
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // Same arithmetic as heroLayout() in _design/build.mjs.
  function heroLayout(k) {
    var evs = [], at = 0, act = 0, ina = 0;
    D.hero.forEach(function (e) {
      if (at < k) {
        var n = Math.min(e.n, k - at);
        evs.push({ e: e, n: n, top: at * G.slot + 1, h: n * G.slot, isNew: at + n === k && n === 1 });
        if (e.k) act += n * 15; else ina += n * 15;
      }
      at += e.n;
    });
    var trkTop = k * G.slot + 1;
    var endMin = G.start + (k + 1) * 15;
    var fitMin = Math.floor((G.view - 2 * G.pad) / G.slot) * G.slot / G.px;
    if (fitMin > endMin - G.start) endMin = G.start + fitMin;
    var h = (endMin - G.start) * G.px;
    var marks = [];
    for (var m = G.start; m < endMin; m += 30) marks.push({ m: m, top: Math.round((m - G.start) * G.px) });
    var full = h + 2 * G.pad;
    var scroll = Math.max(0, G.pad + trkTop + G.slot + G.pad - G.view);
    var track = G.view - 2 * G.pad - 10;
    var thumbLen = full > G.view ? Math.max(24, Math.round(track * G.view / full)) : 0;
    var thumbTop = full > G.view ? G.pad + 5 + Math.round((track - thumbLen) * scroll / (full - G.view)) : 0;
    return { evs: evs, marks: marks, h: h, trkTop: trkTop, scroll: scroll, thumbLen: thumbLen, thumbTop: thumbTop, act: act, ina: ina };
  }

  function render() {
    var o = heroLayout(k);
    var html = '';
    o.evs.forEach(function (x) {
      var e = x.e;
      var icon = e.k ? '<img class="mh-ev-ic" src="' + esc(e.i) + '" alt="" width="16" height="16">' : '';
      html += '<div class="mh-ev ' + (e.k ? 'e-' + e.k : 'mh-ev--ina') + (x.isNew ? ' is-new' : '') + '" style="top: ' + x.top + 'px; height: ' + x.h +
        'px;"><span class="mh-in"><span class="mh-hd"><span class="mh-tg">' + icon + '<span class="mh-t tm">' + esc(e.k ? e.t : D.inactive) +
        '</span></span><span class="mh-d tm tnum">' + fmt(x.n * 15) + '</span></span></span></div>';
    });
    lane.querySelectorAll('.mh-ev:not([data-hero-run])').forEach(function (el) { el.remove(); });
    run.insertAdjacentHTML('beforebegin', html);
    marksEl.innerHTML = o.marks.map(function (g) {
      return g.m % 60 ? '<div class="mh-half" style="top: ' + g.top + 'px;"></div>'
        : '<div class="mh-hr" style="top: ' + g.top + 'px;"><div class="mh-hl tm">' + esc(D.hours[g.m / 60] || '') + '</div></div>';
    }).join('');
    cnt.style.height = o.h + 'px';
    scr.style.transform = 'translateY(-' + o.scroll + 'px)';
    run.style.top = o.trkTop + 'px';
    if (o.thumbLen) { thumb.style.display = ''; thumb.style.top = o.thumbTop + 'px'; thumb.style.height = o.thumbLen + 'px'; }
    else thumb.style.display = 'none';
    if (stats.act) stats.act.textContent = fmt(o.act);
    if (stats.ina) stats.ina.textContent = fmt(o.ina);
    if (stats.trk) stats.trk.textContent = fmt(o.act + o.ina);
  }

  function step() {
    if (fading) { fading = false; cnt.classList.remove('is-fading'); k = START; hold = 0; render(); return; }
    if (k < total) {
      k++;
      // Every few blocks the tracking block says something else, with a short fade.
      if (k % 5 === 3 && label) {
        label.classList.add('is-fading');
        setTimeout(function () {
          phrase = (phrase + 1) % D.phrases.length;
          label.textContent = D.phrases[phrase];
          label.classList.remove('is-fading');
        }, 600);
      }
      render();
      return;
    }
    if (hold < 3) { hold++; return; }
    fading = true;
    cnt.classList.add('is-fading');
  }

  if (run && lane && cnt && scr && marksEl) {
    if (label) label.textContent = D.phrases[0];
    // The HTML shows the finished day; jump to the start without the scroll transition.
    scr.style.transition = 'none';
    render();
    void scr.offsetHeight;
    scr.style.transition = '';
    var timer = setInterval(step, 1600);
    // Don't animate while the tab is hidden.
    document.addEventListener('visibilitychange', function () {
      clearInterval(timer);
      if (!document.hidden) timer = setInterval(step, 1600);
    });
  }
})();
