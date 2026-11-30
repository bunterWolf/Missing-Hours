import { advancesOnPoll } from './permissionPoll';

describe('advancesOnPoll', () => {
  test('goes on when the status turned to granted after M2 opened', () => {
    expect(advancesOnPoll('denied', 'granted')).toBe(true);
    expect(advancesOnPoll('not-determined', 'granted')).toBe(true);
  });

  test('M1b: the app started with granted, a running app may keep that value, so it does not go on by itself', () => {
    expect(advancesOnPoll('granted', 'granted')).toBe(false);
  });

  test('does not go on while the permission is missing', () => {
    expect(advancesOnPoll('denied', 'denied')).toBe(false);
    expect(advancesOnPoll('not-determined', 'denied')).toBe(false);
  });

  test('does not go on when the first status could not be read', () => {
    expect(advancesOnPoll(null, 'granted')).toBe(false);
  });
});
