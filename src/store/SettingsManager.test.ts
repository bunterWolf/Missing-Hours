import fs from 'fs';
import os from 'os';
import path from 'path';

const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'missing-hours-settings-'));

jest.mock('electron', () => ({
  app: { getPath: jest.fn(() => userDataDir) },
}), { virtual: true });

import { SettingsManager } from './SettingsManager';

const settingsFile = path.join(userDataDir, 'settings.json');
const writeSettings = (data: object) => fs.writeFileSync(settingsFile, JSON.stringify(data), 'utf8');

afterAll(() => {
  fs.rmSync(userDataDir, { recursive: true, force: true });
});

describe('SettingsManager themeMode', () => {
  afterEach(() => {
    try { fs.unlinkSync(settingsFile); } catch (e) { /* not created */ }
  });

  test('defaults to system without a settings file', () => {
    expect(new SettingsManager().getThemeMode()).toBe('system');
  });

  test('loads a saved light or dark mode', () => {
    writeSettings({ themeMode: 'dark' });
    expect(new SettingsManager().getThemeMode()).toBe('dark');
    writeSettings({ themeMode: 'light' });
    expect(new SettingsManager().getThemeMode()).toBe('light');
  });

  test('ignores an unknown saved value', () => {
    writeSettings({ themeMode: 'blue' });
    expect(new SettingsManager().getThemeMode()).toBe('system');
  });

  test('persists a changed mode without touching other settings', () => {
    writeSettings({ allowPrerelease: true, autoLaunchEnabled: true, activityStoreDirPath: null });
    new SettingsManager().setThemeMode('dark');
    const saved = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    expect(saved).toEqual({ activityStoreDirPath: null, allowPrerelease: true, autoLaunchEnabled: true, themeMode: 'dark', onboardingIntroDone: false, onboardingCompleted: false, dataRetentionEnabled: true, dataRetentionDays: 30 });
    expect(new SettingsManager().getThemeMode()).toBe('dark');
  });
});

// The folder can no longer be chosen, but a folder chosen in an older version must stay in use,
// otherwise the data tracked there would vanish from the timeline.
describe('SettingsManager activity store location', () => {
  const customDir = path.join(userDataDir, 'custom');
  const fileName = 'chronflow-activity-store.json';

  afterEach(() => {
    try { fs.unlinkSync(settingsFile); } catch (e) { /* not created */ }
  });

  test('uses the userData folder without a saved folder', () => {
    expect(new SettingsManager().getActivityStoreFilePath()).toBe(path.join(userDataDir, fileName));
    writeSettings({ activityStoreDirPath: null });
    expect(new SettingsManager().getActivityStoreFilePath()).toBe(path.join(userDataDir, fileName));
  });

  test('keeps using a folder saved by an older version', () => {
    writeSettings({ activityStoreDirPath: customDir });
    expect(new SettingsManager().getActivityStoreFilePath()).toBe(path.join(customDir, fileName));
  });

  test('keeps the saved folder when another setting is saved', () => {
    writeSettings({ activityStoreDirPath: customDir });
    new SettingsManager().setThemeMode('light');
    expect(JSON.parse(fs.readFileSync(settingsFile, 'utf8')).activityStoreDirPath).toBe(customDir);
    expect(new SettingsManager().getActivityStoreFilePath()).toBe(path.join(customDir, fileName));
  });
});

describe('SettingsManager onboarding state', () => {
  afterEach(() => {
    try { fs.unlinkSync(settingsFile); } catch (e) { /* not created */ }
  });

  test('both flags default to false', () => {
    const settings = new SettingsManager();
    expect(settings.getOnboardingIntroDone()).toBe(false);
    expect(settings.getOnboardingCompleted()).toBe(false);
  });

  test('values survive saving and loading', () => {
    const settings = new SettingsManager();
    settings.setOnboardingIntroDone(true);
    settings.setOnboardingCompleted(true);
    const loaded = new SettingsManager();
    expect(loaded.getOnboardingIntroDone()).toBe(true);
    expect(loaded.getOnboardingCompleted()).toBe(true);
    expect(loaded.hasOnboardingFields()).toBe(true);
  });

  test('ignores values that are not booleans', () => {
    writeSettings({ onboardingIntroDone: 'yes', onboardingCompleted: 1 });
    const settings = new SettingsManager();
    expect(settings.getOnboardingIntroDone()).toBe(false);
    expect(settings.getOnboardingCompleted()).toBe(false);
    expect(settings.hasOnboardingFields()).toBe(false);
  });

  test('knows whether a settings file existed', () => {
    expect(new SettingsManager().hadSettingsFile()).toBe(false);
    writeSettings({ themeMode: 'dark' });
    const settings = new SettingsManager();
    expect(settings.hadSettingsFile()).toBe(true);
    expect(settings.hasOnboardingFields()).toBe(false);
  });
});

describe('SettingsManager data retention', () => {
  afterEach(() => {
    try { fs.unlinkSync(settingsFile); } catch (e) { /* not created */ }
  });

  test('defaults to on with 30 days, as the app always deleted after 30 days', () => {
    expect(new SettingsManager().getDataRetention()).toEqual({ enabled: true, days: 30 });
  });

  test('values survive saving and loading', () => {
    expect(new SettingsManager().setDataRetention({ enabled: false, days: 90 })).toBe(true);
    expect(new SettingsManager().getDataRetention()).toEqual({ enabled: false, days: 90 });
  });

  test('rejects invalid days and keeps the old value', () => {
    const settings = new SettingsManager();
    for (const days of [0, -1, 2.5, 1000]) {
      expect(settings.setDataRetention({ enabled: true, days })).toBe(false);
    }
    expect(settings.getDataRetention()).toEqual({ enabled: true, days: 30 });
    expect(fs.existsSync(settingsFile)).toBe(false);
  });

  test('ignores invalid saved values', () => {
    writeSettings({ dataRetentionEnabled: 'no', dataRetentionDays: 0 });
    expect(new SettingsManager().getDataRetention()).toEqual({ enabled: true, days: 30 });
  });
});
