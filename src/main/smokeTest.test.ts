import {
  formatSmokeTestReport,
  isSmokeTest,
  runSmokeTest,
  SmokeTestDeps,
  SMOKE_TEST_BEGIN,
  SMOKE_TEST_END,
} from './smokeTest';
import type { ActiveWindowQueryStatus } from '../watchers/ActiveWindowWatcher';

const SECRET_TITLE = 'Invoice ACME 2026-11.docx';

function fakeWatcher(appWindow: { app: string; title: string; path?: string } | null, status: ActiveWindowQueryStatus) {
  return {
    getHeartbeatData: jest.fn(async () => ({ appWindow })),
    getLastStatus: jest.fn(() => status),
  };
}

// Login items as macOS keeps them: one entry per app bundle, read back after each switch.
function fakeLoginItems(initiallyOn: boolean) {
  let openAtLogin = initiallyOn;
  const calls: boolean[] = [];
  return {
    calls,
    loginItems: {
      launcher: {
        sync: jest.fn(async () => {}),
        setEnabled: jest.fn(async (enabled: boolean) => {
          calls.push(enabled);
          openAtLogin = enabled;
        }),
      },
      read: () => ({ openAtLogin, status: openAtLogin ? 'enabled' : 'not-registered' }),
    },
    isOn: () => openAtLogin,
  };
}

function deps(overrides: Partial<SmokeTestDeps> = {}): SmokeTestDeps {
  return {
    isMacAppStore: true,
    watcher: fakeWatcher({ app: 'Calculator', title: SECRET_TITLE, path: '/System/Applications/Calculator.app' }, 'ok'),
    getScreenAccess: () => 'granted',
    loginItems: fakeLoginItems(false).loginItems,
    ...overrides,
  };
}

describe('isSmokeTest', () => {
  it('is on only with the --smoke-test flag', () => {
    expect(isSmokeTest(['/Applications/Missing Hours.app/Contents/MacOS/Missing Hours', '--smoke-test'])).toBe(true);
    expect(isSmokeTest(['/Applications/Missing Hours.app/Contents/MacOS/Missing Hours'])).toBe(false);
    expect(isSmokeTest(['electron', '.', '--mock-data'])).toBe(false);
  });
});

describe('runSmokeTest', () => {
  it('reports the variant, the program name, that a title came, the query status and the permission', async () => {
    const report = await runSmokeTest(deps());
    expect(report).toEqual({
      mas: true,
      app: 'Calculator',
      hasTitle: true,
      status: 'ok',
      screenAccess: 'granted',
      loginItem: {
        afterEnable: { openAtLogin: true, status: 'enabled' },
        afterDisable: { openAtLogin: false, status: 'not-registered' },
      },
    });
  });

  it('asks the window watcher exactly once', async () => {
    const watcher = fakeWatcher(null, 'noWindow');
    await runSmokeTest(deps({ watcher }));
    expect(watcher.getHeartbeatData).toHaveBeenCalledTimes(1);
  });

  it('never puts the window title or the program path into the output', async () => {
    const output = formatSmokeTestReport(await runSmokeTest(deps()));
    expect(output).not.toContain(SECRET_TITLE);
    expect(output).not.toContain('Invoice');
    expect(output).not.toContain('/System/Applications');
  });

  it('reports no program and the watcher status when no window came back', async () => {
    const report = await runSmokeTest(
      deps({ isMacAppStore: false, watcher: fakeWatcher(null, 'screenRecordingMissing'), getScreenAccess: () => 'denied' })
    );
    expect(report).toMatchObject({ mas: false, app: null, hasTitle: false, status: 'screenRecordingMissing', screenAccess: 'denied' });
  });

  it('switches autostart on, then off, and leaves it as it was', async () => {
    const wasOn = fakeLoginItems(true);
    const report = await runSmokeTest(deps({ loginItems: wasOn.loginItems }));
    expect(wasOn.calls).toEqual([true, false, true]);
    expect(wasOn.isOn()).toBe(true);
    expect(report.loginItem).toEqual({
      afterEnable: { openAtLogin: true, status: 'enabled' },
      afterDisable: { openAtLogin: false, status: 'not-registered' },
    });

    const wasOff = fakeLoginItems(false);
    await runSmokeTest(deps({ loginItems: wasOff.loginItems }));
    expect(wasOff.calls).toEqual([true, false]);
    expect(wasOff.isOn()).toBe(false);
  });

  it('skips autostart where there are no login items', async () => {
    const report = await runSmokeTest(deps({ loginItems: null }));
    expect(report.loginItem).toEqual({ afterEnable: null, afterDisable: null });
  });

  it('reports a failed autostart switch instead of stopping', async () => {
    const failing = fakeLoginItems(false).loginItems;
    failing.launcher.setEnabled = jest.fn(async (_enabled: boolean) => {
      throw new Error('login item refused');
    });
    const report = await runSmokeTest(deps({ loginItems: failing }));
    expect(report.app).toBe('Calculator');
    expect(report.loginItem).toEqual({ afterEnable: { error: 'login item refused' }, afterDisable: { error: 'login item refused' } });
  });
});

describe('formatSmokeTestReport', () => {
  it('puts the JSON between the markers the workflow looks for', async () => {
    const report = await runSmokeTest(deps());
    const lines = formatSmokeTestReport(report).split('\n');
    expect(lines[0]).toBe(SMOKE_TEST_BEGIN);
    expect(lines[lines.length - 1]).toBe(SMOKE_TEST_END);
    expect(JSON.parse(lines.slice(1, -1).join('\n'))).toEqual(report);
    expect(SMOKE_TEST_BEGIN).toBe('===SMOKE-TEST-BEGIN===');
    expect(SMOKE_TEST_END).toBe('===SMOKE-TEST-END===');
  });
});
