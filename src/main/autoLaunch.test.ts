import { createAutoLauncher } from './autoLaunch';
import { BuildVariant } from './variant';

const win: BuildVariant = { isWindowsStore: false, isMacAppStore: false, usesOwnUpdater: true, usesLoginItems: false };
const winStore: BuildVariant = { isWindowsStore: true, isMacAppStore: false, usesOwnUpdater: false, usesLoginItems: false };
const mac: BuildVariant = { isWindowsStore: false, isMacAppStore: true, usesOwnUpdater: false, usesLoginItems: true };

function makeDeps(enabledByName: Record<string, boolean> = {}) {
  const instances: Array<{ name: string; enable: jest.Mock; disable: jest.Mock }> = [];
  const AutoLaunch = jest.fn().mockImplementation(({ name }: { name: string }) => {
    const instance = {
      name,
      isEnabled: jest.fn(async () => enabledByName[name] === true),
      enable: jest.fn(async () => undefined),
      disable: jest.fn(async () => undefined),
    };
    instances.push(instance);
    return instance;
  });
  const setLoginItemSettings = jest.fn();
  const getLoginItemSettings = jest.fn(() => ({ openAtLogin: false }));
  return { deps: { setLoginItemSettings, getLoginItemSettings, AutoLaunch: AutoLaunch as any, exePath: 'C:/app.exe' }, instances, AutoLaunch, setLoginItemSettings };
}

describe('createAutoLauncher', () => {
  it('macOS: sync sets the login item and never creates AutoLaunch', async () => {
    const { deps, AutoLaunch, setLoginItemSettings } = makeDeps();
    await createAutoLauncher(mac, deps).sync(true);
    expect(setLoginItemSettings).toHaveBeenCalledWith({ openAtLogin: true });
    expect(AutoLaunch).not.toHaveBeenCalled();
  });

  it('macOS: setEnabled(false) clears the login item', async () => {
    const { deps, setLoginItemSettings } = makeDeps();
    await createAutoLauncher(mac, deps).setEnabled(false);
    expect(setLoginItemSettings).toHaveBeenCalledWith({ openAtLogin: false });
  });

  it('Windows: sync(true) enables a disabled entry', async () => {
    const { deps, instances } = makeDeps();
    await createAutoLauncher(win, deps).sync(true);
    const entry = instances.find((i) => i.name === 'Missing Hours')!;
    expect(entry.enable).toHaveBeenCalledTimes(1);
  });

  it('Windows: sync(true) leaves an enabled entry alone', async () => {
    const { deps, instances } = makeDeps({ 'Missing Hours': true });
    await createAutoLauncher(win, deps).sync(true);
    const entry = instances.find((i) => i.name === 'Missing Hours')!;
    expect(entry.enable).not.toHaveBeenCalled();
  });

  it('Windows: sync(false) disables an enabled entry', async () => {
    const { deps, instances } = makeDeps({ 'Missing Hours': true });
    await createAutoLauncher(win, deps).sync(false);
    expect(instances.find((i) => i.name === 'Missing Hours')!.disable).toHaveBeenCalledTimes(1);
  });

  it('Windows: sync removes the old Chronflow entry', async () => {
    const { deps, instances } = makeDeps({ Chronflow: true });
    await createAutoLauncher(win, deps).sync(false);
    expect(instances.find((i) => i.name === 'Chronflow')!.disable).toHaveBeenCalledTimes(1);
  });

  it('Windows: setEnabled switches the entry', async () => {
    const { deps, instances } = makeDeps();
    const launcher = createAutoLauncher(win, deps);
    await launcher.setEnabled(true);
    await launcher.setEnabled(false);
    const entry = instances.find((i) => i.name === 'Missing Hours')!;
    expect(entry.enable).toHaveBeenCalledTimes(1);
    expect(entry.disable).toHaveBeenCalledTimes(1);
  });

  it('Microsoft Store: does nothing', async () => {
    const { deps, AutoLaunch, setLoginItemSettings } = makeDeps();
    const launcher = createAutoLauncher(winStore, deps);
    await launcher.sync(true);
    await launcher.setEnabled(true);
    expect(AutoLaunch).not.toHaveBeenCalled();
    expect(setLoginItemSettings).not.toHaveBeenCalled();
  });
});
