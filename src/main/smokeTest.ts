// Self-test of a packaged build on the CI Mac (spec 5.3, .github/workflows/mac-test-build.yml).
// With --smoke-test the app asks the window watcher once, checks the screen permission and the login
// items, prints the result and quits: no window, no onboarding, nothing recorded, userData in a temp
// folder (main.ts). Diagnosis, not sample data. No Electron import, so tests pass stand-ins.
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { HeartbeatData } from '../store/ActivityStore';
import type { ScreenAccess } from '../store/Onboarding';
import type { ActiveWindowQueryStatus } from '../watchers/ActiveWindowWatcher';
import type { AutoLauncher } from './autoLaunch';

export const SMOKE_TEST_FLAG = '--smoke-test';
export const SMOKE_TEST_BEGIN = '===SMOKE-TEST-BEGIN===';
export const SMOKE_TEST_END = '===SMOKE-TEST-END===';

export interface SmokeTestReport {
  mas: boolean; // Mac App Store build of Electron (process.mas)
  app: string | null; // program name of the active window
  hasTitle: boolean; // whether a window title came back; the title itself is never reported
  status: ActiveWindowQueryStatus;
  screenAccess: ScreenAccess;
  loginItem: { afterEnable: unknown; afterDisable: unknown }; // null where there are no login items
}

export interface SmokeTestDeps {
  isMacAppStore: boolean;
  watcher: {
    getHeartbeatData(): Promise<Partial<HeartbeatData>>;
    getLastStatus(): ActiveWindowQueryStatus;
  };
  getScreenAccess: () => ScreenAccess;
  // macOS login items (variant.usesLoginItems); null elsewhere, so a run never touches auto-launch's entry
  loginItems: {
    launcher: AutoLauncher;
    read: () => { openAtLogin: boolean; status?: string };
  } | null;
}

export function isSmokeTest(argv: string[]): boolean {
  return argv.includes(SMOKE_TEST_FLAG);
}

/** A fresh, empty userData folder, so the self-test never sees or writes real data. */
export function createSmokeTestUserDataDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'missing-hours-smoke-test-'));
}

const errorReport = (error: unknown) => ({ error: error instanceof Error ? error.message : String(error) });

// On, then off, then back to how it was: login items belong to the app bundle, not to userData.
async function checkLoginItems(loginItems: SmokeTestDeps['loginItems']): Promise<SmokeTestReport['loginItem']> {
  if (!loginItems) return { afterEnable: null, afterDisable: null };
  const read = () => {
    const { openAtLogin, status } = loginItems.read();
    return { openAtLogin, status };
  };
  const wasOn = loginItems.read().openAtLogin;
  const switchTo = async (enabled: boolean) => {
    try {
      await loginItems.launcher.setEnabled(enabled);
      return read();
    } catch (error) {
      return errorReport(error);
    }
  };
  const afterEnable = await switchTo(true);
  const afterDisable = await switchTo(false);
  if (wasOn) await switchTo(true);
  return { afterEnable, afterDisable };
}

export async function runSmokeTest(deps: SmokeTestDeps): Promise<SmokeTestReport> {
  const { appWindow } = await deps.watcher.getHeartbeatData();
  return {
    mas: deps.isMacAppStore,
    app: appWindow?.app ?? null,
    hasTitle: Boolean(appWindow?.title),
    status: deps.watcher.getLastStatus(),
    screenAccess: deps.getScreenAccess(),
    loginItem: await checkLoginItems(deps.loginItems),
  };
}

export function formatSmokeTestReport(report: SmokeTestReport): string {
  return [SMOKE_TEST_BEGIN, JSON.stringify(report, null, 2), SMOKE_TEST_END].join('\n');
}
