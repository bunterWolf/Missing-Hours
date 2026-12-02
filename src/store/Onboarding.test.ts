import {
  migrateExistingUser,
  resolveStart,
  introAction,
  autostartStep,
  mayRecord,
  OnboardingFlags,
  ScreenAccess,
} from './Onboarding';

const none: OnboardingFlags = { introDone: false, completed: false };

describe('migrateExistingUser', () => {
  const base = { platform: 'win32' as NodeJS.Platform, hadSettingsFile: false, hadActivityData: false, hasOnboardingFields: false, flags: none };

  test('treats activity data without settings file as existing user', () => {
    expect(migrateExistingUser({ ...base, hadActivityData: true })).toEqual({ introDone: true, completed: true });
  });

  test('treats a settings file without the onboarding fields as existing user', () => {
    expect(migrateExistingUser({ ...base, hadSettingsFile: true })).toEqual({ introDone: true, completed: true });
  });

  test('leaves a new user unchanged', () => {
    expect(migrateExistingUser(base)).toEqual({ introDone: false, completed: false });
  });

  test('does not migrate again once the fields exist', () => {
    const flags = { introDone: false, completed: false };
    expect(migrateExistingUser({ ...base, hadSettingsFile: true, hadActivityData: true, hasOnboardingFields: true, flags })).toEqual(flags);
  });

  test('on the Mac an existing user only gets introDone', () => {
    expect(migrateExistingUser({ ...base, platform: 'darwin', hadSettingsFile: true, hadActivityData: true })).toEqual({ introDone: true, completed: false });
  });
});

describe('resolveStart', () => {
  const start = (platform: NodeJS.Platform, flags: OnboardingFlags, screenAccess: ScreenAccess = 'unknown') =>
    resolveStart({ platform, flags, screenAccess });

  test('Windows: onboarding until completed', () => {
    expect(start('win32', { introDone: false, completed: false }).screen).toBe('o1');
    expect(start('win32', { introDone: true, completed: false }).screen).toBe('o1');
    expect(start('win32', { introDone: true, completed: true }).screen).toBe(null);
  });

  test('Mac: intro not done always starts with o1', () => {
    expect(start('darwin', none, 'denied').screen).toBe('o1');
    expect(start('darwin', none, 'granted').screen).toBe('o1');
  });

  test('Mac: intro done, never completed', () => {
    const flags = { introDone: true, completed: false };
    expect(start('darwin', flags, 'not-determined').screen).toBe('m1');
    const granted = start('darwin', flags, 'granted');
    expect(granted.screen).toBe(null);
    expect(granted.flags.completed).toBe(true);
  });

  test('Mac: completed, permission revoked shows m1b', () => {
    const flags = { introDone: true, completed: true };
    expect(start('darwin', flags, 'denied').screen).toBe('m1b');
    expect(start('darwin', flags, 'granted').screen).toBe(null);
  });

  test('does not change the given flags object', () => {
    const flags = { introDone: true, completed: false };
    start('darwin', flags, 'granted');
    expect(flags).toEqual({ introDone: true, completed: false });
  });
});

describe('introAction', () => {
  test('Windows always starts tracking', () => {
    expect(introAction('win32', 'denied')).toBe('startTracking');
  });
  test('Mac with permission starts tracking', () => {
    expect(introAction('darwin', 'granted')).toBe('startTracking');
  });
  test('Mac without permission continues to the permission', () => {
    expect(introAction('darwin', 'denied')).toBe('continueToPermission');
    expect(introAction('darwin', 'not-determined')).toBe('continueToPermission');
  });
});

describe('autostartStep', () => {
  test('the Microsoft Store package only shows a hint', () => {
    expect(autostartStep(true)).toBe('store');
  });
  test('every other build asks', () => {
    expect(autostartStep(false)).toBe('choice');
  });
});

describe('mayRecord', () => {
  const done = { introDone: true, completed: true };
  test('never in mock mode', () => {
    expect(mayRecord({ platform: 'win32', flags: done, screenAccess: 'granted', useMockData: true })).toBe(false);
  });
  test('Windows follows completed', () => {
    expect(mayRecord({ platform: 'win32', flags: done, screenAccess: 'denied', useMockData: false })).toBe(true);
    expect(mayRecord({ platform: 'win32', flags: none, screenAccess: 'granted', useMockData: false })).toBe(false);
  });
  test('Mac needs completed and permission', () => {
    expect(mayRecord({ platform: 'darwin', flags: done, screenAccess: 'granted', useMockData: false })).toBe(true);
    expect(mayRecord({ platform: 'darwin', flags: done, screenAccess: 'denied', useMockData: false })).toBe(false);
    expect(mayRecord({ platform: 'darwin', flags: none, screenAccess: 'granted', useMockData: false })).toBe(false);
  });
});
