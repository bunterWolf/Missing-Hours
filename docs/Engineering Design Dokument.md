# Engineering Design Document: Missing Hours - Automatic time tracking made easy and free

## Glossar

- **Heartbeat**: Ein zeitbasierter Datenpunkt, der alle 30 Sekunden erfasst wird und den aktuellen Systemzustand dokumentiert.
- **Watcher**: Modulare Komponenten, die spezifische Systemzustände überwachen (z.B. aktives Fenster, Benutzeraktivität).
- **Aggregation**: Prozess der Zusammenfassung von Heartbeat-Daten in 15-Minuten-Intervalle für die Timeline-Darstellung.

## 1. Introduction

Missing Hours is an Electron-based desktop application designed to track and analyze user activity on a computer. The application follows a main process/renderer process architecture connected through IPC communication.

## 1. System Architecture

### 1.1 Overview

Missing Hours is an Electron-based desktop application designed to track and analyze user activity on a computer. The application follows a main process/renderer process architecture connected through IPC communication.

### 1.2 Architectural Components

```
┌─────────────────────────────────────────────────────────┐
│                    Electron Application                 │
├─────────────────┬─────────────────────┬─────────────────┤
│                 │                     │                 │
│  Main Process   │  IPC Communication  │ Renderer Process│
│   (main.ts)     │                     │   (index.html)  │
│                 │                     │                 │
├─────────────────┴─────────────────────┴─────────────────┤
│                                                         │
│                  Data Management                        │
├─────────┬───────────────────┬────────────┬─────────────┤
│         │                   │            │             │
│Activity │ Heartbeat-Manager │  Watchers  │ Persistence │
│ Store   │                   │ (Modules)  │             │
│         │                   │            │             │
└─────────┴───────────────────┴────────────┴─────────────┘
```

### 1.3 Key Components

1. **Electron Framework**: Provides cross-platform support.
2. **Main Process**: Central coordination hub and backend.
3. **Renderer Process**: User interface and visualization.
4. **Activity Store**: Core for storing, processing, and aggregating activity data.
5. **Heartbeat-Manager**: Manages heartbeats and request information from watcher.
6. **Watcher Modules**: Provide Information about user actions (active window, inactivity).

## 2. Component Design

### 2.1 Main Process (main.ts)

#### 2.1.1 Responsibilities

- Initializes the application
- Manages windows
- Registers IPC handlers
- Coordinates ActivityStore and WatcherManager instances
- Decides at start whether recording may begin (onboarding state and, on macOS, the screen recording permission, see 2.6); before that no heartbeat is created
- Knows the build variant (`variant.ts`): Microsoft Store, Mac App Store (sandbox, no own updater) or download
- Handles graceful shutdown and cleanup

### 2.2 ActivityStore

#### 2.2.1 Responsibilities

- Manages and persists activity data/heartbeats
- Cleans up outdated records
- Creates and updates the Day Summary
- Aggregates heartbeat data into aggregated timeline events based on user-selected interval (5, 10, or 15 minutes)
- Ensures proper event ordering and overlap handling based on priority

#### 2.2.2 Data Model

```
{
  version: 1,
  startTime: timestamp,
  lastCleanup: timestamp,
  aggregationInterval: 15, // can be 5, 10, or 15 (minutes)
  days: {
    ["YYYY-MM-DD"]: {
      heartbeats: [
        {
          timestamp: number,
          data: {
            teamsMeeting: false | { title, status }, // legacy, never set (see 2.4.3)
            userActivity: "active" | "may_be_inactive" | "inactive",
            appWindow: {
              app: string,
              title: string
            }
          }
        }
      ],
      aggregated: {
        summary: {
          activeTrackingDuration: number,
          totalActiveDuration: number,
          totalInactiveDuration: number,
          totalMeetingDuration: number, // legacy, always 0 (see 2.4.3)
          appUsage: { [appName: string]: number } // active duration per app, in ms
        },
        timelineOverview: [
          {
            timestamp: number,
            duration: number,
            type: "appWindow" | "inactive", // "teamsMeeting" is legacy (see 2.4.3)
            data: {
              ...
            }
          }
        ]
      }
    }
  }
}
```


#### 2.2.3 Aggregation for Timeline Overview

The Aggregation is critical and can easily create unwanted outcomes. This section of the App needs detailed documentation and should be test-driven programmed.

Activities
- Heartbeats are aggregated into activities in configurable time intervals (5, 10, or 15 minutes)
- The default interval is 15 minutes
- An activity always starts or ends at fixed times based on the chosen interval:
  - 15-minute intervals: XX:00 - XX:15 - XX:30 - XX:45
  - 10-minute intervals: XX:00 - XX:10 - XX:20 - XX:30 - XX:40 - XX:50
  - 5-minute intervals: XX:00 - XX:05 - XX:10 - XX:15 - ... - XX:55
- An activity is calculated when its end time is reached. Aggregation can also run mid-interval (app start with autosaved heartbeats, resuming tracking, changing the interval); the still-running interval is then skipped (`TimelineGenerator.generateActivities` compares the interval end with the current time) and is only shown as the renderer's running block.

Activity Aggregation
- Contains all heartbeats within the activity's time window
- Heartbeats must exist for at least half of the activity duration for an activity to be created. If not - there is not activity for this timeframe.
- Reduces each heartbeat to a data type:
  - Inactive: If userActivity is inactive
  - appWindow: If the user is not inactive
- Sets the activity type to the type that occurs most frequently in the heartbeats: "appWindow" | "inactive"
  - First, "inactive" is weighed against "appWindow" (all windows together). "inactive" needs a strict majority; on a tie, "appWindow" applies.
  - Within "appWindow" the block shows the most frequent window (on a tie, the one occurring first).

Absences
An absence lasts from the last input (mouse or keyboard, as `powerMonitor.getSystemIdleTime()` measures it) to the next input. The threshold is 10 minutes (`ABSENCE_THRESHOLD_MS`, one constant).
1. Shorter than 10 minutes: counts as work (accidental lock, short break, a meeting without mouse use).
2. 10 minutes or longer: it is a break. The awake time without input is retroactively set to `inactive`, starting with the first heartbeat without input (formerly `may_be_inactive`). This reaches back into every affected day (midnight, several days) and stops at the first `active` heartbeat.
3. System sleep is not tracked. It shows up as a gap in the timeline (not inactive, not a "sleep" section) and counts neither as active, inactive nor tracked.
4. Sleep does count toward the duration of the absence, because it proves the user was away. Example: 8 min without input, then 10 min sleep = 18 min absence: 8 min inactive, followed by a 10 min gap. The store remembers the `powerMonitor` `suspend` in memory only (`markSuspend`); at the first heartbeat afterwards it measures from the last `active` heartbeat before the suspend to the input (one minute before the heartbeat if that heartbeat is `active`, since `active` means under 60 s idle). Input within the last minute before the sleep (system idle time under 60 s at the suspend) ends the absence at the sleep, so the suspend is not remembered. `startTracking`/`pauseTracking` discard it, and it is not wired in `--mock-data` mode.
5. Locking the screen or sleeping starts no break and ends no absence by itself. Only the duration until the next input decides.
6. The app does not need to know who triggered sleep. If the system sleeps due to inactivity, there is awake idle time before it, which becomes inactive by rules 2 and 4. If the user closes the lid, there is no such time and only the gap remains.
7. Absences may span midnight and several days (e.g. Friday evening until Monday): the retroactive conversion reaches into each affected day.

Heartbeat gaps longer than 2 minutes (`MAX_HEARTBEAT_GAP_MS`) caused by Missing Hours not running, a crash, shutdown or paused tracking end the backward conversion; only a system-sleep gap (detected via the `powerMonitor` `suspend` event) counts toward the absence.

Merging Activities
After an activity is updated or created in the timeline data, it's checked whether consecutive activities with the same content can be merged.
- If activities are identical in type and data and follow each other chronologically, they are combined into a single activity
- This applies to all consecutive activities - not just 2.

Summary calculation
After an activity change, the summary times are updated. These are not based on the heartbeats, but are determined from the activities, their types, and the corresponding duration.

### 2.3 Heartbeat-Manager

#### 2.3.1 Responsibilities

- Creates heartbeats in a fixed interval at :15 and :45 seconds of every minute (therefore every 30 seconds)
- Collects heartbeat data from watcher modules - See ActivityStore Data Structure
- Forwards heartbeats to the ActivityStore
- Supports pause/resume operations

### 2.4 Watcher Modules

#### 2.4.1 Active-Window-Watcher
- Returns the currently active window
- Uses `active-win` for cross-platform support
- macOS: loads `active-win`'s `lib/macos.js` directly (the package entry also loads its Windows part, whose empty macOS addon fails to load) and calls it with `accessibilityPermission: false`. Window titles on macOS need the **Screen Recording** permission; the helper only creates a 1x1 `CGDisplayStream` to test it and never starts it, so no image is recorded (details: `docs/MAC-APP-STORE.md`)
- Without that permission the helper exits with an error; the watcher reports it as its own state (`screenRecordingMissing`), not just as `null`

#### 2.4.2 Inactivity-Watcher
- Detects if user is performan an mouse or keyboard action between requested heartbeats
- Return "active" if the system idle time is below 60 s
- Return "may-be-inactive" if the system idle time is 60 s or more (and below 600 s)
- Return "inactive" if the system idle time is 600 s (10 minutes) or more


#### 2.4.3 Teams-Meetings-Watcher (disabled)
Teams meetings are no longer a pursued feature. The watcher (`src/watchers/TeamsMeetingsWatcher.js`) is not wired into `HeartbeatManager`, so no heartbeat has `teamsMeeting` set. The aggregation never creates a `teamsMeeting` activity; only the merge check and the day summary in `TimelineGenerator` (`totalMeetingDuration`, always 0) and the title in `TimelineEvent.js` still know the type. Removing these remnants is a separate, test-driven change.

### 2.5 Renderer Process (React)

#### 2.5.1 Responsibilities
- Displays aggregatedActivity data
- Allows user interaction (pause/resume, date selection)
- Is very minimal    

#### 2.5.2 UI Structure
- Uses minimal **React**, written as plain JavaScript (`src/components/**/*.js`)
- No third-party UI libraries or routing (no React Router)
- Styling is done using **plain CSS files**, editable directly by designers. Design tokens (colors, sizes) live only in `src/styles/tokens.css` and mirror the Figma variables 1:1; text styles are in `typography.css`, reset and bundled Inter font in `base.css`. Component CSS uses only `var(--…)` tokens plus named constants (with Figma node id) at the top of the file. See `docs/design/figma-map.md` for the mapping Figma -> code and the update checklist.
- Theme: the CSS follows `prefers-color-scheme`; the main process sets `nativeTheme.themeSource` from the appearance setting (Auto / Light / Dark, see 2.5.2.3), so there is no theme logic in the CSS
- One component in code corresponds to one Figma component (same name, Figma node id in the file header)
- The window is frameless with a custom title bar and starts at 437 x 549 (content size; the Figma frame 387 x 499 plus 50 px, so longer translations fit), minimum 387 x 360. The title bar holds the settings button (`…`, left of minimize; on macOS at the right end) besides the window controls

```
src/components/
  App.js             Shell: loads data, switches between Day View and Settings view
  window/            WindowTitleBar
  toolbar/           Toolbar, DateNav, IntervalPicker, TrackingButton
  timeline/          Timeline, TimelineHourGrid, TimelineEvent, timelineGeometry.js (pure functions),
                     eventColors.js, useAppIcon, useCurrentActivity, useColorScheme
  footer/            Footer, DaySummary
  settings/          SettingsView, SettingRow
  onboarding/        Onboarding, IntroSteps, PermissionSteps (first-start screens)
  ui/                Button, Toggle, Icon, TrackingDot
```

##### 2.5.2.1 Toolbar
- **Date navigation** with friendly labels ("Today", "Yesterday"): arrow buttons (previous/next day) and the date text; "next" is disabled on the current day
- **Interval selector**: a trigger button showing the current interval (5m, 10m, 15m). A click opens it in place into a pill *Zoom 15m · 10m · 5m* (no popup; the label *Zoom* names what the choice changes) that grows to the left over the date, which fades out over 48 px; the toolbar does not shift. A choice applies and closes the pill at once; an outside click or Esc closes without change, arrow keys move the selection. There is no Figma design for the pill yet.
- **Tracking button** to pause or start tracking (states *Tracking* with a pulsing dot, and *Paused*)

#### 2.5.2.2 Content: Timeline

##### A. Grundlegende Anforderungen
1. **Zeitliche Darstellung**
   - Vertikale Timeline mit Stundenlinien, Stunden-Labels und Halbstunden-Markern
   - Stundenhöhe = 24 px × 60 / Intervall, also 288 px (5m), 144 px (10m), 96 px (15m)
   - Angezeigt wird nur der Bereich mit Aktivität (`getTimeRange`): vom Start des ersten bis zum Ende des letzten Blocks, laufender Block einbezogen; Grenzen 0–24 Uhr. Den optischen Abstand oben und unten liefert allein der 30-px-Innenabstand des Scroll-Containers (Figma), es gibt keinen zusätzlichen Zeitpuffer. Ist der Inhalt kürzer als das Fenster, wächst der Bereich in ganzen 24-px-Blockschritten (nach unten, ab Mitternacht nach oben), bis er das Fenster füllt, aber nie darüber hinaus, sodass kein leeres Scrollen entsteht. Weil Blöcke auf Intervallgrenzen beginnen und px/min = 24 / Intervall ist, liegen alle Events und Rasterlinien auf ganzen Pixeln. Die Berechnung steckt in den reinen Funktionen von `timelineGeometry.js` (getestet in `timelineGeometry.test.js`).
   - Raster (`getGridMarks`): Stundenlinie mit Label zu jeder vollen Stunde, Halbstunden-Marker zu jeder :30, innerhalb des Bereichs.
   - Event-Position: `top = (Startminute − Bereichsanfang in Minuten) × px/min + 1 px`, `height = max(14, Dauer × px/min)`. Die Lücke zwischen benachbarten Events entsteht durch den 1-px-Rand in `--surface` an jedem Event. Wie in Figma nimmt dieser Rand keinen Platz ein und liegt über dem Inhalt (verdeckt das äußerste Pixel des inneren Rands und des App-Farb-Overlays).

##### B. Event-Darstellung

1. **Event-Block Informationen**
   - App-Fenster: App-Icon, Anwendungsname und Fenstertitel, Dauer. Hintergrund und Textfarbe werden in `eventColors.js` (`eventPalette`) in OKLCH berechnet: Der Farbton kommt aus dem App-Icon, Helligkeit und Farbstärke aus den `--event-*`-Tokens, sodass alle Apps gleich hell wirken. Bei Theme-Wechsel werden sie neu bestimmt. Standard-Event als Fallback: Ohne eigenes App-Icon wird kein Icon angezeigt, und ohne Icon oder Markenfarbe gilt die Farbe `--event-default`. Das Icon wird unter Windows direkt aus der Exe gelesen (`src/main/appIcon.ts`), weil `app.getFileIcon` PNG-Icon-Frames in der Chromium-Sandbox nicht lädt.
   - Inaktive Zeiten: Standardisierte Beschreibung auf `--surface` mit CSS-Schraffur
   - Laufender Block (nur „Heute“, nur bei aktivem Tracking): Intervall-Block ab der aktuellen Intervallgrenze, pulsierender Punkt, Titel „App · Fenstertitel“ des letzten Heartbeats (siehe §3.3), wird jede Minute neu berechnet
   - Einheitliche Blockbreite unabhängig vom Inhalt, Dauer in benutzerfreundlichem Format
   - Teams-Meeting-Events werden nicht mehr verfolgt (Abschnitt 2.4.3)

##### C. Interaktives Verhalten

1. **Echtzeit-Updates**
   - Nahtlose Integration neuer Events
   - Keine Neuladung bei Datenaktualisierung
   - Tageswechsel bei offener App (meist über Nacht im Ruhemodus): Die Datumsnavigation prüft alle 15 s, beim Fokus des Fensters und bei jeder Datenaktualisierung, ob ein neuer Tag begonnen hat (`applyDayChange` in `src/components/dayChange.js`, getestet in `dayChange.test.js`). Der neue Tag kommt in die Liste der Tage. Wer „Heute“ angesehen hat, landet auf dem neuen Tag; ein bewusst gewählter vergangener Tag bleibt stehen. Ein Neustart ist dafür nicht nötig

2. **Scroll-Verhalten**
   - Der Timeline-Container scrollt nativ (eigene 14-px-Scrollbar)
   - Beim Öffnen und beim Wechsel auf „Heute“ scrollt die Timeline **einmal** zum laufenden Block, danach nur noch der Nutzer
   - Beibehaltung der Scroll-Position bei Updates

3. **Blöcke auswählen und Zeit summieren** (Claude Design Canvas, Artboard „Auswahl Kalkulation · Klick-Dummy“)
   - Zweck: Beim Übertragen in die Zeiterfassung mehrere Blöcke anklicken und ihre Gesamtdauer ablesen, statt im Kopf zu rechnen
   - Ein Klick wählt einen Block aus oder ab, mehrere Blöcke nacheinander möglich; auch inaktive Blöcke. Der laufende Block ist nicht wählbar
   - Beim Drücken wird der Block-Hintergrund dezent heller (20 % Weiß); gezählt wird erst beim Loslassen auf demselben Block, Wegziehen bricht ab (auch beim Abwählen)
   - Ausgewählt: 2-px-Rahmen in der Textfarbe des Blocks, nach innen gelegt; der 1-px-Rand in `--surface` bleibt, damit die Lücke zwischen Blöcken erhalten bleibt
   - Doppelklick wählt nur diesen Block, Escape oder das × in der Pille hebt die Auswahl auf. Tageswechsel und Zoom-Wechsel leeren sie
   - Unten in der Timeline zeigt eine Pille („Ausgewählt“ bzw. „3 ausgewählt“) die Summe der Dauern. Sie wird bei jeder Darstellung aus den gerade angezeigten, ausgewählten Blöcken berechnet: Wächst ein Block durch Zusammenführen, wächst die Summe mit; verschwindet ein Block durch Neuberechnung, fällt er aus der Auswahl. Ein Block wird über seine Startzeit erkannt (`src/components/timeline/blockSelection.js`, getestet in `blockSelection.test.js`)

##### D. Responsive Design

1. **Bildschirmanpassung**
   - Flexible Höhenanpassung (Fenster frei skalierbar, Mindestgröße 387 x 360)
   - Beibehaltung der ausgewählten Aggregationsintervall-Proportionen (5, 10 oder 15 Minuten)

2. **Wiederherstellung**
   - Automatische Wiederherstellung nach Verbindungsabbrüchen
   - Erhaltung des Anzeigestatus bei Fehlern
   - Nahtlose Fortsetzung der Aktualisierungen

#### 2.5.2.3 Footer and Settings view
- **Footer**: the centered day summary *Active · Inactive · Tracked*, calculated from the aggregated summary data. The Settings view is opened (and closed again) with the `…` button in the title bar.
- **Settings view** (replaces the former settings modal, same window; the back arrow returns to the Day View): rows without dividers (design: Claude Design canvas, artboard "Einstellungen · alle Vertriebswege und Zustände"; a row without a toggle starts flush left). Auto-launch per build: a toggle in the downloads (text names the computer, or the Mac on macOS); in the Microsoft Store package no toggle but a sentence for the state of the package's startup task (on or off, read from the registry in `src/main/startupTask.ts`, read again when the window gets the focus) and a "Windows Settings" button that opens the startup apps page. Beta-release toggle (not in the Store builds). Automatic deletion of older tracking data: toggle plus number of days ("After [30] days", whole days 1 to 999, saved as `dataRetentionEnabled` / `dataRetentionDays` in `settings.json`, default on with 30 days; an empty field or 0 returns to the last value). A change that would delete stored days (shorter, or turning it on) first shows a question in the style of the error row with the number of days and their range; only "Delete now" saves and deletes, "Cancel" keeps the old setting. Longer or off never deletes anything (IPC `get-data-retention`, `preview-data-retention`, `set-data-retention`; the renderer drops deleted days from the date navigation via `activity-days-deleted`). Appearance (title, below it Auto / Light / Dark across the whole row; saved as `themeMode` in `settings.json`; the main process applies it to `nativeTheme.themeSource` before the window paints, so `prefers-color-scheme` and the window background follow; IPC `get-theme-mode` / `set-theme-mode`), the website link `www.missing-hours.app` (not translated, like the product name; a click asks the main process via IPC `open-website` to open the fixed URL in the browser) and app version. There is no storage-location setting any more (removed in `0.0.2-beta.11`); a folder chosen in an older version stays in use.

#### 2.5.3 Internationalization (i18n)

All UI texts come from i18next (`src/i18n/index.js`), one JSON file per language in `src/locales/`.
Rules for changes are in CLAUDE.md, section "Multilingual".

- **Languages (12):** `en` (reference and fallback), `de`, `fr`, `es`, `it`, `pt-BR`, `nl`, `pl`, `ja`, `ko`,
  `zh-Hans`, `zh-Hant`. No right-to-left languages yet (the layout is not mirrored). The Microsoft Store
  package lists the matching package languages (`package.json` `build.appx.languages`).
- **UI language** (`resolveLanguage` in `src/i18n/languages.js`): the first supported language among
  `--lang=<locale>` (command line, for screenshots and testing), the Windows display languages in order
  (`app.getPreferredSystemLanguages()`), `app.getLocale()` and `navigator.language`; otherwise English.
  Chinese goes by script, without one by region (`TW`, `HK`, `MO` → `zh-Hant`, otherwise `zh-Hans`); every
  Portuguese variant → `pt-BR`. `<html lang>` is set to the UI language (screen readers, and the right CJK
  glyphs, since Chinese and Japanese share code points).
- **Formats:** dates and times use the UI language with the system region (`app.getSystemLocale()`, or the
  region of `--lang`), e.g. English UI on a German system → `en-DE`: English month names, 24-hour clock.
  The hour labels of the timeline show `09:00` on a 24-hour clock and only the hour on a 12-hour clock
  (`9 AM`, `오전 9시`), because the gutter is narrow. The toolbar date is one Intl pattern
  (`timeFormats.dateLabel`, `src/i18n/formats.js`), so every language keeps its own order and punctuation
  (`9月24日火曜日`, `mardi 24 sept.`): weekday in full (short only in Portuguese, where "segunda-feira" does
  not fit), month short, no year (by default only the last 30 days are kept; with a longer automatic deletion or none the year can be ambiguous, an open point). That is what
  fits next to the tracking button.
- **Durations** (`formatDuration` in `src/i18n/duration.js`): whole minutes rounded down, hours = minutes / 60
  rounded down, empty or invalid → 0 minutes; the wording comes from `timeFormats.durationHoursMinutes` and
  `timeFormats.durationMinutes`, compact by intent (`1h 15m` in German and English, `1h 15min`, `1時間15分`).
  Only the presentation is translated; the numbers are the same in every language.
- **Tests:** `src/i18n/locales.test.js` (every language has exactly the keys and placeholders of `en`, no
  empty texts, every language in the Store package), `languages.test.js`, `duration.test.js`.
- **Layout check:** `npm run screenshots` (`scripts/screenshots.js`) starts the app with sample data per
  language in the region of its package language, with its own temporary userData folder, and saves
  today, the sample day (tracking and paused), the open zoom choice, a long day (the language's widest date
  label and long footer values, set in the page only), the settings and the settings as in the Store
  package, light and dark, to `screenshots/<lang>/`. It fails on texts that are cut off (measured unrounded,
  also by a clipping container; buttons keep their padding), wrap, or are covered. In mock data mode the
  tracking button only switches a flag in the main process, so both of its states can be checked.

#### 2.5.4 Development & Debugging

- All components written as plain JavaScript React functional components (the backend is TypeScript)
- Use of `console.log` and browser dev tools for debugging
- IPC from the renderer uses `ipcRenderer` directly (`invoke` for queries, `on` for events) in `App.js` and small hooks
- Minimal Webpack/Build config to reduce overhead
- Directory structure is flat and easy to follow:
    
    ```
    src/
      ├── main/              # Electron main process
      ├── renderer/          # React entry (index.html / index.js)
      ├── i18n/              # i18next setup, language detection, formats (see 2.5.3)
      ├── locales/           # One JSON file per UI language
      ├── components/        # React components by area (ui, window, toolbar, timeline, footer, settings, onboarding)
      ├── styles/            # tokens.css, typography.css, base.css
      ├── assets/            # logos and SVG icons (assets/icons)
      ├── watchers/          # Watcher implementations
      ├── store/             # ActivityStore logic, ActivityIpc (IPC bridge)
    ```
    
### 2.6 Onboarding and screen permission

New users see an onboarding before anything is recorded (App Review guideline 2.5.14 asks for explicit consent; it also fits the app's privacy promise). It is part of the main window (view `'onboarding'` next to `'day'` and `'settings'`, `src/components/onboarding/`), with a fixed content size of 380 x 478 (`windowMode.ts`); afterwards the normal window (437 x 549, minimum 387 x 360) returns.

**Screens.** O1 what the app does, O2 what is recorded, O3 where the data stays, O4 autostart (all platforms). On macOS then M1 "open permission", M2 "switch it on", M3 "restart", and M1b "renew permission" (permission taken back later). All texts exist in the 12 languages (`onboarding.*`).

```
New user, Windows download:  O1 > O2 > O3 > O4 [use autostart | continue without] > timeline (recording starts)
New user, Microsoft Store:   O1 > O2 > O3 > O4 [start tracking] > timeline (recording starts)
New user, macOS:             O1 > O2 > O3 > O4 [use autostart | continue without] > M1 > M2 > M3 > restart > timeline
macOS, permission already granted at O4:  O4 [either button] > timeline (no restart)
macOS, completed once, permission missing: M1b > M2 > M3
```

**Rules** (pure functions in `src/store/Onboarding.ts`, wired up in `src/main/onboardingIpc.ts`; tested):
- State in `settings.json`: `onboardingIntroDone` (O1-O4 seen) and `onboardingCompleted` (Windows: after O4; macOS: first start with the permission granted).
- **O4 autostart** (`autostartStep`): the Windows download and both Mac builds ask with two equal buttons, "use autostart" and "continue without" (only the color differs). The answer is saved as `autoLaunchEnabled` and switched in the system right away (`auto-launch` on Windows, login items on macOS), before the intro counts as done; a failure is logged and does not stop the onboarding. The buttons are the user's consent to autostart that the Mac App Store requires (guideline 2.4.5 iii) and, like "start tracking", the consent to recording. The Microsoft Store package cannot switch its startup task (Windows turns it on with the package), so its O4 only says that it starts with Windows, links to the "Startup apps" settings page and has the "start tracking" button.
- **Existing users skip it.** If `settings.json` or activity data exist and the fields were never saved, both flags become `true` (on macOS only `introDone`: `completed` means "the permission was there once"). An update must never stop recording for someone who already uses the app.
- **Recording starts only if** `onboardingCompleted` and, on macOS, the permission is granted (`mayRecord`); never with `--mock-data`. Before that no heartbeat exists.
- macOS permission: `getMediaAccessStatus('screen')` at start (`src/main/screenPermission.ts`); "open permission" asks via `desktopCapturer.getSources` (size 0 x 0, no image, result discarded) and opens System Settings; M2 polls every 2 s and moves on when the permission is reported or the window comes back to the front; M3 restarts the app.
- **Permission taken away while running** (`src/store/ScreenPermissionMonitor.ts`): only the active-win helper decides (it checks anew with every heartbeat). After 3 heartbeats in a row (about 90 s) with "screen recording missing" no heartbeat is stored any more (the time looks like "app not running", existing gap rules apply, no new aggregation rule), the window comes to the front with M1b. When the helper delivers a normal result again, storing resumes by itself. A manual pause stays as it was.

**Variants.** Mac App Store build (`process.mas`): sandbox, no `electron-updater`, no network entitlement; both Mac builds use `app.setLoginItemSettings` for autostart instead of `auto-launch` (`autoLaunch.ts`, default off). Fonts are bundled (`@fontsource/inter`), no Google Fonts.

**Self-test.** `--smoke-test` (`smokeTest.ts`) is for the CI Mac only: temporary userData, no window, nothing recorded; it prints the program name, whether a title came back, the permission state and the login item state as JSON (`.github/workflows/mac-test-build.yml`).

## 3. Data Flow

### 3.1 Activity Collection

```
OS Events -> Watcher -> Heartbeat -> ActivityStore-heartbeats -> ActivityStore-aggregeted-timelineOverview
```

### 3.2 Persistence

```
┌──────────────┐    ┌───────────────┐    ┌──────────────┐
│ ActivityStore│───>│ JSON.stringify│───>│ Filesystem   │
└──────────────┘    └───────────────┘    └──────────────┘
```

### 3.3 UI Communication

```
┌──────────────┐    ┌───────────────┐    ┌────────────┐
│ ActivityStore│───>│   IPC Channel │───>│ Renderer   │
└──────────────┘    └───────────────┘    └────────────┘
```

**Running block title:** The running timeline block shows no tracked data. Its title is a purely decorative phrase from the renderer (`TrackingStatusText`, `trackingPhrases` in `i18n.js`) that changes every 30 seconds and always opens with the plain tracking phrase, so no IPC is involved.

## 4. Technical Details

### 4.1 Persistence

- Stored as a JSON file inside `app.getPath('userData')`. The location can no longer be changed; older versions could, and a folder saved then in `settings.json` (`activityStoreDirPath`) stays in use so its data is not hidden
- The app was called Workmory before, so its old data folder is named `Workmory`. On start, `migrateLegacyUserData` (`src/store/UserDataMigration.ts`) copies `settings.json` and `chronflow-activity-store.json` from that folder into the new one, but only while the new folder has neither file; it never overwrites and leaves the old folder as a backup. If copying fails, the app keeps using the old folder so no tracked data is hidden.
- Compact JSON without indentation (since `1.2.0`; older indented files still load). Every save rewrites the whole file with all stored days, so indentation would make each write about 70 % larger
- Saved every 10 minutes while tracking (autosave), when tracking is paused, when the system goes to sleep (`markSuspend`; the PC may not wake up again), on a day change, when the zoom interval changes, on quit and on a Windows shutdown, restart or sign-out (the window's `session-end`; Electron emits no `before-quit` then). The end of an aggregation interval only aggregates and does not save; a crash or power loss while awake loses at most the last 10 minutes
- Written atomically (`src/store/writeFileAtomic.ts`, also for `settings.json`): the content goes to `<file>.tmp`, is flushed to disk and then replaces the file by a rename, so a crash or power loss while saving keeps the previous complete file instead of a broken one (which would be set aside on start and hide all stored days). A locked file (virus scanner, indexer) is retried briefly; if it stays locked the save fails, the previous file stays and the next save tries again. A leftover `.tmp` is ignored and overwritten
- Automatic deletion of older days as set in the settings (default 30 days, today included; can be turned off; rules in `src/store/DataRetention.ts`), at start and on a day change, at most once per calendar day

## 5. Dependencies

- **Electron** for app shell
- **React** (no router)
- **active-win** for active window tracking
- **Node.js fs/path** for file operations

## 6. Performance
- Daily data: up to ~1 MB for a day tracked around the clock (2,880 heartbeats), ~350 KB for a typical working day (measured 2026-11: 5.5 MB for 16 days)
- Automatic deletion after 30 days by default (adjustable, see 4.1)
- CPU usage: <2%. While the window is visible, the pulsing tracking dot costs most of it; it animates only `transform` and `opacity` (compositor), never width/height, which would relayout and repaint every frame (measured 2026-11: 9.4 s → 3.5 s CPU per minute). A minimized window costs almost nothing
- No incremental saves: each save writes the whole store (see 4.1)

## 7. Security & Privacy

- Local-only storage
- No network transmission
- UI transparency (tracking indicator)
- Nothing is recorded before the user went through the onboarding (see 2.6)
- macOS: the Screen Recording permission is used only so window titles are readable; no image is recorded

## 8. Extensibility
- Modular watcher system
- ~~Configurable save path (e.g., Google Drive folder)~~ removed in `0.0.2-beta.11`

## 9. Limitations
- macOS: window titles need the Screen Recording permission (no Accessibility permission needed); without it nothing is recorded (2.6). macOS 15 and newer may ask for it again regularly, whether reading titles triggers that is not yet known
- High-security apps may not be visible
- Inactivity detection may vary across devices

## 10. Testing
- Multi-OS verification
- Long-term testing
- Memory & performance profiling

## 11. Development Mode und Mock-Daten

### 11.1 Mock-Daten Integration

Zur Vereinfachung der Entwicklung und des Testens bietet die Anwendung einen speziellen Mock-Daten-Modus, der über eine Kommandozeilen-Flag aktiviert werden kann.

#### 11.1.1 Aktivierung

Der Mock-Daten-Modus kann über folgendes Kommando aktiviert werden:

```
npm start -- --mock-data
```

Für die Entwicklung mit automatischem Reload:

```
npm run dev:mock
```

#### 11.1.2 Verhalten im Mock-Daten-Modus

- Die Anwendung lädt einen vordefinierten Datensatz aus `public/mock-data.json` anstatt echte Aktivitäten zu verfolgen.
- Die Mock-Daten enthalten Beispieldaten für feste Testtage (z.B. `2024-01-01`, `2024-01-02`).
- Tracking-Kontrollen werden deaktiviert.
- Es gibt kein Onboarding. Mit `--onboarding=<o1|o2|o3|o4|m1|m2|m3|m1b>` (und optional `--onboarding-platform=darwin|win32|store`, `store` = O4 des Microsoft-Store-Pakets) zeigt die App genau diesen Screen in der festen Onboarding-Größe, ohne Einstellungen zu ändern, eine Freigabe anzufragen oder die Systemeinstellungen zu öffnen. Das Flag wirkt nur zusammen mit `--mock-data` (`npm run screenshots` nutzt es).
- Die UI zeigt durch visuelle Indikatoren an, dass Mock-Daten verwendet werden.
- Mock-Daten werden nicht auf der Festplatte gespeichert.
- Events werden nicht aufgezeichnet.

#### 11.1.3 Implementierung

Die Mock-Daten-Funktionalität ist folgendermaßen implementiert:

- `public/mock-data.json`: Enthält statische Beispieldaten im JSON-Format.
- Kommandozeilen-Flag wird im `main.ts` ausgewertet.
- Der `ActivityStore` erhält einen zusätzlichen Parameter `useMockData`.
- Bei aktiviertem Mock-Modus liest der `ActivityStore` die `public/mock-data.json` statt die `generateMockData` Funktion aufzurufen oder Daten aus dem persistenten Speicher zu laden.
- Sämtliche Tracking- und Speicheroperationen werden im Mock-Modus übersprungen.
- Die UI-Komponenten zeigen entsprechende Status-Hinweise an.

#### 11.1.4 Vorteile für die Entwicklung

- UI-Entwicklung ohne Warten auf echte Daten
- Konsistente Testumgebung mit vorhersehbaren Daten
- Demonstrationen und Präsentationen ohne echtes Tracking
- Keine Verfälschung der tatsächlichen Nutzungsdaten während der Entwicklung

## 12. Konfigurierbare Aggregationsintervalle

### 12.1 Übersicht

Die Anwendung unterstützt konfigurierbare Zeitintervalle für die Aggregation von Heartbeat-Daten in der Timeline. Der Benutzer kann zwischen 5-, 10- und 15-Minuten-Intervallen wählen, wobei die Standardeinstellung 15 Minuten beträgt.

### 12.2 Implementierungsdetails

#### 12.2.1 Benutzereinstellung

- Die Intervallauswahl wird als Intervall-Button in der Toolbar implementiert, der sich zur Auswahl-Pille „Zoom 15m · 10m · 5m“ aufklappt (siehe 2.5.2)
- Die Einstellung wird in der ActivityStore-Datenstruktur als `aggregationInterval`-Feld gespeichert
- Bei Änderung der Einstellung werden alle betroffenen Tage neu aggregiert

#### 12.2.2 Zeitliche Grenzen

Unabhängig vom gewählten Intervall werden Aktivitätsblöcke immer an festen Uhrzeiten begonnen und beendet, um eine konsistente visuelle Darstellung zu gewährleisten:
- 5-Minuten-Intervalle: XX:00, XX:05, XX:10, XX:15, XX:20, XX:25, XX:30, XX:35, XX:40, XX:45, XX:50, XX:55
- 10-Minuten-Intervalle: XX:00, XX:10, XX:20, XX:30, XX:40, XX:50
- 15-Minuten-Intervalle: XX:00, XX:15, XX:30, XX:45

#### 12.2.3 Berechnung und Darstellung

- Bei Änderung des Aggregationsintervalls wird die `TimelineGenerator`-Komponente die neuen Zeitgrenzen berücksichtigen
- Die visuelle Darstellung in der Timeline-Komponente passt sich automatisch an das gewählte Intervall an
- Die Bedingung, dass mindestens die Hälfte eines Intervalls mit Heartbeats gefüllt sein muss, bleibt unabhängig von der Intervallgröße bestehen

#### 12.2.4 Leistungsauswirkungen

Mit abnehmender Intervallgröße:
- Steigt die Anzahl der dargestellten Aktivitätsblöcke
- Erhöht sich die Detailgenauigkeit der Zeitverfolgung
- Kann die Leistung bei der Aggregation minimal beeinflusst werden