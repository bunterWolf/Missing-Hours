import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { hasRecordedDays } from './ActivityFileProbe';

describe('hasRecordedDays', () => {
  let dir: string;
  let file: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mh-probe-'));
    file = path.join(dir, 'activity-store.json');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (content: string) => fs.writeFileSync(file, content, 'utf8');
  const store = (days: object) => JSON.stringify({ version: 1, startTime: 1, lastCleanup: 0, aggregationInterval: 15, days });

  test('no file: no data', () => {
    expect(hasRecordedDays(file)).toBe(false);
  });

  test('an empty or blank file: no data', () => {
    write('');
    expect(hasRecordedDays(file)).toBe(false);
    write('  \n');
    expect(hasRecordedDays(file)).toBe(false);
  });

  test('a store saved on quit without any day: no data', () => {
    write(store({}));
    expect(hasRecordedDays(file)).toBe(false);
  });

  test('at least one recorded day: data', () => {
    write(store({ '2026-11-29': { heartbeats: [] } }));
    expect(hasRecordedDays(file)).toBe(true);
  });

  test('a non-empty file that cannot be parsed counts as data, so an existing user is never taken for new', () => {
    write('{"version":1,"days":{"2026-11-2');
    expect(hasRecordedDays(file)).toBe(true);
  });

  test('an unreadable file counts as data', () => {
    fs.mkdirSync(file); // reading a directory throws EISDIR
    expect(hasRecordedDays(file)).toBe(true);
  });
});
