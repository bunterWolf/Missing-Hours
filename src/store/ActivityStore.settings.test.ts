import fs from 'fs';
import os from 'os';
import path from 'path';
import { hasRecordedDays } from './ActivityFileProbe';

const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mh-store-settings-'));

jest.mock('electron', () => ({
  app: { getPath: jest.fn(() => userDataDir), getAppPath: jest.fn(() => '/mock/app/path') },
  ipcMain: { handle: jest.fn(), on: jest.fn(), removeHandler: jest.fn(), removeAllListeners: jest.fn() },
  BrowserWindow: { getAllWindows: jest.fn(() => []) },
}), { virtual: true });

import ActivityStore from './ActivityStore';
import { SettingsManager } from './SettingsManager';
import { mayRecord } from './Onboarding';
import { applyOnboardingAtStartup } from '../main/onboardingIpc';

const settingsFile = path.join(userDataDir, 'settings.json');

afterAll(() => {
  fs.rmSync(userDataDir, { recursive: true, force: true });
});

// main.ts makes the start decision with one SettingsManager and hands it to the store, so the store
// never re-reads settings.json and never saves other onboarding values than the ones decided.
describe('ActivityStore with the startup SettingsManager', () => {
  let store: ActivityStore | null = null;

  afterEach(() => {
    store?.cleanup();
    store = null;
    jest.restoreAllMocks();
    for (const file of fs.readdirSync(userDataDir)) fs.rmSync(path.join(userDataDir, file), { force: true });
  });

  test('uses the given SettingsManager', () => {
    const settings = new SettingsManager();
    store = new ActivityStore({ useMockData: false, storagePath: path.join(userDataDir, 'activity.json'), settingsManager: settings });
    expect(store.getSettingsManager()).toBe(settings);
  });

  test('an existing user still records when the settings write fails at start, and a later save writes the migrated values', () => {
    // Existing Windows user: activity data, no settings.json.
    const activityFile = new SettingsManager().getActivityStoreFilePath();
    fs.writeFileSync(activityFile, JSON.stringify({ version: 1, startTime: 0, lastCleanup: 0, aggregationInterval: 15, days: { '2026-11-29': { heartbeats: [] } } }), 'utf8');

    const settings = new SettingsManager();
    const hadActivityData = hasRecordedDays(settings.getActivityStoreFilePath());
    // settings.json is written atomically: the temporary file next to it is opened first
    const realOpen = fs.openSync;
    const write = jest.spyOn(fs, 'openSync').mockImplementation(((file: fs.PathLike, ...rest: any[]) => {
      if (file === `${settingsFile}.tmp`) throw new Error('EACCES: settings.json is not writable');
      return (realOpen as any)(file, ...rest);
    }) as typeof fs.openSync);
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const start = applyOnboardingAtStartup({ platform: 'win32', settings, hadActivityData, screenAccess: 'granted' });
    expect(write).toHaveBeenCalledWith(`${settingsFile}.tmp`, 'w');
    expect(fs.existsSync(settingsFile)).toBe(false); // the write failed, the file stays as it was
    expect(start.screen).toBe(null);

    store = new ActivityStore({ useMockData: false, storagePath: activityFile, settingsManager: settings });
    const storeSettings = store.getSettingsManager();
    expect(mayRecord({
      platform: 'win32',
      flags: { introDone: storeSettings.getOnboardingIntroDone(), completed: storeSettings.getOnboardingCompleted() },
      screenAccess: 'granted',
      useMockData: false,
    })).toBe(true);

    // The disk works again; the next save of any setting writes the migrated values.
    write.mockRestore();
    storeSettings.setThemeMode('dark');
    const saved = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    expect(saved).toMatchObject({ themeMode: 'dark', onboardingIntroDone: true, onboardingCompleted: true });
  });
});
