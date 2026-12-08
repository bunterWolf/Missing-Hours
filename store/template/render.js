// Electron main script: renders Store images from store/template/index.html.
//   electron store/template/render.js <jobs.json>
// jobs.json: [{ out, importOut?, store: 'microsoft' | 'mac', layout, ... }] (the job of renderJob in
// index.html) with absolute file paths for out, importOut and window.src. Writes each out (PNG without
// transparency, which Apple refuses; Microsoft 3840 x 2160, Mac 2880 x 1800), importOut (the Microsoft image at
// 1920 x 1080, for the Partner Center import, store/partner-center.js) and <jobs.json>.result.json =
// { problems: [...] }. Exit code 0 also with problems (the caller reports them), 1 on a crash.
//
// Runs in its own process because the app is captured with --force-device-scale-factor=3, while this
// page needs scale 1 plus an emulated device scale of 2. Found while trying it out (2026-11-19):
// capturePage only returns screen size, offscreen windows crashed with the emulation, hidden windows do
// not paint, and Chromium keeps the zoom of file:// pages between runs (hence a fresh partition).
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { app, BrowserWindow } = require('electron');

// The page is 1920 x 1200 CSS px (the Mac frame, index.html style.css), emulated at device scale 2.
const CANVAS = { width: 1920, height: 1200 };
const SCALE = 2;
// Part of the page and capture scale per image: Microsoft 1920 x 1080 -> 3840 x 2160 (import 1920 x 1080),
// Mac 1920 x 1200 at 3/4 -> 2880 x 1800.
const CLIPS = {
  microsoft: { clip: { x: 0, y: 0, width: 1920, height: 1080 }, scale: 1, importScale: 0.5 },
  mac: { clip: { x: 0, y: 0, width: 1920, height: 1200 }, scale: 0.75 },
};
const PNG_COLOR_TYPE_RGB = 2; // IHDR byte 25: 2 = RGB, 6 = RGB with alpha
const JOB_TIMEOUT_MS = 30000;

const jobsFile = path.resolve(process.argv[process.argv.length - 1]);

app.commandLine.appendSwitch('force-device-scale-factor', '1');
for (const flag of ['disable-backgrounding-occluded-windows', 'disable-renderer-backgrounding', 'disable-background-timer-throttling']) {
  app.commandLine.appendSwitch(flag);
}
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

const fail = (error) => {
  console.error(error && error.stack ? error.stack : error);
  app.exit(1);
};
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);

const withTimeout = (promise, what) => Promise.race([
  promise,
  new Promise((resolve, reject) => setTimeout(() => reject(new Error(`Timed out: ${what}`)), JOB_TIMEOUT_MS)),
]);

app.whenReady().then(async () => {
  const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
  // Visible but off screen: only a shown window paints.
  const win = new BrowserWindow({
    x: -6000, y: 0, ...CANVAS, useContentSize: true, show: true, frame: false, skipTaskbar: true, focusable: false,
    webPreferences: { partition: `store-render-${process.pid}-${Date.now()}` },
  });
  await win.loadURL('about:blank');
  const cdp = win.webContents.debugger;
  cdp.attach('1.3');
  await cdp.sendCommand('Emulation.setDeviceMetricsOverride', { ...CANVAS, deviceScaleFactor: SCALE, mobile: false });
  await win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setZoomFactor(1);

  const problems = [];
  for (const job of jobs) {
    const pageJob = job.window ? { ...job, window: { ...job.window, src: pathToFileURL(job.window.src).href } } : job;
    const found = await withTimeout(
      win.webContents.executeJavaScript(`window.renderJob(${JSON.stringify(pageJob)})`),
      `render ${job.out}`,
    );
    found.forEach((problem) => problems.push(`${job.lang} ${path.basename(job.out)}: ${problem}`));
    const { clip, scale, importScale } = CLIPS[job.store];
    const capture = async (file, captureScale) => {
      const shot = await withTimeout(
        cdp.sendCommand('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: captureScale } }),
        `capture ${file}`,
      );
      const png = Buffer.from(shot.data, 'base64');
      if (png[25] !== PNG_COLOR_TYPE_RGB) problems.push(`${job.lang} ${path.basename(file)}: the PNG has an alpha channel (color type ${png[25]})`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, png);
    };
    await capture(job.out, scale);
    if (job.importOut) await capture(job.importOut, importScale);
  }
  fs.writeFileSync(`${jobsFile}.result.json`, JSON.stringify({ problems }, null, 2));
  win.destroy();
  app.quit();
}).catch(fail);
