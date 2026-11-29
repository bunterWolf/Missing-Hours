import HeartbeatManager from './HeartbeatManager';
import { ScreenPermissionMonitor } from './ScreenPermissionMonitor';
import ActiveWindowWatcher, { ActiveWindowQueryStatus } from '../watchers/ActiveWindowWatcher';

// Factories (not automock): automocking would load the real modules, and with them electron.
jest.mock('../watchers/ActiveWindowWatcher', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    init: jest.fn().mockResolvedValue(undefined),
    getHeartbeatData: jest.fn().mockResolvedValue({ appWindow: { app: 'A', title: 'T' } }),
    getLastStatus: jest.fn().mockReturnValue('ok'),
    cleanup: jest.fn(),
  })),
}));
jest.mock('../watchers/InactivityWatcher', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    init: jest.fn().mockResolvedValue(undefined),
    getHeartbeatData: jest.fn().mockResolvedValue({ inactivity: 'active' }),
    cleanup: jest.fn(),
  })),
}));

function makeManager(monitor?: ScreenPermissionMonitor) {
  const activityStore = { addHeartbeat: jest.fn(), pauseTracking: jest.fn() };
  const manager = new HeartbeatManager({
    activityStore: activityStore as any,
    mainWindow: {} as any,
    screenPermissionMonitor: monitor,
  });
  const watcher = (ActiveWindowWatcher as unknown as jest.Mock).mock.results.slice(-1)[0].value as jest.Mocked<ActiveWindowWatcher>;
  return { manager, activityStore, watcher };
}

function setStatus(watcher: jest.Mocked<ActiveWindowWatcher>, status: ActiveWindowQueryStatus) {
  watcher.getLastStatus.mockReturnValue(status);
}

describe('HeartbeatManager screen permission handling', () => {
  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    (ActiveWindowWatcher as unknown as jest.Mock).mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks(); // spies only; the factory mocks are re-created per construction
  });

  async function started(monitor?: ScreenPermissionMonitor) {
    const ctx = makeManager(monitor);
    await ctx.manager.init();
    ctx.manager.start();
    return ctx;
  }

  const beat = (manager: HeartbeatManager) => (manager as any).generateHeartbeat();

  test('stores heartbeats without a monitor', async () => {
    const { manager, activityStore } = await started();
    await beat(manager);
    expect(activityStore.addHeartbeat).toHaveBeenCalledTimes(1);
    manager.cleanup();
  });

  test('discards heartbeats while blocked', async () => {
    const onChange = jest.fn();
    const monitor = new ScreenPermissionMonitor(onChange);
    const { manager, activityStore, watcher } = await started(monitor);
    setStatus(watcher, 'screenRecordingMissing');
    await beat(manager);
    await beat(manager);
    await beat(manager);
    await beat(manager);
    expect(activityStore.addHeartbeat).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledWith(true);
    manager.cleanup();
  });

  test('stores heartbeats again once the permission is back', async () => {
    const monitor = new ScreenPermissionMonitor(jest.fn());
    const { manager, activityStore, watcher } = await started(monitor);
    setStatus(watcher, 'screenRecordingMissing');
    for (let i = 0; i < 3; i++) await beat(manager);
    expect(activityStore.addHeartbeat).toHaveBeenCalledTimes(2);
    setStatus(watcher, 'ok');
    await beat(manager);
    expect(activityStore.addHeartbeat).toHaveBeenCalledTimes(3);
    manager.cleanup();
  });

  test('does not touch the manual pause', async () => {
    const monitor = new ScreenPermissionMonitor(jest.fn());
    const report = jest.spyOn(monitor, 'report');
    const { manager, activityStore, watcher } = await started(monitor);
    setStatus(watcher, 'screenRecordingMissing');
    manager.stop();
    await beat(manager);
    expect(activityStore.addHeartbeat).not.toHaveBeenCalled();
    expect(report).not.toHaveBeenCalled();
    manager.start();
    for (let i = 0; i < 3; i++) await beat(manager);
    expect(monitor.isBlocked()).toBe(true);
    expect(activityStore.pauseTracking).not.toHaveBeenCalled();
    manager.cleanup();
  });
});
