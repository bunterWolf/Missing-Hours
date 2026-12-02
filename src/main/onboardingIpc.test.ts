import {
  applyOnboardingAtStartup,
  parseOnboardingPreview,
  registerOnboardingIpc,
  OnboardingDeps,
  OnboardingSettings,
} from './onboardingIpc';
import { mayRecord, OnboardingScreen, ScreenAccess } from '../store/Onboarding';
import type { SettingsManager } from '../store/SettingsManager';

// In-memory stand-in for SettingsManager: the file "as loaded" plus the current values.
function fakeSettings(loaded: { file: boolean; fields: boolean; introDone?: boolean; completed?: boolean }) {
  let introDone = loaded.introDone ?? false;
  let completed = loaded.completed ?? false;
  const settings = {
    getOnboardingIntroDone: () => introDone,
    getOnboardingCompleted: () => completed,
    setOnboardingIntroDone: jest.fn((value: boolean) => { introDone = value; }),
    setOnboardingCompleted: jest.fn((value: boolean) => { completed = value; }),
    setOnboardingFlags: jest.fn((flags: { introDone: boolean; completed: boolean }) => { introDone = flags.introDone; completed = flags.completed; }),
    hadSettingsFile: () => loaded.file,
    hasOnboardingFields: () => loaded.fields,
  };
  return settings;
}

function setup(overrides: Partial<OnboardingDeps> = {}, screenAccess: ScreenAccess = 'granted') {
  const handlers = new Map<string, (event: unknown, ...args: any[]) => unknown>();
  const settings = fakeSettings({ file: true, fields: true });
  const deps: OnboardingDeps = {
    ipcMain: { handle: (channel, listener) => { handlers.set(channel, listener); } },
    platform: 'win32',
    isWindowsStore: false,
    systemVersion: '10.0.26200',
    preview: null,
    startScreen: 'o1',
    settings,
    getScreenAccess: jest.fn(() => screenAccess),
    requestScreenAccess: jest.fn(async () => {}),
    openScreenRecordingSettings: jest.fn(async () => {}),
    relaunchApp: jest.fn(),
    setAutoLaunch: jest.fn(async () => {}),
    startRecording: jest.fn(() => true),
    setWindowMode: jest.fn(),
    send: jest.fn(),
    ...overrides,
  };
  const controller = registerOnboardingIpc(deps);
  const invoke = async (channel: string, ...args: any[]) => {
    const handler = handlers.get(channel);
    if (!handler) throw new Error(`no handler for ${channel}`);
    return handler({}, ...args);
  };
  return { deps, settings: deps.settings as ReturnType<typeof fakeSettings>, controller, invoke, handlers };
}

const ALL_CHANNELS = [
  'get-onboarding-state', 'onboarding-intro-done', 'onboarding-start-tracking', 'screen-permission-request',
  'screen-permission-open-settings', 'screen-permission-status', 'app-relaunch',
];

describe('registerOnboardingIpc', () => {
  test('registers every onboarding channel', () => {
    const { handlers } = setup();
    expect([...handlers.keys()].sort()).toEqual([...ALL_CHANNELS].sort());
  });

  test('start-tracking sets both flags and starts recording once', async () => {
    const { invoke, settings, deps, controller } = setup();
    expect(await invoke('onboarding-start-tracking')).toBe(true);
    expect(settings.setOnboardingIntroDone).toHaveBeenCalledWith(true);
    expect(settings.setOnboardingCompleted).toHaveBeenCalledWith(true);
    expect(settings.getOnboardingIntroDone()).toBe(true);
    expect(settings.getOnboardingCompleted()).toBe(true);
    expect(deps.startRecording).toHaveBeenCalledTimes(1);
    expect(deps.setWindowMode).toHaveBeenCalledWith(false);
    expect(controller.screen()).toBe(null);
  });

  test('start-tracking stays in the onboarding when recording does not start', async () => {
    const { invoke, deps, controller } = setup({ startRecording: jest.fn(() => false) });
    expect(await invoke('onboarding-start-tracking')).toBe(false);
    expect(deps.startRecording).toHaveBeenCalledTimes(1);
    expect(deps.setWindowMode).not.toHaveBeenCalled();
    expect(controller.screen()).toBe('o1');
  });

  test('start-tracking on darwin without permission changes nothing', async () => {
    const { invoke, settings, deps } = setup({ platform: 'darwin' }, 'denied');
    expect(await invoke('onboarding-start-tracking')).toBe(false);
    expect(settings.setOnboardingCompleted).not.toHaveBeenCalled();
    expect(deps.startRecording).not.toHaveBeenCalled();
    expect(deps.setWindowMode).not.toHaveBeenCalled();
  });

  test('intro-done on darwin without permission returns continueToPermission', async () => {
    const { invoke, settings, controller } = setup({ platform: 'darwin' }, 'not-determined');
    expect(await invoke('onboarding-intro-done')).toBe('continueToPermission');
    expect(settings.setOnboardingIntroDone).toHaveBeenCalledWith(true);
    expect(settings.setOnboardingCompleted).not.toHaveBeenCalled();
    expect(controller.screen()).toBe('m1');
  });

  test('intro-done on Windows returns startTracking', async () => {
    const { invoke } = setup();
    expect(await invoke('onboarding-intro-done')).toBe('startTracking');
  });

  test('intro-done switches autostart to the answer on O4, before the intro counts as done', async () => {
    const { invoke, deps, settings } = setup();
    const order: string[] = [];
    (deps.setAutoLaunch as jest.Mock).mockImplementation(async () => { order.push('autostart'); });
    settings.setOnboardingIntroDone.mockImplementation(() => { order.push('introDone'); });
    expect(await invoke('onboarding-intro-done', { autostart: true })).toBe('startTracking');
    expect(deps.setAutoLaunch).toHaveBeenCalledWith(true);
    expect(order).toEqual(['autostart', 'introDone']);
    await invoke('onboarding-intro-done', { autostart: false });
    expect(deps.setAutoLaunch).toHaveBeenLastCalledWith(false);
  });

  test('intro-done on the Mac switches autostart too, then continues to the permission', async () => {
    const { invoke, deps } = setup({ platform: 'darwin' }, 'denied');
    expect(await invoke('onboarding-intro-done', { autostart: true })).toBe('continueToPermission');
    expect(deps.setAutoLaunch).toHaveBeenCalledWith(true);
  });

  test('intro-done without an answer leaves autostart alone', async () => {
    const { invoke, deps } = setup();
    await invoke('onboarding-intro-done');
    await invoke('onboarding-intro-done', { autostart: 'yes' });
    expect(deps.setAutoLaunch).not.toHaveBeenCalled();
  });

  test('the Microsoft Store package never switches autostart (Windows owns its startup task)', async () => {
    const { invoke, deps } = setup({ isWindowsStore: true });
    expect(await invoke('onboarding-intro-done', { autostart: false })).toBe('startTracking');
    expect(deps.setAutoLaunch).not.toHaveBeenCalled();
  });

  test('a failed autostart switch does not stop the onboarding', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { invoke, settings } = setup({ setAutoLaunch: jest.fn(async () => { throw new Error('no'); }) });
    expect(await invoke('onboarding-intro-done', { autostart: true })).toBe('startTracking');
    expect(settings.setOnboardingIntroDone).toHaveBeenCalledWith(true);
    error.mockRestore();
  });

  test('get-onboarding-state reports the start screen, platform, O4 variant and list name', async () => {
    const { invoke } = setup({ platform: 'darwin', systemVersion: '15.1.0', startScreen: 'm1' }, 'denied');
    expect(await invoke('get-onboarding-state')).toEqual({
      screen: 'm1', platform: 'darwin', autostart: 'choice', macosListName: 'screenAndSystemAudio',
    });
    const older = setup({ platform: 'darwin', systemVersion: '14.6.1', startScreen: null });
    expect(await older.invoke('get-onboarding-state')).toEqual({
      screen: null, platform: 'darwin', autostart: 'choice', macosListName: 'screen',
    });
    const store = setup({ isWindowsStore: true, startScreen: 'o4' });
    expect(await store.invoke('get-onboarding-state')).toEqual({
      screen: 'o4', platform: 'win32', autostart: 'store', macosListName: 'screen',
    });
  });

  test('screen-permission-request asks macOS and opens the settings', async () => {
    const { invoke, deps } = setup({ platform: 'darwin' }, 'not-determined');
    await invoke('screen-permission-request');
    expect(deps.requestScreenAccess).toHaveBeenCalledTimes(1);
    expect(deps.openScreenRecordingSettings).toHaveBeenCalledTimes(1);
    await invoke('screen-permission-open-settings');
    expect(deps.openScreenRecordingSettings).toHaveBeenCalledTimes(2);
    expect(await invoke('screen-permission-status')).toBe('not-determined');
    await invoke('app-relaunch');
    expect(deps.relaunchApp).toHaveBeenCalledTimes(1);
  });

  test('screen-permission-request still opens the settings when the request fails', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { invoke, deps } = setup({ platform: 'darwin', requestScreenAccess: jest.fn(async () => { throw new Error('no'); }) }, 'denied');
    await invoke('screen-permission-request');
    expect(deps.openScreenRecordingSettings).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  test('preview mode has no side effects', async () => {
    const preview = { screen: 'm2' as OnboardingScreen, platform: 'darwin' as NodeJS.Platform, isWindowsStore: false };
    const { invoke, settings, deps } = setup({ preview, startScreen: 'm2' }, 'granted');
    expect(await invoke('get-onboarding-state')).toEqual({
      screen: 'm2', platform: 'darwin', autostart: 'choice', macosListName: 'screenAndSystemAudio',
    });
    expect(await invoke('onboarding-intro-done', { autostart: true })).toBe('continueToPermission');
    expect(await invoke('onboarding-start-tracking')).toBe(false); // the Mac preview has no permission
    await invoke('screen-permission-request');
    await invoke('screen-permission-open-settings');
    expect(await invoke('screen-permission-status')).toBe('not-determined');
    await invoke('app-relaunch');

    expect(deps.setAutoLaunch).not.toHaveBeenCalled();
    expect(settings.setOnboardingIntroDone).not.toHaveBeenCalled();
    expect(settings.setOnboardingCompleted).not.toHaveBeenCalled();
    expect(deps.requestScreenAccess).not.toHaveBeenCalled();
    expect(deps.openScreenRecordingSettings).not.toHaveBeenCalled();
    expect(deps.relaunchApp).not.toHaveBeenCalled();
    expect(deps.startRecording).not.toHaveBeenCalled();
    expect(deps.getScreenAccess).not.toHaveBeenCalled();
  });

  test('mock data without an onboarding flag shows the timeline and has no side effects', async () => {
    const preview = { screen: null, platform: 'win32' as NodeJS.Platform, isWindowsStore: false };
    const { invoke, settings, deps } = setup({ preview, startScreen: null });
    expect((await invoke('get-onboarding-state') as { screen: unknown }).screen).toBe(null);
    await invoke('onboarding-intro-done');
    expect(await invoke('onboarding-start-tracking')).toBe(true);
    expect(settings.setOnboardingIntroDone).not.toHaveBeenCalled();
    expect(settings.setOnboardingCompleted).not.toHaveBeenCalled();
    expect(deps.startRecording).not.toHaveBeenCalled();
    await invoke('app-relaunch');
    expect(deps.relaunchApp).not.toHaveBeenCalled();
  });

  test('show m1b turns the onboarding window on and tells the renderer; done switches back', () => {
    const { controller, deps } = setup({ platform: 'darwin', startScreen: null });
    controller.show('m1b');
    expect(controller.screen()).toBe('m1b');
    expect(deps.setWindowMode).toHaveBeenLastCalledWith(true);
    expect(deps.send).toHaveBeenLastCalledWith('onboarding-show', 'm1b');
    controller.done();
    expect(controller.screen()).toBe(null);
    expect(deps.setWindowMode).toHaveBeenLastCalledWith(false);
    expect(deps.send).toHaveBeenLastCalledWith('onboarding-done');
    expect(deps.startRecording).not.toHaveBeenCalled();
  });
});

describe('applyOnboardingAtStartup', () => {
  const recordsAtLaunch = (platform: NodeJS.Platform, flags: { introDone: boolean; completed: boolean }, screenAccess: ScreenAccess) =>
    mayRecord({ platform, flags, screenAccess, useMockData: false });

  test('existing user starts recording at launch', () => {
    // Windows, activity data from an earlier version, no settings.json, no onboarding fields.
    const settings = fakeSettings({ file: false, fields: false });
    const start = applyOnboardingAtStartup({ platform: 'win32', settings, hadActivityData: true, screenAccess: 'granted' });
    expect(start).toEqual({ screen: null, flags: { introDone: true, completed: true } });
    expect(settings.getOnboardingIntroDone()).toBe(true);
    expect(settings.getOnboardingCompleted()).toBe(true);
    expect(recordsAtLaunch('win32', start.flags, 'granted')).toBe(true);
  });

  test('no heartbeat before onboarding completes', () => {
    const settings = fakeSettings({ file: false, fields: false });
    const start = applyOnboardingAtStartup({ platform: 'win32', settings, hadActivityData: false, screenAccess: 'granted' });
    expect(start.screen).toBe('o1');
    // A new user's flags are written right away, so the next start does not take them for an existing user.
    expect(settings.setOnboardingFlags).toHaveBeenCalledTimes(1);
    expect(settings.setOnboardingFlags).toHaveBeenCalledWith({ introDone: false, completed: false });
    expect(recordsAtLaunch('win32', start.flags, 'granted')).toBe(false);
  });

  test('new Mac user does not record even with the permission already granted', () => {
    const settings = fakeSettings({ file: false, fields: false });
    const start = applyOnboardingAtStartup({ platform: 'darwin', settings, hadActivityData: false, screenAccess: 'granted' });
    expect(start.screen).toBe('o1');
    expect(recordsAtLaunch('darwin', start.flags, 'granted')).toBe(false);
  });

  test('existing Mac user without permission sees m1 and does not record', () => {
    const settings = fakeSettings({ file: true, fields: false });
    const start = applyOnboardingAtStartup({ platform: 'darwin', settings, hadActivityData: true, screenAccess: 'denied' });
    expect(start).toEqual({ screen: 'm1', flags: { introDone: true, completed: false } });
    expect(settings.getOnboardingIntroDone()).toBe(true);
    expect(recordsAtLaunch('darwin', start.flags, 'denied')).toBe(false);
  });

  test('Mac user back after the restart with permission: completed is saved and recording starts', () => {
    const settings = fakeSettings({ file: true, fields: true, introDone: true, completed: false });
    const start = applyOnboardingAtStartup({ platform: 'darwin', settings, hadActivityData: false, screenAccess: 'granted' });
    expect(start).toEqual({ screen: null, flags: { introDone: true, completed: true } });
    expect(settings.getOnboardingCompleted()).toBe(true);
    expect(recordsAtLaunch('darwin', start.flags, 'granted')).toBe(true);
  });

  test('writes nothing when the saved flags are already the decided ones', () => {
    const settings = fakeSettings({ file: true, fields: true, introDone: true, completed: true });
    applyOnboardingAtStartup({ platform: 'win32', settings, hadActivityData: true, screenAccess: 'granted' });
    expect(settings.setOnboardingFlags).not.toHaveBeenCalled();
    const midway = fakeSettings({ file: true, fields: true, introDone: false, completed: false });
    applyOnboardingAtStartup({ platform: 'win32', settings: midway, hadActivityData: false, screenAccess: 'granted' });
    expect(midway.setOnboardingFlags).not.toHaveBeenCalled();
  });

  test('a changed decision is written once, with the final flags', () => {
    const settings = fakeSettings({ file: true, fields: true, introDone: true, completed: false });
    applyOnboardingAtStartup({ platform: 'darwin', settings, hadActivityData: false, screenAccess: 'granted' });
    expect(settings.setOnboardingFlags).toHaveBeenCalledTimes(1);
    expect(settings.setOnboardingFlags).toHaveBeenCalledWith({ introDone: true, completed: true });
  });

  test('a finished onboarding is not migrated again', () => {
    const settings = fakeSettings({ file: true, fields: true, introDone: false, completed: false });
    const start = applyOnboardingAtStartup({ platform: 'win32', settings, hadActivityData: true, screenAccess: 'granted' });
    expect(start.screen).toBe('o1');
    expect(settings.getOnboardingCompleted()).toBe(false);
  });
});

describe('parseOnboardingPreview', () => {
  test('no preview without mock data, even with the flags', () => {
    expect(parseOnboardingPreview(['electron', '.', '--onboarding=o1'], false, 'win32')).toBe(null);
  });

  test('mock data alone is a preview of the timeline', () => {
    expect(parseOnboardingPreview(['electron', '.', '--mock-data'], true, 'win32')).toEqual({ screen: null, platform: 'win32', isWindowsStore: false });
  });

  test('reads the screen and the platform', () => {
    expect(parseOnboardingPreview(['--mock-data', '--onboarding=m2', '--onboarding-platform=darwin'], true, 'win32'))
      .toEqual({ screen: 'm2', platform: 'darwin', isWindowsStore: false });
  });

  test('store previews the Microsoft Store package on Windows', () => {
    expect(parseOnboardingPreview(['--mock-data', '--onboarding=o4', '--onboarding-platform=store'], true, 'darwin'))
      .toEqual({ screen: 'o4', platform: 'win32', isWindowsStore: true });
  });

  test('ignores unknown values', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(parseOnboardingPreview(['--mock-data', '--onboarding=x9', '--onboarding-platform=linux'], true, 'win32'))
      .toEqual({ screen: null, platform: 'win32', isWindowsStore: false });
    warn.mockRestore();
  });
});

// Type check: the real SettingsManager fits what the onboarding needs.
const _settingsFit: (s: SettingsManager) => OnboardingSettings = (s) => s;
void _settingsFit;
