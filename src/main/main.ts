// Remove ts-node/register as this file will be compiled
// require('ts-node/register');

import { app, BrowserWindow, ipcMain, IpcMainInvokeEvent, nativeImage, nativeTheme, powerMonitor, screen, shell } from 'electron';
import * as path from 'path';
import * as url from 'url';
import * as remoteMain from '@electron/remote/main'; // Use import for @electron/remote/main
import { autoUpdater, UpdateInfo, ProgressInfo } from 'electron-updater';
import * as fs from 'fs';
import AutoLaunch from 'auto-launch'; // Auto-Launch-Import

// Read app version from package.json
import { version as appVersion } from '../../package.json';

// Use default imports for our TypeScript modules
import ActivityStore from '../store/ActivityStore';
import HeartbeatManager from '../store/HeartbeatManager';
import { SettingsManager, ThemeMode, THEME_MODES } from '../store/SettingsManager';
import { deriveIconColor, ExeIcon, readExeIcon } from './appIcon';
import { buildVariant } from './variant';
import { hasRecordedDays } from '../store/ActivityFileProbe';
import { AutoLauncher, createAutoLauncher } from './autoLaunch';
import { readStartupTaskEnabled } from './startupTask';
import { LEGACY_USER_DATA_DIR_NAME, migrateLegacyUserData } from '../store/UserDataMigration';
import { mayRecord, OnboardingScreen } from '../store/Onboarding';
import { ScreenPermissionMonitor } from '../store/ScreenPermissionMonitor';
import { applyOnboardingAtStartup, OnboardingController, parseOnboardingPreview, registerOnboardingIpc } from './onboardingIpc';
import { getScreenAccess, openScreenRecordingSettings, relaunchApp, requestScreenAccess } from './screenPermission';
import { setOnboardingWindowMode, windowSizeOptions } from './windowMode';
import ActiveWindowWatcher from '../watchers/ActiveWindowWatcher';
import { createSmokeTestUserDataDir, formatSmokeTestReport, isSmokeTest, runSmokeTest } from './smokeTest';

// Self-test of a packaged build (CI only, see smokeTest.ts). First of all a temp userData folder, so nothing
// below (legacy migration, instance lock, settings, data) ever reads or writes the real data folder.
const smokeTest = isSmokeTest(process.argv);
if (smokeTest) app.setPath('userData', createSmokeTestUserDataDir());

// Build variant: Microsoft Store (MSIX) and Mac App Store builds get updates from their Store; autostart is
// the MSIX startup task (see resources/appx-extensions.xml) or, on macOS, the login items.
const variant = buildVariant(process);
let autoLauncher: AutoLauncher | null = null;
const newAutoLauncher = (): AutoLauncher =>
  createAutoLauncher(variant, {
    setLoginItemSettings: (settings) => app.setLoginItemSettings(settings),
    AutoLaunch,
    exePath: app.getPath('exe'),
  });

// Initialize @electron/remote
remoteMain.initialize();

// Keep a global reference of the window object and other instances
// Add type annotations (BrowserWindow | null, etc.)
let mainWindow: BrowserWindow | null = null;
let activityStore: ActivityStore | null = null;
let heartbeatManager: HeartbeatManager | null = null;
let onboarding: OnboardingController | null = null;

// ---- App icon resolution (real OS icons for timeline events) ----
// color is null if the icon has no brand color; the renderer then uses the default event color.
interface AppIconResult { dataUrl: string; color: string | null; }
const appIconCache = new Map<string, AppIconResult | null>();
const APP_ICON_SIZE = 32; // the size app.getFileIcon loads for 'normal'

async function readExeIconFromFile(exePath: string, targetSize: number): Promise<ExeIcon> {
  const file = await fs.promises.open(exePath, 'r');
  try {
    return await readExeIcon(async (offset, length) => {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await file.read(buffer, 0, length, offset);
      return buffer.subarray(0, bytesRead);
    }, targetSize);
  } finally {
    await file.close();
  }
}

// Loads an app's real icon, or null if it has none (no generic system icon in that case).
async function loadAppIcon(exePath: string): Promise<Electron.NativeImage | null> {
  if (process.platform !== 'win32') return app.getFileIcon(exePath, { size: 'normal' });
  // app.getFileIcon scales its size by the display factor, so the same frame must be checked here.
  const targetSize = Math.round(APP_ICON_SIZE * screen.getPrimaryDisplay().scaleFactor);
  const icon = await readExeIconFromFile(exePath, targetSize);
  if (icon.kind === 'none') return null;
  if (icon.kind === 'bitmap') return app.getFileIcon(exePath, { size: 'normal' });
  const img = nativeImage.createFromBuffer(icon.png);
  return icon.width > targetSize ? img.resize({ width: targetSize, quality: 'best' }) : img;
}

// Check for the mock data flag
const useMockData = process.argv.includes('--mock-data');
// Another sample data file (store screenshots), read only together with --mock-data: a value on the
// flag itself (--mock-data=<file>) would not count as mock data mode and would track for real.
const MOCK_DATA_FILE_FLAG = '--mock-data-file=';
const mockDataFile = useMockData
  ? process.argv.find((arg) => arg.startsWith(MOCK_DATA_FILE_FLAG))?.slice(MOCK_DATA_FILE_FLAG.length) ?? null
  : null;

// Take over the data of the Workmory versions before the rename. Runs before the instance lock and the
// stores, which all live in userData. If copying fails, keep using the old folder so no tracked data is hidden.
// Not with mock data: such a run must not take a snapshot of the real data, because the migration runs
// only once and a later real start would then miss what the old version tracked in the meantime.
const legacyUserDataDir = path.join(app.getPath('appData'), LEGACY_USER_DATA_DIR_NAME);
if (!useMockData && !smokeTest) {
  try {
    const migrated = migrateLegacyUserData(legacyUserDataDir, app.getPath('userData'));
    if (migrated.length > 0) console.log(`Copied ${migrated.join(', ')} from ${legacyUserDataDir}`);
  } catch (error) {
    console.error(`Could not copy the data from ${legacyUserDataDir}, using that folder instead:`, error);
    app.setPath('userData', legacyUserDataDir);
  }
}

// Prüfe, ob bereits eine Instanz läuft (der Selbsttest nimmt die Sperre nicht: er öffnet kein Fenster)
const gotTheLock = smokeTest || app.requestSingleInstanceLock();

if (!gotTheLock) {
  console.log('Eine andere Instanz der App läuft bereits. Beende diese Instanz.');
  app.quit();
} else {
  // Reagiere auf den Start einer zweiten Instanz
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Wenn ein Fenster existiert, fokussiere es
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });
}

// Check if in development mode and enable live reload
const isDev = process.env.NODE_ENV === 'development';
if (isDev) {
  try {
    // Use import for electron-reload if possible, otherwise keep require
    require('electron-reload')(__dirname, {
      electron: path.join(__dirname, '../../node_modules', '.bin', 'electron')
    });
  } catch (e) {
    console.log('Electron reload not available:', e);
  }
}

if (useMockData) {
  console.log('🧪 Mock data mode enabled for development');
}
// Mock data mode tracks nothing; the tracking button only switches this flag, so its states can be seen.
let mockTracking = true;
// With --mock-data every run is a preview: --onboarding=<screen> shows that screen, nothing is saved.
const onboardingPreview = parseOnboardingPreview(process.argv, useMockData, process.platform);

// Window background = Surface 2 of the active theme. Mirrors --surface-2 in
// src/styles/tokens.css (light #ffffff / dark #0a0a0a); keep both in sync.
const SURFACE_2 = { light: '#ffffff', dark: '#0a0a0a' };
const getWindowBackground = (): string =>
  nativeTheme.shouldUseDarkColors ? SURFACE_2.dark : SURFACE_2.light;

// Keep the native window background in step with the theme (no white flash while resizing).
// Registered once; createWindow() may run again (macOS activate).
nativeTheme.on('updated', () => {
  mainWindow?.setBackgroundColor(getWindowBackground());
});

// Create the main browser window. During the onboarding it opens with its fixed size (windowMode.ts).
function createWindow(onboardingMode: boolean): void {
  const size = windowSizeOptions(onboardingMode);
  mainWindow = new BrowserWindow({
    ...size,
    useContentSize: true, // sizes describe the content area, not the window bounds
    title: 'Missing Hours' + (useMockData ? ' (Mock Data)' : ''), // product name, not translated
    // Generated by `npm run icons`; macOS ignores this and uses the bundle's icon.icns
    icon: path.join(app.getAppPath(), 'resources', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    frame: false, // Custom title bar (see WindowTitleBar component)
    backgroundColor: getWindowBackground(),
    webPreferences: {
      nodeIntegration: true, // Consider disabling if possible for security
      contextIsolation: false, // Consider enabling if possible for security
      // enableRemoteModule: true, // deprecated, use remoteMain.enable instead
      // --- Add preload script if contextIsolation is enabled ---
      // preload: path.join(__dirname, 'preload.js')
    },
  });

  // On Windows a frameless window can end up 1px narrower than requested even with
  // useContentSize, so set the content size explicitly (measured: 386 -> 387).
  mainWindow.setContentSize(size.width, size.height);

  // Enable @electron/remote for the created window
  if (mainWindow) {
      remoteMain.enable(mainWindow.webContents);
  }


  // Load the index.html file.
  // In development, use webpack output path
  let rendererPath;
  
  // In development mode, always load from dist directory
  rendererPath = path.join(__dirname, '../../dist/index.html');
  
  console.log(`Attempting to load renderer from: ${rendererPath}`); // Debug log
  mainWindow.loadURL(url.format({
    pathname: rendererPath,
    protocol: 'file:',
    slashes: true
  }));

  // Open DevTools in development mode
  if (isDev && mainWindow) {
    mainWindow.webContents.openDevTools();
  }

  // Windows shutdown, restart or sign-out: Electron emits no 'before-quit' then, so save here,
  // otherwise up to the last 10 minutes (autosave) of the day would be lost.
  mainWindow.on('session-end', () => activityStore?.saveToDisk());

  // Emitted when the window is closed
  if (mainWindow) {
      mainWindow.on('closed', () => { // Use arrow function for correct 'this' if needed (not needed here)
        mainWindow = null;
      });
  }
}

// Autostart from the settings switch or the onboarding (O4): the saved setting, then the system entry.
async function setAutoLaunch(enabled: boolean): Promise<void> {
  if (!activityStore || !autoLauncher) throw new Error('Components not initialized');
  activityStore.getSettingsManager().setAutoLaunchEnabled(enabled);
  await autoLauncher.setEnabled(enabled);
}

// Recording runs only after mayRecord said yes once in this run (spec 5.4): at launch, or at the end of
// the intro (O4). Before that not a single heartbeat is made. Resuming a manual pause comes here too;
// in operation only active-win's helper decides about the Mac permission (ScreenPermissionMonitor).
let recordingAllowed = false;
let suspendHookRegistered = false;

function startRecording(): boolean {
  if (!activityStore || !heartbeatManager) return false;
  if (!recordingAllowed) {
    const settings = activityStore.getSettingsManager();
    recordingAllowed = mayRecord({
      platform: process.platform,
      flags: { introDone: settings.getOnboardingIntroDone(), completed: settings.getOnboardingCompleted() },
      screenAccess: getScreenAccess(process.platform),
      useMockData,
    });
  }
  if (!recordingAllowed) {
    console.log(useMockData ? 'Using mock data, not starting real tracking' : 'Not recording: the onboarding is not completed');
    return false;
  }

  // Start the watcher for activity data
  activityStore.startTracking();

  // Start generating heartbeats
  heartbeatManager.start();

  // System sleep produces no heartbeats; remember it so the store can count it toward an absence
  if (!suspendHookRegistered) {
    powerMonitor.on('suspend', () => activityStore?.markSuspend(Date.now(), powerMonitor.getSystemIdleTime() * 1000));
    suspendHookRegistered = true;
  }

  console.log('Activity tracking started');
  return true;
}

// macOS took the screen recording permission away while recording (or gave it back): show M1b, or the
// timeline again. Recording itself never stops; HeartbeatManager drops the heartbeats meanwhile.
function onScreenPermissionChange(blocked: boolean): void {
  if (!onboarding) return;
  if (!blocked) {
    onboarding.done();
    return;
  }
  onboarding.show('m1b');
  if (!mainWindow) {
    createWindow(true); // macOS: the window was closed; the new renderer asks get-onboarding-state
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

// Initialize activity tracking components
async function initializeTracking(startScreen: OnboardingScreen | null, settingsManager: SettingsManager): Promise<void> {
   if (!mainWindow) {
       console.error("Cannot initialize tracking: mainWindow is not available.");
       return;
   }

  console.log("Initializing tracking components...");
  try {
      // Create ActivityStore instance with mock data flag
      activityStore = new ActivityStore({
        useMockData: useMockData,
        mockDataPath: mockDataFile,
        settingsManager // the one that made the onboarding decision (no second copy with other values)
        // Pass storagePath if needed
      });
      console.log("ActivityStore created.");

      // Right after the store, in the same tick as createWindow, so the renderer finds the channels.
      // Writes through the one SettingsManager of the app (the store's, which made the start decision).
      onboarding = registerOnboardingIpc({
        ipcMain,
        platform: process.platform,
        isWindowsStore: variant.isWindowsStore,
        systemVersion: process.getSystemVersion(),
        preview: onboardingPreview,
        startScreen,
        settings: activityStore.getSettingsManager(),
        getScreenAccess,
        requestScreenAccess,
        openScreenRecordingSettings,
        relaunchApp,
        setAutoLaunch,
        startRecording,
        setWindowMode: (on) => { if (mainWindow) setOnboardingWindowMode(mainWindow, on); },
        send: (channel, ...args) => mainWindow?.webContents.send(channel, ...args),
      });

      // Create HeartbeatManager instance with activity store and main window
      heartbeatManager = new HeartbeatManager({
        activityStore: activityStore, // activityStore is guaranteed to be non-null here
        mainWindow: mainWindow, // mainWindow is checked at the start
        screenPermissionMonitor: process.platform === 'darwin' ? new ScreenPermissionMonitor(onScreenPermissionChange) : undefined,
      });
      console.log("HeartbeatManager created.");

      // Initialize the watchers inside the heartbeat manager
      await heartbeatManager.init();
      console.log("HeartbeatManager initialized.");

      // Bring the system's autostart entry in line with the saved setting (the Microsoft Store package does nothing)
      autoLauncher = newAutoLauncher();
      try {
        await autoLauncher.sync(activityStore.getSettingsManager().getAutoLaunchEnabled());
      } catch (error) {
        console.error('Fehler bei der Initialisierung von AutoLaunch:', error);
      }

      // Start recording, if the onboarding allows it (never with mock data)
      startRecording();

      // Run cleanup for old data
      if (activityStore) {
          activityStore.cleanupOldData();
      }
  } catch (error) {
      console.error("Error during tracking initialization:", error);
      // Handle initialization error appropriately (e.g., show error message to user)
      // Reset instances maybe?
      activityStore = null;
      heartbeatManager = null;
      // The renderer falls back to the day view; the window must not stay at the fixed onboarding size.
      if (startScreen !== null && mainWindow) setOnboardingWindowMode(mainWindow, false);
  }
}

// Register IPC handlers
function registerIpcHandlers(): void { // Add return type void
  console.log("Registering IPC handlers...");

  // Window controls (custom frameless chrome)
  ipcMain.handle('window-minimize', (): void => {
    mainWindow?.minimize();
  });
  ipcMain.handle('window-maximize', (): boolean => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle('window-close', (): void => {
    mainWindow?.close();
  });

  // Real OS app icons for timeline events.
  // Resolves an executable path to { dataUrl, color } where color is the icon's
  // dominant (most saturated) hue, used to tint the event block, or to null if the
  // app has no icon. Cached per path.
  ipcMain.handle('get-app-icon', async (event: IpcMainInvokeEvent, exePath: string): Promise<AppIconResult | null> => {
    if (!exePath || typeof exePath !== 'string') return null;
    if (appIconCache.has(exePath)) return appIconCache.get(exePath) ?? null;
    try {
      const img = await loadAppIcon(exePath);
      if (!img || img.isEmpty()) {
        appIconCache.set(exePath, null);
        return null;
      }
      const result: AppIconResult = { dataUrl: img.toDataURL(), color: deriveIconColor(img.toBitmap()) };
      appIconCache.set(exePath, result);
      return result;
    } catch (err) {
      // A missing file is normal: tracked paths of updated or uninstalled apps no longer exist.
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('get-app-icon failed for', exePath, err);
      }
      appIconCache.set(exePath, null);
      return null;
    }
  });

  // Get tracking status
  ipcMain.handle('get-tracking-status', (): boolean => {
    if (useMockData) return mockTracking;
    // Ensure activityStore exists before accessing property
    return activityStore ? activityStore.isTracking : false;
  });

  // Toggle tracking status
  // Add types for event and shouldTrack
  ipcMain.handle('toggle-tracking', async (event: IpcMainInvokeEvent, shouldTrack: boolean): Promise<boolean> => {
    if (useMockData) {
      mockTracking = shouldTrack; // nothing is tracked in mock data mode
      return mockTracking;
    }

    // Ensure instances exist before calling methods
    if (!activityStore || !heartbeatManager) {
        console.error('Cannot toggle tracking: store or manager not initialized.');
        return false; // Indicate failure or current state
    }

    try {
        if (shouldTrack) {
          return startRecording(); // nothing starts during the onboarding
        } else {
          activityStore.pauseTracking();
          heartbeatManager.stop();
          return false;
        }
    } catch (error) {
        console.error('Error toggling tracking state:', error);
        // Return current state in case of error?
        return activityStore.isTracking;
    }
  });

  // Check if using mock data
  ipcMain.handle('is-using-mock-data', (): boolean => {
    return useMockData;
  });

  // Get app version
  ipcMain.handle('get-app-version', (): string => {
    return appVersion;
  });

  // Settings-bezogene Handler
  
  // Get current settings
  ipcMain.handle('get-settings', (): any => {
    if (!activityStore) {
      console.error('Cannot get settings: activity store not initialized.');
      return { error: 'Activity store not initialized' };
    }
    
    const settingsManager = activityStore.getSettingsManager();
    return {
      allowPrerelease: settingsManager.getAllowPrerelease(),
      isWindowsStore: variant.isWindowsStore,
      isMacAppStore: variant.isMacAppStore,
      isMac: process.platform === 'darwin' // autostart text names the Mac
    };
  });
  
  // Update beta release setting
  ipcMain.handle('update-beta-release-setting', async (event: IpcMainInvokeEvent, allowPrerelease: boolean): Promise<any> => {
    if (!activityStore) {
      console.error('Cannot update beta release setting: activity store not initialized.');
      return { success: false, error: 'Activity store not initialized' };
    }
    
    // Aktualisiere die Einstellung
    const settingsManager = activityStore.getSettingsManager();
    settingsManager.setAllowPrerelease(allowPrerelease);
    
    // Aktualisiere den Auto-Updater
    autoUpdater.allowPrerelease = allowPrerelease;
    
    // Löse eine neue Update-Prüfung aus
    autoUpdater.checkForUpdates().catch((err: Error) => {
      console.error('Error checking for updates:', err);
    });
    
    return { success: true };
  });
  
  // Appearance: 'system' | 'light' | 'dark'. nativeTheme.themeSource drives
  // prefers-color-scheme in the renderer and the window background ('updated' event).
  ipcMain.handle('get-theme-mode', (): ThemeMode => {
    return activityStore ? activityStore.getSettingsManager().getThemeMode() : nativeTheme.themeSource;
  });

  ipcMain.handle('set-theme-mode', (event: IpcMainInvokeEvent, mode: ThemeMode): { success: boolean } => {
    if (!activityStore || !THEME_MODES.includes(mode)) {
      console.error(`Cannot set theme mode: ${!activityStore ? 'activity store not initialized' : `invalid mode ${mode}`}`);
      return { success: false };
    }
    activityStore.getSettingsManager().setThemeMode(mode);
    nativeTheme.themeSource = mode;
    return { success: true };
  });

  // Auto-Launch-Einstellungen abrufen
  ipcMain.handle('get-auto-launch-settings', async (): Promise<any> => {
    if (!activityStore) {
      console.error('Cannot get auto-launch settings: activity store not initialized.');
      return { enabled: false, error: 'Activity store not initialized' };
    }
    
    // Microsoft Store: Windows switches the package's startup task, the app only shows its state
    if (variant.isWindowsStore) {
      return { enabled: await readStartupTaskEnabled() };
    }

    const settingsManager = activityStore.getSettingsManager();
    const enabled = settingsManager.getAutoLaunchEnabled();
    
    return { enabled };
  });
  
  // Auto-Launch-Einstellungen aktualisieren
  ipcMain.handle('update-auto-launch-settings', async (event: IpcMainInvokeEvent, enabled: boolean): Promise<any> => {
    if (!activityStore || !autoLauncher) {
      console.error('Cannot update auto-launch settings: components not initialized.');
      return { success: false, error: 'Components not initialized' };
    }
    
    try {
      await setAutoLaunch(enabled);
      return { success: true };
    } catch (error) {
      console.error('Fehler beim Aktualisieren der Auto-Launch-Einstellungen:', error);
      return { success: false, error: 'Fehler beim Aktualisieren der Einstellungen' };
    }
  });

  // Store build: autostart is switched in Windows' "Startup apps" settings page
  ipcMain.handle('open-startup-apps-settings', async (): Promise<void> => {
    await shell.openExternal('ms-settings:startupapps');
  });

  // Settings footer: opens the website in the browser (fixed URL, nothing is sent with it)
  ipcMain.handle('open-website', async (): Promise<void> => {
    await shell.openExternal('https://www.missing-hours.app');
  });

  console.log("IPC handlers registered.");
}

// Initialize auto-updater
function initAutoUpdater() {
  // Konfiguriere Auto-Updater
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = console;
  autoUpdater.forceDevUpdateConfig = false;

  // Beta-Kanal Konfiguration
  // Lies die Einstellung aus den Settings statt aus der Umgebungsvariable
  const allowPrerelease = activityStore?.getSettingsManager().getAllowPrerelease() || false;
  autoUpdater.allowPrerelease = allowPrerelease;
  console.log(`Beta-Updates ${allowPrerelease ? 'aktiviert' : 'deaktiviert'}. allowPrerelease: ${allowPrerelease}`);

  // Updates laufen still im Hintergrund; der Status wird nur geloggt.
  autoUpdater.on('checking-for-update', () => {
    console.log('Checking for updates...');
  });

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    console.log('Update available:', info);
  });

  autoUpdater.on('update-not-available', (info: UpdateInfo) => {
    console.log('Update not available:', info);
  });

  autoUpdater.on('error', (err: Error) => {
    console.error('Update error:', err);
  });

  autoUpdater.on('download-progress', (progressObj: ProgressInfo) => {
    console.log('Download progress:', progressObj);
  });

  autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
    console.log('Update downloaded:', info);
  });

  // Prüfe regelmäßig auf Updates (alle 4 Stunden)
  setInterval(() => {
    autoUpdater.checkForUpdates().catch((err: Error) => {
      console.error('Error checking for updates:', err);
    });
  }, 4 * 60 * 60 * 1000);

  // Erste Update-Prüfung nach App-Start
  autoUpdater.checkForUpdates().catch((err: Error) => {
    console.error('Error checking for updates:', err);
  });
}

// --smoke-test: one window query, the permission and the login items, printed between markers, then quit.
// No window, no onboarding, no ActivityStore, no heartbeat.
async function runSmokeTestAndQuit(): Promise<void> {
  try {
    const report = await runSmokeTest({
      isMacAppStore: variant.isMacAppStore,
      watcher: new ActiveWindowWatcher(),
      getScreenAccess: () => getScreenAccess(process.platform),
      loginItems: variant.usesLoginItems
        ? { launcher: newAutoLauncher(), read: () => app.getLoginItemSettings() }
        : null,
    });
    console.log(formatSmokeTestReport(report));
    app.quit();
  } catch (error) {
    console.error('Smoke test failed:', error);
    app.exit(1);
  }
}

// App is ready to start
app.whenReady().then(async () => {
  console.log("App ready.");
  if (smokeTest) return runSmokeTestAndQuit();
  if (!gotTheLock) return; // a second instance is quitting; it must not write settings or data
  // The app's one SettingsManager: reads settings.json from the final userData folder (after the legacy
  // migration above) and is handed to the ActivityStore, so the onboarding values in memory are the ones
  // saved later, even if writing them now fails.
  const startupSettings = new SettingsManager();
  // Apply the saved appearance before the window paints (no flash of the wrong theme).
  nativeTheme.themeSource = startupSettings.getThemeMode();

  // The onboarding decision comes first: before any code can save settings.json, before the window,
  // the IPC channels and the first heartbeat, with the activity file checked before an ActivityStore
  // exists. Mock data never touches the real settings: it is always a preview.
  let startScreen: OnboardingScreen | null;
  if (onboardingPreview) {
    startScreen = onboardingPreview.screen;
  } else {
    const hadActivityData = hasRecordedDays(startupSettings.getActivityStoreFilePath());
    startScreen = applyOnboardingAtStartup({
      platform: process.platform,
      settings: startupSettings,
      hadActivityData,
      screenAccess: getScreenAccess(process.platform),
    }).screen;
  }
  console.log(`Onboarding: ${startScreen ?? 'none'}`);

  createWindow(startScreen !== null);
  await initializeTracking(startScreen, startupSettings);
  registerIpcHandlers();
  if (variant.usesOwnUpdater) initAutoUpdater(); // the Stores update their own packages

  app.on('activate', () => { // Use arrow function
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
        console.log("App activated with no windows open, creating window.");
        createWindow(onboarding?.screen() != null);
    }
  });
});

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => { // Use arrow function
  // On macOS it is common for applications and their menu bar
  // to stay active until the user quits explicitly with Cmd + Q
  if (process.platform !== 'darwin') {
    console.log("All windows closed, quitting app (non-macOS).");
    app.quit();
  }
});

// Save data and clean up before quitting
app.on('before-quit', async (event) => { // Add event type if needed (Event)
  console.log('App before-quit event triggered.');
  // Prevent immediate quitting if cleanup takes time?
  // event.preventDefault();

  try {
      // Clean up resources
      if (heartbeatManager) {
        console.log("Cleaning up HeartbeatManager...");
        heartbeatManager.cleanup();
      }

      if (activityStore) {
        console.log("Cleaning up ActivityStore...");
        activityStore.cleanup(); // This should also save data
      }

      // Clean up our directly registered IPC handlers (optional but good practice)
      console.log("Removing IPC handlers...");
      ipcMain.removeHandler('get-tracking-status');
      ipcMain.removeHandler('toggle-tracking');
      ipcMain.removeHandler('is-using-mock-data');
      ipcMain.removeHandler('get-auto-launch-settings');
      ipcMain.removeHandler('update-auto-launch-settings');

      console.log('All resources cleaned up before quitting.');
      // Allow quitting now
      // app.quit(); // Only if preventDefault was called
  } catch(error) {
      console.error("Error during before-quit cleanup:", error);
      // Consider whether to still quit or not
      // app.exit(1); // Exit with error code
  }
}); 