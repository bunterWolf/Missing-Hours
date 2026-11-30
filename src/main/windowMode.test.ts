import type { BrowserWindow } from 'electron';
import { NORMAL_WINDOW, ONBOARDING_WINDOW, setOnboardingWindowMode } from './windowMode';

// Stand-in for BrowserWindow: records the sizes and keeps the 'leave-full-screen' listeners.
function fakeWindow(fullScreen: boolean) {
  const listeners: Array<() => void> = [];
  const win = {
    fullScreen,
    contentSize: [0, 0] as number[],
    isMaximized: () => false,
    unmaximize: jest.fn(),
    isFullScreen: () => win.fullScreen,
    setFullScreen: jest.fn((on: boolean) => { if (!on) win.fullScreen = false; }), // the event comes later
    once: jest.fn((event: string, listener: () => void) => { if (event === 'leave-full-screen') listeners.push(listener); }),
    setResizable: jest.fn(),
    setMaximizable: jest.fn(),
    setFullScreenable: jest.fn(),
    setMinimumSize: jest.fn(),
    setMaximumSize: jest.fn(),
    setContentSize: jest.fn((w: number, h: number) => { win.contentSize = [w, h]; }),
    center: jest.fn(),
    bounds: { x: 100, y: 80, width: 600, height: 700 },
    getNormalBounds: () => ({ ...win.bounds }),
    setBounds: jest.fn((bounds: { x: number; y: number; width: number; height: number }) => { win.bounds = bounds; }),
    leaveFullScreen: () => listeners.splice(0).forEach((listener) => listener()),
  };
  return win;
}
const asWindow = (win: ReturnType<typeof fakeWindow>) => win as unknown as BrowserWindow;

describe('setOnboardingWindowMode', () => {
  test('sets the fixed size right away when the window is not full screen', () => {
    const win = fakeWindow(false);
    setOnboardingWindowMode(asWindow(win), true);
    expect(win.contentSize).toEqual([ONBOARDING_WINDOW.width, ONBOARDING_WINDOW.height]);
    expect(win.setMaximumSize).toHaveBeenLastCalledWith(ONBOARDING_WINDOW.width, ONBOARDING_WINDOW.height);
    expect(win.setResizable).toHaveBeenLastCalledWith(false);
  });

  test('from full screen the fixed size waits for leave-full-screen', () => {
    const win = fakeWindow(true);
    setOnboardingWindowMode(asWindow(win), true);
    expect(win.setFullScreen).toHaveBeenCalledWith(false);
    expect(win.setContentSize).not.toHaveBeenCalled();
    win.leaveFullScreen();
    expect(win.contentSize).toEqual([ONBOARDING_WINDOW.width, ONBOARDING_WINDOW.height]);
    expect(win.setMinimumSize).toHaveBeenLastCalledWith(ONBOARDING_WINDOW.width, ONBOARDING_WINDOW.height);
  });

  test('switched off before leaving full screen ends: the fixed size is not applied late', () => {
    const win = fakeWindow(true);
    setOnboardingWindowMode(asWindow(win), true);
    setOnboardingWindowMode(asWindow(win), false);
    win.leaveFullScreen();
    expect(win.contentSize).toEqual([NORMAL_WINDOW.width, NORMAL_WINDOW.height]);
    expect(win.setResizable).toHaveBeenLastCalledWith(true);
  });

  test('off puts the window back where and how big it was before the onboarding', () => {
    const win = fakeWindow(false);
    setOnboardingWindowMode(asWindow(win), true);
    win.bounds = { x: 500, y: 300, width: 380, height: 478 }; // the onboarding window, centered
    setOnboardingWindowMode(asWindow(win), false);
    expect(win.setBounds).toHaveBeenLastCalledWith({ x: 100, y: 80, width: 600, height: 700 });
    // a second round starts from the bounds at that time again
    win.setBounds.mockClear();
    setOnboardingWindowMode(asWindow(win), false);
    expect(win.setBounds).not.toHaveBeenCalled();
  });

  test('off without an onboarding before it only sets the normal size', () => {
    const win = fakeWindow(false);
    setOnboardingWindowMode(asWindow(win), false);
    expect(win.setBounds).not.toHaveBeenCalled();
  });

  test('off restores the normal window', () => {
    const win = fakeWindow(false);
    setOnboardingWindowMode(asWindow(win), true);
    setOnboardingWindowMode(asWindow(win), false);
    expect(win.contentSize).toEqual([NORMAL_WINDOW.width, NORMAL_WINDOW.height]);
    expect(win.setMinimumSize).toHaveBeenLastCalledWith(NORMAL_WINDOW.minWidth, NORMAL_WINDOW.minHeight);
    expect(win.setMaximumSize).toHaveBeenLastCalledWith(0, 0);
  });
});
