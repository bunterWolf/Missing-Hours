// The onboarding in the main process (spec 5.4, 5.5): the decision at start, the IPC channels of the
// onboarding screens and the preview with --mock-data. No Electron import, so tests pass stand-ins.
import {
  autostartStep,
  introAction,
  migrateExistingUser,
  resolveStart,
  AutostartStep,
  OnboardingFlags,
  OnboardingScreen,
  ScreenAccess,
} from '../store/Onboarding';

export const ONBOARDING_SCREENS: OnboardingScreen[] = ['o1', 'o2', 'o3', 'o4', 'm1', 'm2', 'm3', 'm1b'];
// 'store' previews the Microsoft Store package (Windows with its startup task).
const PREVIEW_PLATFORMS = ['darwin', 'win32', 'store'];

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
  isWindowsStore: boolean;
}

export interface OnboardingState {
  screen: OnboardingScreen | null;
  platform: NodeJS.Platform;
  autostart: AutostartStep; // which O4
  macosListName: 'screenAndSystemAudio' | 'screen';
}

export interface OnboardingDeps {
  ipcMain: { handle(channel: string, listener: (event: unknown, ...args: any[]) => unknown): void };
  platform: NodeJS.Platform;
  isWindowsStore: boolean; // Microsoft Store package (variant.ts)
  systemVersion: string; // process.getSystemVersion(), for the name of the macOS list
  preview: OnboardingPreview | null;
  startScreen: OnboardingScreen | null; // decided at start (applyOnboardingAtStartup or the preview)
  settings: OnboardingSettings;
  getScreenAccess: (platform: NodeJS.Platform) => ScreenAccess;
  requestScreenAccess: () => Promise<void>;
  openScreenRecordingSettings: () => Promise<void>;
  relaunchApp: () => void;
  setAutoLaunch: (enabled: boolean) => Promise<void>; // saves the setting and switches the system entry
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

/** `--onboarding=<screen>` and `--onboarding-platform=<darwin|win32|store>`, only together with --mock-data. */
export function parseOnboardingPreview(argv: string[], useMockData: boolean, platform: NodeJS.Platform): OnboardingPreview | null {
  if (!useMockData) return null;
  const value = (flag: string) => argv.find((arg) => arg.startsWith(`${flag}=`))?.slice(flag.length + 1);
  const screen = value('--onboarding');
  const previewPlatform = value('--onboarding-platform');
  if (screen !== undefined && !ONBOARDING_SCREENS.includes(screen as OnboardingScreen)) {
    console.warn(`Unknown --onboarding=${screen}, use one of ${ONBOARDING_SCREENS.join(', ')}`);
  }
  if (previewPlatform !== undefined && !PREVIEW_PLATFORMS.includes(previewPlatform)) {
    console.warn(`Unknown --onboarding-platform=${previewPlatform}, use one of ${PREVIEW_PLATFORMS.join(', ')}`);
  }
  const known = previewPlatform !== undefined && PREVIEW_PLATFORMS.includes(previewPlatform);
  return {
    screen: ONBOARDING_SCREENS.includes(screen as OnboardingScreen) ? (screen as OnboardingScreen) : null,
    platform: !known ? platform : previewPlatform === 'store' ? 'win32' : (previewPlatform as NodeJS.Platform),
    isWindowsStore: previewPlatform === 'store',
  };
}

// macOS 15 renamed the list to "Screen & System Audio Recording".
function macosListName(systemVersion: string): OnboardingState['macosListName'] {
  return parseInt(systemVersion, 10) >= 15 ? 'screenAndSystemAudio' : 'screen';
}

export function registerOnboardingIpc(deps: OnboardingDeps): OnboardingController {
  const { ipcMain, preview, settings } = deps;
  const platform = preview ? preview.platform : deps.platform;
  const autostart = autostartStep(preview ? preview.isWindowsStore : deps.isWindowsStore);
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
    autostart,
    macosListName: listName,
  }));

  // O4 is done. With the choice (not in the Microsoft Store package) it carries the user's answer;
  // autostart is switched before anything else, and a failure does not stop the onboarding (the
  // settings can switch it later).
  ipcMain.handle('onboarding-intro-done', async (event: unknown, choice?: { autostart?: unknown }) => {
    if (!preview && autostart === 'choice' && typeof choice?.autostart === 'boolean') {
      try {
        await deps.setAutoLaunch(choice.autostart);
      } catch (error) {
        console.error('Could not switch autostart from the onboarding:', error);
      }
    }
    if (!preview) settings.setOnboardingIntroDone(true);
    const action = introAction(platform, screenAccess());
    if (action === 'continueToPermission') screen = 'm1';
    return action;
  });

  // The user's explicit consent on O4. On the Mac only with the permission ("completed" means it was there).
  // The flags stay saved if recording does not start (store not initialized): the next start records.
  // The window then stays in the onboarding, so no timeline is shown that records nothing.
  ipcMain.handle('onboarding-start-tracking', (): boolean => {
    if (introAction(platform, screenAccess()) !== 'startTracking') return false;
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
