import type { BrowserWindow } from 'electron';

// Content area. The Figma frame is 387 x 499; the window starts 50px wider and higher so longer
// translations (and the date next to the tracking button) fit. Smallest content area is 387 x 360.
export const NORMAL_WINDOW = {
  width: 437,
  height: 549,
  minWidth: 387, // the Figma frame, narrowest width without wrapping
  minHeight: 360,
};

// Fixed content size during the onboarding: the design's 380 x 478, including the 36px title bar
// (spec 5.4). If a language does not fit, raise it for all languages and screens alike.
export const ONBOARDING_WINDOW = { width: 380, height: 478 };

// Full screen is switched only on macOS (green button, View menu). On Windows setFullScreenable(false)
// shifts the size limits by 1px (measured: 380 x 479 instead of 380 x 478), and there is no full screen.
const SWITCH_FULL_SCREEN = process.platform === 'darwin';

/** Size options for `new BrowserWindow` (with `useContentSize: true`), so the window opens in the right mode. */
export function windowSizeOptions(onboarding: boolean) {
  if (!onboarding) {
    return { ...NORMAL_WINDOW, resizable: true, maximizable: true };
  }
  const { width, height } = ONBOARDING_WINDOW;
  return { width, height, minWidth: width, minHeight: height, maxWidth: width, maxHeight: height, resizable: false, maximizable: false,
    ...(SWITCH_FULL_SCREEN ? { fullscreenable: false } : {}) };
}

/**
 * Onboarding: fixed size, not resizable, maximizable or full screen (Windows: no maximize, macOS: green button off).
 * Off: the normal window of `createWindow` again. The window is frameless, so window size = content size
 * and the minimum/maximum sizes can be set directly. Order measured on Windows at 200 % scaling:
 * switching `setResizable` resets the size limits (minimum 0 x 0 afterwards), and `center()` after the
 * limits shifts them by 1px (380 x 479), so the limits come after both.
 */
export function setOnboardingWindowMode(win: BrowserWindow, on: boolean): void {
  if (on) {
    const { width, height } = ONBOARDING_WINDOW;
    if (win.isMaximized()) win.unmaximize();
    if (win.isFullScreen()) win.setFullScreen(false);
    win.setResizable(false);
    win.setMaximizable(false);
    if (SWITCH_FULL_SCREEN) win.setFullScreenable(false);
    win.setContentSize(width, height);
    win.center();
    win.setMinimumSize(width, height);
    win.setMaximumSize(width, height);
    win.setContentSize(width, height);
    return;
  }
  win.setResizable(true);
  win.setMaximizable(true);
  if (SWITCH_FULL_SCREEN) win.setFullScreenable(true);
  win.setMaximumSize(0, 0); // 0 = no maximum
  win.setMinimumSize(NORMAL_WINDOW.minWidth, NORMAL_WINDOW.minHeight);
  win.setContentSize(NORMAL_WINDOW.width, NORMAL_WINDOW.height);
}
