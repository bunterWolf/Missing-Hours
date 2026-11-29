# Mac-App-Store-Version und Onboarding: Design-Spec

**Datum:** 2026-11-29 · **Branch:** `feat/mac-app-store` · **Status:** vom Nutzer freigegeben
(Weg und Entscheidungen im Gespräch, Umsetzung durch Subagents)

Hintergrund und Messergebnisse: [docs/MAC-APP-STORE.md](../../MAC-APP-STORE.md).
Design-Vorlage: [docs/design/onboarding/](../../design/onboarding/README.md).

## 1. Ziel und Warum

Missing Hours soll in den Mac App Store (Reichweite, Bewertungen) und als signierter Mac-Download
ohne Warnung erscheinen. Bevor ein Apple-Konto da ist, soll die **echte App** so weit fertig sein,
dass Freunde des Nutzers sie **einmal komplett auf echten Macs testen** können (es gibt keinen
eigenen Mac mit macOS 12+). Getestet werden zwei Mac-Varianten: mit Sandbox (App-Store-Variante)
und ohne (Download-Variante).

Dafür braucht es:

1. **Den Fehler beheben, der die veröffentlichte Mac-Version (1.2.0) vermutlich nichts aufzeichnen
   lässt** (active-win lädt auf dem Mac nicht, siehe MAC-APP-STORE.md „Befund: active-win lädt auf
   dem Mac nicht“).
2. **Eine App-Store-Variante** (`mas`), die die Regeln der Sandbox und von App Review einhält:
   keine eigenen Updates, Autostart nur über die Systemfunktion, kein Netzwerk.
3. **Ein Onboarding** für alle Plattformen (O1–O3) und auf dem Mac die Freigabe „Bildschirmaufnahme“
   (M1–M3, M1b). Apple verlangt eine ausdrückliche Zustimmung, bevor Aktivität aufgezeichnet wird
   (Guideline 2.5.14), und ohne Freigabe kommen auf dem Mac keine Fenstertitel an.
4. **Test-Builds auf GitHub Actions**, die man ohne Apple-Konto auf einem Mac starten kann.

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**
- Die App zeichnet auf dem Mac (beide Varianten) Programm und Fenstertitel auf, sobald die
  Freigabe da ist.
- Neue Nutzer sehen auf jeder Plattform O1–O3; auf dem Mac danach M1–M3. Erst danach wird
  aufgezeichnet.
- Ohne Freigabe bleibt die Mac-App im Onboarding an der Stelle stehen, an der sie auf die Freigabe
  wartet. Fehlt die Freigabe später (macOS hat sie zurückgenommen), zeigt sie M1b und zeichnet nichts
  auf, bis die Freigabe wieder da ist.
- Alles in allen 12 Sprachen, Layout von `npm run screenshots` geprüft.
- GitHub baut Test-Builds (Sandbox und normal, arm64 und x64) und prüft sie mit einem kurzen
  Selbsttest.

**Nicht-Ziele**
- Echte Signatur, Notarisierung, Einreichung bei Apple (braucht das Apple-Konto, kommt später).
- Store-Texte, Screenshots für den Mac App Store, Preis.
- Änderungen an Aggregation, Timeline-Regeln oder dem Absence-Backfill.
- Änderungen am Microsoft-Store-Paket außer dem Onboarding (O1–O3).
- Eine Aufzeichnung nur mit Programmnamen, wenn die Freigabe fehlt (Option B im Gespräch, verworfen).

**Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)**
- **Bestehende Nutzer verlieren Stunden.** Ein Update darf bei niemandem, der die App schon nutzt,
  die Aufzeichnung anhalten (zum Beispiel weil plötzlich ein Onboarding wartet, während die App per
  Autostart unbemerkt im Hintergrund läuft). An den Daten hängen Rechnungen.
- Es wird etwas aufgezeichnet, bevor der Nutzer das Onboarding abgeschlossen hat.
- Das Onboarding sieht aus wie ein fremdes Frontend: eigene Farben, eigene Schrift, eigene Buttons
  statt der Variablen und Komponenten der App.
- Ein Text verspricht etwas, das nicht stimmt (siehe §5.4 „Texte“).
- Ein Prompt für Bedienungshilfen (Accessibility) erscheint. Die App braucht diese Freigabe nicht.

## 3. Rahmen

- **Datenkorrektheit ist das Produkt** (CLAUDE.md). Jede Änderung an Watcher, HeartbeatManager,
  ActivityStore und am Start der Aufzeichnung: Tests zuerst, dann Code, dann `npm test` komplett grün.
- **Mehrsprachigkeit ist Pflicht** (CLAUDE.md „Multilingual“): jeder Text über `t()`, jeder Schlüssel
  in allen 12 Dateien in `src/locales/` im selben Commit, echte Übersetzungen, `npm run screenshots`.
- **Lokal, kein Netzwerk für Daten.** Die App-Store-Variante bekommt kein `network.client`.
- **Electron 45** braucht macOS 12 Monterey.
- **Kein eigener Mac, kein Apple-Konto.** Gebaut und geprüft wird auf GitHub Actions
  (`macos-latest`, arm64; dort sind Bildschirmaufnahme und Bedienungshilfen schon freigegeben, die
  Dialoge lassen sich also nicht testen). Test-Builds werden ad-hoc signiert (`codesign --sign -`)
  mit einer Platzhalter-Team-ID, wie in der Probe (`spike/mac-sandbox`, `spikes/mac-sandbox-probe/`).
- **Renderer ist reines JS**, CSS nach Figma-Struktur (`wm-<komponente>`, nur `var(--…)`-Tokens und
  benannte Konstanten). Siehe CLAUDE.md und `docs/design/figma-map.md`.
- **Worktree-Falle:** Dieser Branch liegt in `.claude/worktrees/…`. `npm test` findet dort Tests nur,
  weil `jest.config.js` `roots` plus relatives `testMatch` nutzt. Prüfen mit `npx jest --listTests`.

## 4. Ansätze

**Onboarding-Fenster**

| Ansatz | Abwägung | Entscheidung |
| --- | --- | --- |
| A. Eigene Ansicht im Hauptfenster, Fenster während des Onboardings fest in der Größe | Nutzt Titelleiste, Theme, i18n und IPC der App. Fenstergröße wird beim Wechsel umgestellt | **gewählt** (Claude) |
| B. Eigenes, kleines Onboarding-Fenster | Titelleiste, Fensterlogik und Lebenszyklus doppelt, kein Vorteil | verworfen |
| C. Erst nach Figma übertragen, dann umsetzen | Nutzer will das vermeiden; die Variablen passen ohnehin 1:1 | verworfen |

Nutzer-Vorgabe: Das Onboarding-Fenster hat **eine feste Größe, man kann es nicht größer oder
kleiner ziehen**. Ob Hauptfenster oder eigenes Fenster, war ihm egal. Platz darf es sich nehmen, so
viel es braucht.

**Ohne Freigabe auf dem Mac**

| Ansatz | Entscheidung |
| --- | --- |
| A. Nichts aufzeichnen, im Onboarding auf die Freigabe warten | **gewählt** (Nutzer) |
| B. Nur Programmnamen aufzeichnen | verworfen (Nutzer) |

## 5. Entscheidungen

### 5.1 Fenster-Watcher auf dem Mac (Fehler in 1.2.0)

Datei: `src/watchers/ActiveWindowWatcher.ts`.

- **Laden:** Auf `darwin` den macOS-Teil von active-win direkt laden
  (`node_modules/active-win/lib/macos.js` als File-URL über den dynamischen `import()`), nicht den
  Paketeinstieg. Der Paketeinstieg importiert `lib/windows.js`, dessen leeres Mac-Addon mit „Module
  did not self-register“ scheitert. Auf Windows bleibt `import("active-win")`.
  Der Pfad muss im gepackten App funktionieren (`app.asar`); in der Probe ging das so.
- **Optionen:** `activeWindow({ accessibilityPermission: false })` auf allen Plattformen (auf Windows
  wirkungslos). Damit fragt das Hilfsprogramm nicht nach Bedienungshilfen und liefert den Titel, wenn
  die Bildschirmaufnahme freigegeben ist. `screenRecordingPermission` bleibt `true` (Standard).
- **Fehlende Freigabe erkennen:** Ohne Bildschirmaufnahme beendet sich das Hilfsprogramm mit
  Exit-Code 1 und einer Meldung zur Bildschirmaufnahme. Der Watcher meldet das als eigenen Zustand
  (zum Beispiel `screenRecordingMissing`), nicht nur als `null`, damit der Start-/Stopp-Mechanismus
  (§5.5) reagieren kann. Wie genau die Meldung aussieht, im Swift-Quelltext von active-win 9.0.0
  nachsehen (`Sources/GetWindowsCLI/main.swift`) und im Test festhalten.
- **Leerer Titel** wird wie heute verworfen (`!windowInfo.title` → `null`). Keine Änderung an der
  Pipeline.
- **Packen:** Prüfen, dass `node_modules/active-win/main` (das Swift-Hilfsprogramm) im Build
  ausgepackt liegt (`asarUnpack`), sonst lässt es sich nicht starten. Falls electron-builder es nicht
  von selbst auspackt, `build.asarUnpack` ergänzen.
- **Tests zuerst** (Jest, active-win gemockt): welcher Modulpfad je Plattform geladen wird, welche
  Optionen übergeben werden, dass ein Fehler mit Bildschirmaufnahme-Meldung als eigener Zustand
  ankommt, dass ein normales Ergebnis unverändert durchgeht.
- **Prüfen, was das Hilfsprogramm mit der Bildschirmaufnahme macht.** Der Text sagt „Aufgenommen wird
  dabei nichts“. Im Swift-Quelltext nachsehen, ob die Prüfung über `CGDisplayStream` nur einen Stream
  anlegt (nichts aufgenommen) oder ihn auch startet. Ergebnis in MAC-APP-STORE.md festhalten; wenn er
  Bilder aufnimmt, an den Manager melden, nicht stillschweigend weiterbauen.

### 5.2 Varianten und was sich je Variante unterscheidet

`src/main/main.ts` kennt heute `isWindowsStore = process.windowsStore === true`. Dazu kommt
`isMacAppStore = process.mas === true`.

| | Windows (Download) | Microsoft Store | Mac (Download) | Mac App Store |
| --- | --- | --- | --- | --- |
| Sandbox | nein | nein (`runFullTrust`) | nein | ja |
| Eigene Updates (electron-updater) | ja | nein | ja | **nein** |
| Autostart | `auto-launch` | Paket-Startaufgabe | **`app.setLoginItemSettings`** | **`app.setLoginItemSettings`** |
| Onboarding O1–O3 | ja | ja | ja | ja |
| Freigabe M1–M3, M1b | nein | nein | ja | ja |

- **Autostart auf macOS:** Beide Mac-Varianten nutzen `app.setLoginItemSettings({ openAtLogin })`
  statt des Pakets `auto-launch`. Grund: `auto-launch` geht auf dem Mac über AppleScript (löst eine
  weitere Freigabe aus, in der Sandbox verboten). In der Probe hat `setLoginItemSettings` in der
  Sandbox funktioniert. Standard bleibt „aus“ (Apple: kein Autostart ohne Zustimmung). Die
  Einstellung `autoLaunchEnabled` bleibt die Quelle; beim Start wird der Systemzustand angeglichen,
  so wie `initAutoLaunch` es heute tut. Windows bleibt unverändert.
- **Updates:** In der App-Store-Variante startet `initAutoUpdater` nicht. Die Einstellungen
  blenden wie beim Microsoft Store alles aus, was mit Updates und Beta zu tun hat. `get-settings`
  liefert dafür `isMacAppStore` zusätzlich zu `isWindowsStore`; die Einstellungen behandeln „Store“
  einheitlich, wo das Verhalten gleich ist (Updates), und getrennt, wo es sich unterscheidet
  (Autostart: im Microsoft Store Hinweis auf Windows, im Mac App Store ein normaler Schalter).
- **Google Fonts:** Die drei `<link>`-Zeilen zu `fonts.googleapis.com`/`fonts.gstatic.com` in
  `src/renderer/index.html` entfallen auf allen Plattformen. Inter ist schon über `@fontsource/inter`
  in der App. In der Sandbox scheitert der Abruf ohnehin, und eine App, die „nichts sendet“, soll auch
  keine Schrift laden. In den Screenshots prüfen, dass die Schrift gleich aussieht.
- **Entitlements (App-Store-Variante):** Eltern: `com.apple.security.app-sandbox`,
  `com.apple.security.application-groups` (`<TEAMID>.<appId>`). Kinder (Helper, Hilfsprogramm von
  active-win): `app-sandbox` und `inherit`. Kein `network.client`. `ElectronTeamID` in der
  Info.plist. Für Test-Builds Platzhalter-Team-ID wie in der Probe (`MHPROBE000` oder ein eigener
  Platzhalter).
- **Bundle-IDs der Test-Builds** (Entscheidung Claude): Die App-Store-Testvariante bekommt eine eigene
  Bundle-ID (`appId` + `.sandboxtest`) und einen unterscheidbaren Namen („Missing Hours Sandbox-Test“),
  damit die beiden Varianten auf einem Mac getrennte Freigaben haben. Die Download-Variante behält die
  echte `appId`. Der spätere echte App-Store-Build nutzt die echte `appId`. Die Tester-Anleitung
  nennt zusätzlich `tccutil reset ScreenCapture <bundle-id>` zum Zurücksetzen zwischen Tests.

### 5.3 Test-Builds auf GitHub Actions

- **Neuer Workflow** `.github/workflows/mac-test-build.yml` (manuell per `workflow_dispatch` und bei
  Push auf `feat/mac-app-store`). Baut die Mac-Download-Variante und die App-Store-Variante, je arm64
  und x64, als ZIP. `release.yml` bleibt unverändert, außer was der Watcher-Fix oder `asarUnpack`
  zwingend braucht.
- **Bauen mit electron-builder** (`mas`-Target und `mac`-Target), damit der spätere echte Release
  denselben Weg nimmt. Ohne Apple-Konto wird nicht von electron-builder signiert (`identity: null`),
  sondern danach ad-hoc: jede Mach-O-Datei, dann verschachtelte Bundles von innen nach außen, zuletzt
  die App mit den Eltern-Entitlements (genau die Reihenfolge aus
  `spikes/mac-sandbox-probe/build.mjs` auf `spike/mac-sandbox`). Das Signieren kommt als Skript nach
  `scripts/` (kein Wegwerf-Skript, es wird gebraucht, bis das Apple-Konto da ist). Geht der
  `mas`-Build mit electron-builder ohne Identität nicht, ist der Ausweichweg `@electron/packager` wie
  in der Probe; das im Plan begründen.
- **Selbsttest im CI:** Die gepackte App kennt ein Flag `--smoke-test`. Damit legt sie ihr
  userData-Verzeichnis in einen temporären Ordner (berührt keine echten Daten), fragt einmal den
  Fenster-Watcher ab, schreibt auf stdout ein JSON mit Variante (`mas` ja/nein), Programmname des
  aktiven Fensters, ob ein Titel kam (nicht den Titel selbst), Zustand der Freigabe
  (`systemPreferences.getMediaAccessStatus('screen')`) und Autostart-Zustand nach Ein/Aus, und
  beendet sich. Kein Fenster, kein Onboarding, keine Aufzeichnung. Der Workflow startet beide
  arm64-Varianten so (vorher ein Programm wie Rechner nach vorn holen, siehe Probe) und schlägt fehl,
  wenn kein Programmname zurückkommt. Das Flag ist Diagnose, keine Testdaten (CLAUDE.md: keine
  Mock-Daten in echten Pfaden).
- **Artefakt:** die vier ZIPs plus die Selbsttest-Ausgaben, Name `mac-test-build`. Dazu eine kurze
  Anleitung für Tester als `docs/MAC-TEST-ANLEITUNG.md` (Deutsch), angelehnt an
  `spikes/mac-sandbox-probe/README.md` auf `spike/mac-sandbox`: welche ZIP, `xattr -dr
  com.apple.quarantine`, was zu tun und was per Screenshot zurückzuschicken ist (§8).

### 5.4 Onboarding: Ablauf, Zustände, Fenster

**Wer sieht was**

```
Neuer Nutzer, Windows:  O1 → O2 → O3 [Tracking starten] → Timeline (Aufzeichnung startet)
Neuer Nutzer, macOS:    O1 → O2 → O3 [Weiter] → M1 [Freigabe öffnen] → M2 → M3 → Neustart → Timeline
Neuer Nutzer, macOS, Freigabe schon da:  O1 → O2 → O3 [Tracking starten] → Timeline
Mac, Intro schon gesehen, Freigabe fehlt, nie abgeschlossen:  M1 → M2 → M3
Mac, abgeschlossen, Freigabe fehlt (zurückgenommen):           M1b [Freigabe erneuern] → M2 → M3
Bestehender Nutzer (siehe unten), Freigabe da oder Windows:    Timeline wie bisher
```

**Gespeichert** (in `SettingsManager`, `settings.json`): `onboardingIntroDone` (O1–O3 einmal ganz
durchgeklickt) und `onboardingCompleted` (Onboarding fertig: auf Windows nach O3, auf dem Mac beim
ersten Start mit erteilter Freigabe). Beide Standard `false`, nur bekannte Typen übernehmen wie bei
den anderen Einstellungen.

**Bestehende Nutzer überspringen das Onboarding.** `settings.json` wird heute nur geschrieben, wenn
jemand eine Einstellung ändert. Ein bestehender Nutzer ist deshalb: `settings.json` existiert **oder**
es gibt schon Aktivitätsdaten (die Datei der `ActivityPersistence` im userData-Ordner, auch nach der
Übernahme aus dem alten `Workmory`-Ordner durch `migrateLegacyUserData`, auch ein Legacy-Pfad aus
`activityStoreDirPath`). Dann gelten `onboardingIntroDone` und `onboardingCompleted` als `true` und
werden so gespeichert. **Auf dem Mac** wird für bestehende Nutzer nur `onboardingIntroDone = true`
gesetzt, `onboardingCompleted` nicht (Entscheidung Claude): `onboardingCompleted` heißt auf dem Mac
„die Freigabe war schon einmal da“. Mac-Nutzer von 1.2.0 haben nie Fenster aufgezeichnet; ohne
Freigabe sehen sie deshalb M1 (nicht M1b, dessen Text „macOS fragt regelmäßig nach“ für sie nicht
stimmt), mit Freigabe direkt die Timeline. Diese Regel als reine Funktion mit Tests (Plattform,
Datei existiert/nicht, Daten existieren/nicht, Felder gesetzt/nicht).

**Freigabe schon da, wenn ein neuer Mac-Nutzer O3 erreicht** (Neuinstallation, verwaltete Macs, CI):
M1–M3 entfallen. O3 zeigt dann den Knopf „Tracking starten“ wie auf Windows (ausdrückliche
Zustimmung, Guideline 2.5.14), danach Timeline ohne Neustart (Entscheidung Claude). Ohne Freigabe
zeigt O3 „Weiter“ zu M1.

**Wann aufgezeichnet wird.** Heute startet `initializeTracking` die Aufzeichnung immer
(`activityStore.startTracking()`, `heartbeatManager.start()`). Neu: nur wenn
`onboardingCompleted` und (auf dem Mac) die Freigabe da ist. Vorher entsteht **kein einziger
Heartbeat**. Auf Windows startet „Tracking starten“ auf O3 die Aufzeichnung über denselben Weg wie
heute der Start. Die Entscheidung „darf aufgezeichnet werden“ als reine Funktion mit Tests
(Plattform, Onboarding-Zustand, Freigabe, Mock-Modus).

**Mock-Modus und Screenshots.** Mit `--mock-data` gibt es kein Onboarding (wie bisher direkt die
Timeline). Damit die Screens prüfbar sind, gibt es ein Flag `--onboarding=<screen>` (`o1`, `o2`,
`o3`, `m1`, `m2`, `m3`, `m1b`), das nur zusammen mit `--mock-data` wirkt: zeigt genau diesen Screen
mit der festen Onboarding-Fenstergröße, ändert keine Einstellungen, fragt keine Freigabe an, öffnet
keine Systemeinstellungen. Für die M-Screens und O3 in der Mac-Fassung auf Windows zusätzlich
`--onboarding-platform=darwin`, damit die Mac-Texte und die Ampel-Titelleiste gerendert werden.

**Fenster.** Während des Onboardings hat das Hauptfenster eine feste Inhaltsgröße: nicht größer oder
kleiner ziehbar, nicht maximierbar (Windows: kein Maximieren, Doppelklick auf die Titelleiste tut
nichts; Mac: grüne Ampel aus). Zielgröße ist die des Designs, **380 × 478** (einschließlich der
36 px Titelleiste). Passt eine Sprache darin nicht ohne abgeschnittene Texte, wird die Größe für
**alle** Sprachen und Screens einheitlich so weit erhöht, wie nötig (Nutzer: „Dafür können wir uns
den Platz nehmen, den wir brauchen“). Nach dem Onboarding: normale Größe 437 × 549, Mindestgröße
387 × 360, wieder ziehbar und maximierbar, wie heute in `createWindow`. Die Titelleiste ist die der
App (`WindowTitleBar`) ohne Einstellungsknopf: auf Windows Minimieren und Schließen, auf dem Mac die
Ampel. Fenster schließen während des Onboardings verhält sich wie heute (`window-close`).

**Screens** (Inhalt, Aufbau und Abstände wie in `docs/design/onboarding/onboarding-screens.dc.html`;
Bewegung wie in `intro-prototype.dc.html`):

- **O1 Was die App tut:** App-Icon 44 px, Titel, Text, darunter ein Ausschnitt der Timeline
  (Zeitachse mit Punkt, zwei Einträge). Den Ausschnitt mit dem Aussehen der echten Timeline-Einträge
  bauen (Klassen/Variablen von `TimelineEvent`), mit festen Beispieleinträgen. Icons neutral wie im
  Design (Dokument-, Tabellen-Glyphe), **keine Logos fremder Firmen** (Word, Excel). Seitenpunkte
  1/3, Knopf „Weiter“. Start-Animation aus dem Prototyp (Icon groß in der Mitte, wandert an seinen
  Platz, Texte blenden nacheinander ein). Wechsel zwischen Slides mit der Einblendung aus dem
  Prototyp. `prefers-reduced-motion`: keine Animation.
- **O2 Was erfasst wird:** stilisiertes Fenster, nur der Titel markiert; Zeile „Nie: …“.
- **O3 Wo es bleibt:** Laptop mit Schloss, Text, Fußnote „Missing Hours ist Open Source · GitHub“
  (Link öffnet `https://github.com/bunterWolf/Missing-Hours` im Browser, wie der vorhandene
  `open-website`-Handler). Knopf: Windows „Tracking starten“, Mac „Weiter“.
- **M1 Freigabe:** Icon, Titel, Text, Knopf „Freigabe öffnen“. Kein „Später“.
- **M2 Einschalten:** Text, Skizze der macOS-Liste mit animiertem Schalter bei Missing Hours,
  Hilfezeile „Klappt nicht? Seite erneut öffnen oder App zur Liste hinzufügen“.
- **M3 Neustart:** Text, Skizze des macOS-Dialogs mit pulsierendem „Beenden & erneut öffnen“,
  Hilfezeile „Kein Fenster gesehen? Selbst neu starten“.
- **M1b Erneute Freigabe:** wie M1, anderer Text, Zusatz „Deine bisherigen Einträge bleiben
  erhalten.“, Knopf „Freigabe erneuern“ → weiter mit M2, M3.

Der Nutzer entwirft gerade einen neuen Screen für die erneute Freigabe. Kommt er vor dem Ende der
Umsetzung, ersetzt er M1b; sonst gilt M1b von der Leinwand.

**Texte.** Deutsche Quelltexte stehen im Design. Zwei Abweichungen:
- O3: statt „Nichts geht ins Netz, kein Konto.“ → „Deine Daten verlassen diesen Rechner nie. Kein
  Konto.“ (die Download-Varianten fragen bei GitHub nach Updates; „nichts geht ins Netz“ stimmt dort
  nicht). Rest bleibt: „Einträge löschen sich nach 30 Tagen von selbst.“ (stimmt: `cleanupOldData`).
- „Open Source“ bleibt so (Nutzer, 2026-11-29: es wird richtiges Open Source; die Marketing-Strategie
  und `LICENSE.md` aktualisiert der Nutzer selbst).
- M2-Überschrift der Skizze: der Name der Liste so, wie macOS ihn zeigt: ab macOS 15
  „Bildschirm- & Systemaudioaufnahme“, macOS 12–14 „Bildschirmaufnahme“ (nach
  `process.getSystemVersion()`).

### 5.5 Freigabe „Bildschirmaufnahme“ auf dem Mac

Neues Modul im Hauptprozess (zum Beispiel `src/main/screenPermission.ts`), per IPC für das
Onboarding:

- **Abfragen:** `systemPreferences.getMediaAccessStatus('screen')` (`granted`, `denied`,
  `not-determined`, `restricted`). Beim Start verlässlich.
- **Anfragen und in die Liste bringen:** Eine Abfrage, die macOS die App in die Liste der
  Bildschirmaufnahme eintragen lässt und gegebenenfalls den Systemdialog zeigt (zum Beispiel
  `desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })`; das
  erzeugt keine Bilddaten, die irgendwo landen). Vorher im Plan prüfen, welcher Weg in Electron 45
  das tut, und begründen.
- **Systemeinstellungen öffnen:**
  `shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture')`.
- **Neu starten:** `app.relaunch()` und `app.exit(0)` (nach dem Speichern, wie beim normalen Beenden).

**Ablauf:**
- **M1/M1b „Freigabe öffnen/erneuern“:** anfragen, Systemeinstellungen öffnen, zu M2.
- **M2:** Die App erkennt den umgelegten Schalter still. Weil macOS einer laufenden App die neue
  Freigabe vermutlich erst nach einem Neustart meldet, geht M2 zu M3, sobald (a) die Abfrage
  `granted` meldet oder (b) das Fenster wieder in den Vordergrund kommt, nachdem die
  Systemeinstellungen geöffnet wurden. Zusätzlich alle 2 s abfragen, solange M2 offen ist.
  „Seite erneut öffnen“ öffnet die Systemeinstellungen noch einmal, „App zur Liste hinzufügen“ fragt
  erneut an und öffnet sie.
- **M3:** macOS zeigt nach dem Umlegen selbst „Beenden & erneut öffnen“. „Selbst neu starten“
  startet die App neu.
- **Nach dem Neustart:** Freigabe da → `onboardingCompleted = true`, Timeline, Aufzeichnung startet.
  Freigabe fehlt → M1 (oder M1b, wenn schon abgeschlossen). So bleibt die App im Onboarding, bis die
  Freigabe da ist.

**Zurückgenommene Freigabe im Betrieb.** macOS 15 fragt regelmäßig nach; lehnt der Nutzer ab, fehlt
die Freigabe. Beim Start entscheidet `getMediaAccessStatus`. Im Betrieb entscheidet **nur** das
Hilfsprogramm von active-win (§5.1): Es läuft bei jedem Heartbeat als neuer Prozess und prüft frisch,
während `getMediaAccessStatus` in der laufenden App vermutlich den alten Wert behält. Damit ein kurzer
Aussetzer (gesperrter Bildschirm, Anmeldefenster, Benutzerwechsel, Display aus) keine Stunden kostet
(Entscheidung Claude):
- **Erst nach 3 aufeinanderfolgenden Heartbeats** mit der Meldung „Bildschirmaufnahme fehlt“ (etwa
  90 s) gilt die Freigabe als weg. Bis dahin werden Heartbeats gespeichert wie heute bei einem
  Watcher-Fehler (`appWindow: null`), keine Änderung an der Pipeline.
- Danach: **keine Heartbeats mehr speichern** (die Zeit sieht in der Timeline aus wie „App lief
  nicht“; die bestehenden Regeln zu Lücken greifen, keine neue Regel). Der Heartbeat-Takt läuft
  weiter und fragt das Hilfsprogramm weiter ab, verwirft aber das Ergebnis.
- Fenster zeigen und nach vorn holen, Ansicht M1b.
- **Von selbst weiter**, sobald das Hilfsprogramm wieder ein Ergebnis ohne diese Meldung liefert:
  Heartbeats wieder speichern, Ansicht zurück zur Timeline. Kein Neustart nötig (über M2/M3 kommt der
  Nutzer ohnehin zum Neustart).
- Die manuelle Pause des Nutzers (`toggle-tracking`) bleibt dabei unberührt und wird nicht als Pause
  gespeichert. Ist der Nutzer manuell pausiert, läuft kein Heartbeat, also auch keine Erkennung.
Tests zuerst für diese Zustandsmaschine (1–2 Meldungen → weiter speichern; 3 → nichts mehr speichern
und M1b melden; Ergebnis ohne Meldung → wieder speichern; manuelle Pause bleibt wie sie war; Start
ohne Freigabe → keine Aufzeichnung).

### 5.6 Design → Code: Variablen und Komponenten

Grundsatz (Nutzer): **so weit wie möglich die Variablen und Komponenten der App nutzen, kein neues
Frontend.** Kein Übertrag nach Figma, außer es lässt sich nicht sauber umsetzen; dann an den Manager
melden, bevor etwas Eigenes entsteht.

- **Ort:** `src/components/onboarding/` (eine Datei je Screen oder je Gruppe, gemeinsame Hülle
  `Onboarding.js`, CSS daneben, Klassen `wm-onboarding-…`). `App.js` bekommt die Ansicht
  `'onboarding'` neben `'day'` und `'settings'`.
- **Komponenten der App nutzen:** `WindowTitleBar` (ohne Einstellungsknopf), Textstile aus
  `typography.css`, `Toggle` nur falls passend (die Schalter in M2 sind eine Skizze der macOS-Liste,
  keine bedienbaren Schalter). Der schwarze Pill-Knopf („Weiter“) gibt es in der App so noch nicht als
  allgemeinen Knopf: als Variante von `ui/Button` (zum Beispiel `variant="primary"`) bauen, nicht als
  eigene Kopie im Onboarding.
- **Zuordnung der Variablen** (Leinwand `claude-design-tokens.json` → `src/styles/tokens.css`):

| Leinwand | App | Hinweis |
| --- | --- | --- |
| `bg-canvas` #f8f7f5 | `--surface` #f8f7f6 | gleiche Rolle |
| `bg-surface` #ffffff | `--surface-2` #ffffff | gleiche Rolle |
| `ink` | `--ink` | |
| `ink-muted` #6b6b6b | `--ink-3` #737373 | gleiche Rolle (Sekundärtext) |
| `ink-disabled` | `--ink-4` | |
| `primary` / `on-primary` | `--ink` / `--surface-2` | schwarze Pill, im Dunkelmodus invertiert |
| `border-subtle`, `border-strong`, `bg-muted`, `bg-pressed` | vorhandene Linien-/Flächen-Tokens, wo die Rolle gleich ist | sonst neu (unten) |
| `--guide` #1a66d9, `--guide-bg` #e8f0fd | **neu** | Blau nur in den macOS-Skizzen (Schalter, markierter Knopf) |
| Abstände 4/8/12/16/20/24 | `--size-xs` … `--size-xxl` | |
| Titel 20 px/600, Text 14 px/21 px | Textstile aus `typography.css`, sonst neue Stile dort | |

  Neue Werte (Blau der Skizzen, fehlende Flächen/Linien, Radien, Schatten des Fensters in O2) kommen
  als eigene Tokens in `tokens.css` in einen Block „Claude Design, noch nicht in Figma“ mit hellem
  **und** dunklem Wert (dunkle Werte aus `claude-design-tokens.json`, für `--guide` ein passendes
  dunkles Blau). Komponenten-CSS nutzt nur `var(--…)` und benannte Konstanten mit Herkunft
  (Leinwand-Screen statt Figma-Node-ID). Fest eingetragene Farben aus der Vorlage (`#fff` in Skizzen,
  Mauszeiger) werden zu Tokens, damit der Dunkelmodus stimmt. Das Design zeigt nur hell; dunkel ergibt
  sich aus den Tokens und wird in den Screenshots angesehen.
- **App-Icon:** `resources/icon.png` (in den Renderer bündeln wie andere Assets).
- **`docs/design/figma-map.md`:** Abschnitt „Onboarding (Claude Design, nicht in Figma)“ mit Screen →
  Datei → Klassen und der Liste der neuen Tokens, damit der Nutzer sie später in Figma nachziehen kann.

### 5.7 Mehrsprachigkeit

- Alle Texte der Screens, `aria-label`s der Bilder (`role="img"`), die Seitenangabe der Punkte
  („Seite 1 von 3“) und die Knöpfe als Schlüssel `onboarding.*` in allen 12 Dateien in `src/locales/`,
  echte Übersetzungen im selben Commit. `src/i18n/locales.test.js` muss grün sein.
- **macOS-Begriffe so, wie Apple sie in der jeweiligen Sprache zeigt:** „Bildschirmaufnahme“ /
  „Bildschirm- & Systemaudioaufnahme“, „Systemeinstellungen“, „Beenden & erneut öffnen“, „Touch ID“.
  Wo die Apple-Bezeichnung nicht sicher bekannt ist, so gut wie möglich übersetzen und in der
  Übergabe auflisten (Gegenlesen durch den Mehrsprachigkeits-Agenten des Nutzers).
- Beispieleinträge in O1/O2 („Angebot Miller & Co.docx“, „Stunden Q4.xlsx“) übersetzen wie die
  Demo-Daten der Store-Bilder (Dokumentnamen in der Sprache, Firmenname bleibt).
- `npm run screenshots` bekommt Aufnahmen für O1, O2, O3 (Windows- und Mac-Knopf), M1, M2 (Liste in
  beiden macOS-Namen, wenn der lange in allen Sprachen passt, genügt der lange), M3, M1b, hell und
  dunkel, in allen Sprachen. Überschriften und Fließtexte dürfen mehrzeilig sein (das Design bricht
  sie um); Knöpfe, Hilfezeilen und Beschriftungen nicht. Die Layout-Prüfung entsprechend nur für die
  mehrzeiligen Elemente lockern. Bilder mindestens für `de`, `pl`, `ja`, `zh-Hant` ansehen.

### 5.8 Doku

- `docs/MAC-APP-STORE.md`: Stand nach der Umsetzung, Ergebnis Swift-Prüfung (§5.1), Test-Builds,
  was bei den Testern zu prüfen ist.
- `docs/Engineering Design Dokument.md`: Onboarding, Start der Aufzeichnung erst nach Zustimmung,
  Freigabe auf dem Mac, Varianten.
- `docs/User Requirements.md`: Anforderungen an Onboarding und Freigabe.
- `CLAUDE.md`: neue Module in der Tabelle (Onboarding, Freigabe, Signier-Skript, Workflow),
  `npm`-Befehle falls neu, Hinweis auf `docs/design/onboarding/`.
- `README.md`: Mac-Mindestversion macOS 12 (statt 10.15), Hinweis auf die Freigabe.
- `PRIVACY.md`: erwähnen, dass macOS die Freigabe „Bildschirmaufnahme“ verlangt, damit Fenstertitel
  lesbar sind, und dass dabei kein Bild aufgenommen wird (nur wenn §5.1 das bestätigt).

**Auslieferung** (Entscheidung Claude): Der Watcher-Fix (§5.1) geht nicht allein raus, sondern mit
dem Onboarding auf demselben Branch. Allein würde das Hilfsprogramm bei Mac-Nutzern von 1.2.0 ohne
Erklärung den macOS-Dialog zur Bildschirmaufnahme auslösen.

## 6. Was der Umsetzung überlassen bleibt

- Aufteilung in Dateien und Komponenten innerhalb der Regeln oben.
- Genauer Weg für „Freigabe anfragen“ (§5.5) und für den ad-hoc-signierten `mas`-Build (§5.3),
  jeweils begründet.
- Endgültige Fenstergröße (§5.4), sofern für alle Sprachen gleich.
- Dunkle Werte für neue Tokens.

## 7. Risiken

- **Erkennung auf M2:** ob `getMediaAccessStatus` die Freigabe ohne Neustart meldet, ist unbekannt.
  Der Ablauf funktioniert in beiden Fällen (§5.5), der echte Mac-Test zeigt, welcher eintritt.
- **Monatliche Nachfrage (macOS 15):** ob das Lesen der Titel über das Hilfsprogramm sie auslöst,
  zeigt nur ein echter Mac über Wochen.
- **Intel und macOS 12–14** sind nur auf echten Macs prüfbar.
- **App Review** kann das Onboarding oder die Freigabe trotzdem beanstanden; das klärt erst die
  Einreichung.

## 8. Test auf echten Macs (nach der Umsetzung)

Freunde testen beide Varianten (Sandbox und normal) mit der Anleitung `docs/MAC-TEST-ANLEITUNG.md`:
Onboarding durchklicken, Freigabe erteilen (Screenshots der macOS-Dialoge), prüfen, ob die Timeline
Programme und Titel zeigt, einmal die Freigabe in den Systemeinstellungen entziehen und schauen, ob
M1b kommt, Autostart ein- und ausschalten. Ergebnisse fließen in MAC-APP-STORE.md.
