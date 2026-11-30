import { ScreenPermissionMonitor, SCREEN_PERMISSION_LOSS_THRESHOLD } from './ScreenPermissionMonitor';

describe('ScreenPermissionMonitor', () => {
  let onChange: jest.Mock;
  let monitor: ScreenPermissionMonitor;

  beforeEach(() => {
    onChange = jest.fn();
    monitor = new ScreenPermissionMonitor(onChange);
  });

  test('uses a threshold of three heartbeats', () => {
    expect(SCREEN_PERMISSION_LOSS_THRESHOLD).toBe(3);
  });

  test('keeps heartbeats after two missing-permission results', () => {
    expect(monitor.report('screenRecordingMissing')).toBe('keep');
    expect(monitor.report('screenRecordingMissing')).toBe('keep');
    expect(onChange).not.toHaveBeenCalled();
    expect(monitor.isBlocked()).toBe(false);
  });

  test('blocks on the third', () => {
    monitor.report('screenRecordingMissing');
    monitor.report('screenRecordingMissing');
    expect(monitor.report('screenRecordingMissing')).toBe('discard');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(monitor.isBlocked()).toBe(true);
  });

  test('stays blocked on errors and further missing results', () => {
    for (let i = 0; i < 3; i++) monitor.report('screenRecordingMissing');
    expect(monitor.report('error')).toBe('discard');
    expect(monitor.report('screenRecordingMissing')).toBe('discard');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(monitor.isBlocked()).toBe(true);
  });

  test.each(['ok', 'noWindow'] as const)('unblocks on %s', (status) => {
    for (let i = 0; i < 3; i++) monitor.report('screenRecordingMissing');
    expect(monitor.report(status)).toBe('keep');
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(monitor.isBlocked()).toBe(false);
  });

  test('counts again from zero after unblocking', () => {
    for (let i = 0; i < 3; i++) monitor.report('screenRecordingMissing');
    monitor.report('ok');
    expect(monitor.report('screenRecordingMissing')).toBe('keep');
    expect(monitor.report('screenRecordingMissing')).toBe('keep');
    expect(monitor.isBlocked()).toBe(false);
  });

  test('counter resets on ok', () => {
    for (const s of ['screenRecordingMissing', 'screenRecordingMissing', 'ok', 'screenRecordingMissing', 'screenRecordingMissing'] as const) {
      expect(monitor.report(s)).toBe('keep');
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(monitor.isBlocked()).toBe(false);
  });

  test('an error while not blocked keeps the heartbeat and resets the counter', () => {
    monitor.report('screenRecordingMissing');
    monitor.report('screenRecordingMissing');
    expect(monitor.report('error')).toBe('keep');
    expect(monitor.report('screenRecordingMissing')).toBe('keep');
    expect(monitor.report('screenRecordingMissing')).toBe('keep');
    expect(onChange).not.toHaveBeenCalled();
  });
});
