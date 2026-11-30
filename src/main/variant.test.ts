import { buildVariant } from './variant';

describe('buildVariant', () => {
  it('plain Windows build: own updater, no login items', () => {
    expect(buildVariant({ platform: 'win32' })).toEqual({
      isWindowsStore: false, isMacAppStore: false, usesOwnUpdater: true, usesLoginItems: false,
    });
  });

  it('Microsoft Store: no own updater', () => {
    expect(buildVariant({ platform: 'win32', windowsStore: true })).toEqual({
      isWindowsStore: true, isMacAppStore: false, usesOwnUpdater: false, usesLoginItems: false,
    });
  });

  it('signed Mac download: own updater and login items', () => {
    expect(buildVariant({ platform: 'darwin' })).toEqual({
      isWindowsStore: false, isMacAppStore: false, usesOwnUpdater: true, usesLoginItems: true,
    });
  });

  it('Mac App Store: no own updater, login items', () => {
    expect(buildVariant({ platform: 'darwin', mas: true })).toEqual({
      isWindowsStore: false, isMacAppStore: true, usesOwnUpdater: false, usesLoginItems: true,
    });
  });
});
