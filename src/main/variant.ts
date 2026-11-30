// Which build is running. Decides who updates the app and how autostart works.
export interface BuildVariant {
  isWindowsStore: boolean; // Microsoft Store package (MSIX): the Store updates, the package's startup task starts it
  isMacAppStore: boolean; // Mac App Store build (process.mas): the Store updates it
  usesOwnUpdater: boolean; // electron-updater checks GitHub releases
  usesLoginItems: boolean; // autostart through macOS login items (app.setLoginItemSettings)
}

// process.mas is only true in Electron's Mac App Store build; process.windowsStore only in an MSIX package.
export function buildVariant(proc: { platform: NodeJS.Platform; windowsStore?: boolean; mas?: boolean }): BuildVariant {
  const isWindowsStore = proc.windowsStore === true;
  const isMacAppStore = proc.mas === true;
  return {
    isWindowsStore,
    isMacAppStore,
    usesOwnUpdater: !isWindowsStore && !isMacAppStore,
    usesLoginItems: proc.platform === 'darwin',
  };
}
