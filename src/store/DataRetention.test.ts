import { DEFAULT_DATA_RETENTION, datesToDelete, isValidRetentionDays, oldestKeptDateKey } from './DataRetention';

const at = (iso: string) => new Date(iso).getTime(); // local time, without Z

describe('oldestKeptDateKey', () => {
  test('keeps the given number of days, today included', () => {
    expect(oldestKeptDateKey(at('2026-12-07T20:00:00'), 7)).toBe('2026-12-01');
    expect(oldestKeptDateKey(at('2026-12-07T00:00:01'), 1)).toBe('2026-12-07');
    expect(oldestKeptDateKey(at('2026-12-07T23:59:59'), 30)).toBe('2026-11-08');
  });

  test('counts calendar days across a year change', () => {
    expect(oldestKeptDateKey(at('2027-01-03T10:00:00'), 5)).toBe('2026-12-30');
  });

  test('counts calendar days across a daylight saving change', () => {
    // Europe: clocks go back on 2026-10-25; a day of 25 hours must not shift the result.
    expect(oldestKeptDateKey(at('2026-10-26T00:30:00'), 2)).toBe('2026-10-25');
    expect(oldestKeptDateKey(at('2026-03-30T00:30:00'), 2)).toBe('2026-03-29');
  });
});

describe('datesToDelete', () => {
  const days = ['2026-11-07', '2026-11-08', '2026-11-30', '2026-12-01', '2026-12-07'];
  const now = at('2026-12-07T09:00:00');

  test('deletes the days before the kept range, oldest first', () => {
    // The design example: from 30 to 7 days on 7 December deletes 8 to 30 November.
    expect(datesToDelete([...days].reverse(), { enabled: true, days: 7 }, now)).toEqual(['2026-11-07', '2026-11-08', '2026-11-30']);
    expect(datesToDelete(days, { enabled: true, days: 30 }, now)).toEqual(['2026-11-07']);
  });

  test('deletes nothing when turned off', () => {
    expect(datesToDelete(days, { enabled: false, days: 1 }, now)).toEqual([]);
  });

  test('deletes nothing for an invalid number of days', () => {
    for (const invalid of [0, -3, 1.5, NaN, 1000]) {
      expect(datesToDelete(days, { enabled: true, days: invalid }, now)).toEqual([]);
    }
  });

  test('keeps today with 1 day and ignores keys that are no dates', () => {
    expect(datesToDelete(['2026-12-07', 'garbage', '2026-12-06'], { enabled: true, days: 1 }, now)).toEqual(['2026-12-06']);
  });

  test('the default keeps 30 days, as the app always did', () => {
    expect(DEFAULT_DATA_RETENTION).toEqual({ enabled: true, days: 30 });
    // Same result as the former rule (local midnight older than now - 30 * 24 h) at 00:30.
    expect(datesToDelete(['2026-02-03', '2026-02-04'], DEFAULT_DATA_RETENTION, at('2026-03-05T00:30:00'))).toEqual(['2026-02-03']);
  });
});

describe('isValidRetentionDays', () => {
  test('accepts whole days from 1 to 999', () => {
    expect([1, 30, 999].every(isValidRetentionDays)).toBe(true);
    expect([0, 1000, 2.5, '30', null, undefined].some(isValidRetentionDays)).toBe(false);
  });
});
