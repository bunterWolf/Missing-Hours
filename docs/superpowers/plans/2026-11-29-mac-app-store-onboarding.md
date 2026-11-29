# Mac-App-Store-Version und Onboarding: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Mac-Version zeichnet wieder auf, es gibt eine Mac-App-Store-Variante (Sandbox), ein Onboarding (O1–O3 überall, M1–M3/M1b auf dem Mac) und Test-Builds auf GitHub Actions für einen Test auf echten Macs.

**Architecture:** Entscheidungen (wer sieht welchen Screen, darf aufgezeichnet werden, ist die Freigabe weg) liegen als reine, getestete Funktionen in `src/store/`. Der Hauptprozess verdrahtet sie mit Electron (Freigabe, Fenster, IPC) in kleinen Modulen unter `src/main/`. Der Renderer bekommt eine Ansicht `onboarding` aus App-Komponenten und App-Tokens.

**Tech Stack:** Electron 45, TypeScript (main/store/watchers), React in plain JS (Renderer), plain CSS mit `src/styles/tokens.css`, i18next (12 Sprachen), Jest (ts-jest, babel-jest), Playwright-core für Screenshots, electron-builder, GitHub Actions `macos-latest`.

**Spec:** `docs/superpowers/specs/2026-11-29-mac-app-store-onboarding-design.md` (zuerst lesen; §-Verweise unten beziehen sich darauf). Design-Vorlage: `docs/design/onboarding/`.

## Global Constraints

- Branch `feat/mac-app-store` im Worktree `C:\Users\sebas\Documents\GitHub\Workmory\.claude\worktrees\macos-app-store-strategy-63786a`. Nie auf `main` oder `beta/*` committen, kein Release, `package.json`-Version und `CHANGELOG.md` nicht anfassen.
- Vor dem ersten Task einmal `npm ci` (der Worktree hat keine `node_modules`).
- Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`), jede Commit-Nachricht endet mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Datenpfad (Watcher, HeartbeatManager, ActivityStore, Start der Aufzeichnung): Test zuerst, dann Code, dann `npm test` komplett grün. Aggregation, TimelineGenerator, AbsenceBackfill bleiben unverändert.
- `npm test` muss Tests finden: `npx jest --listTests` zeigt die Dateien (Worktree-Pfad mit `.claude`).
- Jeder sichtbare Text über `t()` (auch `aria-label`, `title`); jeder neue Schlüssel in allen 12 Dateien `src/locales/*.json` im selben Commit, echte Übersetzungen. Nicht übersetzt: „Missing Hours“, „GitHub“, „Zoom“, „Slack“, „Touch ID“.
- Renderer: plain JS, Klassen `wm-<komponente>`, Komponenten-CSS nur `var(--…)` und benannte Konstanten mit Herkunft (Leinwand-Screen, z. B. `/* Claude Design O1 */`).
- Kein Netzwerk für Daten. Die App-Store-Variante bekommt kein `com.apple.security.network.client`.
- Agenten starten die App nur mit `--mock-data` (sonst schreibt sie echte Aktivitätsdaten des Nutzers).
- Fester Text, der stimmen muss: O3 „Deine Daten verlassen diesen Rechner nie. Kein Konto. Einträge löschen sich nach 30 Tagen von selbst.“, O3-Fußnote „Missing Hours ist Open Source · GitHub“ → `https://github.com/bunterWolf/Missing-Hours`.
- Normales Fenster: 437 × 549, Mindestgröße 387 × 360. Onboarding-Fenster: Ziel 380 × 478, fest, nicht ziehbar, nicht maximierbar.
- Schwellwert Freigabe weg: 3 aufeinanderfolgende Heartbeats mit „Bildschirmaufnahme fehlt“.

## Review Focus

1. **Bestehender Nutzer ohne `settings.json`, aber mit Aktivitätsdaten** (hat nie eine Einstellung geändert) aktualisiert auf Windows: Aufzeichnung läuft sofort weiter, kein Onboarding. → Task 2, Test `treats activity data without settings file as existing user`; Task 5, Test `existing user starts recording at launch`.
2. **Bildschirm gesperrt / Display aus erzeugt 1–2 Fehler des Hilfsprogramms:** keine Daten verloren, kein M1b. → Task 3, Test `keeps heartbeats after two missing-permission results`.
3. **Freigabe fällt weg, während der Nutzer manuell pausiert hat, und kommt zurück:** Pause bleibt, nichts wird als Pause gespeichert, keine Heartbeats während der Pause. → Task 3, Test `does not touch the manual pause`.
4. **Fenster während O2 geschlossen, App neu gestartet / zweite Instanz:** Onboarding steht wieder bei O1 (Intro nicht fertig) bzw. M1 (Intro fertig); kein Heartbeat. → Task 2, Tests in `resolveStart`; Task 5, Test `no heartbeat before onboarding completes`.
5. **Lange Übersetzungen (pl, de) im festen Fenster:** nichts abgeschnitten oder außerhalb des Fensters. → Task 7, Layout-Prüfung für mehrzeilige Onboarding-Texte.

---

### Task 1: Fenster-Watcher lädt auf dem Mac und meldet fehlende Freigabe

**Files:**
- Modify: `src/watchers/ActiveWindowWatcher.ts`
- Create: `src/watchers/ActiveWindowWatcher.test.ts`
- Modify (falls nötig): `package.json` (`build.asarUnpack`)
- Modify: `docs/MAC-APP-STORE.md` (Ergebnis Swift-Prüfung)

**Interfaces:**
- Produces:
  - `export type ActiveWindowQueryStatus = 'ok' | 'noWindow' | 'screenRecordingMissing' | 'error';`
  - `export interface ActiveWindowWatcherOptions { platform?: NodeJS.Platform; loadModule?: (specifier: string) => Promise<{ activeWindow: (options?: object) => Promise<unknown> }> }` (Standard: `process.platform` und der vorhandene `new Function('s', 'return import(s)')`-Import)
  - `export function activeWinSpecifier(platform: NodeJS.Platform, packageDir: string): string` → `'active-win'` außer auf `darwin`: File-URL von `<packageDir>/lib/macos.js`
  - `export function isScreenRecordingMissing(error: unknown): boolean`
  - `ActiveWindowWatcher#getLastStatus(): ActiveWindowQueryStatus` (Status der letzten `getHeartbeatData()`-Abfrage)
  - `getHeartbeatData()` unverändert: `{ appWindow: { app, title, path } | null }`

- [ ] **Step 1: Swift-Quelltext und `lib/macos.js` lesen.** `node_modules/active-win/lib/macos.js` und `https://github.com/sindresorhus/get-windows/blob/v9.0.0/Sources/GetWindowsCLI/main.swift`. Festhalten: (a) wie der Fehler ohne Bildschirmaufnahme im JS ankommt (Meldung/stdout/stderr, Exit-Code), (b) ob die `CGDisplayStream`-Prüfung den Stream nur anlegt oder startet. Startet sie ihn oder nimmt Bilder auf: stoppen und dem Manager melden (Spec §5.1).

- [ ] **Step 2: Failing tests schreiben** (`src/watchers/ActiveWindowWatcher.test.ts`, `loadModule` gemockt):
  - `activeWinSpecifier('win32', dir)` → `'active-win'`; `activeWinSpecifier('darwin', dir)` → endet auf `/lib/macos.js` und beginnt mit `file://`.
  - `loads the macOS part on darwin`: `loadModule` wird mit dem darwin-Specifier aufgerufen.
  - `passes accessibilityPermission false`: `activeWindow` erhält `{ accessibilityPermission: false }` (auf `win32` und `darwin`).
  - `returns the window and status ok`: Ergebnis `{ owner: { name: 'Calculator', path: '/System/Applications/Calculator.app' }, title: 'Rechner' }` → `{ appWindow: { app: 'Calculator', title: 'Rechner', path: '/System/Applications/Calculator.app' } }`, Status `'ok'`.
  - `empty title gives null and status noWindow`: `title: ''` → `appWindow: null`, Status `'noWindow'`; ebenso `undefined` als Ergebnis.
  - `missing screen recording gives status screenRecordingMissing`: `activeWindow` wirft einen Fehler genau in der Form aus Step 1 → `appWindow: null`, Status `'screenRecordingMissing'`.
  - `other errors give status error`: `new Error('boom')` → Status `'error'`.
  - `isScreenRecordingMissing` true für die Form aus Step 1, false für `new Error('boom')`, `undefined`, `'text'`.

- [ ] **Step 3: Run** `npx jest src/watchers/ActiveWindowWatcher.test.ts` → FAIL (Funktionen fehlen).

- [ ] **Step 4: Implementieren** in `src/watchers/ActiveWindowWatcher.ts`. `packageDir` so bestimmen, dass es aus `dist/watchers/` im Dev-Start und aus `app.asar/dist/watchers/` im gepackten Build auf `node_modules/active-win` zeigt (Probe-Weg: `pathToFileURL(path.join(…, 'node_modules', 'active-win', 'lib', 'macos.js')).href`). Modul-Promise wie heute cachen, aber ein fehlgeschlagener Import darf nicht für immer gecacht bleiben.

- [ ] **Step 5: Run** `npx jest src/watchers/ActiveWindowWatcher.test.ts` → PASS; `npm test` → alle grün.

- [ ] **Step 6: `asarUnpack` prüfen.** `npx electron-builder --mac --dir` geht auf Windows nicht; stattdessen in der electron-builder-Doku/Quelle prüfen, ob `smartUnpack` das Mach-O `node_modules/active-win/main` auspackt. Wenn nicht sicher: `"asarUnpack": ["node_modules/active-win/main"]` in `build` ergänzen. Task 8 prüft es im echten Build.

- [ ] **Step 7: Doku** `docs/MAC-APP-STORE.md`: Abschnitt „Befund: active-win lädt auf dem Mac nicht“ um „behoben auf `feat/mac-app-store`“ und das Ergebnis aus Step 1 (b) ergänzen.

- [ ] **Step 8: Commit** `fix: load active-win's macOS part directly and skip the Accessibility check`

---

### Task 2: Onboarding-Zustand in den Einstellungen und Entscheidungsregeln

**Files:**
- Modify: `src/store/SettingsManager.ts`, `src/store/SettingsManager.test.ts`
- Create: `src/store/Onboarding.ts`, `src/store/Onboarding.test.ts`

**Interfaces:**
- Produces (SettingsManager):
  - `getOnboardingIntroDone(): boolean`, `setOnboardingIntroDone(value: boolean): void`
  - `getOnboardingCompleted(): boolean`, `setOnboardingCompleted(value: boolean): void`
  - `hadSettingsFile(): boolean` (existierte `settings.json` beim Laden)
  - `hasOnboardingFields(): boolean` (beide Felder standen als boolean in der Datei)
- Produces (`src/store/Onboarding.ts`):
  - `export type OnboardingScreen = 'o1' | 'o2' | 'o3' | 'm1' | 'm2' | 'm3' | 'm1b';`
  - `export type ScreenAccess = 'granted' | 'denied' | 'not-determined' | 'restricted' | 'unknown';`
  - `export interface OnboardingFlags { introDone: boolean; completed: boolean }`
  - `export function migrateExistingUser(input: { platform: NodeJS.Platform; hadSettingsFile: boolean; hadActivityData: boolean; hasOnboardingFields: boolean; flags: OnboardingFlags }): OnboardingFlags`
  - `export function resolveStart(input: { platform: NodeJS.Platform; flags: OnboardingFlags; screenAccess: ScreenAccess }): { screen: OnboardingScreen | null; flags: OnboardingFlags }` (`null` = Timeline)
  - `export function o3Action(platform: NodeJS.Platform, screenAccess: ScreenAccess): 'startTracking' | 'continueToPermission'`
  - `export function mayRecord(input: { platform: NodeJS.Platform; flags: OnboardingFlags; screenAccess: ScreenAccess; useMockData: boolean }): boolean`

Regeln (Spec §5.4): Auf allen Plattformen außer `darwin` gilt `screenAccess` als egal.

- [ ] **Step 1: Failing tests** `src/store/SettingsManager.test.ts` (bestehendes Muster für die Datei nutzen): neue Felder Standard `false`; Werte überleben Speichern/Laden; Nicht-boolean in der Datei wird ignoriert; `hadSettingsFile()` false ohne Datei, true mit; `hasOnboardingFields()` false bei Datei ohne die Felder.

- [ ] **Step 2: Failing tests** `src/store/Onboarding.test.ts`:
  - `migrateExistingUser`:
    - `treats activity data without settings file as existing user` (`win32`, `hadSettingsFile: false`, `hadActivityData: true`, `hasOnboardingFields: false`) → `{ introDone: true, completed: true }`.
    - settings-Datei ohne Felder, `win32` → `{ true, true }`.
    - neuer Nutzer (beides false) → Flags unverändert `{ false, false }`.
    - `hasOnboardingFields: true` → Flags unverändert (keine erneute Migration).
    - `darwin`, bestehender Nutzer → `{ introDone: true, completed: false }`.
  - `resolveStart`:
    - `win32` `{false,false}` → `o1`; `win32` `{true,false}` → `o1` (Intro nicht abgeschlossen ohne O3-Klick heißt auf Windows: noch nicht fertig; Intro-Flag allein reicht nicht) ; `win32` `{true,true}` → `null`.
    - `darwin` `{false,false}`, `denied` → `o1`; `granted` → `o1`.
    - `darwin` `{true,false}`, `not-determined` → `m1`; `granted` → `null` und `flags.completed === true`.
    - `darwin` `{true,true}`, `denied` → `m1b`; `granted` → `null`.
  - `o3Action`: `win32` beliebig → `'startTracking'`; `darwin` `granted` → `'startTracking'`; `darwin` `denied`/`not-determined` → `'continueToPermission'`.
  - `mayRecord`: `useMockData: true` → immer false; `win32` → `completed`; `darwin` → `completed && screenAccess === 'granted'`.

- [ ] **Step 3: Run** `npx jest src/store/SettingsManager.test.ts src/store/Onboarding.test.ts` → FAIL.

- [ ] **Step 4: Implementieren** (SettingsManager nach dem Muster der vorhandenen Felder; `Onboarding.ts` ohne Electron-Import).

- [ ] **Step 5: Run** beide Tests → PASS; `npm test` → grün.

- [ ] **Step 6: Commit** `feat: store the onboarding state and decide who sees it`

---

### Task 3: Freigabe weg im Betrieb erkennen, ohne Stunden zu verlieren

**Files:**
- Create: `src/store/ScreenPermissionMonitor.ts`, `src/store/ScreenPermissionMonitor.test.ts`
- Modify: `src/store/HeartbeatManager.ts`
- Create: `src/store/HeartbeatManager.test.ts`

**Interfaces:**
- Consumes: `ActiveWindowQueryStatus`, `ActiveWindowWatcher#getLastStatus()` (Task 1)
- Produces:
  - `export const SCREEN_PERMISSION_LOSS_THRESHOLD = 3;`
  - `export class ScreenPermissionMonitor { constructor(onChange: (blocked: boolean) => void); report(status: ActiveWindowQueryStatus): 'keep' | 'discard'; isBlocked(): boolean }`
  - `HeartbeatManagerOptions` bekommt `screenPermissionMonitor?: ScreenPermissionMonitor` (nur auf `darwin` gesetzt, Task 5).

Zustandsmaschine (Spec §5.5): `screenRecordingMissing` zählt hoch; beim 3. in Folge `blocked = true`, `onChange(true)`, Rückgabe `'discard'`; solange blockiert: `screenRecordingMissing` und `error` → `'discard'`; `ok`/`noWindow` → Zähler 0, falls blockiert `blocked = false`, `onChange(false)`, Rückgabe `'keep'`. Nicht blockiert: `error` → Zähler 0, `'keep'`.

- [ ] **Step 1: Failing tests** `ScreenPermissionMonitor.test.ts`:
  - `keeps heartbeats after two missing-permission results`: 2× missing → beide `'keep'`, `onChange` nie aufgerufen.
  - `blocks on the third`: 3× missing → dritter `'discard'`, `onChange(true)` einmal.
  - `stays blocked on errors`: danach `error` → `'discard'`, kein weiterer `onChange`.
  - `unblocks on ok`: danach `ok` → `'keep'`, `onChange(false)` einmal; ebenso mit `noWindow`.
  - `counter resets`: missing, missing, ok, missing, missing → nie blockiert.

- [ ] **Step 2: Failing tests** `HeartbeatManager.test.ts` (`jest.mock` der beiden Watcher-Module, ActivityStore-Attrappe mit `addHeartbeat: jest.fn()`, `generateHeartbeat` über `(manager as any)` aufrufen, nach `init()` und `start()`):
  - `stores heartbeats without a monitor` (Windows-Fall): `addHeartbeat` einmal.
  - `discards heartbeats while blocked`: Monitor blockiert (3× missing vom Watcher-Mock) → 4. Heartbeat landet nicht in `addHeartbeat`; die ersten zwei schon.
  - `does not touch the manual pause`: `stop()` → `generateHeartbeat` speichert nichts und ruft `report` nicht auf; `activityStore.pauseTracking` wird von HeartbeatManager nie aufgerufen.

- [ ] **Step 3: Run** `npx jest src/store/ScreenPermissionMonitor.test.ts src/store/HeartbeatManager.test.ts` → FAIL.

- [ ] **Step 4: Implementieren.** In `generateHeartbeat` nach `collectHeartbeatData()`: wenn ein Monitor da ist und `report(this.activeWindowWatcher.getLastStatus()) === 'discard'`, nicht `addHeartbeat` aufrufen.

- [ ] **Step 5: Run** → PASS; `npm test` → grün.

- [ ] **Step 6: Commit** `feat: stop recording when macOS takes the screen permission away`

---

### Task 4: Varianten (Mac App Store), Autostart auf dem Mac, keine Google Fonts

**Files:**
- Create: `src/main/variant.ts`, `src/main/variant.test.ts`, `src/main/autoLaunch.ts`, `src/main/autoLaunch.test.ts`
- Modify: `src/main/main.ts` (Autostart und Updater über die neuen Module), `src/components/settings/SettingsView.js`, `src/renderer/index.html`, `scripts/screenshots.js`

**Interfaces:**
- Produces:
  - `export interface BuildVariant { isWindowsStore: boolean; isMacAppStore: boolean; usesOwnUpdater: boolean; usesLoginItems: boolean }`
  - `export function buildVariant(proc: { platform: NodeJS.Platform; windowsStore?: boolean; mas?: boolean }): BuildVariant` (`usesOwnUpdater = !isWindowsStore && !isMacAppStore`; `usesLoginItems = platform === 'darwin'`)
  - `export function createAutoLauncher(variant: BuildVariant, deps: { setLoginItemSettings, getLoginItemSettings, AutoLaunch, exePath: string }): { sync(enabled: boolean): Promise<void>; setEnabled(enabled: boolean): Promise<void> }` (Windows: Verhalten von heute inkl. Aufräumen des alten „Chronflow“-Eintrags; Microsoft Store: nichts tun; macOS: `setLoginItemSettings({ openAtLogin: enabled })`)
  - IPC `get-settings` liefert zusätzlich `isMacAppStore: boolean`.

- [ ] **Step 1: Failing tests** `variant.test.ts`: `{platform:'win32'}` → nur `usesOwnUpdater`; `{win32, windowsStore:true}` → `isWindowsStore`, kein Updater; `{darwin}` → Updater und Login-Items; `{darwin, mas:true}` → `isMacAppStore`, kein Updater, Login-Items.
- [ ] **Step 2: Failing tests** `autoLaunch.test.ts` mit Attrappen: macOS `sync(true)` ruft `setLoginItemSettings({ openAtLogin: true })`, `AutoLaunch` wird nie erzeugt; Windows `sync(true)` bei deaktiviertem Eintrag ruft `enable()`; Microsoft Store ruft nichts.
- [ ] **Step 3: Run** `npx jest src/main/variant.test.ts src/main/autoLaunch.test.ts` → FAIL.
- [ ] **Step 4: Implementieren**, `main.ts` umstellen: `isWindowsStore`-Abfragen durch `buildVariant(process)` ersetzen, `initAutoLauncher`-Logik und `update-auto-launch-settings` über `createAutoLauncher`, `initAutoUpdater` nur bei `usesOwnUpdater`. Die alte `initAutoLaunch`-Funktion entfernen (keine doppelte Logik).
- [ ] **Step 5: Einstellungen.** `SettingsView.js`: Update-/Beta-Zeilen ausblenden bei `isWindowsStore || isMacAppStore`; Autostart: Microsoft Store wie heute (Hinweis), Mac App Store normaler Schalter. Keine neuen Texte nötig; falls doch, alle 12 Sprachen.
- [ ] **Step 6: Google Fonts.** Die drei `fonts.googleapis.com`/`fonts.gstatic.com`-Zeilen aus `src/renderer/index.html` entfernen.
- [ ] **Step 7: Screenshot für die Mac-App-Store-Einstellungen.** In `scripts/screenshots.js` wie `settings-store` einen Zustand `settings-mac-store` (`get-settings` → `{ allowPrerelease: false, isWindowsStore: false, isMacAppStore: true }`).
- [ ] **Step 8: Run** `npm test` → grün; `npm run screenshots -- de en` (bzw. `node scripts/screenshots.js de en` nach Build) → ohne Layout-Fehler; Bilder `screenshots/de/settings-mac-store-*.png` ansehen und Schrift Inter in `day-*.png` mit `main` vergleichen.
- [ ] **Step 9: Commit** `feat: Mac App Store variant without own updates, login items on macOS, no Google Fonts`

---

### Task 5: Hauptprozess: Freigabe, Start der Aufzeichnung, Onboarding-IPC, Fenster

**Files:**
- Create: `src/main/screenPermission.ts`, `src/main/onboardingIpc.ts`, `src/main/onboardingIpc.test.ts`, `src/main/windowMode.ts`
- Modify: `src/main/main.ts`

**Interfaces:**
- Consumes: Task 2 (`migrateExistingUser`, `resolveStart`, `o3Action`, `mayRecord`, SettingsManager-Felder), Task 3 (`ScreenPermissionMonitor`), Task 4 (`buildVariant`).
- Produces:
  - `screenPermission.ts`: `getScreenAccess(platform): ScreenAccess` (nicht `darwin` → `'granted'`; sonst `systemPreferences.getMediaAccessStatus('screen')`), `requestScreenAccess(): Promise<void>` (Weg in Electron 45 prüfen und im Kommentar begründen, Kandidat `desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })`), `openScreenRecordingSettings(): Promise<void>` (`x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture`), `relaunchApp(): void` (`app.relaunch(); app.quit()`, Speichern läuft über `before-quit`).
  - `windowMode.ts`: `export const ONBOARDING_WINDOW = { width: 380, height: 478 }` (Task 7 darf erhöhen), `setOnboardingWindowMode(win: BrowserWindow, on: boolean): void` (an: `setResizable(false)`, `setMaximizable(false)`, Mindest-/Maximalgröße = feste Größe, `setContentSize`, zentrieren; aus: 437 × 549, min 387 × 360, wieder ziehbar/maximierbar).
  - `onboardingIpc.ts`: `registerOnboardingIpc(deps: OnboardingDeps): void`, `deps` = `{ ipcMain, platform, preview: { screen: OnboardingScreen; platform: NodeJS.Platform } | null, settings, getScreenAccess, requestScreenAccess, openScreenRecordingSettings, relaunchApp, openExternal, startRecording: () => void, setWindowMode: (on: boolean) => void }`. Kanäle:
    - `get-onboarding-state` → `{ screen: OnboardingScreen | null; platform: NodeJS.Platform; o3Action: 'startTracking' | 'continueToPermission'; macosListName: 'screenAndSystemAudio' | 'screen' }` (`macosListName` nach `process.getSystemVersion()` ≥ 15)
    - `onboarding-intro-done` → setzt `introDone`; gibt `o3Action` zurück
    - `onboarding-start-tracking` → `introDone = completed = true`, `startRecording()`, `setWindowMode(false)`; gibt `true` zurück
    - `screen-permission-request` → `requestScreenAccess()` und `openScreenRecordingSettings()`
    - `screen-permission-open-settings` → `openScreenRecordingSettings()`
    - `screen-permission-status` → `ScreenAccess`
    - `app-relaunch` → `relaunchApp()`
    - `open-source-code` → `openExternal('https://github.com/bunterWolf/Missing-Hours')`
    - Hauptprozess → Renderer: `onboarding-show` (Payload `OnboardingScreen`), `onboarding-done`
  - Flags (nur mit `--mock-data`): `--onboarding=<o1|o2|o3|m1|m2|m3|m1b>`, `--onboarding-platform=<darwin|win32>`. In der Vorschau sind alle Kanäle mit Wirkung (Einstellungen schreiben, Freigabe, Systemeinstellungen, Neustart, Aufzeichnung) wirkungslos; `get-onboarding-state` liefert den Vorschau-Screen und die Vorschau-Plattform (`o3Action` für `darwin`-Vorschau: `'continueToPermission'`).

- [ ] **Step 1: Failing tests** `onboardingIpc.test.ts` (Attrappe für `ipcMain` mit `handle`-Map, Attrappen für alle deps):
  - `start-tracking sets both flags and starts recording once` und schaltet den Fenstermodus aus.
  - `intro-done on darwin without permission returns continueToPermission`.
  - `preview mode has no side effects`: alle Kanäle aufrufen → `settings`-Setter, `requestScreenAccess`, `openScreenRecordingSettings`, `relaunchApp`, `startRecording` nie aufgerufen; `get-onboarding-state` gibt den Vorschau-Screen zurück.
  - `open-source-code opens the GitHub page`.
- [ ] **Step 2: Run** `npx jest src/main/onboardingIpc.test.ts` → FAIL.
- [ ] **Step 3: Implementieren** `screenPermission.ts`, `windowMode.ts`, `onboardingIpc.ts`.
- [ ] **Step 4: `main.ts` verdrahten.**
  - Vor `createWindow`: Einstellungen lesen, `hadActivityData = fs.existsSync(settingsManager.getActivityStoreFilePath())` **bevor** ein `ActivityStore` entsteht, `migrateExistingUser` → speichern, `resolveStart` → speichern. Das Fenster startet gleich im richtigen Modus (kein sichtbares Umspringen).
  - `initializeTracking`: `activityStore.startTracking()`/`heartbeatManager.start()` nur wenn `mayRecord(...)`; sonst nicht starten. Der Start-Code, den heute `initializeTracking` ausführt, wird eine Funktion `startRecording()`, die auch `onboarding-start-tracking` und die Rückkehr nach M1b nutzen (keine Kopie).
  - Auf `darwin`: `ScreenPermissionMonitor` an `HeartbeatManager` geben; `onChange(true)` → Fenster zeigen/fokussieren, `setOnboardingWindowMode(win, true)`, `onboarding-show` `'m1b'`; `onChange(false)` → `setOnboardingWindowMode(win, false)`, `onboarding-done`.
  - Wird `toggle-tracking` während des Onboardings aufgerufen: nichts starten (Aufzeichnung startet nur über `mayRecord`).
- [ ] **Step 5: Tests für den Start** (in `onboardingIpc.test.ts` oder eigener Datei mit den reinen Funktionen): `existing user starts recording at launch` (win32, Daten vorhanden, keine Felder → `mayRecord` true nach Migration), `no heartbeat before onboarding completes` (neuer Nutzer → `mayRecord` false).
- [ ] **Step 6: Run** `npm test` → grün; `npm run build`; App mit `npx electron . --mock-data --onboarding=o1` und `--onboarding=m2 --onboarding-platform=darwin` starten (Renderer fehlt noch: es reicht, dass der Hauptprozess ohne Fehler startet und die Fenstergröße 380 × 478 fest ist). Dann `npx electron . --mock-data` → normales Fenster.
- [ ] **Step 7: Commit** `feat: start recording only after the onboarding, screen permission flow in the main process`

---

### Task 6: Onboarding-Oberfläche in 12 Sprachen

**Files:**
- Create: `src/components/onboarding/Onboarding.js`, `Onboarding.css`, `OnboardingStep.js` (Hülle: Inhalt, Fußzeile mit Punkten und Knopf), `IntroSteps.js` (O1–O3), `PermissionSteps.js` (M1, M2, M3, M1b), `Illustrations.js` + `Illustrations.css` (Timeline-Ausschnitt, Fenster mit Titel, Laptop mit Schloss, macOS-Liste, macOS-Dialog)
- Modify: `src/components/App.js` (Ansicht `'onboarding'`), `src/components/window/WindowTitleBar.js` (Props `showSettings = true`, `platform = process.platform`), `src/components/ui/Button.js` + `Button.css` (Prop `variant = 'ghost' | 'primary'`), `src/styles/tokens.css` (Block „Claude Design, noch nicht in Figma“), `src/styles/typography.css` (Stile für Titel 20/26/600 und Text 14/21, falls nicht vorhanden), alle 12 `src/locales/*.json`, `src/i18n/locales.test.js` (gleiche `<tag>`-Namen in allen Sprachen), `docs/design/figma-map.md`

**Interfaces:**
- Consumes: alle IPC-Kanäle und Events aus Task 5.
- Produces: Klassen `.wm-onboarding`, `.wm-onboarding-title`, `.wm-onboarding-text`, `.wm-onboarding-help`, `.wm-onboarding-caption`, `.wm-onboarding-dots`, `.wm-button--primary` (Task 7 nutzt sie in der Layout-Prüfung).

Aufbau, Abstände, Größen und Bewegung wie `docs/design/onboarding/onboarding-screens.dc.html` und `intro-prototype.dc.html`; Zuordnung der Variablen Spec §5.6. Kein Mauszeiger-Hardcode `#0d0d0d`/`#fff` ohne Token. `prefers-reduced-motion` schaltet alle Animationen ab. Bilder `role="img"` mit übersetztem `aria-label`. Knöpfe echte `<button>`, Links in Hilfezeilen echte `<button>` im Linkstil (lösen IPC aus, keine `href`).

Schlüssel (`onboarding.*`, deutsche Quelle; Englisch als Referenz in `en.json` sinngemäß gleich):

| Schlüssel | Deutsch |
| --- | --- |
| `pageOf` | `Seite {{current}} von {{total}}` |
| `next` | `Weiter` |
| `startTracking` | `Tracking starten` |
| `o1.title` | `Schön, dass du Missing Hours ausprobierst` |
| `o1.text` | `Die App merkt sich von selbst, woran du arbeitest. Am Abend siehst du, wo deine Stunden geblieben sind.` |
| `o1.imageLabel` | `Ausschnitt der Missing-Hours-Timeline` |
| `o1.sampleDocument` | `Angebot Miller & Co.docx` |
| `o1.sampleSheet` | `Stunden Q4.xlsx` |
| `o2.title` | `Was erfasst wird – und was nie` |
| `o2.text` | `Die App, die gerade vorn ist, und ihr Fenstertitel. Meist ist das der Name des Dokuments, der Betreff einer Mail oder die Webseite.` |
| `o2.sampleWindowTitle` | `Angebot Miller & Co.docx – Word` |
| `o2.imageLabel` | `Ein Fenster, dessen Titel „{{title}}“ markiert ist` |
| `o2.never` | `Nie: Tastatur, Screenshots, Inhalte deiner Dateien.` |
| `o3.title` | `Bleibt auf diesem Rechner` |
| `o3.text` | `Deine Daten verlassen diesen Rechner nie. Kein Konto. Einträge löschen sich nach 30 Tagen von selbst.` |
| `o3.imageLabel` | `Laptop mit Schloss` |
| `o3.openSource` | `Missing Hours ist Open Source · <github>GitHub</github>` |
| `m1.title` | `Wir brauchen noch deine Freigabe` |
| `m1.text` | `Damit Missing Hours die Fenstertitel lesen darf, braucht es in macOS die Freigabe „Bildschirmaufnahme“. Aufgenommen wird dabei nichts.` |
| `m1.button` | `Freigabe öffnen` |
| `m2.title` | `Missing Hours einschalten` |
| `m2.text` | `Die Systemeinstellungen sind schon offen. Schalter umlegen, dann will macOS dein Passwort oder Touch ID.` |
| `m2.listScreenAndAudio` | `Bildschirm- & Systemaudioaufnahme` |
| `m2.listScreen` | `Bildschirmaufnahme` |
| `m2.imageLabel` | `Skizze der macOS-Liste: Schalter bei Missing Hours wird eingeschaltet` |
| `m2.help` | `Klappt nicht? <reopen>Seite erneut öffnen</reopen> oder <add>App zur Liste hinzufügen</add>` |
| `m3.title` | `Kurz neu starten` |
| `m3.quitReopen` | `Beenden & erneut öffnen` |
| `m3.later` | `Später` |
| `m3.text` | `macOS zeigt jetzt dieses Fenster. Ein Klick auf „{{button}}“, dann geht’s los.` |
| `m3.dialogText` | `„Missing Hours“ kann erst nach dem Beenden auf den Bildschirm zugreifen.` |
| `m3.imageLabel` | `Skizze des macOS-Dialogs mit markiertem Knopf „{{button}}“` |
| `m3.help` | `Kein Fenster gesehen? <relaunch>Selbst neu starten</relaunch>` |
| `m1b.title` | `Wir brauchen erneut deine Freigabe` |
| `m1b.text` | `macOS fragt regelmäßig nach, ob Missing Hours die Fenstertitel weiter lesen darf. Bis du die Freigabe erneuerst, wird nichts aufgezeichnet.` |
| `m1b.kept` | `Deine bisherigen Einträge bleiben erhalten.` |
| `m1b.button` | `Freigabe erneuern` |

macOS-Begriffe (`m1.text`, `m2.list*`, `m2.text`, `m3.quitReopen`, `m3.later`, `m3.dialogText`) in jeder Sprache so, wie macOS sie dort zeigt (Spec §5.7). Unsichere Begriffe in der Übergabe auflisten.

Ablauf im Renderer:
- `App.js` fragt beim Start `get-onboarding-state`; `screen !== null` → Ansicht `'onboarding'` mit diesem Screen; hört auf `onboarding-show`/`onboarding-done`.
- O1 → O2 → O3. O3-Knopf: `o3Action === 'startTracking'` → Text `startTracking`, ruft `onboarding-intro-done` dann `onboarding-start-tracking`, danach Ansicht `'day'`. Sonst Text `next`, ruft `onboarding-intro-done`, weiter zu M1.
- M1/M1b-Knopf → `screen-permission-request`, weiter zu M2. M2: alle 2 s `screen-permission-status`; `granted` oder `window` `focus` nach dem Öffnen der Systemeinstellungen → M3. Hilfe-Links: `screen-permission-open-settings` bzw. `screen-permission-request`. M3-Link → `app-relaunch`.
- Kein Einstellungsknopf in der Titelleiste während des Onboardings; Plattform aus `get-onboarding-state` an `WindowTitleBar` (für die Vorschau).

- [ ] **Step 1: Failing test** `src/i18n/locales.test.js`: neue Prüfung „gleiche `<tag>`-Namen je Schlüssel in allen Sprachen“; dazu die Schlüssel oben zuerst nur in `en.json` → Test meldet fehlende Schlüssel in 11 Sprachen. Run `npx jest src/i18n/locales.test.js` → FAIL.
- [ ] **Step 2: Übersetzungen** in alle 12 Dateien → Run → PASS.
- [ ] **Step 3: Tokens, Typografie, `Button`-Variante** (Spec §5.6, Tabelle). Neue Tokens mit hellem und dunklem Wert.
- [ ] **Step 4: Komponenten** und `App.js`/`WindowTitleBar.js` wie oben; Bewegung wie im Prototyp.
- [ ] **Step 5: Ansehen.** `npm run build`, dann je `npx electron . --mock-data --onboarding=<screen>` für alle 7 Screens (M-Screens und O3-Mac mit `--onboarding-platform=darwin`), hell und dunkel, mit dem Design vergleichen. Für Agenten: über `scripts/lib/launch-app.js` (Playwright) Screenshots ziehen und ansehen.
- [ ] **Step 6: `docs/design/figma-map.md`**: Abschnitt „Onboarding (Claude Design, nicht in Figma)“: Screen → Datei → Klassen, Liste der neuen Tokens.
- [ ] **Step 7: Run** `npm test` → grün.
- [ ] **Step 8: Commit** `feat: onboarding screens in all 12 languages`

---

### Task 7: Screenshots und Layout aller Onboarding-Screens in allen Sprachen

**Files:**
- Modify: `scripts/screenshots.js`, `scripts/lib/layout-check.js`, ggf. `src/main/windowMode.ts` (`ONBOARDING_WINDOW`), Onboarding-CSS, Übersetzungen (kürzen vor Design ändern)

**Interfaces:**
- Consumes: Flags und Klassen aus Task 5/6.

- [ ] **Step 1: Layout-Prüfung erweitern.** Einzeilige Onboarding-Texte (`.wm-button-label` deckt Knöpfe ab; dazu `.wm-onboarding-help`, `.wm-onboarding-caption`, Beschriftungen der Skizzen) in `CHECKED_TEXT`. Neue Prüfung für mehrzeilige Texte (`.wm-onboarding-title`, `.wm-onboarding-text`): dürfen umbrechen, aber nicht abgeschnitten, nicht außerhalb des Fensters, nicht verdeckt.
- [ ] **Step 2: Aufnahmen** je Sprache, hell und dunkel: `onboarding-o1`, `-o2`, `-o3-windows`, `-o3-mac`, `-m1`, `-m2`, `-m3`, `-m1b` (eigener App-Start je Screen mit `--mock-data --onboarding=…`, Mac-Screens mit `--onboarding-platform=darwin`). Bei O1 warten, bis die Start-Animation fertig ist (oder `prefers-reduced-motion` emulieren).
- [ ] **Step 3: Run** `npm run screenshots` → alle 12 Sprachen ohne Fehler. Bei Fehlern: zuerst Übersetzung kürzen; reicht das nicht, `ONBOARDING_WINDOW` für alle einheitlich erhöhen (Spec §5.4).
- [ ] **Step 4: Bilder ansehen** für `de`, `pl`, `ja`, `zh-Hant` (alle Onboarding-Screens, hell und dunkel).
- [ ] **Step 5: Commit** `test: screenshots and layout check for the onboarding`

---

### Task 8: Mac-Test-Builds auf GitHub Actions mit Selbsttest

**Files:**
- Modify: `package.json` (`build.mas`, ggf. `build.mac`, npm-Skript `dist:mac-test`), `src/main/main.ts` (Flag `--smoke-test` ganz oben, vor Migration und Instanz-Sperre)
- Create: `resources/entitlements.mas.plist`, `resources/entitlements.mas.inherit.plist`, `scripts/mac-adhoc-sign.mjs`, `src/main/smokeTest.ts`, `.github/workflows/mac-test-build.yml`, `docs/MAC-TEST-ANLEITUNG.md`

**Interfaces:**
- Consumes: `ActiveWindowWatcher` (Task 1), `buildVariant` (Task 4), `createAutoLauncher` (Task 4).
- Produces: `runSmokeTest(): Promise<SmokeTestReport>` mit `SmokeTestReport = { mas: boolean; app: string | null; hasTitle: boolean; status: ActiveWindowQueryStatus; screenAccess: ScreenAccess; loginItem: { afterEnable: unknown; afterDisable: unknown } }`, ausgegeben zwischen `===SMOKE-TEST-BEGIN===` und `===SMOKE-TEST-END===`.

Vorlage für Signieren, Entitlements und Workflow: Branch `spike/mac-sandbox`, Dateien `spikes/mac-sandbox-probe/build.mjs`, `entitlements/*.plist`, `.github/workflows/mac-sandbox-probe.yml` (`git show spike/mac-sandbox:<pfad>`).

- [ ] **Step 1: Selbsttest.** `src/main/smokeTest.ts`; in `main.ts` bei `--smoke-test` als Erstes `app.setPath('userData', <temp>)`, keine Migration, kein Fenster, kein Onboarding, keine Aufzeichnung, nach der Ausgabe `app.quit()`. Kein Titeltext in der Ausgabe.
- [ ] **Step 2: electron-builder `mas`.** Entitlements wie Spec §5.2 (Eltern: `app-sandbox`, `application-groups` `MHPROBE000.<appId>.sandboxtest`; Kinder: `app-sandbox`, `inherit`), `ElectronTeamID` `MHPROBE000`, Test-Bundle-ID `<appId>.sandboxtest`, Name „Missing Hours Sandbox-Test“, ohne Signatur durch electron-builder. Geht das nicht ohne Identität: `@electron/packager` wie in der Probe und im Commit begründen.
- [ ] **Step 3: `scripts/mac-adhoc-sign.mjs <app-path> [--entitlements <parent> --child-entitlements <child>]`**: Reihenfolge wie `build.mjs` der Probe, danach `codesign --verify --deep --strict`.
- [ ] **Step 4: Workflow** `mac-test-build.yml` (`workflow_dispatch`, `push` auf `feat/mac-app-store`): `npm ci`, `npm run build`, beide Varianten × arm64/x64 bauen und signieren, prüfen dass `app.asar.unpacked/node_modules/active-win/main` existiert, Rechner öffnen, beide arm64-Varianten mit `--smoke-test` starten (90 s Wächter), fehlschlagen wenn `app` null ist, ZIPs (`ditto`) und Ausgaben als Artefakt `mac-test-build` hochladen.
- [ ] **Step 5: Tester-Anleitung** `docs/MAC-TEST-ANLEITUNG.md` (Deutsch, wie Spec §8 und §5.2: welche ZIP, `xattr -dr com.apple.quarantine`, Ablauf, `tccutil reset ScreenCapture <bundle-id>`, was als Screenshot zurück).
- [ ] **Step 6: Push und Lauf prüfen.** `git push -u origin feat/mac-app-store`, `gh run watch` auf den Lauf von `mac-test-build.yml`. Erwartet: grün, beide Selbsttests mit Programmname, `mas: true` bei der Sandbox-Variante, Artefakt mit 4 ZIPs. Bei Fehlern Logs lesen, beheben, erneut pushen.
- [ ] **Step 7: Run** `npm test` → grün.
- [ ] **Step 8: Commit** `ci: Mac test builds (sandbox and normal) with a smoke test` (Commits aus Step 6 entsprechend `fix:`/`ci:`).

---

### Task 9: Doku nachziehen

**Files:**
- Modify: `docs/MAC-APP-STORE.md`, `docs/Engineering Design Dokument.md`, `docs/User Requirements.md`, `CLAUDE.md`, `README.md`, `PRIVACY.md`

- [ ] **Step 1:** Inhalte nach Spec §5.8. `PRIVACY.md` nur dann mit „kein Bild aufgenommen“, wenn Task 1 Step 1 das bestätigt hat. CLAUDE.md-Modultabelle: `Onboarding.ts`, `ScreenPermissionMonitor.ts`, `screenPermission.ts`, `onboardingIpc.ts`, `windowMode.ts`, `variant.ts`, `autoLaunch.ts`, `smokeTest.ts`, `src/components/onboarding/`, Workflow und Signier-Skript; Doku-Tabelle: `docs/design/onboarding/`, `docs/MAC-TEST-ANLEITUNG.md`.
- [ ] **Step 2: Run** `npm test` → grün.
- [ ] **Step 3: Commit** `docs: Mac App Store variant, onboarding and screen permission`
