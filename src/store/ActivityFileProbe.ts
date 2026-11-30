import * as fs from 'fs';

/**
 * Did the activity file hold recorded days before this start? Read before an ActivityStore exists
 * (onboarding: existing user or new). Only a missing, blank or day-less file means "no data"; a file
 * that cannot be read or parsed counts as data, so a read error never turns an existing user into a new one.
 */
export function hasRecordedDays(filePath: string): boolean {
  let content: string;
  try {
    content = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== 'ENOENT';
  }
  if (content.trim() === '') return false;
  try {
    const days = JSON.parse(content)?.days;
    if (days && typeof days === 'object') return Object.keys(days).length > 0;
  } catch {
    // unparsable, but not empty
  }
  return true;
}
