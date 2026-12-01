import { toLocalDateKey } from './dateKey';

// Automatic deletion of older tracking data ("Ältere Tracking-Daten automatisch löschen").
// The setting keeps the last `days` calendar days, today included; older days are deleted.
// Turned off, nothing is ever deleted.

export interface DataRetention {
  enabled: boolean;
  days: number;
}

export const MIN_RETENTION_DAYS = 1;
export const MAX_RETENTION_DAYS = 999; // three digits fit the day field in the settings
// The app always deleted days after 30 days; that stays the default.
export const DEFAULT_DATA_RETENTION: DataRetention = { enabled: true, days: 30 };

/** A whole number of days within the allowed range. */
export function isValidRetentionDays(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_RETENTION_DAYS && value <= MAX_RETENTION_DAYS;
}

/** The oldest local day (YYYY-MM-DD) that the setting keeps: today minus (days - 1) calendar days. */
export function oldestKeptDateKey(now: number, days: number): string {
  const today = new Date(now);
  // Calendar arithmetic on local dates, so a daylight saving change never shifts the day.
  return toLocalDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1)).getTime());
}

/** The stored days (YYYY-MM-DD) the setting deletes now, oldest first. */
export function datesToDelete(availableDates: string[], retention: DataRetention, now: number): string[] {
  if (!retention.enabled || !isValidRetentionDays(retention.days)) return [];
  const oldestKept = oldestKeptDateKey(now, retention.days);
  // Date keys are zero-padded YYYY-MM-DD, so string order is date order.
  return availableDates.filter((dateKey) => /^\d{4}-\d{2}-\d{2}$/.test(dateKey) && dateKey < oldestKept).sort();
}
