# Figma-Map: Figma → Code

Diese Datei ordnet jedes Element der Figma-Datei der Datei, Klasse oder dem Token im Code zu und
enthält die Checkliste für spätere Figma-Änderungen. Hintergrund und Entscheidungen:
[2026-11-01-figma-redesign-design.md (archiviert)](https://github.com/bunterWolf/Missing-Hours/blob/5dfd690/docs/superpowers/specs/2026-11-01-figma-redesign-design.md).

## 1. Quelle und Zugang

- **Figma-Datei:** „Workmory“ (alter App-Name, die Datei heißt noch so), Datei-Key `BYAYmyZwAVg1mkrBqS2esP`

| Frame | Node-ID |
|---|---|
| Day View, Light | `84653:1076` |
| Day View, Dark | `84653:1077` |
| Settings, Light | `84705:4120` |
| Settings, Dark | `84705:4351` |
| Components | `84705:4012` |

- **Zugang:** Die Datei wird über den **claude.ai-Figma-Connector** mit dem **Wilddesign-Account**
  gelesen. Der Login des Figma-Plugins (gmail) hat keinen Zugriff auf die Datei, und der
  Figma-MCP-Server liest nur mit Edit-Rechten.
- **Grundsatz:** Figma ist die Quelle für das Aussehen (Farben, Größen, Typografie, Abstände), der
  Code für das Verhalten. Zoomstufe, Auflösung und Beispieldaten der Timeline in Figma sind nur
  Illustration (Stundenhöhe 288/144/96 px kommt aus `timelineGeometry.js`).

## 2. Konventionen

- **Tokens nur in `src/styles/tokens.css`.** Komponenten-CSS nutzt ausschließlich `var(--…)`. Figma-Maße,
  die keine Variablen sind, stehen als benannte Custom Properties oben in der Komponenten-CSS, mit
  Figma-Node-ID im Kommentar (Abschnitt 5).
- **Benennung:** Figma-Name in kebab-case (`Ink 3` → `--ink-3`, `size/M` → `--size-m`,
  `Line Tracking` → `--line-tracking`).
- **Farbwerte immer als Hex** (`#rrggbb` oder `#rrggbbaa`), weil `timeline/eventColors.js` sie per
  `getComputedStyle` liest und parst.
- **Dateikopf:** Jede Komponentendatei beginnt mit `// Figma: <Node-Name> <Node-ID>` (CSS: `/* Figma: … */`).
- **Klassen:** Präfix `wm-<komponente>` (z. B. `wm-timeline`, `wm-footer`, `wm-button`). Timeline-interne
  Konstanten tragen das Präfix `--tl-`.
- **Theme:** Light in `:root`, Dark per `@media (prefers-color-scheme: dark)`. Die Einstellung Darstellung (Auto / Hell / Dunkel) setzt im Main-Prozess `nativeTheme.themeSource`; das CSS kennt keinen eigenen Schalter.
- **Schrift:** Inter 500/600 lokal über `@fontsource/inter` (`base.css`), kein CDN. Alle Textklassen nutzen
  `text-box: trim-both cap alphabetic`. Chinesisch, Japanisch und Koreanisch fallen auf die Systemschrift
  (`system-ui`) zurück; welche, entscheidet `<html lang>`.
- **Texte:** Figma zeigt Deutsch oder Englisch, die App läuft in 12 Sprachen (`src/locales/`, Regeln in
  CLAUDE.md „Multilingual“). Ein Layout muss deutlich längere Texte (Polnisch, Französisch) und CJK-Zeichen
  aushalten; Platz für Labels nie auf den deutschen oder englischen Text zuschneiden. Prüfen mit
  `npm run screenshots`.

## 3. Variablen → Tokens (`src/styles/tokens.css`)

| Figma-Variable | CSS-Token | Light | Dark |
|---|---|---|---|
| Ink | `--ink` | #0a0a0a | #f5f5f5 |
| Ink 2 | `--ink-2` | #404040 | #b4b4b4 |
| Ink 3 | `--ink-3` | #737373 | #8a8a8a |
| Ink 4 | `--ink-4` | #a3a3a3 | #5c5c5c |
| Line | `--line` | #a3a3a3 | #262626 |
| Line 3 | `--line-3` | #0000001a | #ffffff1a |
| Line Tracking | `--line-tracking` | #ff57571a | #ff575733 |
| Tracking | `--tracking` | #ff5757 | #ff5757 |
| Surface | `--surface` | #f8f7f6 | #141414 |
| Surface 2 | `--surface-2` | #ffffff | #0a0a0a |
| EventBackground | `--event-background` | #e8e8e8 | #1c1c1c |
| (noch nicht in Figma) | `--event-default` | #737373 | gleich |
| (noch nicht in Figma) | `--event-bg-lightness` / `--event-bg-chroma` | 0.93 / 0.035 | 0.29 / 0.04 |
| (noch nicht in Figma) | `--event-text-lightness` / `--event-text-chroma` | 0.42 / 0.11 | 0.86 / 0.09 |
| size/XS · S · M · L · XL · XXL | `--size-xs` … `--size-xxl` | 4 · 8 · 12 · 16 · 20 · 24 px | gleich |
| AppIconSize | `--app-icon-size` | 16 px | gleich |

- Die Figma-Variablen `Teams`, `Chrome`, `Claude` und `Excel` sind Beispieldaten und stehen **nicht** in
  `tokens.css`. Die Markenfarbe eines Events kommt zur Laufzeit aus dem App-Icon (`get-app-icon` → `color`): der
  häufigste kräftige Farbton, nicht der Mittelwert aller Farben. Davon wird nur der Farbton verwendet (Abschnitt
  „Event-Farben“).
- **Standard-Event als Fallback:** Ohne Icon (z. B. `LockApp.exe`) wird kein Icon angezeigt, und ohne Icon oder
  Markenfarbe (graustufiges Icon) gilt `--event-default`. Der endgültige Wert (grau oder blau) ist noch offen.
- **`--event-background`** ist nur noch die neutrale Rückfallfarbe, falls die Palette nicht berechnet werden kann.
- **`EventInkMix` ist entfallen:** Die Variable und die Overlay-Ebene in Figma werden im Code nicht mehr verwendet.
  Die neuen `--event-*`-Tokens müssen in Figma noch nachgezogen werden; OKLCH-Formeln kann Figma selbst nicht
  rechnen, dort stehen also nur die fertigen Prüfwerte.
- **Inactive-Text** (in Figma noch als Hex #454545 / #b9b9b9): Entscheidung: in Figma an `Ink 2` binden; der
  Code nutzt `--ink-2`.

### Main-Prozess-Konstante `SURFACE_2`

`src/main/main.ts` enthält `SURFACE_2 = { light: '#ffffff', dark: '#0a0a0a' }` als Hintergrundfarbe des
nativen Fensters (verhindert weißes Aufblitzen beim Resize; wird bei `nativeTheme`-Updates angepasst). Sie
**spiegelt `--surface-2`**. Ändert sich die Variable `Surface 2` in Figma, müssen `tokens.css` **und**
`SURFACE_2` in `main.ts` gemeinsam angepasst werden.

### Timeline-Konstante `TL_PAD_Y`

`src/components/timeline/Timeline.js` enthält `TL_PAD_Y = 30` (Scroll-Ziel für den laufenden Block). Sie
**spiegelt `--tl-pad-y`** in `Timeline.css` (Figma `2066:772`, Container-Padding oben/unten). Beide Werte
müssen gemeinsam geändert werden.

### Fenstergröße (`src/main/main.ts`)

| Konstante | Wert | Bedeutung |
|---|---|---|
| `WINDOW_WIDTH` | 437 | Startbreite der **Content-Fläche** (`useContentSize`): Figma-Frame + 50 px, damit längere Übersetzungen und das Datum neben dem Tracking-Button passen |
| `WINDOW_HEIGHT` | 549 | Starthöhe der Content-Fläche (Figma-Frame + 50 px) |
| `WINDOW_MIN_WIDTH` | 387 | Mindestbreite = Breite des Figma-Frames |
| `WINDOW_MIN_HEIGHT` | 360 | Mindesthöhe der Content-Fläche |

Fenster rahmenlos; Ecken und Schatten kommen vom System (Windows 11 rundet mit 8 px). Radius 16 und
Schatten im Figma-Frame stellen das OS-Fenster dar.

## 4. Textstile → Klassen (`src/styles/typography.css`)

| Figma-Stil | Klasse | Definition |
|---|---|---|
| M/Primary | `.text-m-primary` | Inter 500, `--size-m`, line-height 18px, letter-spacing 0 |
| M/Default | `.text-m-default` | Inter 500, `--size-m`, line-height 1.4, letter-spacing 0 |
| XL/Default | `.text-xl-default` | Inter 600, `--size-xl`, line-height 1.4, letter-spacing −0.08px |

`.tnum` zusätzlich für tabellarische Ziffern (Dauer, Uhrzeiten).

## 5. Komponenten → Dateien

Pfade relativ zu `src/components/`. Jede Komponente hat `.js` und (falls vorhanden) `.css` gleichen Namens.

| Figma-Komponente | Node-ID | Code | Klasse(n) |
|---|---|---|---|
| Title bar | `2061:4850` | `window/WindowTitleBar` | `wm-titlebar*` |
| Settings-Button in der Titelleiste (more_horiz_20, öffnet/schließt die Einstellungen) | `84822:1653` | `window/WindowTitleBar` | `wm-titlebar-button-settings` |
| Toolbar | `2005:832` | `toolbar/Toolbar` | `wm-toolbar` |
| Pfeile ←/→ (arrow_back / arrow_forward) | `84658:1621` / `84664:1382` | `toolbar/DateNav`, `ui/Icon` | `wm-date-nav*` |
| Button (Intervall-Trigger) | `84671:1463` | `toolbar/IntervalPicker` | `wm-interval*` |
| SliderDropDownText (Vorbild für die Optionen der Intervall-Pille) | `84672:1736` | `toolbar/IntervalPicker` → `ui/SegmentedControl` | |
| Intervall-Pille (aufgeklappter Trigger, Label „Zoom“ in Ink 3 + 15m · 10m · 5m) | *noch kein Figma-Node* | `toolbar/IntervalPicker` | `wm-interval-pill`, `wm-segmented--toolbar` |
| ButtonTracking (Tracking, Paused) | `84678:1437` | `toolbar/TrackingButton` | `wm-tracking-button` |
| Tracking dot | `84678:838` | `ui/TrackingDot` | `wm-tracking-dot*` |
| Button (Default, Hover, Pressed, Disabled) | `84658:1616` (`84658:1623`, `84734:3006`, `84734:2997`) | `ui/Button` | `wm-button` |
| Toggle | `84699:3534` | `ui/Toggle` | `wm-toggle` |
| SegmentedControl (Darstellung Auto/Hell/Dunkel, Intervall-Pille) | *noch kein Figma-Node* | `ui/SegmentedControl` | `wm-segmented*` |
| Einstellungs-Zeilen ohne Trenner (Abstände, Zeilen ohne Schalter bündig links, Darstellung mit Auswahl über die ganze Breite) | *noch kein Figma-Node*: Claude Design, Artboard „Einstellungen · alle Vertriebswege und Zustände“ (Canvas „Mac-Onboarding Rechte“, https://claude.ai/code/artifact/b467a314-68a8-4f39-906f-01a4b518c24b, Stand 2026-12-01) | `settings/SettingRow`, `settings/SettingsView` | `wm-setting-row`, `wm-settings-appearance` |
| Autostart je Vertriebsweg (Download: Schalter, Text für Windows oder Mac; Microsoft Store: Text je Zustand der Startaufgabe + Knopf „Windows-Einstellungen“) | *noch kein Figma-Node*: Claude Design, gleiches Artboard | `settings/SettingsView`, `ui/Button` (`variant="tonal"`, `trailingIcon`) | `wm-button--tonal`, `wm-button-trailing-icon` |
| Ältere Tracking-Daten automatisch löschen (Schalter, Tagesfeld, Rückfrage mit „Abbrechen“ / „Jetzt löschen“) | *noch kein Figma-Node*: Claude Design, gleiches Artboard | `settings/DataRetentionRow`, `ui/Button` (`variant="danger"`) | `wm-retention-*`, `wm-button--danger` |
| Icons (arrow_back, arrow_forward, more_horiz_20, pause_circle; open_external aus Claude Design) | `84658:1621`, `84664:1382`, `84686:535`, `84678:1461` | `ui/Icon`, `src/assets/icons/*.svg` | `wm-icon` |
| Container (Scroll-Container) / Content (Event-Spalte) | `2066:772` / `2067:795` | `timeline/Timeline` | `wm-timeline*` |
| Entry (Stundenzeile, Label, Halbstunden-Marker) | `2005:793` (`84783:3209`, `84783:3210`, `84783:3213`) | `timeline/TimelineHourGrid` | `wm-timeline-hour*`, `wm-timeline-half-marker` |
| .Event-Master (Varianten Inactive, Tracking) | `2007:199` (`84653:1247`, `84722:2213`) | `timeline/TimelineEvent` | `wm-timeline-event*` |
| Footer | `2005:845` | `footer/Footer` | `wm-footer*` |
| Status Bar (Active · Inactive · Tracked) | `2052:157` | `footer/DaySummary` | |
| Settings (Toolbar `84699:2887`) | `84705:4120` / `84705:4351` | `settings/SettingsView` | `wm-settings*` |
| SettingRow | `84699:2276` | `settings/SettingRow` | `wm-setting-row*` |

Ohne Figma-Vorlage: die **Intervall-Pille** und die **Darstellungs-Zeile** (beide aus vorhandenen Tokens gebaut, Figma-Komponenten fehlen noch).

### Figma-only-Konstanten (benannte Custom Properties, Kopf der Komponenten-CSS)

| Datei | Konstante | Wert | Figma-Node |
|---|---|---|---|
| `timeline/Timeline.css` | `--tl-pad-y` | 30 px | `2066:772` (Padding oben/unten) |
| | `--tl-lane-left` | 76 px | `2067:795` (Event-Spalte links) |
| | `--tl-lane-right` | 24 px | `2067:795` (rechts, ab Fensterrand; die Scrollbar-Breite wird im CSS abgezogen, wegen `scrollbar-gutter: stable`) |
| | `--tl-label-inset` | 23 px | `84783:3210` (Padding links) |
| | `--tl-label-gap` | 6 px | `84783:3210` (Padding oben, Linie → Text) |
| | `--tl-label-pad-right` | 12 px | `84783:3209` (Padding rechts) |
| | `--tl-half-marker-left` | 49 px | `84783:3212` (Padding links) |
| | `--tl-half-marker-width` | 11 px | `84783:3213` |
| | `--tl-scrollbar-width` | 14 px | `84766:1347` |
| | `--tl-scrollbar-inset` | 5 px | `84766:1347` (Padding) |
| | `--tl-scrollbar-thumb` | 4 px | `84769:1359` (= Breite − 2 × Inset) |
| | `--tl-scrollbar-opacity` | 0.36 | `84769:1359` |
| `timeline/timelineGeometry.js` (JS) | `EVENT_OFFSET_Y` | 1 px | `2067:795` (top der Event-Spalte) |
| | `MIN_EVENT_HEIGHT` | 14 px | Mindesthöhe eines Events (Verhalten, nicht Figma) |
| | `MIN_BLOCK_HEIGHT` | 24 px | Verhalten: Stundenhöhe = 24 × 60 / Intervall |
| `timeline/TimelineEvent.css` | `--tl-event-outer-stroke` | 1 px | `2007:199` (Rand in `--surface`, ohne Layout-Platz, über dem Inhalt: `::after`) |
| | `--tl-event-inner-stroke` | 1 px | `2067:853` (transparent, liegt unter dem äußeren Rand) |
| | `--tl-event-header-max-height` | 32 px | `2007:151` |
| | `--tl-event-title-gap` | 6 px | `2007:152` |
| | `--tl-event-tracking-border` | 2 px | `84722:2213` (innerer Rand; sichtbar 1 px, das äußere Pixel liegt unter dem `--surface`-Rand) |
| | `--tl-hatch-tile` / `-opacity` | 4 px / 12% | `84653:1248` (am Bild `442f5.png` abgemessen: 45°, 1 px Streifen, 3 px Abstand senkrecht = 4,24 px waagerecht, 9%; als Masken-Kachel mit ganzen Pixeln umgesetzt, damit die Streifen gleichmäßig sind: 4 px waagerecht, 1 px Streifen, Deckkraft 12% für den gleichen Gesamtton; Streifen in `--ink`, `::before`) |
| `ui/Button.css` | `--wm-button-hover-opacity` | 0.15 | `84734:3056` |
| | `--wm-button-pressed-opacity` | 0.3 | `84734:3051` |
| | `--wm-button-radius` | 100 px | `84658:1616` |
| | `--wm-button-label-min-height` | 20 px | `84664:1561` |
| `ui/Toggle.css` | `--wm-toggle-width` / `-height` / `-padding` / `-knob-size` / `-offset` | 35 / 20 / 3 / 14 / 18 px | `84699:3534` |
| `ui/SegmentedControl.css` | `--wm-segmented-height` | 36 px | = Button-Höhe `84671:1463` (Darstellungs-Zeile und Intervall-Pille) |
| | `--wm-segmented-padding` / `--wm-segmented-track-opacity` | 3 px / 0.15 | kein eigener Node (übernommen von `84699:3534` / `84734:3056`) |
| `settings/SettingRow.css` | `--wm-setting-row-control-width` | 35 px | = Toggle-Breite `84699:3534` (leere Spalte der Darstellungs-Zeile) |
| `ui/TrackingDot.css` | `--wm-dot-box-width` / `-box-height` | 16 / 20 px | `84678:838` |
| | `--wm-dot-size` / `-pulse-size` | 5 / 16 px | `84678:838` |
| | `--wm-dot-pulse-start-opacity` / `-pulse-duration` | 0.5 / 2s | `84678:838` |
| | `--wm-dot-pulse-start-scale` | 0.3125 | = `--wm-dot-size` / `-pulse-size` (5 / 16); the pulse grows by `transform: scale`, not width/height — keep in step when one of the sizes changes |
| `toolbar/Toolbar.css` | `--wm-toolbar-height` | 60 px | `2005:832` |
| `toolbar/TrackingButton.css` | `--wm-tracking-button-width` | 110 px | `84678:1437` |
| `toolbar/IntervalPicker.css` | `--wm-interval-option-pad-x` | 9 px | kein Node: Button-Padding 8 + Label 4 − Spur 3, damit das gewählte Label an der Stelle des geschlossenen Buttons bleibt |
| | `--wm-interval-fade-width` | 48 px | kein Node: Ausblendung des überdeckten Datums, danach `--size-m` Abstand zum Label |
| `footer/Footer.css` | `--wm-footer-height` | 41 px | `2005:845` (Status Bar zentriert) |
| `settings/SettingsView.css` | `--wm-settings-toolbar-height` | 60 px | `84699:2887` |
| `window/WindowTitleBar.css` | `--wm-titlebar-height` | 32 px | `2061:4850` |
| | `--wm-titlebar-button-width` | 46 px | `2061:4850` |
| | `--wm-titlebar-glyph-size` | 10 px | `2061:4850` (Segoe Fluent Icons) |
| | `--wm-titlebar-close-hover(-ink)`, `--wm-titlebar-light-*`, `--wm-titlebar-transition` | | OS-Konvention (Windows-Close-Rot, macOS-Ampel), nicht in Figma |

Titelleiste: Hintergrund `--surface-2`, Titel „Missing Hours“ in `.text-m-primary` / `--ink-3`, Settings (`…`, Icon 20 px),
Minimieren und Schließen je 46 × 32, **kein** Maximieren-Button (macOS: Ampel-Buttons links, Settings rechts).
Der leere 28-px-Platzhalter `84822:1564` links davon ist unsichtbar und wird nicht umgesetzt.

### Event-Farben (`timeline/eventColors.js`)

Hintergrund und Text eines App-Events werden in OKLCH berechnet (`eventPalette`): Der Farbton kommt von der
Markenfarbe, Helligkeit und Farbstärke kommen aus den `--event-*`-Tokens. So wirken alle Apps gleich hell und haben
fast denselben Kontrast. Passt eine Farbe nicht in sRGB, wird nur die Farbstärke gesenkt, Helligkeit und Farbton
bleiben. Die Tokens sind Zahlen, keine Farben (Ausnahme von der Hex-Regel), werden per `getComputedStyle` gelesen und
bei Theme-Wechsel neu berechnet. `eventColors.test.js` prüft über alle Farbtöne mit den echten Token-Werten, dass der
Kontrast mindestens 4,5:1 beträgt. Prüfwerte:

| Markenfarbe | Light: Hintergrund / Text | Dark: Hintergrund / Text |
|---|---|---|
| Word #2980e7 | #d9e9ff / #1e4d87 | #1e2c3f / #b3d4ff |
| Explorer #f5c133 | #f2e7ce / #614900 | #342a13 / #ebce8c |
| Standard #737373 | #e8e8e8 / #4d4d4d | #2b2b2b / #d1d1d1 |

## 6. Onboarding (Claude Design, nicht in Figma)

Das Onboarding kommt von der Claude-Design-Leinwand (`docs/design/onboarding/`, README dort), nicht aus
Figma. Es nutzt die Tokens, Textstile und Komponenten der App; was fehlte, steht unten als neu und muss in
Figma nachgezogen werden. Die Kommentare im CSS nennen statt Figma-Node-IDs den Leinwand-Screen
(`canvas O2`, `canvas .w2 .bd`). Ablauf: Spec [2026-11-29-mac-app-store-onboarding-design.md (archiviert)](https://github.com/bunterWolf/Missing-Hours/blob/5dfd690/docs/superpowers/specs/2026-11-29-mac-app-store-onboarding-design.md) §5.4–5.7.

| Screen | Datei (`src/components/onboarding/`) | Klassen |
|---|---|---|
| Hülle aller Screens (Inhalt, Fußzeile mit Punkten und Knopf oder Hilfezeile) | `OnboardingStep.js`, `Onboarding.css` | `wm-onboarding`, `wm-onboarding-body`, `wm-onboarding-heading`, `wm-onboarding-title`, `wm-onboarding-text`, `wm-onboarding-caption`, `wm-onboarding-footer`, `wm-onboarding-dots`, `wm-onboarding-dot`, `wm-onboarding-help`, `wm-onboarding-link` |
| Ablauf, Zustand aus dem Hauptprozess (`useOnboarding`) | `Onboarding.js` | |
| O1 Was die App tut (Start-Animation: `wm-onboarding--intro`, `wm-onboarding-intro-icon`) | `IntroSteps.js` → `IntroWelcome` | Logo `wm-illustration-logo`, `wm-onboarding-logo--large` |
| O2 Was getrackt wird | `IntroSteps.js` → `IntroRecorded` | `wm-illustration-stage`, `wm-illustration-window*`, `wm-illustration-sheet-glyph`, `wm-onboarding-figure` |
| O3 Wo es bleibt | `IntroSteps.js` → `IntroLocal` | `wm-illustration-laptop` |
| O4 Autostart: Wahl (Download, Mac) oder Hinweis (Microsoft Store) | `AutostartStep.js` → `AutostartChoice`, `AutostartStoreHint` | `wm-onboarding-body--top`, `wm-onboarding-choice`, `wm-onboarding-choice-button` (Knöpfe `primary` und `tonal`), `wm-onboarding-link--strong`, `wm-onboarding-link-icon` |
| M1 / M1b Freigabe | `PermissionSteps.js` → `PermissionRequest` | `wm-onboarding-caption--small` (M1), `wm-onboarding-logo` (M1b), `wm-onboarding-body--icon` |
| M2 Einschalten (Skizze der macOS-Liste) | `PermissionSteps.js` → `PermissionEnable` | `wm-illustration-panel`, `wm-illustration-list*`, `wm-illustration-row*`, `wm-illustration-switch*`, `wm-illustration-cursor` |
| M3 Neustart (Skizze des macOS-Dialogs) | `PermissionSteps.js` → `PermissionRestart` | `wm-illustration-dialog*` |
| Bilder | `Illustrations.js`, `Illustrations.css` (Logo, O2, O3), `MacosSketches.css` (M2, M3) | `wm-illustration-*` |
| Schwarzer Pill-Knopf | `ui/Button` mit `variant="primary"` | `wm-button--primary` |
| Titelleiste ohne Einstellungsknopf, grüne Ampel aus | `window/WindowTitleBar` (`showSettings={false}`, `canMaximize={false}`, `platform`) | `wm-titlebar-light-max:disabled` |

**Variablen der Leinwand → Tokens** (Spec §5.6):

| Leinwand | Token | Hinweis |
|---|---|---|
| `bg-canvas` | `--surface` | Flächen der Bilder |
| `bg-surface` | `--surface-2` | Fenster des Onboardings, Fenster- und Dialog-Skizze |
| `bg-muted`, `border-subtle` | `--line-3` | graue Inhaltszeilen (O2), „Später“ (M3), Linie unter der Fenster-Titelleiste |
| `ink`, `ink-muted`, `ink-disabled` | `--ink`, `--ink-3`, `--ink-4` | |
| `primary` / `on-primary` | `--ink` / `--surface-2` | `wm-button--primary` |
| `cat-blue-*`, `cat-green-*` | Event-Palette (`eventColors.js`) aus den Markenfarben `#2980e7` / `#21a366` | Beispieleinträge sehen aus wie echte Einträge |
| Abstände 4 … 24 | `--size-xs` … `--size-xxl` | |

**Neue Tokens** (`tokens.css`, Block „Claude Design, noch nicht in Figma“):

| Token | Light | Dark | Verwendung |
|---|---|---|---|
| `--line-strong` | #d1d1d1 | #3a3a3a | Seitenpunkte, Schalter aus, Platzhalter-Icons und Fensterknöpfe der Skizzen, grüne Ampel aus |
| `--guide` | #1a66d9 | #2a74e0 | Blau nur in den macOS-Skizzen (Schalter an, markierter Knopf) |
| `--on-guide` | #ffffff | gleich | Text auf `--guide`, Knopf der Schalter |
| `--sketch-cursor` / `--sketch-cursor-outline` | #0a0a0a / #ffffff | gleich | Mauszeiger in M2 (macOS zeichnet ihn in beiden Modi dunkel) |
| `--shadow-window` | `0 0 0 1px #0000000f, 0 12px 32px #0000001a` | `0 0 0 1px #ffffff14, 0 12px 32px #00000080` | Fenster- und Dialog-Skizze |

**Neue Textstile** (`typography.css`, ohne `text-box`-Trim, weil die Leinwand mit ganzen Zeilenboxen misst
und die Texte umbrechen):

| Leinwand | Klasse | Definition |
|---|---|---|
| `h3` / `.t` (Titel) | `.text-xl-title` | Inter 600, `--size-xl`, line-height 26px, letter-spacing −0.2px |
| `.s` (Text) | `.text-l-body` | Inter 500, 14px, line-height 21px (die Leinwand hat 400; die App bündelt nur 500/600) |

Kleine Texte (Hilfezeilen, „Nie: …“, Achse, Skizzen) nutzen die vorhandenen `.text-m-default` /
`.text-m-primary` (12px statt 11–13px auf der Leinwand). Maße ohne Token stehen als benannte Konstanten
oben in `Onboarding.css`, `Illustrations.css` und `MacosSketches.css`.

## 6b. Blöcke auswählen (Claude Design, nicht in Figma)

Vom Artboard „Auswahl Kalkulation · Klick-Dummy“ auf der Claude-Design-Leinwand (dasselbe Artefakt wie die
App-Entwürfe); die Texte der Pille sind Variante B aus „Auswahl-Pille · Text-Varianten“. Das Artboard
„Auswahl · Festgelegt“ zeigt den Rahmen noch außen, der Klick-Dummy gilt.

| Leinwand | Datei (`src/components/`) | Klassen |
|---|---|---|
| Block, wählbar (`button.ev`, `.is-sel`, `.is-press`) | `timeline/TimelineEvent.js`, `TimelineEvent.css` | `wm-timeline-event.is-selectable`, `.is-selected`, `.is-pressed` |
| Summen-Pille (`.pill`, `.pill-l`, `.pill-sep`, `.pill-x`) | `timeline/SelectionSum.js`, `SelectionSum.css` | `wm-selection-sum`, `-label`, `-total`, `-separator`, `-clear` |
| Auswahl-Logik und Summe | `timeline/blockSelection.js` (Tests: `blockSelection.test.js`) | |
| × in der Pille | `ui/Icon` (`close`, 14 px) | `wm-icon` |

Farben: Rahmen 2 px in der Textfarbe des Blocks (`currentColor`) innerhalb des 1-px-Rands in `--surface`;
gedrückt 20 % Weiß über dem Hintergrund (`--tl-event-pressed-overlay`); Pille `--ink` mit Text in
`--surface-2` (im Dark Mode also hell, wie `wm-button--primary`), Beschriftung 62 %, Trennstrich 18 %.
Maße ohne Token stehen als benannte Konstanten oben in `TimelineEvent.css` und `SelectionSum.css`.

## 7. Update-Checkliste (Figma hat sich geändert)

1. **Variable geändert** → Zeile in `src/styles/tokens.css` anpassen (beide Modi). Bei `Surface 2` zusätzlich
   `SURFACE_2` in `src/main/main.ts`.
2. **Abstand oder Maß geändert** → Konstante in der Komponenten-CSS (Tabelle in Abschnitt 5), Figma-Node-ID im
   Kommentar prüfen. Bei der Timeline-Geometrie auch `timelineGeometry.js` / `timelineGeometry.test.js`.
3. **Neue Variante oder Komponente** → neue Datei im passenden Ordner unter `src/components/` mit
   `// Figma: <Name> <Node-ID>` im Kopf, plus Eintrag in dieser Map.
4. **Verifikation** (Spec §12): App mit `npm run dev:mock` in Light und Dark starten und gegen die
   Figma-Frames `84653:1076` / `84653:1077` (Day View) bzw. `84705:4120` / `84705:4351` (Settings) vergleichen.
   Mit den DevTools nachmessen: Event-Spalte 76/24 px und Versatz 1 px, Label 23/6/12 px,
   Halbstunden-Marker 49/11 px, Scrollbar 14/5/4 px, Toolbar 60 px, Titelleiste 32 px, Footer 41 px. Event-Farben
   gegen die Prüfwerte (Abschnitt 5) und die Intervalle 5/10/15m (Stundenhöhen 288/144/96 px) prüfen. Auto-Scroll und
   Tracking-Titel zusätzlich im echten Tracking (`npm run dev`) testen. Danach `npm test` und
   `npm run screenshots` (alle 12 Sprachen; neue oder geänderte Texte in allen Sprachdateien).
