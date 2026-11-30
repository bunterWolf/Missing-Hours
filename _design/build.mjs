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
export const LANGS = ['en', 'de'];
export const SITE = 'https://missing-hours.app';
const GITHUB = 'https://github.com/bunterWolf/Missing-Hours';
/** Installer linked in the HTML. assets/release.js switches to the newest release in the browser. */
export const FALLBACK_VERSION = '1.3.0';
const DOWNLOAD = `${GITHUB}/releases/download/v${FALLBACK_VERSION}/Missing-Hours-Setup-${FALLBACK_VERSION}-win-x64.exe`;
/** localStorage key of a language the visitor picked in the switcher. */
const LANG_KEY = 'mh-lang';

/** Hero animation: blocks of the day, n = number of 15-minute slots. Same for every language. */
const HERO = [
  { n: 2, c: 'blue', i: 'outlook', t: 'Inbox – Hayes Consulting' },
  { n: 5, c: 'blue', i: 'word', t: 'Proposal Miller & Co.docx' },
  { n: 1, c: 'blue', i: 'edge', t: 'Logistics Market Report 2026' },
  { n: 3, c: 'green', i: 'excel', t: 'Estimate Miller & Co.xlsx' },
  { n: 1, c: 'amber', i: 'edge', t: 'Projects › Miller & Co' },
  { n: 3, c: 'rose', i: 'powerpoint', t: 'Workshop results.pptx' },
  { n: 3, c: 'neutral', i: '', t: '' },
  { n: 5, c: 'blue', i: 'edge', t: 'Process map Baker Ltd' },
  { n: 2, c: 'orange', i: 'edge', t: 'Client portal – Baker Ltd' },
  { n: 4, c: 'rose', i: 'powerpoint', t: 'Kickoff Baker Ltd.pptx' },
  { n: 2, c: 'green', i: 'excel', t: 'Hours by client.xlsx' },
  { n: 2, c: 'blue', i: 'word', t: 'Meeting notes Baker Ltd.docx' }
];
/** "Any day": the two past days (the third is today), and active/inactive/tracked minutes per day. */
const ZOOM_DAYS = ['2026-11-18', '2026-11-19'];
const ZOOM_TOTALS = [[360, 80, 440], [315, 40, 355], [465, 45, 510]];

// ---------------------------------------------------------------------------------------------------------------
// Helpers

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const get = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const vars = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));

const locales = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(src(`locales/${l}.json`))]));
const logo = src('partials/logo.svg').trim();

/** URL path of a page ('' = home, 'imprint/', 'privacy/') in a language, without the leading slash. */
const pagePath = (lang, page) => (lang === LANGS[0] ? '' : `${lang}/`) + page;
const url = (lang, page) => `${SITE}/${pagePath(lang, page)}`;

/** Formats as in the app (src/i18n/formats.js): hour labels in the 12- or 24-hour style of the region. */
function fmt(L) {
  const loc = L.meta.locale;
  const h12 = ['h11', 'h12'].includes(new Intl.DateTimeFormat(loc, { hour: 'numeric' }).resolvedOptions().hourCycle);
  const at = (h, m) => new Date(Date.UTC(2026, 10, 20, h, m));
  const tz = { timeZone: 'UTC' };
  return {
    hour: (h) => new Intl.DateTimeFormat(loc, h12 ? { ...tz, hour: 'numeric' } : { ...tz, hour: '2-digit', minute: '2-digit' }).format(at(h, 0)),
    time: (h, m) => new Intl.DateTimeFormat(loc, h12 && m === 0 ? { ...tz, hour: 'numeric' } : { ...tz, hour: 'numeric', minute: '2-digit' }).format(at(h, m)),
    dur: (min) => {
      const h = Math.floor(min / 60), m = min % 60;
      return h ? vars(L.app.durationHM, { h, m }) : vars(L.app.durationM, { m });
    },
    dayShort: (iso) => new Intl.DateTimeFormat(loc, { ...tz, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${iso}T12:00:00Z`)),
    dayLong: (iso) => new Intl.DateTimeFormat(loc, { ...tz, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00Z`))
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Page parts

function hero(L, f, r) {
  let at = 0, act = 0, ina = 0;
  const items = HERO.map((e) => {
    const top = 74 + at * 30, h = e.n * 30 - 4;
    at += e.n;
    if (e.c === 'neutral') ina += e.n * 15; else act += e.n * 15;
    const icon = e.i ? `<img class="ev-icon" src="${r}assets/app-icons/${e.i}.svg" alt="" width="16" height="16">` : '';
    return `<li class="ev ev--${e.c}${e.n === 1 ? ' ev--xs' : ''}" style="top: ${top}px; height: ${h}px;"><span class="ev-row">${icon}<span class="ev-title"><span class="ev-win">${esc(e.t || L.app.inactive)}</span></span><span class="ev-dur">${f.dur(e.n * 15)}</span></span></li>`;
  });
  const runTop = 74 + at * 30;
  return {
    events: items.join(''),
    run: `top: ${runTop}px; height: 26px;`,
    shift: `transform: translateY(-${Math.max(0, runTop + 50 - 430)}px);`,
    act: f.dur(act), ina: f.dur(ina), trk: f.dur(act + ina)
  };
}

function faq(L) {
  return L.faq.items.map((it, i) => `
<details class="fq-i"${i === 0 ? ' open' : ''}><summary><span class="fq-q">${it.q}</span><span class="fq-chip">${it.chip}</span><span class="fq-ic" aria-hidden="true"></span></summary>
<p>${it.a}</p></details>`).join('');
}

/** Data for assets/site.js: texts and numbers it needs when it animates or switches the app views. */
function pageData(L, f, r) {
  return {
    phrases: L.app.trackingPhrases,
    tracking: L.app.tracking,
    inactive: L.app.inactive,
    dur: { hm: L.app.durationHM, m: L.app.durationM },
    hero: HERO.map((e) => ({ n: e.n, c: e.c, i: e.i ? `${r}assets/app-icons/${e.i}.svg` : '', t: e.t || L.app.inactive })),
    dates: [...ZOOM_DAYS.map(f.dayShort), L.app.today],
    totals: ZOOM_TOTALS.map((d) => d.map(f.dur)),
    langKey: LANG_KEY
  };
}

function fill(tpl, L, lang, r) {
  const f = fmt(L);
  const h = hero(L, f, r);
  const at = {
    root: r, download: DOWNLOAD, version: FALLBACK_VERSION, github: GITHUB, issues: `${GITHUB}/issues`,
    heroEvents: h.events, heroRun: h.run, heroShift: h.shift,
    'hero.act': h.act, 'hero.ina': h.ina, 'hero.trk': h.trk,
    'zoom.act': f.dur(ZOOM_TOTALS[2][0]), 'zoom.ina': f.dur(ZOOM_TOTALS[2][1]), 'zoom.trk': f.dur(ZOOM_TOTALS[2][2]),
    faq: faq(L)
  };
  const v = { store: esc(L.meta.store), github: GITHUB };
  const out = tpl.replace(/\[\[([^\]]+)\]\]/g, (m, key) => {
    let x;
    if (key.startsWith('@dayAtZoom:')) {
      const [, day, n] = key.split(':');
      return esc(vars(L.app.dayAtZoom, { date: day === 'today' ? L.app.today : f.dayLong(day), n }));
    }
    if (key.startsWith('@')) x = at[key.slice(1)];
    else if (key.startsWith('hour:')) x = f.hour(Number(key.slice(5)));
    else if (key.startsWith('time:')) { const [hh, mm] = key.slice(5).split(':').map(Number); x = f.time(hh, mm); }
    else if (key.startsWith('dur:')) x = f.dur(Number(key.slice(4)));
    else x = get(L, key);
    if (typeof x !== 'string') throw new Error(`${lang}: no text for [[${key}]]`);
    return vars(x, v);
  });
  return { html: out, data: pageData(L, f, r) };
}

/** Inline script on the default-language home page: sends a visitor on to their language. */
function langRedirect() {
  const others = LANGS.slice(1);
  return `<script>(function(){var L=${JSON.stringify(others)},p;try{p=localStorage.getItem('${LANG_KEY}')}catch(e){}` +
    `var go=function(c){location.replace('/'+c+'/'+location.search+location.hash)};` +
    `if(p){if(L.indexOf(p)>=0)go(p);return}` +
    `var n=navigator.languages||[navigator.language||''];` +
    `for(var i=0;i<n.length;i++){var c=String(n[i]).toLowerCase().split('-')[0];if(c==='${LANGS[0]}')return;if(L.indexOf(c)>=0){go(c);return}}})();</script>`;
}

function head({ L, lang, page, r, title, description, index, jsonld, home }) {
  const alt = index ? LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${url(l, page)}">`).join('\n') +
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
${description ? `<meta name="description" content="${esc(description)}">\n` : ''}${index ? '' : '<meta name="robots" content="noindex">\n'}${home && lang === LANGS[0] ? langRedirect() + '\n' : ''}<link rel="canonical" href="${url(lang, page)}">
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

/** Relative link from a page to another page of the site. */
const rel = (r, p) => (r + p) || './';

function header(L, lang, page, r, home) {
  const langs = LANGS.map((l) => {
    const cur = l === lang;
    return `<a href="${rel(r, pagePath(l, page))}" class="seg-o${cur ? ' is-sel' : ''}" hreflang="${l}" lang="${l}" title="${esc(locales[l].meta.name)}"${cur ? ' aria-current="page"' : ''} data-lang="${l}">${l.toUpperCase()}</a>`;
  }).join('');
  return `<header class="head" data-head><div class="wrap head-in"><a href="${home ? '#top' : rel(r, pagePath(lang, ''))}" class="brand" aria-label="${esc(L.nav.home)}">${logo.replace('{h}', '26')}</a><nav class="head-nav" aria-label="${esc(L.nav.main)}"><span class="seg seg--lang" role="group" aria-label="${esc(L.nav.language)}">${langs}</span><a href="${GITHUB}" class="ghost">${L.nav.github}</a><a href="${home ? '' : rel(r, pagePath(lang, ''))}#download" class="btn-line">${L.nav.download}</a></nav></div></header>`;
}

function footer(L, lang, page, r) {
  const link = (p, label) => `<a href="${rel(r, pagePath(lang, p))}" class="link-muted"${p === page ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<footer class="foot">
<div class="wrap foot-in">
<span class="foot-brand">${logo.replace('{h}', '20')}</span>
<a href="${GITHUB}" class="link-muted">${L.nav.github}</a>
<span>${L.nav.copyright}</span>
${link('imprint/', L.nav.imprint)}
${link('privacy/', L.nav.privacy)}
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
  const file = fs.existsSync(path.join(here, 'src/legal', `${name}.${lang}.html`)) ? `${name}.${lang}.html` : `${name}.${LANGS[0]}.html`;
  const body = src(`legal/${file}`).trim();
  return [`${p}index.html`, `${head({ L, lang, page, r, title: L.legal[`${name}Title`], index: name === 'privacy' })}
<body>
<div class="page">
${header(L, lang, page, r, false)}
<main class="wrap doc-in">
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
  const others = LANGS.slice(1).map((l) => `<template data-lang="${l}" data-title="${esc(locales[l].notFound.title)}">${main(l)}</template>`).join('\n');
  const pick = `<script>(function(){var L=${JSON.stringify(LANGS.slice(1))},c=location.pathname.split('/')[1],p;` +
    `if(L.indexOf(c)<0){try{p=localStorage.getItem('${LANG_KEY}')}catch(e){}c=p||String((navigator.languages||[navigator.language||''])[0]).toLowerCase().split('-')[0]}` +
    `var t=L.indexOf(c)>=0&&document.querySelector('template[data-lang="'+c+'"]');if(!t)return;` +
    `document.getElementById('nf').innerHTML=t.innerHTML;document.documentElement.lang=c;document.title=t.getAttribute('data-title')})();</script>`;
  return ['404.html', `${head({ L, lang: LANGS[0], page: '', r: '/', title: L.notFound.title, index: false }).replace(/<link rel="canonical"[^>]*>\n/, '')}
<body>
<div class="page">
${header(L, LANGS[0], '', '/', false).replace(/<span class="seg seg--lang"[\s\S]*?<\/span>/, '')}
<main class="wrap doc-in" id="nf">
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
  const entry = (lang, page) => `<url><loc>${url(lang, page)}</loc>${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${url(l, page)}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${url(LANGS[0], page)}"/></url>`;
  const urls = ['', 'privacy/'].flatMap((page) => LANGS.map((l) => entry(l, page)));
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
