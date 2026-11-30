import type { ActiveWindowQueryStatus } from '../watchers/ActiveWindowWatcher';

/** Consecutive "screen recording missing" results (about 90 s) before the permission counts as gone. */
export const SCREEN_PERMISSION_LOSS_THRESHOLD = 3;

/**
 * Decides whether a heartbeat is kept or discarded when macOS takes the screen recording
 * permission away while the app runs (spec 5.5). A short glitch (locked screen, login window)
 * must not cost hours, so only the third missing result in a row blocks recording.
 * It only decides and reports changes; pausing or showing windows is up to the caller.
 */
export class ScreenPermissionMonitor {
  private missingInARow = 0;
  private blocked = false;

  constructor(private readonly onChange: (blocked: boolean) => void) {}

  report(status: ActiveWindowQueryStatus): 'keep' | 'discard' {
    if (status === 'screenRecordingMissing') {
      this.missingInARow++;
      if (this.blocked) return 'discard';
      if (this.missingInARow >= SCREEN_PERMISSION_LOSS_THRESHOLD) {
        this.blocked = true;
        this.onChange(true);
        return 'discard';
      }
      return 'keep';
    }

    if (status === 'error' && this.blocked) return 'discard';

    this.missingInARow = 0;
    if (this.blocked) {
      this.blocked = false;
      this.onChange(false);
    }
    return 'keep';
  }

  isBlocked(): boolean {
    return this.blocked;
  }
}
