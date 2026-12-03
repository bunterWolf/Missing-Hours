#!/usr/bin/env node
/*
 * Site checks: node _design/check.mjs
 * Reads the sources and the built pages as text and asserts that the pages are up to date, the languages are
 * complete, and structure, copy rules, assets, SEO data and app facts hold in every language.
 * Each check returns a list of problems; an empty list passes. Exit code 1 if any check fails. No dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAll, LANGS, SITE, FALLBACK_VERSION, slug } from './build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const exists = (p) => fs.existsSync(path.join(root, p));
const prefix = (l) => (l === LANGS[0] ? '' : `${slug(l)}/`);
const ownLegal = (l, name) => exists(`_design/src/legal/${name}.${l}.html`);
const HOMES = LANGS.map((l) => `${prefix(l)}index.html`);
const PAGES = [...HOMES, ...LANGS.flatMap((l) => [`${prefix(l)}imprint/index.html`, `${prefix(l)}privacy/index.html`]), '404.html'];
const locale = (l) => JSON.parse(read(`_design/src/locales/${l}.json`));

const checks = [];
const check = (name, fn) => checks.push({ name, fn });
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
const attr = (html, re) => (html.match(re) || [])[1];

// All URLs a page references through src, href and srcset.
function refs(html) {
  const out = [];
  for (const m of html.matchAll(/\s(src|href)="([^"]*)"/g)) out.push(m[2]);
  for (const m of html.matchAll(/\ssrcset="([^"]*)"/g)) for (const part of m[1].split(',')) out.push(part.trim().split(/\s+/)[0]);
  return out;
}

// Resolves a local reference from a page to a repo path, or null for external/anchor refs.
function localPath(page, ref, base = '') {
  if (!ref || /^(https?:|mailto:|tel:|data:|#)/.test(ref)) return null;
  let p = ref.split(/[?#]/)[0];
  if (!p) return null;
  p = p.startsWith('/') ? p.slice(1) : path.posix.join(path.posix.dirname(page), p);
  if (p === '' || p === '.' || p.endsWith('/')) p = path.posix.join(p, 'index.html');
  return path.posix.join(base, p);
}

check('pages are built from the sources', () => {
  const problems = [];
  for (const [file, content] of buildAll()) {
    if (!exists(file)) problems.push(`${file} missing (run node _design/build.mjs)`);
    else if (read(file) !== content) problems.push(`${file} is out of date (run node _design/build.mjs)`);
  }
  return problems;
});

check('languages complete', () => {
  const problems = [];
  const ref = locale(LANGS[0]);
  const walk = (a, b, at) => {
    if (Array.isArray(a)) {
      if (!Array.isArray(b) || a.length !== b.length) { problems.push(`${at}: needs ${a.length} entries`); return; }
      a.forEach((x, i) => walk(x, b[i], `${at}[${i}]`));
    } else if (a && typeof a === 'object') {
      if (!b || typeof b !== 'object') { problems.push(`${at}: missing`); return; }
      for (const k of Object.keys(a)) walk(a[k], b[k], at ? `${at}.${k}` : k);
      for (const k of Object.keys(b)) if (!(k in a)) problems.push(`${at ? at + '.' : ''}${k}: not in ${LANGS[0]}.json`);
    } else {
      if (typeof b !== 'string' || !b.trim()) { problems.push(`${at}: missing or empty`); return; }
      const ph = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
      const tags = (s) => [...s.matchAll(/<\/?([a-z]+)/g)].map((m) => m[0]).sort().join();
      if (ph(a) !== ph(b)) problems.push(`${at}: placeholders differ`);
      if (tags(a) !== tags(b)) problems.push(`${at}: HTML tags differ`);
    }
  };
  for (const l of LANGS.slice(1)) {
    const before = problems.length;
    walk(ref, locale(l), '');
    for (let i = before; i < problems.length; i++) problems[i] = `${l}: ${problems[i]}`;
  }
  return problems;
});

check('assets exist', () => {
  const problems = [];
  for (const page of PAGES) {
    for (const ref of refs(read(page))) {
      const p = localPath(page, ref);
      if (p && !exists(p)) problems.push(`${page}: ${ref} -> ${p} missing`);
    }
  }
  return problems;
});

check('no template syntax left', () => PAGES.flatMap((page) => {
  const m = read(page).replace(/<script type="application\/json"[\s\S]*?<\/script>/g, '').match(/\[\[|\]\]|\{\{|<\/?sc-|<\/?dc-|\/_blob\/|\{(store|github|h|m|date|n)\}/);
  return m ? [`${page} contains ${m[0]}`] : [];
}));

check('downloads have fallback', () => {
  const problems = [];
  for (const page of HOMES) {
    const tags = read(page).match(/<a\b[^>]*\bdata-download\b[^>]*>/g) || [];
    if (tags.length < 2) problems.push(`${page}: expected Windows installer links with data-download, found ${tags.length}`);
    for (const tag of tags) {
      const href = attr(tag, /\shref="([^"]*)"/) || '';
      if (href !== `https://github.com/bunterWolf/Missing-Hours/releases/download/v${FALLBACK_VERSION}/Missing-Hours-Setup-${FALLBACK_VERSION}-win-x64.exe`) {
        problems.push(`${page}: download link without the ${FALLBACK_VERSION} installer: ${href}`);
      }
    }
    for (const os of ['win', 'mac', 'linux']) {
      const n = (read(page).match(new RegExp(`data-os="${os}"`, 'g')) || []).length;
      if (n !== 2) problems.push(`${page}: expected a hero button and platform cards for ${os}, found ${n} [data-os]`);
    }
    if ((read(page).match(/<[^>]*data-os="(mac|linux)"[^>]*>/g) || []).some((t) => !/\shidden[\s>]/.test(t))) problems.push(`${page}: only the Windows downloads may show without script`);
    if (/href="#"/.test(read(page))) problems.push(`${page}: a link goes nowhere (href="#")`);
  }
  return problems;
});

check('external origins', () => {
  const problems = [];
  for (const page of PAGES) {
    for (const m of read(page).matchAll(/\s(?:src|href)="(https?:[^"]*)"/g)) {
      if (/<link\b[^>]*rel="(stylesheet|preload|icon)"/.test(read(page)) && m[0].includes('fonts.g')) problems.push(`${page}: third-party font ${m[1]}`);
    }
    for (const m of read(page).matchAll(/\ssrc="(https?:[^"]*)"/g)) problems.push(`${page}: external src ${m[1]}`);
    for (const m of read(page).matchAll(/<link\b[^>]*rel="(?:stylesheet|preload)"[^>]*href="(https?:[^"]*)"/g)) problems.push(`${page}: external ${m[1]}`);
  }
  for (const f of fs.readdirSync(path.join(root, 'assets')).filter((n) => n.endsWith('.css'))) {
    if (/url\(\s*['"]?https?:|@import/.test(read(`assets/${f}`))) problems.push(`assets/${f} loads something from elsewhere`);
  }
  for (const f of fs.readdirSync(path.join(root, 'assets')).filter((n) => n.endsWith('.js'))) {
    for (const m of read(`assets/${f}`).matchAll(/fetch\(\s*['"`]([^'"`]+)/g)) {
      if (!m[1].startsWith('https://api.github.com/')) problems.push(`assets/${f}: fetch ${m[1]}`);
    }
  }
  return problems;
});

check('logo and icons', () => {
  const problems = [];
  for (const page of PAGES) {
    const html = read(page);
    const header = (html.match(/<header[\s\S]*?<\/header>/) || [''])[0];
    const footer = (html.match(/<footer[\s\S]*?<\/footer>/) || [''])[0];
    for (const [name, part] of [['header', header], ['footer', footer]]) {
      if (!/<svg class="logo"[^>]*role="img" aria-label="Missing Hours"/.test(part)) problems.push(`${page}: ${name} has no logo`);
      if (!part.includes('stroke="#e5484d"')) problems.push(`${page}: ${name} logo lost the red hour`);
    }
    if (!/<link rel="icon" href="[^"]*favicon\.svg" type="image\/svg\+xml">/.test(html)) problems.push(`${page}: no SVG favicon`);
    if (!/<link rel="apple-touch-icon" href="[^"]*apple-touch-icon\.png">/.test(html)) problems.push(`${page}: no apple-touch-icon`);
  }
  const fav = exists('assets/favicon.svg') ? read('assets/favicon.svg') : '';
  if (!/prefers-color-scheme: ?dark/.test(fav)) problems.push('assets/favicon.svg has no dark-mode style');
  if (!fav.includes('#e5484d')) problems.push('assets/favicon.svg lost the red hour');
  return problems;
});

const SECTIONS = [['top', null], ['cost', 'cost'], ['how', 'how'], ['privacy', 'privacy'], ['free', 'free'], ['faq', 'faq'],
  ['download', 'close']];
// The H2 of a section: its title, or for some sections the title and the line that belongs to it.
const h2Of = (L, key) => key === 'cost' ? `${L.cost.title} ${L.cost.sub}` : key === 'privacy' ? `${L.privacy.title1} ${L.privacy.title2}` : L[key].title;

check('structure', () => {
  const problems = [];
  for (const l of LANGS) {
    const L = locale(l), page = `${prefix(l)}index.html`, html = read(page);
    const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
    if (h1s.length !== 1 || text(h1s[0]) !== text(L.hero.title)) problems.push(`${page}: expected one H1 "${L.hero.title}"`);
    const sections = [...html.matchAll(/<section\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)].map((m) => [m[1], m[2]]);
    if (sections.map((s) => s[0]).join() !== SECTIONS.map((s) => s[0]).join()) problems.push(`${page}: section order is ${sections.map((s) => s[0]).join(' ')}`);
    for (const [id, key] of SECTIONS) {
      if (!key) continue;
      const body = (sections.find((s) => s[0] === id) || [])[1] || '';
      const got = (body.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/) || [])[1];
      if (!got || text(got) !== text(h2Of(L, key))) problems.push(`${page} #${id}: H2 is "${got ? text(got) : 'missing'}"`);
    }
    if (!new RegExp(`<html lang="${l}">`).test(html)) problems.push(`${page}: <html lang="${l}"> missing`);
  }
  return problems;
});

// Words each language must contain (SEO terms and facts), and phrases that must not come back.
const MUST = {
  en: ['Automatic time tracking for Windows', 'keystrokes', 'window title', 'Microsoft Store', '30 days', 'open source', 'GPL-3.0'],
  de: ['Automatische Zeiterfassung für Windows', 'Tastenanschläge', 'Fenstertitel', 'Microsoft Store', '30 Tage', 'Open Source', 'GPL-3.0'],
  fr: ['Suivi du temps automatique pour Windows', 'frappes', 'titre de la fenêtre', 'Microsoft Store', '30 jours', 'open source', 'GPL-3.0'],
  es: ['Registro de tiempo automático para Windows', 'pulsaciones de teclas', 'título de la ventana', 'Microsoft Store', '30 días', 'código abierto', 'GPL-3.0'],
  it: ['Rilevazione automatica del tempo per Windows', 'tasti premuti', 'titolo della finestra', 'Microsoft Store', '30 giorni', 'open source', 'GPL-3.0'],
  'pt-BR': ['Registro de tempo automático para Windows', 'teclas', 'título da janela', 'Microsoft Store', '30 dias', 'open source', 'GPL-3.0'],
  nl: ['Automatische tijdregistratie voor Windows', 'toetsaanslagen', 'venstertitel', 'Microsoft Store', '30 dagen', 'open source', 'GPL-3.0'],
  pl: ['Automatyczna rejestracja czasu dla Windows', 'naciśnięcia klawiszy', 'tytuł okna', 'Microsoft Store', '30 dni', 'open source', 'GPL-3.0'],
  ja: ['Windows 向けの自動タイムトラッキング', 'キー入力', 'ウィンドウのタイトル', 'Microsoft Store', '30 日', 'オープンソース', 'GPL-3.0'],
  ko: ['Windows용 자동 시간 기록', '키 입력', '창 제목', 'Microsoft Store', '30일', '오픈 소스', 'GPL-3.0'],
  'zh-Hans': ['适用于 Windows 的自动时间记录', '按键', '窗口标题', 'Microsoft Store', '30 天', '开源', 'GPL-3.0'],
  'zh-Hant': ['適用於 Windows 的自動時間記錄', '按鍵', '視窗標題', 'Microsoft Store', '30 天', '開放原始碼', 'GPL-3.0']
};
const MUST_NOT = ['It just runs along', 'Running a team', "Breaks don't count as work", 'Signed installer', 'add up on their own',
  'Fill a timesheet', 'Answer a client', 'Find a lost hour', 'Write an invoice'];

check('copy rules', () => {
  const problems = [];
  for (const l of LANGS) {
    const page = `${prefix(l)}index.html`, html = text(read(page));
    for (const bad of MUST_NOT) if (html.includes(bad)) problems.push(`${page}: must not say "${bad}"`);
    for (const good of MUST[l] || []) if (!html.toLowerCase().includes(good.toLowerCase())) problems.push(`${page}: should say "${good}"`);
    if (!MUST[l]) problems.push(`no MUST list for ${l} in check.mjs`);
  }
  return problems;
});

check('seo head and hreflang', () => {
  const problems = [];
  for (const l of LANGS) {
    const L = locale(l);
    for (const sub of ['', 'privacy/']) {
      const page = `${prefix(l)}${sub}index.html`, html = read(page), self = `${SITE}/${prefix(l)}${sub}`;
      if (attr(html, /<link rel="canonical" href="([^"]*)">/) !== self) problems.push(`${page}: canonical`);
      if (sub && !ownLegal(l, 'privacy')) {
        // English text under another language: not indexed, no alternates.
        if (!/name="robots" content="noindex"/.test(html)) problems.push(`${page}: English fallback text should be noindex`);
        continue;
      }
      for (const o of sub ? LANGS.filter((x) => ownLegal(x, 'privacy')) : LANGS) {
        if (attr(html, new RegExp(`<link rel="alternate" hreflang="${o}" href="([^"]*)">`)) !== `${SITE}/${prefix(o)}${sub}`) problems.push(`${page}: hreflang ${o}`);
      }
      if (attr(html, /<link rel="alternate" hreflang="x-default" href="([^"]*)">/) !== `${SITE}/${sub}`) problems.push(`${page}: hreflang x-default`);
      if (/name="robots" content="noindex"/.test(html)) problems.push(`${page}: noindex`);
    }
    const page = `${prefix(l)}index.html`, html = read(page);
    if (attr(html, /<title>([^<]*)<\/title>/) !== L.meta.title.replace(/&/g, '&amp;')) problems.push(`${page}: title`);
    if (text(attr(html, /<meta name="description" content="([^"]*)">/) || '') !== L.meta.description) problems.push(`${page}: meta description`);
    if (L.meta.title.length > 80) problems.push(`${l}: title is ${L.meta.title.length} characters, keep it under 80`);
    if (L.meta.description.length > 230) problems.push(`${l}: description is ${L.meta.description.length} characters, keep it under 230`);
    if (attr(html, /<meta property="og:title" content="([^"]*)">/) !== L.meta.title) problems.push(`${page}: og:title`);
    if (attr(html, /<meta property="og:locale" content="([^"]*)">/) !== L.meta.ogLocale) problems.push(`${page}: og:locale`);
    if (attr(html, /<meta name="twitter:card" content="([^"]*)">/) !== 'summary_large_image') problems.push(`${page}: twitter:card`);
    if (attr(html, /<meta property="og:image" content="([^"]*)">/) !== `${SITE}/${L.meta.ogImage}`) problems.push(`${page}: og:image url`);
    if (!exists(L.meta.ogImage)) problems.push(`${L.meta.ogImage} missing`);
    else {
      const b = fs.readFileSync(path.join(root, L.meta.ogImage));
      const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
      if (b.toString('ascii', 1, 4) !== 'PNG' || w !== 1200 || h !== 630) problems.push(`${L.meta.ogImage} is ${w}x${h}, want a 1200x630 PNG`);
    }
    for (const sub of ['imprint/']) if (!/name="robots" content="noindex"/.test(read(`${prefix(l)}${sub}index.html`))) problems.push(`${prefix(l)}${sub}: should be noindex`);
  }
  return problems;
});

check('language detection', () => {
  const problems = [];
  const home = read('index.html');
  const script = (home.match(/<script>\(function\(\)\{var L=(\[[^\]]*\])/) || [])[1];
  if (!script) problems.push('index.html has no language redirect');
  else if (script !== JSON.stringify(LANGS.slice(1).map(slug))) problems.push(`index.html redirects to ${script}, want ${JSON.stringify(LANGS.slice(1).map(slug))}`);
  else {
    // The same matcher the browser runs: navigator language -> site folder.
    const L = JSON.parse(script);
    const m = new Function('L', `${(home.match(/(function m\(c\)\{[\s\S]*?return b\})/) || [])[1]};return m;`)(L);
    const want = { 'en-US': 'en', 'de-AT': 'de', 'fr-CA': 'fr', 'pt-PT': 'pt-br', 'pt-BR': 'pt-br', 'zh-CN': 'zh-hans', 'zh-SG': 'zh-hans',
      'zh-TW': 'zh-hant', 'zh-HK': 'zh-hant', 'zh-Hant-HK': 'zh-hant', 'zh-Hans': 'zh-hans', zh: 'zh-hans', 'ja-JP': 'ja', 'ko-KR': 'ko', 'nl-BE': 'nl', 'pl': 'pl' };
    for (const [nav, folder] of Object.entries(want)) if (m(nav) !== folder) problems.push(`browser language ${nav} goes to ${m(nav)}, want ${folder}`);
    for (const f of L) if (!exists(`${f}/index.html`)) problems.push(`redirect target /${f}/ has no page`);
  }
  if (home.indexOf('location.replace') > home.indexOf('<link rel="stylesheet"')) problems.push('the redirect should run before the stylesheets load');
  for (const page of PAGES.filter((p) => p !== 'index.html' && p !== '404.html')) {
    if (read(page).includes('location.replace')) problems.push(`${page}: only the default home page redirects`);
  }
  for (const page of PAGES.filter((p) => p !== '404.html')) {
    const links = [...read(page).matchAll(/<a href="([^"]*)" class="mi lang-o" hreflang="(\w[\w-]*)"/g)].map((m) => m[2]);
    if (links.join() !== LANGS.join()) problems.push(`${page}: language menu has ${links.join()}`);
    if ((read(page).match(/aria-current="page" data-lang=/g) || []).length !== 1) problems.push(`${page}: language menu should mark exactly one current language`);
  }
  return problems;
});

check('json-ld', () => {
  const problems = [];
  for (const l of LANGS) {
    const page = `${prefix(l)}index.html`, html = read(page);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const app = blocks.find((b) => b['@type'] === 'SoftwareApplication');
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    if (!app) problems.push(`${page}: no SoftwareApplication`);
    else {
      if (app.name !== 'Missing Hours' || app.operatingSystem !== 'Windows 10, Windows 11') problems.push(`${page}: SoftwareApplication name/operatingSystem`);
      if (!app.offers || String(app.offers.price) !== '0') problems.push(`${page}: SoftwareApplication price`);
      const dl = attr((html.match(/<a\b[^>]*\bdata-download\b[^>]*>/) || [''])[0], /href="([^"]*)"/);
      if (!dl || app.downloadUrl !== dl) problems.push(`${page}: SoftwareApplication downloadUrl differs from the download button`);
    }
    if (!faq) { problems.push(`${page}: no FAQPage`); continue; }
    const faqHtml = (html.match(/<section\b[^>]*id="faq"[^>]*>([\s\S]*?)<\/section>/) || [])[1] || '';
    const qs = [...faqHtml.matchAll(/<span class="fq-q">([\s\S]*?)<\/span>/g)].map((m) => text(m[1]));
    const answers = [...faqHtml.matchAll(/<\/summary>([\s\S]*?)<\/details>/g)].map((m) => text(m[1]));
    if (faq.mainEntity.map((q) => q.name).join('|') !== qs.join('|')) problems.push(`${page}: visible FAQ questions differ from FAQPage`);
    faq.mainEntity.forEach((q, i) => { if (q.acceptedAnswer.text !== answers[i]) problems.push(`${page}: FAQ answer ${i + 1} differs from the page`); });
    if (/<a\b/.test(faqHtml.slice(faqHtml.indexOf('fq-list')))) problems.push(`${page}: FAQ answers must not contain links (they are copied to FAQPage as plain text)`);
  }
  return problems;
});

check('robots and sitemap', () => {
  const problems = [];
  if (!exists('robots.txt') || !read('robots.txt').includes(`Sitemap: ${SITE}/sitemap.xml`)) problems.push('robots.txt');
  if (!/^Disallow: \/_design\/$/m.test(read('robots.txt'))) problems.push('robots.txt should disallow /_design/');
  const xml = read('sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  const want = ['', 'privacy/'].flatMap((s) => LANGS.filter((l) => !s || ownLegal(l, 'privacy')).map((l) => `${SITE}/${prefix(l)}${s}`));
  if (locs.join('|') !== want.join('|')) problems.push(`sitemap lists ${locs.join(', ')}`);
  for (const u of locs) if (!exists(u.slice(SITE.length + 1) + 'index.html')) problems.push(`sitemap URL ${u} has no page`);
  if ((xml.match(/hreflang="x-default"/g) || []).length !== locs.length) problems.push('sitemap: every URL needs its alternates and x-default');
  return problems;
});

check('privacy wording', () => LANGS.flatMap((l) => {
  const p = text(read(`${prefix(l)}privacy/index.html`));
  const problems = [];
  if (!p.includes('Microsoft Store')) problems.push(`${l}: privacy page should explain the update check for both builds`);
  if (!p.includes('localStorage') && !/local storage|lokalen Speicher/.test(p)) problems.push(`${l}: privacy page should mention the stored language choice`);
  return problems;
}));

const APP_ICONS = ['outlook', 'word', 'excel', 'powerpoint', 'edge', 'explorer'];
const appFor = (title) =>
  /^(Inbox|Re:)/.test(title) ? 'outlook'
  : /\.docx$/.test(title) ? 'word'
  : /\.xlsx$/.test(title) ? 'excel'
  : /\.pptx$/.test(title) ? 'powerpoint'
  : / › /.test(title) ? 'explorer'
  : 'edge';

check('app icons', () => {
  const problems = [];
  for (const app of APP_ICONS) {
    const p = `assets/app-icons/${app}.svg`;
    if (!exists(p)) { problems.push(`${p} missing`); continue; }
    const size = fs.statSync(path.join(root, p)).size;
    if (size > 10 * 1024) problems.push(`${p} is ${size} bytes (max 10 KB)`);
  }
  for (const l of LANGS) {
    const page = `${prefix(l)}index.html`, h = read(page), inactive = locale(l).app.inactive;
    // Every block of the app views: <span class="mh-tg">[icon]<span class="mh-t tm">Title</span>
    const blocks = [...h.matchAll(/<span class="mh-tg">(<(\w+) class="mh-ev-ic"([^>]*)>)?<span class="mh-t tm">([^<]*)<\/span>/g)];
    if (!blocks.length) problems.push(`${page}: no app blocks found`);
    for (const [, icon, tag, attrs, raw] of blocks) {
      const title = text(raw);
      if (title === inactive) { if (icon) problems.push(`${page}: Inactive blocks must not have an icon`); continue; }
      if (!icon) { problems.push(`${page} ${title}: block without an app icon`); continue; }
      const src = (attrs.match(/^ src="(?:\.\.\/)*assets\/app-icons\/(\w+)\.svg" alt="" width="1\d" height="1\d"$/) || [])[1];
      if (tag !== 'img') problems.push(`${page} ${title}: .mh-ev-ic is <${tag}>, not <img>`);
      else if (!src) problems.push(`${page} ${title}: .mh-ev-ic <img> lacks the expected src/alt/size`);
      else if (src !== appFor(title)) problems.push(`${page} ${title}: shows ${src}, expected ${appFor(title)}`);
    }
  }
  return problems;
});

// Claims the app (1.4.0) does not back: the GitHub build has autostart off by default, the Mac builds need macOS 12
// (Electron 45), the GitHub releases include Mac builds, there is no Mac App Store version yet, and IT can read
// files on a managed PC. (Since 1.4.0 the retention period can be changed, so the site may say so.)
const FALSE_CLAIMS = [
  [/screen is locked|locked screen|Bildschirm gesperrt|gesperrte[nm]? Bildschirm/i, 'there is no screen-lock detection'],
  [/Mac App Store/i, 'there is no Mac App Store version yet'],
  [/macOS 10\.15|macOS 11\b/i, 'the Mac builds need macOS 12 or newer (Electron 45)'],
  [/no Mac version|keine Mac-Version/i, 'the GitHub releases include Mac builds'],
  [/see what I do\?<\/span>.*?<p>No\.|<p>Nein\. Niemand/i, 'a flat "No": IT can reach files on a managed PC']
];
check('app facts', () => {
  const problems = [];
  for (const page of PAGES) for (const [re, why] of FALSE_CLAIMS) if (re.test(read(page))) problems.push(`${page}: ${re} (${why})`);
  for (const dir of ['_design/specs', '_design/plans']) {
    for (const f of fs.readdirSync(path.join(root, dir)).map((n) => `${dir}/${n}`)) {
      if (/trademark risk|Desktop\\/.test(read(f))) problems.push(`${f}: internal note is served publicly under /_design/`);
    }
  }
  return problems;
});

check('preview build', () => {
  if (!exists('.preview/index.html')) return [];
  const html = read('.preview/index.html');
  const problems = [];
  const m = html.match(/<!doctype|<html\b|<head\b|<body\b/i);
  if (m) problems.push(`preview still contains ${m[0]}`);
  if (!/<title>[^<]+<\/title>/.test(html)) problems.push('preview has no <title>');
  for (const ref of refs(html)) {
    const p = localPath('index.html', ref, '.preview');
    if (p && !exists(p)) problems.push(`preview: ${ref} -> ${p} missing`);
  }
  return problems;
});

// ---------------------------------------------------------------------------
let failed = 0;
for (const { name, fn } of checks) {
  let problems;
  try { problems = await fn(); } catch (e) { problems = [`threw: ${e.message}`]; }
  if (problems.length) {
    failed++;
    console.log(`FAIL ${name}`);
    for (const p of problems.slice(0, 20)) console.log(`  - ${p}`);
    if (problems.length > 20) console.log(`  … ${problems.length - 20} more`);
  }
}
if (failed) { console.log(`check: ${failed} of ${checks.length} failed`); process.exit(1); }
console.log(`check: ok (${checks.length} checks)`);
