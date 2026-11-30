/*
 * The moving parts of missing-hours.app, written by hand (no framework, no dependencies).
 * The HTML from _design/build.mjs already shows the finished state, so every page works without this file.
 *
 *   header      [data-head] gets .is-scrolled once the page scrolls
 *   language    a click on [data-lang] remembers the choice (the home page's inline script reads it)
 *   hero        [data-hero-list] fills up block by block, like the app during a day
 *   any day     [data-day-step] and [data-zoom] switch between the [data-panel] views and their totals
 *   titles      blocks whose window title is cut off get a tooltip and become focusable
 *
 * Texts and numbers come from <script type="application/json" id="mh-data">, written per language by the build.
 */
(function () {
  'use strict';

  var dataEl = document.getElementById('mh-data');
  var D = dataEl ? JSON.parse(dataEl.textContent) : null;
  var still = true;
  try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* keep still */ }

  function fmt(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return (h ? D.dur.hm.replace('{h}', h) : D.dur.m).replace('{m}', m);
  }

  // Header ------------------------------------------------------------------------------------------------------
  var head = document.querySelector('[data-head]');
  if (head) {
    var onScroll = function () { head.classList.toggle('is-scrolled', (window.scrollY || 0) > 4); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Language choice -------------------------------------------------------------------------------------------
  document.querySelectorAll('a[data-lang]').forEach(function (a) {
    a.addEventListener('click', function () {
      try { localStorage.setItem((D && D.langKey) || 'mh-lang', a.getAttribute('data-lang')); } catch (e) { /* not stored */ }
    });
  });

  // Window titles that don't fit ------------------------------------------------------------------------------
  function markCut() {
    document.querySelectorAll('.ev[data-key]').forEach(function (li) {
      var cut = false;
      li.querySelectorAll('.ev-win, .ev-sub').forEach(function (t) {
        if (t.clientWidth > 0 && t.scrollWidth > t.clientWidth + 1) cut = true;
      });
      li.setAttribute('data-trunc', cut ? '1' : '0');
      if (cut) li.setAttribute('tabindex', '0'); else li.removeAttribute('tabindex');
    });
  }
  var cutTimer;
  function markSoon() { clearTimeout(cutTimer); cutTimer = setTimeout(markCut, 150); }
  window.addEventListener('resize', markSoon, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(markSoon);
  markSoon();

  if (!D) return;

  // Any day: day arrows and zoom -------------------------------------------------------------------------------
  var day = 2, zoom = 15, flashTimer;
  var dateEl = document.querySelector('[data-zoom-date]');
  function showDay() {
    document.querySelectorAll('[data-panel]').forEach(function (p) {
      p.hidden = p.getAttribute('data-panel') !== 'd' + day + 'z' + zoom;
    });
    document.querySelectorAll('[data-zoom]').forEach(function (b) {
      var on = Number(b.getAttribute('data-zoom')) === zoom;
      b.classList.toggle('is-sel', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-day-step]').forEach(function (b) {
      var step = Number(b.getAttribute('data-day-step'));
      var off = step < 0 ? day === 0 : day === D.dates.length - 1;
      b.classList.toggle('is-dis', off);
      b.setAttribute('aria-disabled', off ? 'true' : 'false');
    });
    if (dateEl) dateEl.textContent = D.dates[day];
    document.querySelectorAll('[data-zoom-stat]').forEach(function (el) {
      el.textContent = D.totals[day][Number(el.getAttribute('data-zoom-stat'))];
    });
    markSoon();
  }
  document.querySelectorAll('[data-day-step]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = day + Number(b.getAttribute('data-day-step'));
      if (next < 0 || next >= D.dates.length) return;
      day = next;
      showDay();
    });
  });
  document.querySelectorAll('[data-zoom]').forEach(function (b) {
    b.addEventListener('click', function () {
      zoom = Number(b.getAttribute('data-zoom'));
      showDay();
      // Short blocks that only show up at a finer zoom light up for a moment.
      var flash = document.querySelectorAll('[data-flash]');
      flash.forEach(function (el) { el.classList.toggle('is-flash', zoom !== 15); });
      clearTimeout(flashTimer);
      flashTimer = setTimeout(function () { flash.forEach(function (el) { el.classList.remove('is-flash'); }); }, 1600);
    });
  });

  // Hero: the day fills up --------------------------------------------------------------------------------------
  var list = document.querySelector('[data-hero-list]');
  if (!list || still) return;
  var run = list.querySelector('[data-hero-run]');
  var label = run && run.querySelector('[data-hero-label]');
  var shiftEl = document.querySelector('[data-hero-shift]');
  var stats = {};
  document.querySelectorAll('[data-hero-stat]').forEach(function (el) { stats[el.getAttribute('data-hero-stat')] = el; });
  var total = D.hero.reduce(function (a, e) { return a + e.n; }, 0);
  var START = 8, k = START, hold = 0, fading = false;

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function render() {
    var html = '', at = 0, act = 0, ina = 0;
    D.hero.forEach(function (e) {
      if (at >= k) { at += e.n; return; }
      var n = Math.min(e.n, k - at);
      var isNew = at + n === k && n === 1;
      var icon = e.i ? '<img class="ev-icon" src="' + esc(e.i) + '" alt="" width="16" height="16">' : '';
      html += '<li class="ev ev--' + e.c + (n === 1 ? ' ev--xs' : '') + (isNew ? ' hl-new' : '') + '" style="top: ' + (74 + at * 30) +
        'px; height: ' + (n * 30 - 4) + 'px;"><span class="ev-row">' + icon + '<span class="ev-title"><span class="ev-win">' + esc(e.t) +
        '</span></span><span class="ev-dur">' + fmt(n * 15) + '</span></span></li>';
      if (e.c === 'neutral') ina += n * 15; else act += n * 15;
      at += e.n;
    });
    list.querySelectorAll('li:not([data-hero-run])').forEach(function (li) { li.remove(); });
    run.insertAdjacentHTML('beforebegin', html);
    var runTop = 74 + k * 30;
    run.style.top = runTop + 'px';
    run.className = 'ev ev--run ' + (k % 2 ? 'run-a' : 'run-b');
    if (label) label.textContent = D.phrases[Math.floor(Math.max(0, k - START) / 3) % D.phrases.length];
    if (shiftEl) shiftEl.style.transform = 'translateY(-' + Math.max(0, runTop + 50 - 430) + 'px)';
    if (stats.act) stats.act.textContent = fmt(act);
    if (stats.ina) stats.ina.textContent = fmt(ina);
    if (stats.trk) stats.trk.textContent = fmt(act + ina);
  }

  function step() {
    if (fading) { fading = false; list.classList.remove('is-fading'); k = START; hold = 0; render(); return; }
    if (k < total) { k++; render(); return; }
    if (hold < 4) { hold++; return; }
    fading = true;
    list.classList.add('is-fading');
  }

  if (run) {
    // The HTML shows the finished day; jump to the start without the scroll transition.
    if (shiftEl) shiftEl.style.transition = 'none';
    render();
    if (shiftEl) { void shiftEl.offsetHeight; shiftEl.style.transition = ''; }
    var timer = setInterval(step, 1300);
    // Don't animate while the tab is hidden.
    document.addEventListener('visibilitychange', function () {
      clearInterval(timer);
      if (!document.hidden) timer = setInterval(step, 1300);
    });
  }
})();
