import fs from 'fs';
import os from 'os';
import path from 'path';
import { writeFileAtomicSync } from './writeFileAtomic';

// A power loss or crash while saving must never leave a half-written file: the old content stays
// until the new one is complete on disk, then the new file replaces it in one step.
describe('writeFileAtomicSync', () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mh-atomic-'));
    file = path.join(dir, 'data.json');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('writes the file and leaves no temporary file behind', () => {
    writeFileAtomicSync(file, 'new');

    expect(fs.readFileSync(file, 'utf8')).toBe('new');
    expect(fs.readdirSync(dir)).toEqual(['data.json']);
  });

  test('replaces an existing file', () => {
    fs.writeFileSync(file, 'old', 'utf8');

    writeFileAtomicSync(file, 'new');

    expect(fs.readFileSync(file, 'utf8')).toBe('new');
  });

  test('keeps the old file when writing the new content fails', () => {
    fs.writeFileSync(file, 'old', 'utf8');
    jest.spyOn(fs, 'writeSync').mockImplementation(() => { throw new Error('disk full'); });

    expect(() => writeFileAtomicSync(file, 'new')).toThrow('disk full');

    expect(fs.readFileSync(file, 'utf8')).toBe('old');
    expect(fs.readdirSync(dir)).toEqual(['data.json']);
  });

  test('flushes the new content to disk before it replaces the old file', () => {
    const order: string[] = [];
    const fsync = fs.fsyncSync;
    const rename = fs.renameSync;
    jest.spyOn(fs, 'fsyncSync').mockImplementation((fd) => { order.push('fsync'); fsync(fd); });
    jest.spyOn(fs, 'renameSync').mockImplementation((from, to) => { order.push('rename'); rename(from, to); });

    writeFileAtomicSync(file, 'new');

    expect(order).toEqual(['fsync', 'rename']);
  });

  // Windows: a virus scanner or the search indexer can hold the file open for a moment.
  test('retries replacing a file that is locked for a moment', () => {
    fs.writeFileSync(file, 'old', 'utf8');
    const rename = fs.renameSync;
    let calls = 0;
    jest.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
      calls += 1;
      if (calls === 1) throw Object.assign(new Error('locked'), { code: 'EPERM' });
      rename(from, to);
    });

    writeFileAtomicSync(file, 'new');

    expect(fs.readFileSync(file, 'utf8')).toBe('new');
  });

  test('keeps the old file when it stays locked', () => {
    fs.writeFileSync(file, 'old', 'utf8');
    jest.spyOn(fs, 'renameSync').mockImplementation(() => { throw Object.assign(new Error('locked'), { code: 'EPERM' }); });

    expect(() => writeFileAtomicSync(file, 'new')).toThrow('locked');

    expect(fs.readFileSync(file, 'utf8')).toBe('old');
    expect(fs.readdirSync(dir)).toEqual(['data.json']);
  });
});
