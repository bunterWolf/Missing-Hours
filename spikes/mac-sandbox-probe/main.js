// Throwaway probe (spike), not part of Missing Hours. It calls the same macOS APIs the app uses
// (active-win, powerMonitor, getFileIcon, login items) and reports what works, so we learn how
// the App Sandbox behaves before changing the real app. See docs/MAC-APP-STORE.md.
// Privacy: the copied report holds no window titles, only whether a title came back and its length.
const { app, BrowserWindow, ipcMain, powerMonitor, systemPreferences, clipboard, net } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CI = process.argv.includes('--ci');
const SAMPLE_MS = CI ? 2000 : 3000;
const CI_SAMPLES = 6;
const MAX_SAMPLES = 20;

let win = null;
const state = {
  variant: process.mas ? 'sandbox (mas)' : 'normal (darwin)',
  startedAt: new Date().toISOString(),
  env: {},
  checks: {},
  samples: [],
};

// active-win's index.js also imports its Windows part, which loads a native addon. On macOS that
// addon is built empty and fails with "Module did not self-register", so the whole import fails
// (first CI run, 2026-11-29). The probe records that and then loads the macOS part directly.
let activeWinModule = null;
async function importActiveWin() {
  try {
    const m = await import('active-win');
    state.checks.activeWinImport = { packageEntry: 'ok' };
    return m;
  } catch (error) {
    const macosPart = path.join(__dirname, 'node_modules', 'active-win', 'lib', 'macos.js');
    state.checks.activeWinImport = { packageEntry: errorText(error), fallback: 'lib/macos.js' };
    return import(require('url').pathToFileURL(macosPart).href);
  }
}
const loadActiveWin = () => (activeWinModule ??= importActiveWin());

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout after ${ms} ms`)), ms)),
  ]);
}

function errorText(error) {
  const text = [error.stdout, error.stderr, error.message].filter(Boolean).join(' | ');
  return String(text).trim().slice(0, 400);
}

async function probeActiveWin(options) {
  const started = Date.now();
  try {
    const { activeWindow } = await loadActiveWin();
    const r = await withTimeout(activeWindow(options), 8000);
    const ms = Date.now() - started;
    if (!r) return { ok: true, ms, result: null };
    return {
      ok: true,
      ms,
      app: r.owner?.name ?? null,
      bundleId: r.owner?.bundleId ?? null,
      path: r.owner?.path ?? null,
      hasTitle: Boolean(r.title),
      titleLength: r.title ? r.title.length : 0,
      title: r.title || '', // UI only, removed from the report
    };
  } catch (error) {
    return { ok: false, ms: Date.now() - started, error: errorText(error) };
  }
}

async function probeIcon(appPath) {
  if (!appPath) return { ok: false, error: 'no path' };
  try {
    const image = await app.getFileIcon(appPath, { size: 'normal' });
    const size = image.getSize();
    const bitmap = image.toBitmap();
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i + 3 < bitmap.length; i += 4) {
      if (bitmap[i + 3] < 128) continue; // BGRA, skip transparent pixels
      b += bitmap[i]; g += bitmap[i + 1]; r += bitmap[i + 2]; n++;
    }
    const avg = n ? [r, g, b].map((v) => Math.round(v / n)) : null;
    return { ok: !image.isEmpty(), empty: image.isEmpty(), size, avgColor: avg, dataUrl: image.toDataURL() };
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

function idle() {
  return { seconds: powerMonitor.getSystemIdleTime(), state: powerMonitor.getSystemIdleState(60) };
}

async function sample() {
  const titled = await probeActiveWin({ accessibilityPermission: false });
  const noTitle = await probeActiveWin({ accessibilityPermission: false, screenRecordingPermission: false });
  const entry = {
    at: new Date().toISOString(),
    idle: idle(),
    screenAccess: systemPreferences.getMediaAccessStatus('screen'),
    withScreenRecording: titled,
    withoutScreenRecording: noTitle,
  };
  const iconPath = titled.path || noTitle.path;
  if (iconPath && !state.checks.icons?.[iconPath]) {
    state.checks.icons = state.checks.icons || {};
    state.checks.icons[iconPath] = await probeIcon(iconPath);
  }
  state.samples.push(entry);
  if (state.samples.length > MAX_SAMPLES) state.samples.shift();
  push();
}

async function checkLoginItem() {
  const result = { before: app.getLoginItemSettings().status ?? null };
  try {
    app.setLoginItemSettings({ openAtLogin: true });
    result.afterEnable = app.getLoginItemSettings();
    app.setLoginItemSettings({ openAtLogin: false });
    result.afterDisable = app.getLoginItemSettings().status ?? null;
  } catch (error) {
    result.error = errorText(error);
  }
  state.checks.loginItem = result;
  push();
}

async function checkNetwork() {
  try {
    const response = await withTimeout(net.fetch('https://fonts.googleapis.com/css2?family=Inter'), 8000);
    state.checks.network = { ok: response.ok, status: response.status };
  } catch (error) {
    state.checks.network = { ok: false, error: errorText(error) };
  }
  push();
}

async function checkCurrentAppCall() {
  // Same call as src/watchers/ActiveWindowWatcher.ts today (no options). Can show the Accessibility prompt.
  state.checks.currentAppCall = await probeActiveWin(undefined);
  delete state.checks.currentAppCall.title;
  push();
}

function collectEnv() {
  state.env = {
    macos: os.release() + ' / ' + (process.getSystemVersion ? process.getSystemVersion() : '?'),
    arch: process.arch,
    electron: process.versions.electron,
    mas: Boolean(process.mas),
    sandboxContainer: process.env.APP_SANDBOX_CONTAINER_ID || null,
    userData: app.getPath('userData').replace(os.homedir(), '~'),
    accessibilityTrusted: systemPreferences.isTrustedAccessibilityClient(false),
  };
}

function report() {
  const strip = (x) => {
    if (!x || typeof x !== 'object') return x;
    if (Array.isArray(x)) return x.map(strip);
    const { title, dataUrl, ...rest } = x;
    for (const k of Object.keys(rest)) rest[k] = strip(rest[k]);
    return rest;
  };
  const r = strip(JSON.parse(JSON.stringify(state)));
  if (r.checks?.icons) {
    // keep only the bundle name, not the full path
    r.checks.icons = Object.fromEntries(Object.entries(r.checks.icons).map(([p, v]) => [path.basename(p), v]));
  }
  for (const s of r.samples) for (const k of ['withScreenRecording', 'withoutScreenRecording']) {
    if (s[k]?.path) s[k].path = path.basename(s[k].path);
  }
  return r;
}

function push() {
  if (win && !win.isDestroyed()) win.webContents.send('state', state);
}

ipcMain.handle('copy-report', () => {
  clipboard.writeText(JSON.stringify(report(), null, 2));
  return true;
});
ipcMain.handle('request-screen', async () => {
  // active-win's own check opens a display stream; macOS then shows its Screen Recording prompt
  const r = await probeActiveWin({ accessibilityPermission: false });
  state.checks.screenRequest = { at: new Date().toISOString(), ok: r.ok, hasTitle: r.hasTitle, error: r.error };
  push();
  return true;
});
ipcMain.handle('test-login-item', () => checkLoginItem());
ipcMain.handle('test-current-call', () => checkCurrentAppCall());

app.whenReady().then(async () => {
  collectEnv();
  if (!CI) {
    win = new BrowserWindow({
      width: 760, height: 720, title: 'MH Sandbox Probe',
      webPreferences: { nodeIntegration: true, contextIsolation: false },
    });
    await win.loadFile(path.join(__dirname, 'index.html'));
    push();
  }
  await checkNetwork();
  await sample();
  const timer = setInterval(sample, SAMPLE_MS);

  if (CI) {
    await checkCurrentAppCall();
    await checkLoginItem();
    for (let i = 1; i < CI_SAMPLES; i++) await new Promise((r) => setTimeout(r, SAMPLE_MS));
    clearInterval(timer);
    const text = JSON.stringify(report(), null, 2);
    try { fs.writeFileSync(path.join(app.getPath('userData'), 'probe-report.json'), text); } catch (e) { /* reported below */ }
    console.log('===PROBE-REPORT-BEGIN===');
    console.log(text);
    console.log('===PROBE-REPORT-END===');
    app.quit();
  }
});

app.on('window-all-closed', () => app.quit());
