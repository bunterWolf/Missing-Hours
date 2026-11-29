import type AutoLaunchClass from 'auto-launch';
import { BuildVariant } from './variant';

export interface AutoLauncherDeps {
  setLoginItemSettings: (settings: { openAtLogin: boolean }) => void;
  getLoginItemSettings: () => { openAtLogin: boolean };
  AutoLaunch: new (options: { name: string; path: string }) => AutoLaunchClass;
  exePath: string;
}

export interface AutoLauncher {
  sync(enabled: boolean): Promise<void>; // at start: bring the system entry in line with the saved setting
  setEnabled(enabled: boolean): Promise<void>; // the user switched it
}

const ENTRY_NAME = 'Missing Hours';
// Earlier versions registered the autostart entry as 'Chronflow'; after the rename it points to an exe
// that no longer exists.
const LEGACY_ENTRY_NAME = 'Chronflow';

export function createAutoLauncher(variant: BuildVariant, deps: AutoLauncherDeps): AutoLauncher {
  // Microsoft Store: the package's startup task applies, managed in Windows' startup apps settings.
  if (variant.isWindowsStore) {
    return { sync: async () => {}, setEnabled: async () => {} };
  }

  if (variant.usesLoginItems) {
    const set = async (enabled: boolean): Promise<void> => deps.setLoginItemSettings({ openAtLogin: enabled });
    return { sync: set, setEnabled: set };
  }

  let entry: AutoLaunchClass | null = null;
  const getEntry = (): AutoLaunchClass => {
    entry ??= new deps.AutoLaunch({ name: ENTRY_NAME, path: deps.exePath });
    return entry;
  };

  return {
    async sync(enabled) {
      try {
        const legacy = new deps.AutoLaunch({ name: LEGACY_ENTRY_NAME, path: deps.exePath });
        if (await legacy.isEnabled()) await legacy.disable();
      } catch (error) {
        console.error('Could not remove the old Chronflow autostart entry:', error);
      }
      const launcher = getEntry();
      const isEnabled = await launcher.isEnabled();
      if (enabled && !isEnabled) await launcher.enable();
      else if (!enabled && isEnabled) await launcher.disable();
    },
    async setEnabled(enabled) {
      const launcher = getEntry();
      if (enabled) await launcher.enable();
      else await launcher.disable();
    },
  };
}
