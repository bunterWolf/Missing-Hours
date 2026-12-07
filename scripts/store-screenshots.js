// Store images in every UI language, from the real app: 5 images for the Microsoft Store and 5 for the
// Mac App Store (store/motifs.js, design: Claude Design canvas "Missing Hours Store-Bilder"). Starts the
// built app with the demo day (store/demo-day.js) per language, captures the window at 3 times its size
// in the morning (image 1) and in the afternoon with three blocks selected (image 4), once as on Windows
// and once with the Mac title bar (the app's own, as on macOS) and the Mac demo day. Then renders the
// images (store/template/render.js): Microsoft 3840 x 2160, Mac 2880 x 1800, PNG without transparency. Also writes the
// listing texts as listing.md, and the folders for "Import listings" in Partner Center
// (store/partner-center.js: one CSV with all texts plus the images at 1920 x 1080, four languages per
// folder). Fails on cut-off, wrapping or covered texts in the app, cut-off window titles of the demo
// day, and texts in the images that do not fit (store/template/index.html findProblems).
// Run via `npm run store-screenshots` (builds first); `node scripts/store-screenshots.js de ja` makes
// only some languages. Output: store-screenshots/microsoft/<language>/, store-screenshots/mac/<language>/
// and store-screenshots/microsoft-store-import/missing-hours-store-<n>/ (not in git).
//
// Touches no real data: the app runs with --mock-data (no tracking, no saving) in a temporary userData
// folder; the demo day only lives in a temporary file. The demo day is today, and the app's clock is set
// to the shot time (store/demo-day.js SHOT_TIMES), so the images show "Today" with the running block.
// Icons and brand colors come from the programs installed on this machine; a missing program shows in
// the default event style. Images 2 (website section "How it works") take the icons and colors from the
// app, too.
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const electronPath = require('electron');
const { ROOT, NEUTRAL_POINTER, localeFor, formatLocaleFor, pickLanguages, launchApp } = require('./lib/launch-app');
const { CHECKED_TEXT, findLayoutProblems } = require('./lib/layout-check');
const { APPS, SCHEDULE, demoDate, shotTime, resolveAppPaths, buildDemoStoreData } = require('../store/demo-day');
const { MOTIFS, CAPTURES, STORES } = require('../store/motifs');
const { LANGUAGE_CODES, importBatches, importRows, toCsv } = require('../store/partner-center');

const OUT_ROOT = path.join(ROOT, 'store-screenshots');
const IMPORT_DIR = path.join(OUT_ROOT, 'microsoft-store-import');
const LISTING_DIR = path.join(ROOT, 'store', 'listing');
const LOCALES_DIR = path.join(ROOT, 'src', 'locales');
const RENDER_SCRIPT = path.join(ROOT, 'store', 'template', 'render.js');
const FIXED_CLOCK = path.join(ROOT, 'store', 'fixed-clock.js');
// The app window in the images (canvas: the app at 1.5 times, window 437 wide with a 480 px timeline).
const WINDOW_WIDTH = 437;
const TIMELINE_HEIGHT = 480;
const CAPTURE_SCALE = 3; // 1.5 in the image times the export scale of 2
const ICON_TIMEOUT_MS = 10000;
const RENDER_TIMEOUT_MS = 300000;
const MIN_BLOCK_HEIGHT = 24; // px per interval, as getHourHeight in src/components/timeline/timelineGeometry.js
const INTERVAL = 15; // minutes per block in every image (the demo day's setting)

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const minutesOf = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };

// The demo day as one platform shows it: { app, title } per block (the Mac shows Outlook for Explorer).
const scheduleFor = (platform) => SCHEDULE.map((entry) => (platform === 'mac' && entry.mac ? { ...entry, ...entry.mac } : entry));

// The texts of screenshots.<key> for one platform: a field <name>Mac replaces <name> on the Mac
// ("Mac" instead of "PC"); the Mac images have no caption.
function textsFor(texts, platform) {
  return Object.fromEntries(Object.keys(texts).filter((name) => !name.endsWith('Mac')).map((name) => [
    name, platform === 'mac' && texts[`${name}Mac`] ? texts[`${name}Mac`] : texts[name],
  ]));
}

// Runs in the page: event titles shortened with an ellipsis (measured like findLayoutProblems).
function findCutTitles() {
  const cut = [];
  for (const el of document.querySelectorAll('.wm-timeline-event-title')) {
    const { textOverflow } = el.style;
    el.style.textOverflow = 'clip';
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0);
    el.style.textOverflow = textOverflow;
    if (!rects.length) continue;
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const width = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const textWidth = Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left));
    if (textWidth > width + 0.05) cut.push(el.textContent.trim());
  }
  return cut;
}

// Runs in the page: true once every app event has its icon, except events of programs that are missing.
function iconsLoaded(missingTitles) {
  return [...document.querySelectorAll('.wm-timeline-event--app')].every((event) => {
    const title = event.querySelector('.wm-timeline-event-title')?.textContent.trim();
    const img = event.querySelector('img.wm-timeline-event-icon');
    return missingTitles.includes(title) || (img && img.complete && img.naturalWidth > 0);
  });
}

// Puts `time` at the top of the timeline: the visible range starts with the first block (8:45).
async function scrollTo(page, time) {
  const offset = (minutesOf(time) - minutesOf(SCHEDULE[0].start)) * (MIN_BLOCK_HEIGHT / INTERVAL);
  await page.evaluate((top) => { document.querySelector('.wm-timeline').scrollTop = top; }, offset);
}

// Runs in the page: icon and colors of each program's blocks as the app shows them (light theme), by
// window title. Image 2 draws its timeline cut-outs with them.
function readEventStyles() {
  const styles = {};
  for (const event of document.querySelectorAll('.wm-timeline-event--app')) {
    const title = event.querySelector('.wm-timeline-event-title')?.textContent.trim();
    const icon = event.querySelector('img.wm-timeline-event-icon');
    styles[title] = { icon: icon ? icon.src : null, background: event.style.background || null, color: event.style.color || null };
  }
  return styles;
}

// One start of the app: the demo day of `platform` at the shot time of `shot` ('morning', 'afternoon'),
// captured as store/motifs.js CAPTURES[shot] says. Returns the capture file and the program styles.
async function captureApp({ language, listing, paths, missing, platform, shot, tmpDir, report }) {
  const name = `${language}-${platform}-${shot}`;
  const titles = listing.demoDay.titles;
  const dataFile = path.join(tmpDir, `demo-day-${name}.json`);
  const date = demoDate(new Date());
  const clock = shotTime(date, shot).getTime();
  fs.writeFileSync(dataFile, JSON.stringify(buildDemoStoreData({ date, titles, paths, platform })));
  const schedule = scheduleFor(platform);
  const missingTitles = schedule.filter((s) => missing.includes(s.app)).map((s) => titles[s.title]);

  const { app, page, close } = await launchApp({
    language,
    args: ['--mock-data', `--mock-data-file=${dataFile}`, `--force-device-scale-factor=${CAPTURE_SCALE}`],
    // The demo day is today, and the app's clock shows the shot time (store/demo-day.js SHOT_TIMES).
    preload: [FIXED_CLOCK],
    env: { MISSING_HOURS_CLOCK: String(clock) },
  });
  try {
    // The window's clock too, from the first script on (reload), so it shows today up to the shot time.
    await page.clock.install({ time: clock });
    // The Mac title bar: the app draws it itself from process.platform (WindowTitleBar.js).
    if (platform === 'mac') await page.addInitScript(() => Object.defineProperty(process, 'platform', { value: 'darwin' }));
    await page.reload();
    await page.waitForSelector('.wm-timeline-event');
    const clocks = [await app.evaluate(() => Date.now()), await page.evaluate(() => Date.now())];
    if (clocks.some((t) => Math.abs(t - clock) > 10 * 60 * 1000)) {
      throw new Error(`The app's clock is not at the shot time (${clocks.map((t) => new Date(t).toString()).join(' / ')}).`);
    }
    if (platform === 'mac' && !(await page.$('.wm-titlebar-mac'))) throw new Error(`${name}: the app does not show the Mac title bar.`);
    // The sample-data hint is development only; the real app does not show it. A constructed style sheet,
    // because the app's Content Security Policy (style-src 'self') blocks an inline <style> tag.
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('.wm-footer-mock { display: none !important; }');
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    });
    // Window height so that the timeline is TIMELINE_HEIGHT high, whatever the title bar, toolbar and footer take.
    const chrome = await page.evaluate(() => innerHeight - document.querySelector('.wm-timeline-frame').clientHeight);
    const size = { width: WINDOW_WIDTH, height: chrome + TIMELINE_HEIGHT };
    await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height), size);
    await page.waitForFunction((s) => innerWidth === s.width && innerHeight === s.height, size);
    const timelineHeight = await page.evaluate(() => document.querySelector('.wm-timeline-frame').clientHeight);
    if (timelineHeight !== TIMELINE_HEIGHT) throw new Error(`${name}: the timeline is ${timelineHeight} px high, expected ${TIMELINE_HEIGHT}.`);

    await page.emulateMedia({ colorScheme: 'light' });
    const shown = await page.evaluate(() => Number(document.querySelector('.wm-interval-picker .wm-button').textContent.match(/\d+/)[0]));
    if (shown !== INTERVAL) throw new Error(`${name}: the app shows ${shown} minutes per block, expected ${INTERVAL}.`);
    const { scrollTo: top, select = [] } = CAPTURES[shot];
    await scrollTo(page, top);
    await page.waitForFunction(iconsLoaded, missingTitles, { timeout: ICON_TIMEOUT_MS }).catch(() => {
      throw new Error(`${name}: not every program icon loaded within ${ICON_TIMEOUT_MS / 1000} s.`);
    });
    for (const title of await page.evaluate(findCutTitles)) report.push(`${name}: event title cut off: "${title}"`);
    for (const key of select) {
      const block = page.locator('.wm-timeline-event--app', { hasText: titles[key] });
      if (await block.count() !== 1) throw new Error(`${name}: expected one block "${titles[key]}", found ${await block.count()}.`);
      await block.click();
    }
    if (select.length) await page.waitForSelector('.wm-selection-sum');
    await scrollTo(page, top); // a click can scroll the block into view
    await page.mouse.move(NEUTRAL_POINTER.x, NEUTRAL_POINTER.y);
    for (const problem of await page.evaluate(findLayoutProblems, CHECKED_TEXT)) report.push(`${name}: ${problem}`);
    const file = path.join(tmpDir, `${name}.png`);
    await page.screenshot({ path: file }).catch(() => page.screenshot({ path: file })); // see screenshots.js
    return { file, styles: await page.evaluate(readEventStyles) };
  } finally {
    await close();
  }
}

// Image 2: the website's section "How it works" with the demo day's titles and the app's icons and colors.
function howCutouts({ language, listing, styles, platform }) {
  const titles = listing.demoDay.titles;
  const app = (key, minutes, selected = false) => ({ kind: 'app', title: titles[key], minutes, selected, ...styles[titles[key]] });
  const locale = readJson(path.join(LOCALES_DIR, `${language}.json`));
  const folder = scheduleFor(platform).find((s) => s.start === '11:30');
  return {
    formatLocale: formatLocaleFor(language),
    labels: { inactive: locale.inactive, tracking: locale.tracking, selectionCount: locale.selectionCount },
    duration: { hoursMinutes: locale.timeFormats.durationHoursMinutes, minutes: locale.timeFormats.durationMinutes },
    step1: { icon: styles[titles.calculation]?.icon, title: `${titles.calculation} – ${APPS.excel.name}` },
    step2: [app('calculation', 45), app(folder.title, 15), app('workshop', 45), { kind: 'inactive', minutes: 30 }, { kind: 'tracking', minutes: 15 }],
    step3: [app('clientPortal', 30, true), app('kickoff', 60, true), app('timesheet', 30), app('minutes', 30, true)],
  };
}

function renderJobs({ language, listing, captures, importFolder }) {
  const jobs = [];
  for (const [store, { platform, dir }] of Object.entries(STORES)) {
    for (const motif of MOTIFS) {
      const job = {
        out: path.join(OUT_ROOT, dir, language, `${motif.file}.png`),
        store,
        layout: motif.layout,
        theme: motif.theme,
        lang: language,
        text: textsFor(listing.screenshots[motif.key], platform),
      };
      if (store === 'microsoft') job.importOut = path.join(IMPORT_DIR, importFolder, language, `${motif.file}.png`);
      if (motif.capture) job.window = { src: captures[platform][motif.capture].file, ...motif.windowAt };
      if (motif.layout === 'how') job.how = howCutouts({ language, listing, styles: captures[platform].morning.styles, platform });
      jobs.push(job);
    }
  }
  return jobs;
}

function render(jobs, tmpDir, report) {
  const jobsFile = path.join(tmpDir, 'jobs.json');
  fs.writeFileSync(jobsFile, JSON.stringify(jobs));
  const result = spawnSync(electronPath, [RENDER_SCRIPT, jobsFile], { cwd: ROOT, stdio: 'inherit', timeout: RENDER_TIMEOUT_MS });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Rendering the Store images failed (exit ${result.status}).`);
  report.push(...readJson(`${jobsFile}.result.json`).problems);
}

// The texts to copy into the Partner Center Store listing of this language.
function listingMarkdown(language, listing, common) {
  const lines = [
    `# Store listing: ${language}`,
    '',
    `Category: ${common.category} · Developer: ${common.developer} · Copyright: ${common.copyright}`,
    `Website: ${common.website} · Support: ${common.supportUrl}`,
    `Privacy policy: ${common.privacyUrl}`,
    '',
    '## Short description', '', listing.shortDescription, '',
    '## Description', '', listing.description, '',
    '## Product features', '', ...listing.features.map((f) => `- ${f}`), '',
    '## Search terms', '', ...listing.searchTerms.map((t) => `- ${t}`), '',
    '## Images (upload in this order)', '',
    ...MOTIFS.map((m) => `- ${m.file}.png: ${listing.screenshots[m.key].caption}`),
    '',
    'No Super hero art: remove the old one in Partner Center (docs/MICROSOFT-STORE.md).',
    '',
    `Mac App Store: the same order in ../../${STORES.mac.dir}/${language}/ (2880 x 1800, no captions).`,
    '',
  ];
  return lines.join('\n');
}

async function main() {
  const languages = pickLanguages(process.argv.slice(2));
  const common = readJson(path.join(LISTING_DIR, 'common.json'));
  const { paths, missing } = resolveAppPaths();
  for (const id of missing) console.warn(`Warning: ${APPS[id].name} not found at ${paths[id]}; it shows without icon and brand color.`);

  const batches = importBatches(languages);
  const folderOf = (language) => batches.find((b) => b.languages.includes(language)).folder;
  fs.rmSync(IMPORT_DIR, { recursive: true, force: true });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'missing-hours-store-'));
  const report = [];
  try {
    for (const language of languages) {
      console.log(`Store images: ${language} (${localeFor(language)})`);
      const listing = readJson(path.join(LISTING_DIR, `${language}.json`));
      const captures = {};
      for (const { platform } of Object.values(STORES)) {
        captures[platform] = {};
        for (const shot of Object.keys(CAPTURES)) {
          captures[platform][shot] = await captureApp({ language, listing, paths, missing, platform, shot, tmpDir, report });
        }
      }
      for (const { dir } of Object.values(STORES)) {
        fs.rmSync(path.join(OUT_ROOT, dir, language), { recursive: true, force: true }); // no images of an older set of motifs
        fs.mkdirSync(path.join(OUT_ROOT, dir, language), { recursive: true });
      }
      render(renderJobs({ language, listing, captures, importFolder: folderOf(language) }), tmpDir, report);
      fs.writeFileSync(path.join(OUT_ROOT, STORES.microsoft.dir, language, 'listing.md'), listingMarkdown(language, listing, common));
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  // Every import folder carries the texts of all languages, the images only of its own.
  const listings = Object.fromEntries(Object.keys(LANGUAGE_CODES).map((language) => [language, readJson(path.join(LISTING_DIR, `${language}.json`))]));
  for (const { folder, languages: imageLanguages } of batches) {
    const csv = toCsv(importRows({ listings, common, folder, imageLanguages }));
    fs.writeFileSync(path.join(IMPORT_DIR, folder, 'listings.csv'), csv);
  }
  console.log(`\nSaved to ${Object.values(STORES).map(({ dir }) => path.join(OUT_ROOT, dir)).join(' and ')}`);
  console.log(`Import folders for Partner Center: ${IMPORT_DIR} (${batches.map((b) => `${b.folder}: ${b.languages.join(', ')}`).join('; ')})`);
  if (report.length) {
    console.error(`\nProblems (${report.length}):\n${report.map((line) => `  ${line}`).join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log('No problems found.');
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
