# Mac App Store

Stand: **umgesetzt auf `feat/mac-app-store`, Test-Builds auf GitHub Actions grün** (2026-11-30), noch kein Test auf einem echten Mac. Missing Hours soll auf dem Mac zwei Wege bekommen:
den Mac App Store (gefunden werden, Bewertungen) und eine signierte, von Apple geprüfte Version zum
Download ohne Gatekeeper-Warnung. Beide brauchen ein Apple-Entwicklerkonto (99 $ im Jahr). Dieses Dokument
klärt zuerst die größte Hürde: die **App Sandbox**, die Apple im Mac App Store vorschreibt.

## Ergebnis in Kürze

- **Die Sandbox ist für Missing Hours machbar.** Die App braucht nur drei Dinge vom System: welches Programm
  vorne ist, den Fenstertitel und wie lange keine Eingabe kam. Keins davon braucht die Bedienungshilfen
  (Accessibility), die in der Sandbox nicht funktionieren. Genau daran scheitern Timing und Qbserve, weil sie
  zusätzlich Dokumentpfade und Browser-Adressen lesen.
- **Der Preis ist die Berechtigung „Bildschirmaufnahme“.** Ohne sie liefert macOS keine Fenstertitel anderer
  Programme. Für eine App, die mit Datenschutz wirbt, klingt das abschreckend, und macOS 15 fragt bei
  manchen Apps jeden Monat erneut nach. Ob das bei uns passiert, ist ungeklärt (siehe unten).
- **Der Probe-Build läuft in der Sandbox** (GitHub-Mac, macOS 26.7): Programmname, Bundle-ID, Pfad,
  Fenstertitel, Icon, Inaktivität und Autostart kommen an. Die Berechtigungs-Dialoge konnte er dort nicht
  testen, weil der GitHub-Mac die Freigaben schon erteilt hat (siehe „Ergebnisse Probe-Build“).
- **Die veröffentlichte Mac-Version (1.2.0) erfasst vermutlich gar keine Fenster.** `active-win` lässt sich auf
  dem Mac nicht laden (siehe „Befund: active-win lädt auf dem Mac nicht“). Das betrifft die ZIP-Version auf
  GitHub, nicht Windows. Dazu kommt: Sie verlangt Bedienungshilfen *und* Bildschirmaufnahme und erklärt das
  nicht. Beides ist auf `feat/mac-app-store` behoben (siehe „Stand der Umsetzung“).
- **Die Bildschirmaufnahme nimmt kein Bild auf.** Die Prüfung in `active-win` legt nur einen 1×1-Stream an und
  startet ihn nie (siehe „Ergebnis der Swift-Prüfung“). Das darf in Datenschutzerklärung und Texten stehen.
- **Offen ist, was nur ein echter Mac zeigt:** die Dialoge, die monatliche Nachfrage, Intel und ältere macOS-Versionen (siehe „Offen“).

## Was die App vom System braucht

| Funktion | Woher heute | In der Sandbox | Berechtigung |
| --- | --- | --- | --- |
| Programm im Vordergrund (Name, Pfad) | `active-win` → `NSWorkspace.frontmostApplication`, `CGWindowListCopyWindowInfo` | geht | keine |
| Fenstertitel | `active-win` → `kCGWindowName` aus `CGWindowListCopyWindowInfo` | geht vermutlich | **Bildschirmaufnahme** |
| Browser-Adresse | `active-win` per AppleScript (`NSAppleScript`) | nur mit Sonderfreigabe für Apple Events | Bedienungshilfen + Automation; **nutzt Missing Hours nicht** |
| Inaktivität | `powerMonitor.getSystemIdleTime()` (Electron) | geht vermutlich | keine |
| Ruhezustand | `powerMonitor` `suspend`/`resume` | geht | keine |
| Programm-Icon und Farbe | `app.getFileIcon(pfad)` (`src/main/main.ts`) | geht vermutlich | keine |
| Autostart | Paket `auto-launch` (AppleScript/LaunchAgent) | **geht nicht**, ersetzen durch `app.setLoginItemSettings` | Zustimmung des Nutzers (Richtlinie 2.4.5 iii) |
| Updates | `electron-updater` | **verboten** (2.4.5 vii), Updates nur über den Store | – |
| Schrift Inter | `src/renderer/index.html` lädt Google Fonts, `base.css` hat sie zusätzlich gebündelt | Netzwerk nur mit Freigabe `network.client` | – |
| Daten | `userData` | landen im Container `~/Library/Containers/<Bundle-ID>/` | – |

Quellen: Apple-Entwickler zu Accessibility in der Sandbox ([Forum](https://developer.apple.com/forums/thread/749494)),
Electron-Anleitung für den Mac App Store ([electronjs.org](https://www.electronjs.org/docs/latest/tutorial/mac-app-store-submission-guide)),
Quellcode von `get-windows`/`active-win` ([GitHub](https://github.com/sindresorhus/get-windows), `Sources/GetWindowsCLI/main.swift`).

## Befund: aktive-Fenster-Abfrage heute

`src/watchers/ActiveWindowWatcher.ts` ruft `activeWindow()` ohne Optionen auf. Auf dem Mac startet
`active-win` dann ein kleines Hilfsprogramm (`node_modules/active-win/main`), das:

1. die **Bedienungshilfen** prüft und ohne sie mit einer Meldung abbricht (`exit(1)`). Die Bedienungshilfen
   braucht es nur für die Browser-Adresse, die Missing Hours gar nicht speichert.
2. die **Bildschirmaufnahme** prüft, indem es kurz einen Bildschirm-Stream öffnet (`CGDisplayStream`, eine
   alte Aufnahme-Schnittstelle), und ohne sie ebenfalls abbricht.

Der Watcher fängt den Fehler ab und liefert `null`. Ein Mac-Nutzer ohne beide Freigaben bekommt also eine
leere Zeitleiste, und die App sagt nicht, warum. Das betrifft auch die heutige ZIP-Version von GitHub.

Folgerung für beide Mac-Wege: `activeWindow({ accessibilityPermission: false })` aufrufen. Dann bleibt nur
die Bildschirmaufnahme übrig. (Umgesetzt, siehe „Stand der Umsetzung“.)

Achtung: Mit `screenRecordingPermission: false` setzt `active-win` den Titel immer auf `""`, und der Watcher
verwirft Ergebnisse ohne Titel (`!windowInfo.title`). Eine „nur Programmnamen“-Variante ohne Bildschirmaufnahme
würde also heute nichts erfassen. Sie wäre eine Änderung an der Erfassung und braucht vorher Tests und eine
Regel im Engineering Design Dokument (siehe CLAUDE.md, Datenkorrektheit).

## Befund: active-win lädt auf dem Mac nicht

`active-win` 9.0.0 lädt in `index.js` immer auch seinen Windows-Teil (`lib/windows.js`). Der sucht ein
natives Modul (`lib/binding/napi-6-darwin-unknown-<arch>/node-active-win.node`). Auf dem Mac wird dieses
Modul beim Installieren gebaut, aber `binding.gyp` hat nur für Windows Quelldateien. Heraus kommt eine leere
Datei, und das Laden scheitert mit „Module did not self-register“. Damit scheitert der ganze Import.

- Nachgestellt im Probe-Build, mit und ohne Sandbox (erster CI-Lauf, 2026-11-29).
- Das veröffentlichte `Missing-Hours-1.2.0-mac-arm64.zip` enthält genau diese leere Datei (keine
  Registrierungsfunktion darin).
- Missing Hours fängt den Fehler in `ActiveWindowWatcher` ab und liefert `null`. Die Mac-Version erfasst
  dann vermutlich nur Inaktivität, aber keine Programme. **Nicht mit der echten App auf einem Mac geprüft.**
- Umweg im Probe-Build: den Mac-Teil `lib/macos.js` direkt per Dateipfad laden. Danach liefen alle
  Abfragen, auch in der Sandbox.
- **Behoben auf `feat/mac-app-store`:** `ActiveWindowWatcher` lädt auf `darwin` direkt `lib/macos.js`
  (File-URL, Pfad relativ zu `dist/watchers/`, gilt auch in `app.asar`), ruft `activeWindow` mit
  `{ accessibilityPermission: false }` auf und meldet fehlende Bildschirmaufnahme als eigenen Zustand
  (`getLastStatus()` = `screenRecordingMissing`). Ein fehlgeschlagener Import wird nicht dauerhaft gemerkt.
  Noch nicht auf einem echten Mac geprüft (Task 8: echter Build).
- **Ergebnis der Swift-Prüfung** (`Sources/ActiveWinCLI/main.swift` und `Utilities.swift`, Tag `v9.0.0`):
  - Ohne Bildschirmaufnahme gibt das Hilfsprogramm per `print` (also auf **stdout**, nicht stderr) den Text
    „active-win requires the screen recording permission in “System Settings › Privacy & Security › Screen
    Recording”.“ aus und beendet sich mit `exit(1)`. In Node verwirft `execFile` dann mit einem Fehler
    (`code` 1, Text in `error.stdout`; `error.message` enthält ihn nicht). Erkannt wird an
    „screen recording permission“ in `stdout`/`stderr`/`message`.
  - Die Prüfung `hasScreenRecordingPermission()` **legt nur einen `CGDisplayStream` an** (1×1 Pixel,
    `CGDisplayStream(...) != nil`) und ruft **nie `start()`** auf. Es werden keine Bilder aufgenommen,
    der Stream wird sofort wieder freigegeben. Fehlt die Freigabe, liefert der Konstruktor `nil`.
  - Mit `--no-accessibility-permission` entfällt die Bedienungshilfen-Abfrage (`AXIsProcessTrustedWithOptions`
    mit Prompt) ganz. Die Bildschirmaufnahme-Prüfung läuft bei jedem Aufruf.
  - `asarUnpack`: Nicht nötig. electron-builders `smartUnpack` (`unpackDetector.js`) erkennt das
    erweiterungslose Mach-O `node_modules/active-win/main` als Binärdatei und packt das ganze Modul aus.
    Task 8 bestätigt das im echten Build.

## Ergebnisse Probe-Build (GitHub Actions)

Probe: `spikes/mac-sandbox-probe/` auf dem Branch `spike/mac-sandbox` (nie nach `main`), Workflow
`.github/workflows/mac-sandbox-probe.yml`, Lauf 46261169727. Zwei Varianten, Ad-hoc-signiert:
`sandbox` (Electron für den Mac App Store, App Sandbox an) und `normal` (wie die Download-Version).
Getestet auf `macos-latest` (macOS 26.7.2, arm64) mit dem Rechner im Vordergrund.

| Prüfung | Sandbox | Normal |
| --- | --- | --- |
| App startet, Sandbox aktiv | ja, Container `~/Library/Containers/app.missinghours.probe` | ja, kein Container |
| Electron für den Mac App Store mit erfundener Team-ID und Ad-hoc-Signatur | startet | – |
| Hilfsprogramm von `active-win` (Kindprozess) | läuft (geerbte Sandbox) | läuft |
| Programmname, Bundle-ID, Pfad | ja | ja |
| Fenstertitel (mit Bildschirmaufnahme) | ja | ja |
| Fenstertitel mit `screenRecordingPermission: false` | leer, wie erwartet | leer |
| Icon über `app.getFileIcon` | ja, 32 × 32 | ja |
| `getSystemIdleTime()` | ja | ja |
| Autostart über `app.setLoginItemSettings` | ein und aus, Status `enabled` / `not-registered` | ebenso |
| Netzwerk (Google Fonts) | **scheitert** (`ERR_NAME_NOT_RESOLVED`), braucht `network.client` | geht |

Grenzen: Der GitHub-Mac meldet Bildschirmaufnahme und Bedienungshilfen schon als erteilt. Dialoge, ein
Ablehnen und die monatliche Nachfrage sind darum ungetestet. Ebenso Intel-Macs, macOS 12–15 und eine echte
Signatur mit Apple-Konto.

## Die Berechtigung „Bildschirmaufnahme“

- macOS zeigt Fenstertitel anderer Programme nur Apps mit dieser Freigabe. Timing beschreibt denselben Weg
  ([Timing FAQ](https://timingapp.com/help/faq)), Punchcard ebenso ([Punchcard](https://punchcard.everydaymactools.com/blog/why-a-time-tracker-should-never-need-screen-recording.html)).
- Seit macOS 15 fragt das System Apps, die den Bildschirm ohne Apples Auswahlfenster aufnehmen, **jeden Monat**
  erneut („… möchte die private Fensterauswahl umgehen …“) ([Macworld](https://www.macworld.com/article/2429205/macos-sequoia-requires-regular-permission-checks-when-using-certain-apps.html),
  [Michael Tsai](https://mjtsai.com/blog/2024/08/08/sequoia-screen-recording-prompts-and-the-persistent-content-capture-entitlement/)).
  Abschalten kann man das nur auf von Firmen verwalteten Macs (MDM).
- **Offen:** Ob schon das reine Lesen von Fenstertiteln diese Nachfrage auslöst oder nur echte Aufnahmen.
  Keine gefundene Quelle sagt es. Die Prüfung in `active-win` öffnet einen echten Bildschirm-Stream und löst
  sie deshalb wahrscheinlich aus. Besser wäre eine Prüfung mit `CGPreflightScreenCaptureAccess()` und eine
  einmalige Anfrage mit `CGRequestScreenCaptureAccess()`, ohne jede Aufnahme. Das heißt: ein eigenes kleines
  Hilfsprogramm statt `active-win` auf dem Mac, oder ein Patch.
- Für die Store-Seite und das Marketing heißt das: offen erklären, warum die App diese Freigabe braucht
  (nur Fenstertitel, keine Bilder, nichts verlässt den Mac).

## App Review: was Apple verlangt

Aus den [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/):

- **2.4.5 (i)** Sandbox ist Pflicht. **(iii)** kein Autostart ohne Zustimmung. **(vii)** Updates nur über den
  Store. **(viii)** keine veralteten Techniken (das spricht gegen die `CGDisplayStream`-Prüfung).
  **(ix)** alle Sprachen in einem Paket (passt, 12 Sprachen).
- **2.5.14** Wer Nutzeraktivität aufzeichnet, braucht eine **ausdrückliche Zustimmung** und eine **sichtbare
  Anzeige**, solange aufgezeichnet wird. Die Anzeige gibt es (Tracking-Punkt, Pausieren). Die Zustimmung
  fehlt: Es braucht einen ersten Bildschirm, der erklärt, was erfasst wird, bevor die Erfassung startet.
  Neue Texte in allen 12 Sprachen.
- **5.1.1** nur Daten, die für die Kernfunktion nötig sind; klare Begründungstexte. Passt, weil nichts das
  Gerät verlässt.

**Vorbilder im Store:** Es gibt automatische Tracker im Mac App Store, etwa
[Toki](https://apps.apple.com/us/app/toki-automatic-time-tracker/id6474500843) und
[Time Tracking – App Tracker](https://apps.apple.com/us/app/id1568990875) („No special permissions are needed“,
also vermutlich nur Programmnamen). Keine der gelesenen Store-Seiten sagt, ob sie Fenstertitel liest. Timing
bleibt bewusst draußen ([Timing](https://timingapp.com/pricing)), Qbserve auch
([Qbserve](https://qotoqot.com/qbserve/support/)), beide wegen der Bedienungshilfen.

**Risiko:** Ein Prüfer könnte die Bildschirmaufnahme für einen Zeit-Tracker hinterfragen. Gegenmittel: eine
klare Begründung in den Prüfnotizen und eine App, die ohne die Freigabe nicht bloß leer bleibt.

## Mac-Version ohne eigenen Mac

- **Bauen, signieren, hochladen:** GitHub Actions läuft schon auf `macos-latest`. Zertifikate und
  Profile kommen als Secrets dazu; das Hochladen geht dort per Kommandozeile.
- **Testen:** braucht einen Mac mit **macOS 12 oder neuer**, weil Electron 45 nichts Älteres unterstützt
  ([Electron 38](https://electronjs.org/blog/electron-38-0)). Ein Mac von 2014 (außer Mac mini Ende 2014)
  endet bei macOS 11. Bleiben: Freunde mit Mac oder ein gemieteter Cloud-Mac.
- Die README nennt jetzt „macOS 12 und neuer“ (Electron 45).

## Stand der Umsetzung (`feat/mac-app-store`)

Spec: [2026-11-29-mac-app-store-onboarding-design.md (archiviert)](https://github.com/bunterWolf/Missing-Hours/blob/5dfd690/docs/superpowers/specs/2026-11-29-mac-app-store-onboarding-design.md). Alle Texte in allen 12 Sprachen.

**Varianten** (`src/main/variant.ts`, aus `process.mas` und `process.windowsStore`):

| | Mac (Download) | Mac App Store |
| --- | --- | --- |
| Sandbox | nein | ja (`resources/entitlements.mas.plist`, Kinder: `entitlements.mas.inherit.plist`, kein `network.client`) |
| Eigene Updates (`electron-updater`) | ja | **nein**, die Einstellungen blenden Updates und Beta aus |
| Autostart | `app.setLoginItemSettings` (`src/main/autoLaunch.ts`), Standard aus | ebenso |
| Onboarding O1–O4 (O4 Autostart), Freigabe M1–M3, M1b | ja | ja |

Google Fonts werden auf allen Plattformen nicht mehr geladen (Inter ist gebündelt).

**Watcher** (`src/watchers/ActiveWindowWatcher.ts`): lädt auf dem Mac `lib/macos.js` von `active-win` direkt,
ruft mit `{ accessibilityPermission: false }` auf und meldet fehlende Bildschirmaufnahme als eigenen Zustand
(`screenRecordingMissing`). Das Hilfsprogramm `active-win/main` liegt im Build ausgepackt
(`app.asar.unpacked`; der Workflow prüft das).

**Onboarding** (`src/store/Onboarding.ts` entscheidet, `src/main/onboardingIpc.ts` verdrahtet,
`src/components/onboarding/` zeigt):
- Neue Nutzer sehen O1–O4 (alle Plattformen), auf dem Mac danach M1 (Freigabe öffnen), M2 (einschalten),
  M3 (Neustart). O4 fragt nach dem Autostart: „Autostart verwenden“ oder „Weiter ohne Autostart“, gleich
  groß, nur die Farbe unterscheidet sie. Das ist die Zustimmung nach 2.4.5 (iii); ohne sie bleibt der
  Autostart aus. Ist die Freigabe bei O4 schon da, startet jeder der beiden Knöpfe die Aufzeichnung ohne
  Neustart. Vor der Zustimmung entsteht kein Heartbeat (`mayRecord`), mit `--mock-data` nie.
- **Bestehende Nutzer** (`settings.json` oder Aktivitätsdaten vorhanden) überspringen das Onboarding, damit
  ein Update keine Aufzeichnung anhält. Auf dem Mac bekommen sie nur `onboardingIntroDone`; ohne Freigabe
  sehen sie M1, mit Freigabe direkt die Zeitleiste.
- Fenster fest 380 × 478 während des Onboardings (`src/main/windowMode.ts`), danach 437 × 549, mindestens
  387 × 360.
- Freigabe (`src/main/screenPermission.ts`): `getMediaAccessStatus('screen')` beim Start. „Freigabe öffnen“
  fragt über `desktopCapturer.getSources` mit Größe 0 × 0 an (kein Bild, Ergebnis verworfen) und öffnet die
  Systemeinstellungen (`x-apple.systempreferences:…Privacy_ScreenCapture`). M2 fragt alle 2 s ab und geht zu
  M3, wenn die Freigabe gemeldet wird oder das Fenster wieder nach vorn kommt. Neustart über `app.relaunch()`.
- **Zurückgenommene Freigabe im Betrieb** (`src/store/ScreenPermissionMonitor.ts`): erst nach 3 Heartbeats in
  Folge (etwa 90 s) mit „Bildschirmaufnahme fehlt“ gilt sie als weg. Dann werden keine Heartbeats mehr
  gespeichert (die Zeit sieht aus wie „App lief nicht“), das Fenster kommt nach vorn mit M1b „Freigabe
  erneuern“. Meldet das Hilfsprogramm wieder ein Ergebnis, geht es von selbst weiter, ohne Neustart.
- Vorschau ohne Aufzeichnung: `--mock-data --onboarding=<o1|o2|o3|o4|m1|m2|m3|m1b>` (optional
  `--onboarding-platform=darwin|win32|store`). Design-Vorlage: `docs/design/onboarding/`.

**Test-Builds** (`.github/workflows/mac-test-build.yml`, bei Push auf `feat/mac-app-store` und von Hand):
Sandbox-Test (Bundle-ID `com.electron.workmory.sandboxtest`, Platzhalter-Team-ID `MHPROBE000`) und Normal,
je `arm64` und `x64`, als ZIP im Artefakt `mac-test-build`. electron-builder signiert nicht
(`identity: null`), `scripts/mac-adhoc-sign.mjs` signiert ad hoc (jede Mach-O-Datei von der tiefsten an, dann
die Bundles von innen nach außen, zuletzt die App). Die arm64-Builds laufen einmal mit `--smoke-test`
(`src/main/smokeTest.ts`: temporäres userData, kein Fenster, keine Aufzeichnung, kein Titel in der Ausgabe).
Anleitung für Tester: `docs/MAC-TEST-ANLEITUNG.md`.

**Download-Release** (`release.yml`): Seit 1.3.1 signiert der electron-builder-Hook `scripts/mac-after-pack.cjs`
die Download-Variante (Ziel `mac`, nicht `mas`) mit demselben Skript ad hoc, bevor ZIP und `latest-mac.yml`
entstehen. Der Release-Lauf prüft die Signatur danach in jeder ZIP (`codesign --verify --deep --strict`) und
veröffentlicht nichts, wenn sie fehlt. 1.3.0 und älter waren unsigniert und starten auf Apple-Silicon-Macs
nicht („beschädigt“). Nutzer müssen die Quarantäne weiterhin einmal entfernen (README). Eigene Updates auf dem
Mac funktionieren mit einer Ad-hoc-Signatur nicht verlässlich (Squirrel.Mac vergleicht die Signatur der neuen
Version mit der laufenden); bis zur echten Signatur also neue Versionen von Hand laden.

**Ergebnis des CI-Laufs** (https://github.com/bunterWolf/Missing-Hours/actions/runs/46361784037, grün,
macOS 26 arm64): Beide Varianten melden als aktives Programm „Calculator“, Titel vorhanden, Freigabe
`granted`, Autostart ein und aus geht. Die Sandbox-Variante meldet `mas: true` und läuft im Container
`com.electron.workmory.sandboxtest`.

## Screenshots für den Mac App Store

`npm run store-screenshots` macht neben den Microsoft-Bildern 5 Mac-Bilder pro Sprache in
`store-screenshots/mac/<sprache>/` (2880 × 1800, 16:10, PNG ohne Alphakanal; `store/template/render.js` prüft
das). Gestaltung: Claude-Design-Canvas „Missing Hours Store-Bilder“, Artboards `mac-01-start` bis
`mac-05-datenschutz`: das Microsoft-Bild auf 3/4 verkleinert mit je 45 px Rand oben und unten.

- **App-Fenster:** die echte App, auf Windows aufgenommen, aber mit ihrer eigenen Mac-Titelleiste (das Skript
  setzt im Fenster `process.platform` auf `darwin`, `WindowTitleBar.js` zeichnet dann die Ampel). Schriften und
  Programm-Icons kommen von Windows (Office- und Edge-Icons sehen auf dem Mac gleich aus). Eine Aufnahme auf
  einem echten Mac bräuchte für jeden Lauf einen Mac.
- **Texte:** „Mac“ statt „PC“ (`<name>Mac`-Felder in `store/listing/<sprache>.json`), im Beispieltag Outlook
  („Mail an Müller GmbH“) statt Explorer.
- **Bilder 1 und 4** zeigen die App in Benutzung (App Review 2.3.3).
- **Untertitel** (höchstens 30 Zeichen), Vorschlag: „Zeiterfassung, die mitschreibt“ (noch nicht freigegeben,
  noch nicht übersetzt).

## Offen: was nur ein echter Mac zeigt

Der CI-Mac hat die Freigaben schon erteilt. Ungetestet ist darum, und gehört in den Test mit Freunden
(`docs/MAC-TEST-ANLEITUNG.md`):

- Erscheinen die macOS-Dialoge, und trägt `desktopCapturer.getSources` die App in die Liste „Bildschirm- &
  Systemaudioaufnahme“ ein (sonst hilft „App zur Liste hinzufügen“ in M2)? Was passiert beim Ablehnen?
- **M2 ohne Neustart:** Meldet `getMediaAccessStatus` die neue Freigabe schon in der laufenden App oder erst
  nach dem Neustart? Der Ablauf geht in beiden Fällen weiter (Fenster kommt zurück, dann M3), aber welcher Fall
  eintritt, zeigt erst ein Mac.
- Kommt nach dem Entziehen der Freigabe nach etwa 2 Minuten M1b, und geht es nach dem Einschalten von selbst
  weiter?
- Fragt macOS 15+ nach Wochen monatlich nach, und löst schon das Lesen der Titel das aus?
- Intel (`x64`) und macOS 12–15 (der CI-Mac ist macOS 26, arm64).
- Autostart: Meldung „Hintergrundobjekt hinzugefügt“, Verhalten in der Sandbox.
- **Gesperrter Bildschirm / Display im Ruhezustand (mindestens 3 Minuten):** Kommt M1b, oder zeigt die
  Zeitleiste eine Lücke statt „inaktiv“? Dann muss die 3-Heartbeat-Regel überarbeitet werden, bevor es
  irgendeine Mac-Version gibt.
- **Echter `mas`-Build:** `resources/entitlements.mas.plist` trägt die Test-App-Gruppe
  `MHPROBE000.com.electron.workmory.sandboxtest`. Der echte Build braucht die echte Team-ID und die
  Gruppe `<Team-ID>.<echte appId>`.
- **Mac-Download-Release (Autostart):** Wer mit Mac 1.2.0 den Autostart eingeschaltet hat, behält einen alten
  AppleScript-Anmeldeobjekt-Eintrag von `auto-launch`. Die App nutzt jetzt `setLoginItemSettings` und
  entfernt ihn nicht. Er muss von Hand gelöscht werden (Systemeinstellungen › Allgemein › Anmeldeobjekte),
  sonst startet die App doppelt. In die Release-Notes aufnehmen.
- Fragt die Normal-Variante nach Bedienungshilfen? Sollte sie nicht.

Ergebnisse hier eintragen, dann entscheiden, ob der Store-Weg sich lohnt.

**Offen für den Nutzer:**
- Muttersprachler-Gegenlesen der macOS-Begriffe in allen Sprachen außer `en` und `de` und der gekürzten
  Texte (`fr`, `pl`, `pt-BR`, `ja`). `m3.dialogText` ist nicht Apples genauer Wortlaut.
- Apple-Entwicklerkonto, echte Signatur und Notarisierung (die Test-Builds sind nur ad hoc signiert),
  Einreichung im App Store und Prüfnotizen für App Review (Begründung der Bildschirmaufnahme).
