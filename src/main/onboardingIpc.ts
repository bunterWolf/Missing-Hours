// The onboarding in the main process (spec 5.4, 5.5): the decision at start, the IPC channels of the
// onboarding screens and the preview with --mock-data. No Electron import, so tests pass stand-ins.
import {
  migrateExistingUser,
  o3Action,
  resolveStart,
  OnboardingFlags,
  OnboardingScreen,
  ScreenAccess,
} from '../store/Onboarding';

export const SOURCE_CODE_URL = 'https://github.com/bunterWolf/Missing-Hours';

export const ONBOARDING_SCREENS: OnboardingScreen[] = ['o1', 'o2', 'o3', 'm1', 'm2', 'm3', 'm1b'];
const PREVIEW_PLATFORMS: NodeJS.Platform[] = ['darwin', 'win32'];

/** The part of SettingsManager the onboarding reads and writes. */
export interface OnboardingSettings {
  getOnboardingIntroDone(): boolean;
  getOnboardingCompleted(): boolean;
  setOnboardingIntroDone(value: boolean): void;
  setOnboardingCompleted(value: boolean): void;
}

export interface OnboardingStartSettings extends OnboardingSettings {
  setOnboardingFlags(flags: OnboardingFlags): void; // one write for both flags
  hadSettingsFile(): boolean;
  hasOnboardingFields(): boolean;
}

/** `screen: null` = timeline. Every run with --mock-data is a preview: it changes nothing. */
export interface OnboardingPreview {
  screen: OnboardingScreen | null;
  platform: NodeJS.Platform;
}

export interface OnboardingState {
  screen: OnboardingScreen | null;
  platform: NodeJS.Platform;
  o3Action: 'startTracking' | 'continueToPermission';
  macosListName: 'screenAndSystemAudio' | 'screen';
}

export interface OnboardingDeps {
  ipcMain: { handle(channel: string, listener: (event: unknown, ...args: any[]) => unknown): void };
  platform: NodeJS.Platform;
  systemVersion: string; // process.getSystemVersion(), for the name of the macOS list
  preview: OnboardingPreview | null;
  startScreen: OnboardingScreen | null; // decided at start (applyOnboardingAtStartup or the preview)
  settings: OnboardingSettings;
  getScreenAccess: (platform: NodeJS.Platform) => ScreenAccess;
  requestScreenAccess: () => Promise<void>;
  openScreenRecordingSettings: () => Promise<void>;
  relaunchApp: () => void;
  openExternal: (url: string) => Promise<void>;
  startRecording: () => boolean; // true if recording runs now
  setWindowMode: (on: boolean) => void;
  send: (channel: string, ...args: unknown[]) => void; // to the renderer
}

/** For main.ts: the screen right now (window mode when a window is created again), M1b in operation. */
export interface OnboardingController {
  screen(): OnboardingScreen | null;
  show(screen: OnboardingScreen): void;
  done(): void;
}

/**
 * At start, before anything else can save settings.json: takes over existing users, then decides the
 * screen. The flags are written once, and only if they changed or the file did not hold them yet (also
 * for a new user), so a later start does not take the now existing settings.json for an existing user.
 * An unchanged start writes nothing. `hadActivityData` must be read before an
 * ActivityStore exists.
 */
export function applyOnboardingAtStartup(input: {
  platform: NodeJS.Platform;
  settings: OnboardingStartSettings;
  hadActivityData: boolean;
  screenAccess: ScreenAccess;
}): { screen: OnboardingScreen | null; flags: OnboardingFlags } {
  const { platform, settings, hadActivityData, screenAccess } = input;
  const migrated = migrateExistingUser({
    platform,
    hadSettingsFile: settings.hadSettingsFile(),
    hadActivityData,
    hasOnboardingFields: settings.hasOnboardingFields(),
    flags: { introDone: settings.getOnboardingIntroDone(), completed: settings.getOnboardingCompleted() },
  });
  const start = resolveStart({ platform, flags: migrated, screenAccess });
  const saved = { introDone: settings.getOnboardingIntroDone(), completed: settings.getOnboardingCompleted() };
  if (!settings.hasOnboardingFields() || start.flags.introDone !== saved.introDone || start.flags.completed !== saved.completed) {
    settings.setOnboardingFlags(start.flags);
  }
  return start;
}

/** `--onboarding=<screen>` and `--onboarding-platform=<darwin|win32>`, only together with --mock-data. */
export function parseOnboardingPreview(argv: string[], useMockData: boolean, platform: NodeJS.Platform): OnboardingPreview | null {
  if (!useMockData) return null;
  const value = (flag: string) => argv.find((arg) => arg.startsWith(`${flag}=`))?.slice(flag.length + 1);
  const screen = value('--onboarding');
  const previewPlatform = value('--onboarding-platform');
  if (screen !== undefined && !ONBOARDING_SCREENS.includes(screen as OnboardingScreen)) {
    console.warn(`Unknown --onboarding=${screen}, use one of ${ONBOARDING_SCREENS.join(', ')}`);
  }
  if (previewPlatform !== undefined && !PREVIEW_PLATFORMS.includes(previewPlatform as NodeJS.Platform)) {
    console.warn(`Unknown --onboarding-platform=${previewPlatform}, use one of ${PREVIEW_PLATFORMS.join(', ')}`);
  }
  return {
    screen: ONBOARDING_SCREENS.includes(screen as OnboardingScreen) ? (screen as OnboardingScreen) : null,
    platform: PREVIEW_PLATFORMS.includes(previewPlatform as NodeJS.Platform) ? (previewPlatform as NodeJS.Platform) : platform,
  };
}

// macOS 15 renamed the list to "Screen & System Audio Recording".
function macosListName(systemVersion: string): OnboardingState['macosListName'] {
  return parseInt(systemVersion, 10) >= 15 ? 'screenAndSystemAudio' : 'screen';
}

export function registerOnboardingIpc(deps: OnboardingDeps): OnboardingController {
  const { ipcMain, preview, settings } = deps;
  const platform = preview ? preview.platform : deps.platform;
  let screen = deps.startScreen;

  // The preview shows the Mac flow without the permission; its list name is the current macOS's,
  // also when previewed on Windows.
  const screenAccess = (): ScreenAccess => {
    if (preview) return platform === 'darwin' ? 'not-determined' : 'granted';
    return deps.getScreenAccess(platform);
  };
  const listName = preview && deps.platform !== 'darwin' ? 'screenAndSystemAudio' : macosListName(deps.systemVersion);

  ipcMain.handle('get-onboarding-state', (): OnboardingState => ({
    screen,
    platform,
    o3Action: o3Action(platform, screenAccess()),
    macosListName: listName,
  }));

  ipcMain.handle('onboarding-intro-done', () => {
    if (!preview) settings.setOnboardingIntroDone(true);
    const action = o3Action(platform, screenAccess());
    if (action === 'continueToPermission') screen = 'm1';
    return action;
  });

  // The user's explicit consent on O3. On the Mac only with the permission ("completed" means it was there).
  // The flags stay saved if recording does not start (store not initialized): the next start records.
  // The window then stays in the onboarding, so no timeline is shown that records nothing.
  ipcMain.handle('onboarding-start-tracking', (): boolean => {
    if (o3Action(platform, screenAccess()) !== 'startTracking') return false;
    if (!preview) {
      settings.setOnboardingIntroDone(true);
      settings.setOnboardingCompleted(true);
      if (!deps.startRecording()) return false;
    }
    screen = null;
    deps.setWindowMode(false);
    return true;
  });

  ipcMain.handle('screen-permission-request', async (): Promise<void> => {
    if (preview) return;
    try {
      await deps.requestScreenAccess();
    } catch (error) {
      console.error('Could not request the screen recording permission:', error);
    }
    await deps.openScreenRecordingSettings();
  });

  ipcMain.handle('screen-permission-open-settings', async (): Promise<void> => {
    if (!preview) await deps.openScreenRecordingSettings();
  });

  ipcMain.handle('screen-permission-status', (): ScreenAccess => screenAccess());

  ipcMain.handle('app-relaunch', (): void => {
    if (!preview) deps.relaunchApp();
  });

  // Fixed URL, nothing is sent with it (like open-website).
  ipcMain.handle('open-source-code', async (): Promise<void> => {
    await deps.openExternal(SOURCE_CODE_URL);
  });

  return {
    screen: () => screen,
    show: (next) => {
      screen = next;
      deps.setWindowMode(true);
      deps.send('onboarding-show', next);
    },
    done: () => {
      if (screen === null) return;
      screen = null;
      deps.setWindowMode(false);
      deps.send('onboarding-done');
    },
  };
}
