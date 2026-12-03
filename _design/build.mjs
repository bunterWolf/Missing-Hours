#!/usr/bin/env node
/*
 * Builds every page of the site from _design/src, for every language: node _design/build.mjs
 *
 *   _design/src/home.html           landing page body (<main>), with [[…]] placeholders (see fill() below)
 *   _design/src/legal/*.<lang>.html imprint and privacy text per language (English is the fallback)
 *   _design/src/locales/<lang>.json all texts of one language; en.json is the reference
 *   _design/src/partials/logo.svg   the wordmark used in header and footer
 *
 * Writes (generated, committed, don't edit by hand): index.html, <lang>/index.html, imprint/, privacy/,
 * <lang>/imprint/, <lang>/privacy/, 404.html, sitemap.xml.
 * `node _design/build.mjs --check` writes nothing and fails if a generated file is out of date.
 *
 * No dependencies, Node 18+ (needs full ICU for the date and time formats, which official Node builds have).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const src = (p) => fs.readFileSync(path.join(here, 'src', p), 'utf8').replace(/\r\n/g, '\n');

// ---------------------------------------------------------------------------------------------------------------
// Site settings

/** Languages of the site. The first one is the default: served at /, x-default, and the fallback. */
export const LANGS = ['en', 'de', 'fr', 'es', 'it', 'pt-BR', 'nl', 'pl', 'ja', 'ko', 'zh-Hans', 'zh-Hant'];
/** URL folder of a language: lower case (/pt-br/, /zh-hans/). hreflang and lang keep the code as written. */
export const slug = (l) => l.toLowerCase();
/** Short label of a language in the header button. */
const SHORT = { 'pt-BR': 'PT', 'zh-Hans': '简', 'zh-Hant': '繁' };
export const SITE = 'https://missing-hours.app';
const GITHUB = 'https://github.com/bunterWolf/Missing-Hours';
/** Installer linked in the HTML. assets/release.js switches to the newest release in the browser. */
export const FALLBACK_VERSION = '1.3.0';
const DOWNLOAD = `${GITHUB}/releases/download/v${FALLBACK_VERSION}/Missing-Hours-Setup-${FALLBACK_VERSION}-win-x64.exe`;
/** localStorage key of a language the visitor picked in the switcher. */
const LANG_KEY = 'mh-lang';

/** Theme choice from the header toggle, in localStorage. */
const THEME_KEY = 'mh-theme';
/** Other download targets. Mac: the release page (it has an arm64 and an x64 ZIP). No Mac App Store link yet. */
const MAC_DOWNLOAD = `${GITHUB}/releases/latest`;
const LINUX_REQUEST = `${GITHUB}/issues/new?title=Linux%20version`;

/**
 * Hero animation: blocks of the day from 9:00, n = number of 15-minute slots, k = colour of the app (e-<k> in
 * site.css), i = icon in assets/app-icons/. Same for every language. The layout constants match assets/site.js.
 */
const HERO = [
  { n: 2, k: 'OUT', i: 'outlook', t: 'Inbox – Hayes Consulting' },
  { n: 5, k: 'WORD', i: 'word', t: 'Proposal Miller & Co.docx' },
  { n: 1, k: 'WEB', i: 'edge', t: 'Logistics Market Report 2026' },
  { n: 3, k: 'XL', i: 'excel', t: 'Estimate Miller & Co.xlsx' },
  { n: 1, k: 'DIR', i: 'explorer', t: 'Projects › Miller & Co' },
  { n: 3, k: 'PPT', i: 'powerpoint', t: 'Workshop results.pptx' },
  { n: 3, k: '', i: '', t: '' },
  { n: 1, k: 'OUT', i: 'outlook', t: 'Inbox – Hayes Consulting' },
  { n: 5, k: 'WEB', i: 'edge', t: 'Process map Baker Ltd' },
  { n: 2, k: 'WEB', i: 'edge', t: 'Client portal – Baker Ltd' },
  { n: 4, k: 'PPT', i: 'powerpoint', t: 'Kickoff Baker Ltd.pptx' },
  { n: 2, k: 'XL', i: 'excel', t: 'Hours by client.xlsx' },
  { n: 2, k: 'WORD', i: 'word', t: 'Meeting notes Baker Ltd.docx' }
];
const HERO_GEO = { start: 9 * 60, px: 1.6, slot: 24, pad: 30, view: 416 };

/** Icons used in the page (stroke icons from the design, plus the Windows and GitHub marks). */
const ICON = {
  globe: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="8" cy="8" r="6.3"></circle><path d="M1.7 8h12.6M8 1.7c1.8 1.9 2.6 4 2.6 6.3S9.8 12.4 8 14.3C6.2 12.4 5.4 10.3 5.4 8S6.2 3.6 8 1.7z"></path></svg>',
  chevronSm: '<svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8l4 4 4-4"></path></svg>',
  check: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"></path></svg>',
  sun: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="3.2"></circle><path d="M9 1.5v1.8M9 14.7v1.8M1.5 9h1.8M14.7 9h1.8M3.7 3.7l1.3 1.3M13 13l1.3 1.3M3.7 14.3L5 13M13 5l1.3-1.3"></path></svg>',
  moon: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M15 10.6A6.5 6.5 0 0 1 7.4 3a6.5 6.5 0 1 0 7.6 7.6z"></path></svg>',
  windows: (s) => `<svg width="${s}" height="${s}" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1 2.6l5.7-.8v5.6H1zM7.5 1.7L15 .6v6.8H7.5zM1 8.2h5.7v5.6L1 13zM7.5 8.2H15V15l-7.5-1.1z"></path></svg>`,
  mac: (s) => `<svg width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h6v6H7z"></path><path d="M7 7V5.5A1.5 1.5 0 1 0 5.5 7H7zM13 7V5.5A1.5 1.5 0 1 1 14.5 7H13zM7 13v1.5A1.5 1.5 0 1 1 5.5 13H7zM13 13v1.5a1.5 1.5 0 1 0 1.5-1.5H13z"></path></svg>`,
  linux: (s) => `<svg width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2"></rect><path d="M6 8l2.5 2L6 12M10.5 12.5h3.5"></path></svg>`,
  chevron: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8l4 4 4-4"></path></svg>',
  store: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 7.5h13l-1 11h-11z"></path><path d="M8 7.5V6a3 3 0 0 1 6 0v1.5" stroke-linecap="round"></path></svg>',
  download: (s) => `<svg width="${s}" height="${s}" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3.5v10.5M6.5 9.5 11 14l4.5-4.5M4.5 18h13"></path></svg>`,
  request: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h14v9H9l-4 3v-3H4z"></path><path d="M11 8v4M9 10h4"></path></svg>',
  github: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 .2a8 8 0 0 0-2.5 15.6c.4 0 .5-.2.5-.4v-1.5c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.4.7 0-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.6 7.6 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.3.6.8.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 .2z"></path></svg>',
  mail: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4.5" width="15" height="11" rx="2"></rect><path d="M3 5.5l7 5.5 7-5.5"></path></svg>',
  issue: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"></circle><circle cx="10" cy="10" r="1.2" fill="currentColor"></circle></svg>'
};

// ---------------------------------------------------------------------------------------------------------------
// Helpers

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const get = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const vars = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));

const locales = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(src(`locales/${l}.json`))]));
const logo = src('partials/logo.svg').trim();

/** URL path of a page ('' = home, 'imprint/', 'privacy/') in a language, without the leading slash. */
const pagePath = (lang, page) => (lang === LANGS[0] ? '' : `${slug(lang)}/`) + page;
const url = (lang, page) => `${SITE}/${pagePath(lang, page)}`;

/** Formats as in the app (src/i18n/formats.js): hour labels in the 12- or 24-hour style of the region, durations. */
function fmt(L) {
  const loc = L.meta.locale;
  const h12 = ['h11', 'h12'].includes(new Intl.DateTimeFormat(loc, { hour: 'numeric' }).resolvedOptions().hourCycle);
  const at = (h) => new Date(Date.UTC(2026, 10, 20, h, 0));
  const tz = { timeZone: 'UTC' };
  return {
    hour: (h) => new Intl.DateTimeFormat(loc, h12 ? { ...tz, hour: 'numeric' } : { ...tz, hour: '2-digit', minute: '2-digit' }).format(at(h)),
    dur: (min) => {
      const h = Math.floor(min / 60), m = min % 60;
      return h ? vars(L.app.durationHM, { h, m }) : vars(L.app.durationM, { m });
    }
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Page parts

/** Layout of the hero timeline after k of its 15-minute slots. Same arithmetic as heroLayout() in assets/site.js. */
function heroLayout(k) {
  const G = HERO_GEO;
  const evs = [];
  let at = 0, act = 0, ina = 0;
  for (const e of HERO) {
    if (at < k) {
      const n = Math.min(e.n, k - at);
      evs.push({ e, n, top: at * G.slot + 1, h: n * G.slot });
      if (e.k) act += n * 15; else ina += n * 15;
    }
    at += e.n;
  }
  const trkTop = k * G.slot + 1;
  let endMin = G.start + (k + 1) * 15;
  const fitMin = Math.floor((G.view - 2 * G.pad) / G.slot) * G.slot / G.px;
  if (fitMin > endMin - G.start) endMin = G.start + fitMin;
  const h = (endMin - G.start) * G.px;
  const marks = [];
  for (let m = G.start; m < endMin; m += 30) marks.push({ m, top: Math.round((m - G.start) * G.px) });
  const full = h + 2 * G.pad;
  const scroll = Math.max(0, G.pad + trkTop + G.slot + G.pad - G.view);
  const track = G.view - 2 * G.pad - 10;
  const thumbLen = full > G.view ? Math.max(24, Math.round(track * G.view / full)) : 0;
  const thumbTop = full > G.view ? G.pad + 5 + Math.round((track - thumbLen) * scroll / (full - G.view)) : 0;
  return { evs, marks, h, trkTop, scroll, thumbLen, thumbTop, act, ina };
}

const heroTotal = HERO.reduce((a, e) => a + e.n, 0);

/** The hero as it looks at the end of the day: the state without script or with reduced motion. */
function hero(L, f, r) {
  const o = heroLayout(heroTotal);
  const events = o.evs.map(({ e, n, top, h }) => {
    const icon = e.k ? `<img class="mh-ev-ic" src="${r}assets/app-icons/${e.i}.svg" alt="" width="16" height="16">` : '';
    return `<div class="mh-ev ${e.k ? `e-${e.k}` : 'mh-ev--ina'}" style="top: ${top}px; height: ${h}px;"><span class="mh-in"><span class="mh-hd"><span class="mh-tg">${icon}<span class="mh-t tm">${esc(e.k ? e.t : L.app.inactive)}</span></span><span class="mh-d tm tnum">${f.dur(n * 15)}</span></span></span></div>`;
  }).join('');
  const marks = o.marks.map(({ m, top }) => m % 60
    ? `<div class="mh-half" style="top: ${top}px;"></div>`
    : `<div class="mh-hr" style="top: ${top}px;"><div class="mh-hl tm">${f.hour(m / 60)}</div></div>`).join('');
  return {
    'hero.events': events, 'hero.marks': marks,
    'hero.cnt': `height: ${o.h}px;`, 'hero.scr': `transform: translateY(-${o.scroll}px);`,
    'hero.run': `top: ${o.trkTop}px; height: ${HERO_GEO.slot}px;`,
    'hero.thumb': o.thumbLen ? `top: ${o.thumbTop}px; height: ${o.thumbLen}px;` : 'display: none;',
    'hero.act': f.dur(o.act), 'hero.ina': f.dur(o.ina), 'hero.trk': f.dur(o.act + o.ina)
  };
}

/** A year of 240 working days; the last 7.5 are the missing hours (15 minutes a day = 60 hours = 7.5 days of 8 hours). */
const yearGrid = () => '<i></i>'.repeat(232) + '<i class="half"></i>' + '<i class="red"></i>'.repeat(7);

/*
 * Download blocks, one per system: Windows (also every other device), Mac, Linux. The HTML shows the Windows one;
 * assets/site.js shows the visitor's system instead. Windows installer links carry data-download, which
 * assets/release.js points at the newest release.
 */
const OSES = ['win', 'mac', 'linux'];

function dlLinks(L) {
  return {
    store: { href: esc(L.meta.store), attrs: '' },
    installer: { href: DOWNLOAD, attrs: ' data-download' },
    mac: { href: MAC_DOWNLOAD, attrs: '' },
    linux: { href: LINUX_REQUEST, attrs: '' }
  };
}

function heroDownload(L) {
  const D = L.dl, A = dlLinks(L);
  const item = (a, icon, t, sub, rec) => `<a href="${a.href}" class="mi" role="menuitem"${a.attrs}>${icon}<span class="mi-tx"><span class="mi-t">${t}${rec ? `<span class="mi-chip">${D.recommended}</span>` : ''}</span><span class="mi-s">${sub}</span></span></a>`;
  const groups = {
    win: (rec) => `<span class="menu-g">Windows</span>${item(A.store, ICON.store, D.store, D.storeSub, rec)}${item(A.installer, ICON.download(22), D.winInstaller, D.winInstallerSub)}`,
    mac: () => `<span class="menu-g">Mac</span>${item(A.mac, ICON.download(22), D.macDownload, D.macDownloadSub)}`,
    linux: () => `<span class="menu-g">Linux</span>${item(A.linux, ICON.request, D.linuxRequest, D.linuxRequestSub)}`
  };
  const main = {
    win: [A.store, ICON.windows(18), D.winTop, D.winMain, groups.win(true) + groups.mac() + groups.linux()],
    mac: [A.mac, ICON.mac(18), D.macTop, D.macMain, groups.mac() + groups.win() + groups.linux()],
    linux: [A.linux, ICON.linux(18), D.linuxTop, D.linuxMain, groups.win() + groups.mac()]
  };
  return OSES.map((os) => {
    const [a, icon, top, label, menu] = main[os];
    return `<div class="spl-wrap" data-os="${os}"${os === 'win' ? '' : ' hidden'}><div class="spl"><a href="${a.href}" class="spl-main"${a.attrs}>${icon}<span class="sb-tx"><span class="sb-1">${top}</span><span class="sb-2">${label}</span></span></a><button type="button" class="spl-tg" aria-label="${esc(D.other)}" aria-haspopup="menu" aria-expanded="false" aria-controls="dl-menu-${os}" data-menu-toggle>${ICON.chevron}</button></div><div class="menu" role="menu" id="dl-menu-${os}" hidden>${menu}</div></div>`;
  }).join('\n');
}

function endDownload(L) {
  const D = L.dl, A = dlLinks(L);
  const sb = (a, kind, icon, top, label) => `<a href="${a.href}" class="sb sb--${kind}"${a.attrs}>${icon}<span class="sb-tx"><span class="sb-1">${top}</span><span class="sb-2">${label}</span></span></a>`;
  const lnk = (a, label) => `<a href="${a.href}" class="lnk"${a.attrs}>${label}</a>`;
  const head = (icon, name, on) => `<div class="pc-hd">${icon}<b>${name}</b>${on ? `<span class="pc-chip">${D.yourSystem}</span>` : ''}</div>`;
  const cards = {
    win: {
      on: `${head(ICON.windows(20), 'Windows', true)}<div class="pc-act">${sb(A.store, 'primary', ICON.windows(20), D.storeTop, D.store)}${sb(A.installer, 'line', ICON.download(20), D.directTop, D.winInstaller)}</div>`,
      side: `${head(ICON.windows(20), 'Windows')}<div class="pc-links">${lnk(A.store, D.store)}${lnk(A.installer, D.winInstaller)}</div>`
    },
    mac: {
      on: `${head(ICON.mac(20), 'Mac', true)}<div class="pc-act">${sb(A.mac, 'primary', ICON.download(20), D.directTop, D.macApp)}</div>`,
      side: `${head(ICON.mac(20), 'Mac')}<div class="pc-links">${lnk(A.mac, D.macDownload)}</div>`
    },
    linux: {
      on: `${head(ICON.linux(20), 'Linux', true)}<p class="pc-p">${D.linuxText}</p><div class="pc-act">${sb(A.linux, 'primary', ICON.request, D.linuxTop2, D.linuxMain)}</div>`,
      side: `${head(ICON.linux(20), 'Linux')}<div class="pc-links"><span class="pc-mute">${D.notYet}</span>${lnk(A.linux, D.linuxRequest)}</div>`
    }
  };
  return OSES.map((os) => `<div class="pcs" data-os="${os}"${os === 'win' ? '' : ' hidden'}><div class="pc pc--on">${cards[os].on}</div><div class="pc-side">${OSES.filter((o) => o !== os).map((o) => `<div class="pc">${cards[o].side}</div>`).join('')}</div></div>`).join('\n');
}

function faq(L) {
  return L.faq.items.map((it, i) => `
<details class="fq"${i === 0 ? ' open' : ''}><summary><span class="fq-q">${it.q}</span><span class="fq-chip">${it.chip}</span><span class="fq-ic" aria-hidden="true"></span></summary>
<p>${it.a}</p></details>`).join('');
}

/** Data for assets/site.js: texts and numbers it needs when it animates the hero. */
function pageData(L, f, r) {
  const hours = {};
  for (let h = 9; h <= 20; h++) hours[h] = f.hour(h);
  return {
    phrases: L.app.trackingPhrases,
    inactive: L.app.inactive,
    dur: { hm: L.app.durationHM, m: L.app.durationM },
    hero: HERO.map((e) => ({ n: e.n, k: e.k, i: e.k ? `${r}assets/app-icons/${e.i}.svg` : '', t: e.t })),
    geo: HERO_GEO,
    hours,
    langKey: LANG_KEY,
    themeKey: THEME_KEY
  };
}

function fill(tpl, L, lang, r) {
  const f = fmt(L);
  const at = {
    root: r, github: GITHUB, issues: `${GITHUB}/issues`,
    ...hero(L, f, r),
    heroDownload: heroDownload(L), endDownload: endDownload(L), yearGrid: yearGrid(),
    selected3: esc(vars(L.app.selected, { n: 3 })),
    'i.github': ICON.github, 'i.mail': ICON.mail, 'i.issue': ICON.issue,
    faq: faq(L)
  };
  const v = { store: esc(L.meta.store), github: GITHUB };
  const out = tpl.replace(/\[\[([^\]]+)\]\]/g, (m, key) => {
    let x;
    if (key.startsWith('@')) x = at[key.slice(1)];
    else if (key.startsWith('hour:')) x = f.hour(Number(key.slice(5)));
    else if (key.startsWith('dur:')) x = f.dur(Number(key.slice(4)));
    else x = get(L, key);
    if (typeof x !== 'string') throw new Error(`${lang}: no text for [[${key}]]`);
    return vars(x, v);
  });
  return { html: out, data: pageData(L, f, r) };
}

/** Inline script in every page's head: html.th-dark or html.th-light, from the toggle's choice or the system. */
function themeScript() {
  return `<script>(function(){var t;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}` +
    `if(t!=='dark'&&t!=='light'){try{t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){t='light'}}` +
    `document.documentElement.className='th-'+t})();</script>`;
}

/**
 * Browser-side function m(code) -> site folder or '' (none): exact folder first, then Chinese by script or region
 * (zh-TW, zh-HK, zh-MO, zh-Hant -> zh-hant, other zh -> zh-hans), Portuguese -> pt-br, else the base language.
 */
const MATCH = `function m(c){c=String(c).toLowerCase();if(L.indexOf(c)>=0||c==='${LANGS[0]}')return c;var b=c.split('-')[0];` +
  `if(b==='zh')return /hant|-tw|-hk|-mo/.test(c)?'zh-hant':'zh-hans';if(b==='pt')return 'pt-br';return b}`;

/** Inline script on the default-language home page: sends a visitor on to their language. */
function langRedirect() {
  const others = LANGS.slice(1).map(slug);
  return `<script>(function(){var L=${JSON.stringify(others)},p;try{p=localStorage.getItem('${LANG_KEY}')}catch(e){}${MATCH}` +
    `var go=function(c){location.replace('/'+c+'/'+location.search+location.hash)};` +
    `if(p){if(L.indexOf(p)>=0)go(p);return}` +
    `var n=navigator.languages||[navigator.language||''];` +
    `for(var i=0;i<n.length;i++){var c=m(n[i]);if(c==='${LANGS[0]}')return;if(L.indexOf(c)>=0){go(c);return}}})();</script>`;
}

function head({ L, lang, page, r, title, description, index, jsonld, home }) {
  const langs = page === '' ? LANGS : LANGS.filter((l) => hasLegal(l, page.replace('/', '')));
  const alt = index ? langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${url(l, page)}">`).join('\n') +
    `\n<link rel="alternate" hreflang="x-default" href="${url(LANGS[0], page)}">` : '';
  const og = home ? `
<meta property="og:type" content="website">
<meta property="og:site_name" content="Missing Hours">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(lang, page)}">
<meta property="og:locale" content="${L.meta.ogLocale}">
${LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${locales[l].meta.ogLocale}">`).join('\n')}
<meta property="og:image" content="${SITE}/${L.meta.ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">` : '';
  return `<!doctype html>
<!-- Generated by _design/build.mjs from _design/src. Don't edit: change the source and run the build. -->
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">\n` : ''}${index ? '' : '<meta name="robots" content="noindex">\n'}${home && lang === LANGS[0] ? langRedirect() + '\n' : ''}${themeScript()}
<link rel="canonical" href="${url(lang, page)}">
${alt ? alt + '\n' : ''}<link rel="icon" href="${r}assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${r}assets/favicon-64.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="${r}assets/apple-touch-icon.png">
<meta name="theme-color" content="#f8f7f5" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#141414" media="(prefers-color-scheme: dark)">${og}
<link rel="preload" href="${r}assets/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${r}assets/fonts/inter-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}assets/fonts.css">
<link rel="stylesheet" href="${r}assets/site.css">
${home ? '' : `<link rel="stylesheet" href="${r}assets/page.css">\n`}<script src="${r}assets/site.js" defer></script>
${home ? `<script src="${r}assets/release.js" defer></script>\n` : ''}${(jsonld || []).map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join('\n')}${jsonld ? '\n' : ''}</head>`;
}

/** Whether a legal page has its own text in a language (otherwise the English text is shown, not indexed). */
const hasLegal = (lang, name) => fs.existsSync(path.join(here, 'src/legal', `${name}.${lang}.html`));

/** Relative link from a page to another page of the site. */
const rel = (r, p) => (r + p) || './';

function header(L, lang, page, r, home, withLangs = true) {
  const items = LANGS.map((l) => {
    const cur = l === lang;
    return `<a href="${rel(r, pagePath(l, page))}" class="mi lang-o" hreflang="${l}" lang="${l}" role="menuitem"${cur ? ' aria-current="page"' : ''} data-lang="${slug(l)}"><span class="lang-n">${esc(locales[l].meta.name)}</span>${cur ? ICON.check : ''}</a>`;
  }).join('');
  const langs = withLangs ? `<div class="lang"><button type="button" class="lang-tg" aria-label="${esc(L.nav.language)}: ${esc(L.meta.name)}" aria-haspopup="menu" aria-expanded="false" aria-controls="lang-menu" data-menu-toggle>${ICON.globe}<span class="lang-c" lang="${lang}">${SHORT[lang] || lang.toUpperCase()}</span>${ICON.chevronSm}</button>` +
    `<div class="menu" role="menu" id="lang-menu" aria-label="${esc(L.nav.language)}" hidden>${items}</div></div>` : '';
  const to = (anchor) => `${home ? '' : rel(r, pagePath(lang, ''))}#${anchor}`;
  return `<header class="hd"><div class="w hd-in"><a href="${home ? '#top' : rel(r, pagePath(lang, ''))}" class="brand" aria-label="${esc(L.nav.home)}">${logo.replace('{h}', '26')}</a>` +
    `<nav class="hd-nav" aria-label="${esc(L.nav.main)}"><a href="${to('how')}" class="hd-a">${L.nav.how}</a><a href="${to('privacy')}" class="hd-a">${L.nav.privacy}</a><a href="${to('faq')}" class="hd-a">${L.nav.questions}</a><a href="${GITHUB}" class="hd-a">${L.nav.github}</a></nav>` +
    `<div class="hd-tools">${langs}` +
    `<button type="button" class="icon-btn" aria-label="${esc(L.nav.theme)}" data-theme-toggle><span class="ic-sun">${ICON.sun}</span><span class="ic-moon">${ICON.moon}</span></button>` +
    `<a href="${to('download')}" class="btn btn--sm">${L.nav.download}</a></div></div></header>`;
}

function footer(L, lang, page, r) {
  const link = (p, label) => `<a href="${rel(r, pagePath(lang, p))}"${p === page ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<footer class="ft">
<div class="w ft-in">
<span class="ft-brand">${logo.replace('{h}', '20')}</span>
<nav class="ft-nav" aria-label="${esc(L.nav.footer)}">
<a href="${GITHUB}">${L.nav.github}</a>
${link('imprint/', L.nav.imprint)}
${link('privacy/', L.nav.privacy)}
<span>${L.nav.copyright}</span>
</nav>
</div>
</footer>`;
}

function jsonLd(L, lang) {
  return [
    {
      '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Missing Hours',
      description: L.meta.description, url: url(lang, ''), inLanguage: lang,
      applicationCategory: 'BusinessApplication', operatingSystem: 'Windows 10, Windows 11',
      downloadUrl: DOWNLOAD, softwareVersion: FALLBACK_VERSION, image: `${SITE}/${L.meta.ogImage}`,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      license: 'https://www.gnu.org/licenses/gpl-3.0.html',
      author: { '@type': 'Person', name: 'Sebastian Wolf' }
    },
    {
      '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang,
      mainEntity: L.faq.items.map((it) => ({ '@type': 'Question', name: text(it.q), acceptedAnswer: { '@type': 'Answer', text: text(it.a) } }))
    }
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Pages

const depth = (p) => '../'.repeat(p.split('/').filter(Boolean).length);

function homePage(lang) {
  const L = locales[lang];
  const p = pagePath(lang, '');
  const r = depth(p);
  const { html, data } = fill(src('home.html'), L, lang, r);
  return [`${p}index.html`, `${head({ L, lang, page: '', r, title: L.meta.title, description: L.meta.description, index: true, jsonld: jsonLd(L, lang), home: true })}
<body>
<div class="page">
${header(L, lang, '', r, true)}
${html.trim()}
${footer(L, lang, '', r)}
</div>
<script type="application/json" id="mh-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</body>
</html>
`];
}

function legalPage(lang, name) {
  const L = locales[lang];
  const page = `${name}/`;
  const p = pagePath(lang, page);
  const r = depth(p);
  const own = hasLegal(lang, name);
  const body = src(`legal/${name}.${own ? lang : LANGS[0]}.html`).trim();
  return [`${p}index.html`, `${head({ L, lang, page, r, title: L.legal[`${name}Title`], index: name === 'privacy' && own })}
<body>
<div class="page">
${header(L, lang, page, r, false)}
<main class="w doc-in"${own ? '' : ` lang="${LANGS[0]}"`}>
${body}
</main>
${footer(L, lang, page, r)}
</div>
</body>
</html>
`];
}

/** One 404 page for all paths: English, switched to the visitor's language by an inline script. */
function notFoundPage() {
  const L = locales[LANGS[0]];
  const main = (l) => `<article class="prose">
<h1 class="t-h1">${locales[l].notFound.h1}</h1>
<p class="lead">${locales[l].notFound.lead}</p>
<p><a href="/${pagePath(l, '')}">${locales[l].notFound.back}</a></p>
</article>`;
  const others = LANGS.slice(1).map((l) => `<template data-lang="${slug(l)}" data-code="${l}" data-title="${esc(locales[l].notFound.title)}">${main(l)}</template>`).join('\n');
  const pick = `<script>(function(){var L=${JSON.stringify(LANGS.slice(1).map(slug))},c=String(location.pathname.split('/')[1]).toLowerCase(),p;${MATCH}` +
    `if(L.indexOf(c)<0){try{p=localStorage.getItem('${LANG_KEY}')}catch(e){}c=p||m((navigator.languages||[navigator.language||''])[0])}` +
    `var t=L.indexOf(c)>=0&&document.querySelector('template[data-lang="'+c+'"]');if(!t)return;` +
    `document.getElementById('nf').innerHTML=t.innerHTML;document.documentElement.lang=t.getAttribute('data-code');document.title=t.getAttribute('data-title')})();</script>`;
  return ['404.html', `${head({ L, lang: LANGS[0], page: '', r: '/', title: L.notFound.title, index: false }).replace(/<link rel="canonical"[^>]*>\n/, '')}
<body>
<div class="page">
${header(L, LANGS[0], '', '/', false, false)}
<main class="w doc-in" id="nf">
${main(LANGS[0])}
</main>
${others}
${pick}
${footer(L, LANGS[0], '', '/')}
</div>
</body>
</html>
`];
}

function sitemap() {
  const langs = (page) => (page === '' ? LANGS : LANGS.filter((l) => hasLegal(l, page.replace('/', ''))));
  const entry = (lang, page) => `<url><loc>${url(lang, page)}</loc>${langs(page).map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${url(l, page)}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${url(LANGS[0], page)}"/></url>`;
  const urls = ['', 'privacy/'].flatMap((page) => langs(page).map((l) => entry(l, page)));
  return ['sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`];
}

export function buildAll() {
  return [
    ...LANGS.map(homePage),
    ...LANGS.flatMap((l) => ['imprint', 'privacy'].map((n) => legalPage(l, n))),
    notFoundPage(),
    sitemap()
  ];
}

// ---------------------------------------------------------------------------------------------------------------

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const stale = [];
  for (const [file, content] of buildAll()) {
    const abs = path.join(root, file);
    const old = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n') : null;
    if (old === content) continue;
    if (check) { stale.push(file); continue; }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
    console.log(`build: wrote ${file}`);
  }
  if (check && stale.length) { console.log(`build: out of date: ${stale.join(', ')} (run node _design/build.mjs)`); process.exit(1); }
  if (!check) console.log('build: done');
}
