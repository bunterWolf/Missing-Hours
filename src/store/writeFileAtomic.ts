import * as fs from 'fs';

/** Windows: a virus scanner or the search indexer can hold a file open for a moment. */
const LOCKED_CODES = ['EPERM', 'EACCES', 'EBUSY'];
const RENAME_ATTEMPTS = 3;
const RENAME_RETRY_MS = 50;

const sleepSync = (ms: number): void => {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

/**
 * Writes a file so that a crash or power loss never leaves it half-written: the content goes to
 * `<file>.tmp` next to it, is flushed to disk, and only then replaces the file in one step (rename).
 * Until then the previous file stays untouched. Throws when it fails; the previous file is kept then
 * and the temporary file removed.
 */
export function writeFileAtomicSync(filePath: string, data: string): void {
    const tempPath = `${filePath}.tmp`;
    let fd: number | null = null;
    try {
        fd = fs.openSync(tempPath, 'w');
        fs.writeSync(fd, data, null, 'utf8');
        // Without the flush, the rename can reach the disk before the content does
        fs.fsyncSync(fd);
        fs.closeSync(fd);
        fd = null;
        renameWithRetry(tempPath, filePath);
    } catch (error) {
        if (fd !== null) {
            try { fs.closeSync(fd); } catch (e) { /* already failed */ }
        }
        try { fs.unlinkSync(tempPath); } catch (e) { /* not created */ }
        throw error;
    }
}

function renameWithRetry(from: string, to: string): void {
    for (let attempt = 1; ; attempt++) {
        try {
            fs.renameSync(from, to);
            return;
        } catch (error: any) {
            if (attempt >= RENAME_ATTEMPTS || !LOCKED_CODES.includes(error?.code)) throw error;
            sleepSync(RENAME_RETRY_MS);
        }
    }
}
