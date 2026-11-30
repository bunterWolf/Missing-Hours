import { app, desktopCapturer, shell, systemPreferences } from 'electron';
import type { ScreenAccess } from '../store/Onboarding';

// macOS "Privacy & Security > Screen Recording" (spec 5.5).
export const SCREEN_RECORDING_SETTINGS_URL =
  'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture';

/** The screen recording permission. Only macOS asks for it; elsewhere it counts as granted. Reliable at start. */
export function getScreenAccess(platform: NodeJS.Platform): ScreenAccess {
  if (platform !== 'darwin') return 'granted';
  return systemPreferences.getMediaAccessStatus('screen');
}

/**
 * Lets macOS put the app into the Screen Recording list and show its prompt once.
 * Electron 45 has no request call for the screen: `systemPreferences.askForMediaAccess` only takes
 * 'microphone' and 'camera'. A query for screen sources is a screen capture attempt for macOS, which
 * enters the app into the list. With a thumbnail size of 0 x 0 Electron skips the thumbnails, so no
 * image of the screen is made; the result is thrown away. Whether this alone brings up the prompt and
 * the list entry is checked on a real Mac (spec 8); if not, M2's "add the app to the list" covers it.
 */
export async function requestScreenAccess(): Promise<void> {
  if (process.platform !== 'darwin') return;
  await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
}

export async function openScreenRecordingSettings(): Promise<void> {
  if (process.platform !== 'darwin') return;
  await shell.openExternal(SCREEN_RECORDING_SETTINGS_URL);
}

/** Restarts the app. `app.quit()` (not `exit`) so `before-quit` saves the data first. */
export function relaunchApp(): void {
  app.relaunch();
  app.quit();
}
