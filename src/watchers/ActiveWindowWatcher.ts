import path from 'path';
import { pathToFileURL } from 'url';
import { HeartbeatData } from '../store/ActivityStore';

/** Result of the last window query, so callers can tell "no window" from "no permission". */
export type ActiveWindowQueryStatus = 'ok' | 'noWindow' | 'screenRecordingMissing' | 'error';

interface ActiveWinModule {
  activeWindow: (options?: object) => Promise<unknown>;
}

export interface ActiveWindowWatcherOptions {
  platform?: NodeJS.Platform;
  loadModule?: (specifier: string) => Promise<ActiveWinModule>;
}

interface ActiveWinResult {
  owner?: { name: string; path?: string };
  title?: string;
}

// active-win v9+ is ESM-only. This file is compiled to CommonJS, so we cannot
// statically `import` it (a compiled `require()` cannot load an ESM-only
// package). The `new Function` wrapper produces a genuine dynamic `import()`
// that TypeScript will not down-level to `require()`.
const dynamicImport = new Function('s', 'return import(s)') as (
  specifier: string
) => Promise<ActiveWinModule>;

// dist/watchers/ (dev) or app.asar/dist/watchers/ (packaged) -> node_modules/active-win
const ACTIVE_WIN_DIR = path.join(__dirname, '..', '..', 'node_modules', 'active-win');

/**
 * What to import. On the Mac the package entry cannot load: it always imports its Windows part,
 * whose native addon is empty there ("Module did not self-register"). So the macOS part is
 * loaded directly (docs/MAC-APP-STORE.md, "Befund: active-win lädt auf dem Mac nicht").
 */
export function activeWinSpecifier(platform: NodeJS.Platform, packageDir: string): string {
  if (platform !== 'darwin') return 'active-win';
  return pathToFileURL(path.join(packageDir, 'lib', 'macos.js')).href;
}

/**
 * Without the screen recording permission the macOS helper prints a message to stdout and exits
 * with code 1, so node's execFile rejects with an error whose `stdout` holds that message.
 */
export function isScreenRecordingMissing(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { stdout, stderr, message } = error as Record<string, unknown>;
  return [stdout, stderr, message].some(
    (part) => typeof part === 'string' && /screen recording permission/i.test(part)
  );
}

interface AppWindowState {
  app: string;
  title: string;
  path?: string;
}

/**
 * Watcher module that tracks the currently active application window.
 */
export default class ActiveWindowWatcher {
  private lastActiveWindow: AppWindowState | null = null;
  private lastStatus: ActiveWindowQueryStatus = 'noWindow';
  private activeWinModule: Promise<ActiveWinModule> | null = null;
  private readonly platform: NodeJS.Platform;
  private readonly loadModule: (specifier: string) => Promise<ActiveWinModule>;

  constructor(options: ActiveWindowWatcherOptions = {}) {
    this.platform = options.platform ?? process.platform;
    this.loadModule = options.loadModule ?? dynamicImport;
  }

  /**
   * Initialize the watcher (async for consistency with interface).
   * @returns {Promise<void>}
   */
  async init(): Promise<void> {
    // Nothing specific needed for this watcher
    console.log('ActiveWindowWatcher initialized.');
    return Promise.resolve();
  }

  /** Status of the most recent getHeartbeatData() query. */
  getLastStatus(): ActiveWindowQueryStatus {
    return this.lastStatus;
  }

  // Cached like a normal module import, but a failed import is dropped so the next call retries.
  private loadActiveWin(): Promise<ActiveWinModule> {
    if (!this.activeWinModule) {
      const pending = this.loadModule(activeWinSpecifier(this.platform, ACTIVE_WIN_DIR));
      pending.catch(() => {
        if (this.activeWinModule === pending) this.activeWinModule = null;
      });
      this.activeWinModule = pending;
    }
    return this.activeWinModule;
  }

  /**
   * Get the current active window information.
   * Caches the result in `lastActiveWindow`.
   * @returns {Promise<AppWindowState | null>} Active window information or null.
   */
  private async getActiveWindow(): Promise<AppWindowState | null> {
    try {
      const { activeWindow } = await this.loadActiveWin();
      // accessibilityPermission false: no Accessibility prompt (only needed for browser URLs, which
      // we do not use). The title still arrives when screen recording is allowed on the Mac.
      const windowInfo = (await activeWindow({ accessibilityPermission: false })) as
        | ActiveWinResult
        | undefined;

      // Check if activeWin returned a result
      if (!windowInfo || !windowInfo.owner || !windowInfo.title) {
        // If we return the last known good state, it might be misleading.
        this.lastActiveWindow = null;
        this.lastStatus = 'noWindow';
        return null;
      }

      // Store the relevant info
      this.lastActiveWindow = {
        app: windowInfo.owner.name,
        title: windowInfo.title,
        path: windowInfo.owner.path, // executable path → used to resolve the real OS icon
      };
      this.lastStatus = 'ok';

      return this.lastActiveWindow;
    } catch (error) {
      if (isScreenRecordingMissing(error)) {
        this.lastStatus = 'screenRecordingMissing';
      } else {
        console.error('Error getting active window:', error);
        this.lastStatus = 'error';
      }
      // Returning null avoids stale data propagation.
      this.lastActiveWindow = null;
      return null;
    }
  }

  /**
   * Get data for the heartbeat, specifically the active application window.
   * Conforms to the Watcher interface.
   * @returns {Promise<Partial<HeartbeatData>>} Object containing appWindow data or empty object.
   */
  async getHeartbeatData(): Promise<Partial<HeartbeatData>> {
    const activeWindow = await this.getActiveWindow();
    // Return the data in the structure expected by HeartbeatData
    // If activeWindow is null, this correctly returns { appWindow: null }
    return { appWindow: activeWindow };
  }

  /**
   * Clean up resources used by the watcher.
   */
  cleanup(): void {
    console.log('Cleaning up ActiveWindowWatcher...');
    // Reset the cached window state
    this.lastActiveWindow = null;
  }
}
