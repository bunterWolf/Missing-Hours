import { execFile } from 'child_process';

// Microsoft Store package: is the package's startup task (resources/appx-extensions.xml) switched on?
// The user switches it in Windows Settings > Apps > Startup or in Task Manager; the settings show
// a matching sentence. Windows keeps the state per user in the registry, under the package family
// name, in a key named after the TaskId; reading it needs no package identity and no WinRT.

export const STARTUP_TASK_ID = 'MissingHoursStartup';
const SYSTEM_APP_DATA_KEY =
  'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\SystemAppData';

// Windows.ApplicationModel.StartupTaskState: 0 Disabled, 1 DisabledByUser, 2 Enabled,
// 3 DisabledByPolicy, 4 EnabledByPolicy.
const ENABLED_STATES = [2, 4];

/**
 * Reads the startup task's state from the output of `reg query <SystemAppData> /s /v State`.
 * Returns null when the task's State value is not listed: Windows writes it only after the task
 * was registered or switched, and the manifest turns the task on (Enabled="true").
 */
export function parseStartupTaskEnabled(regOutput: string, taskId: string = STARTUP_TASK_ID): boolean | null {
  let inTaskKey = false;
  for (const line of regOutput.split(/\r?\n/)) {
    if (/^HKEY_/i.test(line)) {
      inTaskKey = line.trim().toLowerCase().endsWith(`\\${taskId.toLowerCase()}`);
      continue;
    }
    const match = inTaskKey && line.match(/^\s+State\s+REG_DWORD\s+0x([0-9a-f]+)\s*$/i);
    if (match) return ENABLED_STATES.includes(parseInt(match[1], 16));
  }
  return null;
}

/** Whether Windows starts the Store package at sign-in; true when the state cannot be read (manifest default). */
export function readStartupTaskEnabled(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('reg', ['query', SYSTEM_APP_DATA_KEY, '/s', '/v', 'State'], { windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => {
      if (error && !stdout) {
        console.warn('[StartupTask] Could not read the startup task state:', error.message);
        resolve(true);
        return;
      }
      resolve(parseStartupTaskEnabled(String(stdout)) ?? true);
    });
  });
}
