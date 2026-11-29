import ActiveWindowWatcher, {
  activeWinSpecifier,
  isScreenRecordingMissing,
} from './ActiveWindowWatcher';

// What node's execFile rejects with when the active-win helper exits with code 1:
// the helper prints the message to stdout (Swift `print`), not to stderr.
function screenRecordingError(): Error {
  const error = new Error('Command failed: /app/node_modules/active-win/main --no-accessibility-permission\n');
  Object.assign(error, {
    code: 1,
    stdout:
      'active-win requires the screen recording permission in “System Settings › Privacy & Security › Screen Recording”.\n',
    stderr: '',
  });
  return error;
}

function watcherWith(
  activeWindow: jest.Mock,
  platform: NodeJS.Platform = 'darwin'
): { watcher: ActiveWindowWatcher; loadModule: jest.Mock } {
  const loadModule = jest.fn().mockResolvedValue({ activeWindow });
  return { watcher: new ActiveWindowWatcher({ platform, loadModule }), loadModule };
}

describe('activeWinSpecifier', () => {
  it('uses the package name on Windows', () => {
    expect(activeWinSpecifier('win32', '/x/node_modules/active-win')).toBe('active-win');
  });

  it('points to lib/macos.js as a file URL on macOS', () => {
    const specifier = activeWinSpecifier('darwin', '/x/node_modules/active-win');
    expect(specifier.startsWith('file://')).toBe(true);
    expect(specifier.endsWith('/lib/macos.js')).toBe(true);
  });
});

describe('isScreenRecordingMissing', () => {
  it('is true for the helper failure about screen recording', () => {
    expect(isScreenRecordingMissing(screenRecordingError())).toBe(true);
  });

  it('is false for other errors and non-errors', () => {
    expect(isScreenRecordingMissing(new Error('boom'))).toBe(false);
    expect(isScreenRecordingMissing(undefined)).toBe(false);
    expect(isScreenRecordingMissing('text')).toBe(false);
  });
});

describe('ActiveWindowWatcher', () => {
  it('loads the macOS part on darwin', async () => {
    const { watcher, loadModule } = watcherWith(jest.fn().mockResolvedValue(undefined));
    await watcher.getHeartbeatData();
    expect(loadModule).toHaveBeenCalledWith(expect.stringMatching(/^file:\/\/.*\/lib\/macos\.js$/));
  });

  it('loads the package on win32', async () => {
    const { watcher, loadModule } = watcherWith(jest.fn().mockResolvedValue(undefined), 'win32');
    await watcher.getHeartbeatData();
    expect(loadModule).toHaveBeenCalledWith('active-win');
  });

  it.each(['win32', 'darwin'] as const)('passes accessibilityPermission false on %s', async (platform) => {
    const activeWindow = jest.fn().mockResolvedValue(undefined);
    const { watcher } = watcherWith(activeWindow, platform);
    await watcher.getHeartbeatData();
    expect(activeWindow).toHaveBeenCalledWith({ accessibilityPermission: false });
  });

  it('returns the window and status ok', async () => {
    const activeWindow = jest.fn().mockResolvedValue({
      owner: { name: 'Calculator', path: '/System/Applications/Calculator.app' },
      title: 'Rechner',
    });
    const { watcher } = watcherWith(activeWindow);
    expect(await watcher.getHeartbeatData()).toEqual({
      appWindow: { app: 'Calculator', title: 'Rechner', path: '/System/Applications/Calculator.app' },
    });
    expect(watcher.getLastStatus()).toBe('ok');
  });

  it('empty title gives null and status noWindow', async () => {
    const activeWindow = jest
      .fn()
      .mockResolvedValueOnce({ owner: { name: 'Calculator', path: '/c' }, title: '' })
      .mockResolvedValueOnce(undefined);
    const { watcher } = watcherWith(activeWindow);
    expect(await watcher.getHeartbeatData()).toEqual({ appWindow: null });
    expect(watcher.getLastStatus()).toBe('noWindow');
    expect(await watcher.getHeartbeatData()).toEqual({ appWindow: null });
    expect(watcher.getLastStatus()).toBe('noWindow');
  });

  it('missing screen recording gives status screenRecordingMissing', async () => {
    const { watcher } = watcherWith(jest.fn().mockRejectedValue(screenRecordingError()));
    expect(await watcher.getHeartbeatData()).toEqual({ appWindow: null });
    expect(watcher.getLastStatus()).toBe('screenRecordingMissing');
  });

  it('other errors give status error', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { watcher } = watcherWith(jest.fn().mockRejectedValue(new Error('boom')));
    expect(await watcher.getHeartbeatData()).toEqual({ appWindow: null });
    expect(watcher.getLastStatus()).toBe('error');
  });

  it('does not cache a failed import forever', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const activeWindow = jest.fn().mockResolvedValue({ owner: { name: 'A', path: '/a' }, title: 'T' });
    const loadModule = jest
      .fn()
      .mockRejectedValueOnce(new Error('load failed'))
      .mockResolvedValue({ activeWindow });
    const watcher = new ActiveWindowWatcher({ platform: 'darwin', loadModule });
    await watcher.getHeartbeatData();
    expect(watcher.getLastStatus()).toBe('error');
    await watcher.getHeartbeatData();
    expect(watcher.getLastStatus()).toBe('ok');
    expect(loadModule).toHaveBeenCalledTimes(2);
  });
});
