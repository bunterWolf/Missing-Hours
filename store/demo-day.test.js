// The demo day of the Store screenshots runs through the real aggregation, so what the screenshots
// show is what the app makes of these heartbeats. Jest runs in Europe/Berlin (jest.globalSetup.js).
import TimelineGenerator from '../src/store/TimelineGenerator';
import en from './listing/en.json';
import {
  APPS, SCHEDULE, SHOT_TIMES, demoDate, shotTime, expandWindowsPath, resolveAppPaths, buildDemoStoreData,
} from './demo-day';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DATE = new Date(2026, 10, 17); // a Tuesday
const DAY_KEY = '2026-11-17';
const at = (h, m) => new Date(2026, 10, 17, h, m).getTime();
const paths = Object.fromEntries(Object.keys(APPS).map((id) => [id, `C:\\Apps\\${id}.exe`]));

function events(interval, { platform, now = at(23, 59) + 1 * HOUR } = {}) {
  const data = buildDemoStoreData({ date: DATE, titles: en.demoDay.titles, paths, platform });
  const generator = new TimelineGenerator(interval);
  return generator.generateTimelineEvents(data.days[DAY_KEY].heartbeats, now);
}

// The images show "Today" with the app's clock at a shot time (store-screenshots.js fixes it).
it('demoDate returns today at local midnight', () => {
  expect(demoDate(new Date(2026, 10, 19, 10, 30))).toEqual(new Date(2026, 10, 19));
  expect(demoDate(new Date(2026, 10, 17, 0, 0))).toEqual(new Date(2026, 10, 17));
});

it('the afternoon shot is after the last block', () => {
  expect(SHOT_TIMES.afternoon).toBe('17:20');
  expect(shotTime(DATE, 'afternoon')).toEqual(new Date(2026, 10, 17, 17, 20));
  const [h, m] = SCHEDULE[SCHEDULE.length - 1].end.split(':').map(Number);
  expect(shotTime(DATE, 'afternoon').getTime()).toBeGreaterThan(at(h, m));
});

// At the afternoon shot the whole day is aggregated: the app skips intervals that end after "now".
it.each([15, 10, 5])('at the afternoon shot the whole day shows at %i minutes', (interval) => {
  expect(events(interval, { now: shotTime(DATE, 'afternoon').getTime() })).toEqual(events(interval));
});

// Image 1: the morning up to the lunch break, the running block follows at 12:30.
it('the morning shot shows 8:45 to 12:30 with round totals', () => {
  expect(shotTime(DATE, 'morning')).toEqual(new Date(2026, 10, 17, 12, 35));
  const morning = events(15, { now: shotTime(DATE, 'morning').getTime() });
  expect(morning[0].timestamp).toBe(at(8, 45));
  const last = morning[morning.length - 1];
  expect(last.timestamp + last.duration).toBe(at(12, 30));
  expect(morning.every((e) => e.type === 'appWindow')).toBe(true);
  const summary = new TimelineGenerator(15).calculateSummary(morning);
  expect(summary.totalActiveDuration).toBe(3.75 * HOUR);
  expect(summary.totalInactiveDuration).toBe(0);
  expect(summary.activeTrackingDuration).toBe(3.75 * HOUR);
});

// Image 4 selects these three blocks: 1h 15m + 30m + 1h 0m.
it('the selected afternoon blocks add up to 2h 45m', () => {
  const selected = events(15).filter((e) => e.type === 'appWindow'
    && ['processMap', 'clientPortal', 'kickoff'].some((key) => e.data.title === en.demoDay.titles[key]));
  expect(selected.map((e) => e.duration)).toEqual([75 * MIN, 30 * MIN, 60 * MIN]);
});

// The Mac images show an Outlook mail instead of the Explorer folder; everything else is the same.
it('the Mac demo day replaces the Explorer block with Outlook', () => {
  const windows = events(15);
  const mac = events(15, { platform: 'mac' });
  expect(mac).toHaveLength(windows.length);
  const folder = windows.findIndex((e) => e.data?.title === en.demoDay.titles.projectFolder);
  expect(mac[folder]).toMatchObject({ timestamp: at(11, 30), duration: 15 * MIN, data: { app: 'Outlook', title: en.demoDay.titles.mail } });
  expect(mac.filter((_, i) => i !== folder)).toEqual(windows.filter((_, i) => i !== folder));
  expect(mac.some((e) => e.data?.app === 'Explorer')).toBe(false);
});

it('expandWindowsPath replaces %VARS%', () => {
  expect(expandWindowsPath('%LOCALAPPDATA%\\Programs\\App.exe', { LOCALAPPDATA: 'C:\\U\\L' }))
    .toBe('C:\\U\\L\\Programs\\App.exe');
  expect(() => expandWindowsPath('%NOPE%\\x.exe', {})).toThrow('NOPE');
});

it('resolveAppPaths reports missing programs', () => {
  const env = { ProgramFiles: 'C:\\PF', 'ProgramFiles(x86)': 'C:\\PF86', LOCALAPPDATA: 'C:\\L', WINDIR: 'C:\\W' };
  const { paths: resolved, missing } = resolveAppPaths(env, (p) => !p.includes('POWERPNT'));
  expect(missing).toEqual(['powerpoint']);
  expect(resolved.powerpoint).toBe('C:\\PF\\Microsoft Office\\root\\Office16\\POWERPNT.EXE');
  expect(Object.keys(resolved).sort()).toEqual(Object.keys(APPS).sort());
});

it('every schedule entry uses a known app and a title of the listing', () => {
  SCHEDULE.filter((s) => s.app).flatMap((s) => (s.mac ? [s, s.mac] : [s])).forEach((s) => {
    expect(APPS[s.app]).toBeDefined();
    expect(en.demoDay.titles[s.title]).toBeDefined();
  });
});

it('the demo day aggregates to round totals', () => {
  const summary = new TimelineGenerator(15).calculateSummary(events(15));
  expect(summary.totalActiveDuration).toBe(7.75 * HOUR);
  expect(summary.totalInactiveDuration).toBe(45 * MIN);
  expect(summary.activeTrackingDuration).toBe(8.5 * HOUR);
});

it('the lunch break is one inactive block at 15 minutes', () => {
  const inactive = events(15).filter((e) => e.type === 'inactive');
  expect(inactive).toHaveLength(1);
  expect(inactive[0].timestamp).toBe(at(12, 30));
  expect(inactive[0].duration).toBe(45 * MIN);
});

it('the short Edge visit only shows at 5 minutes', () => {
  const research = (list) => list.filter((e) => e.type === 'appWindow' && e.data.title === en.demoDay.titles.research
    && e.timestamp >= at(9, 45) && e.timestamp < at(10, 0));
  expect(research(events(15))).toHaveLength(0);
  const fine = research(events(5));
  expect(fine).toHaveLength(1);
  expect(fine[0].timestamp).toBe(at(9, 50));
  expect(fine[0].duration).toBe(5 * MIN);
});

it('every heartbeat carries app, title and path', () => {
  const data = buildDemoStoreData({ date: DATE, titles: en.demoDay.titles, paths });
  const { heartbeats } = data.days[DAY_KEY];
  expect(data.aggregationInterval).toBe(15);
  heartbeats.forEach((hb) => {
    const seconds = new Date(hb.timestamp).getSeconds();
    expect([15, 45]).toContain(seconds);
    const { app, title, path } = hb.data.appWindow;
    const id = Object.keys(APPS).find((key) => APPS[key].name === app);
    expect(path).toBe(paths[id]);
    expect(Object.values(en.demoDay.titles)).toContain(title);
  });
  expect(heartbeats[0].timestamp).toBe(at(8, 45) + 15000);
  expect(heartbeats[heartbeats.length - 1].timestamp).toBe(at(17, 14) + 45000);
});
