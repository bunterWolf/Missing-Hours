import { parseStartupTaskEnabled } from './startupTask';

const listing = (state: string) => [
  '',
  'HKEY_CURRENT_USER\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\SystemAppData\\Other.App_abc\\OtherTask',
  '    State    REG_DWORD    0x2',
  '',
  'HKEY_CURRENT_USER\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\SystemAppData\\MissingHours_8wekyb3d8bbwe\\MissingHoursStartup',
  `    State    REG_DWORD    ${state}`,
  '',
  'End of search: 2 match(es) found.',
].join('\r\n');

describe('parseStartupTaskEnabled', () => {
  test('enabled and enabled by policy count as on', () => {
    expect(parseStartupTaskEnabled(listing('0x2'))).toBe(true);
    expect(parseStartupTaskEnabled(listing('0x4'))).toBe(true);
  });

  test('disabled, disabled by the user and by policy count as off', () => {
    expect(parseStartupTaskEnabled(listing('0x0'))).toBe(false);
    expect(parseStartupTaskEnabled(listing('0x1'))).toBe(false);
    expect(parseStartupTaskEnabled(listing('0x3'))).toBe(false);
  });

  test('reads only the key of our task', () => {
    const otherOnly = listing('0x1').replace('MissingHoursStartup', 'SomethingElse');
    expect(parseStartupTaskEnabled(otherOnly)).toBe(null);
  });

  test('no listing: unknown', () => {
    expect(parseStartupTaskEnabled('')).toBe(null);
    expect(parseStartupTaskEnabled('ERROR: The system was unable to find the specified registry key or value.')).toBe(null);
  });
});
