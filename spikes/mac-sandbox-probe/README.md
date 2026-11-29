# Mac-Sandbox-Test (Wegwerf-Probe)

Eine kleine Test-App, **nicht** Missing Hours. Sie fragt macOS dieselben Dinge, die Missing Hours braucht
(welches Programm vorne ist, Fenstertitel, Inaktivität, Programm-Icon, Autostart), und zeigt, was davon
klappt. Es gibt sie zweimal:

- **MH Probe Sandbox**: so, wie eine Version aus dem Mac App Store laufen müsste (App Sandbox).
- **MH Probe Normal**: so, wie eine Version zum Download läuft (ohne Sandbox).

Die App speichert nichts dauerhaft und sendet nichts, außer einem einzigen Abruf von fonts.googleapis.com
(den macht Missing Hours heute auch; der Test prüft, ob er in der Sandbox klappt). Der Bericht, den du
zurückschickst, enthält **keine Fenstertitel**, nur ob einer ankam und wie lang er war.

## Was du brauchst

- Einen Mac mit **macOS 12 Monterey oder neuer** (Apple-Menü > Über diesen Mac).
- Die passende Datei: Steht dort **„Chip: Apple M…“**, nimm `arm64`. Steht dort **„Prozessor: Intel…“**,
  nimm `x64`.

## So testest du (ca. 15 Minuten)

1. ZIP-Datei für `sandbox` öffnen (Doppelklick), die App in den Ordner „Programme“ ziehen.
2. Die App ist nicht bei Apple registriert, darum blockiert macOS sie. Im Programm **Terminal** einmal
   eingeben und Enter drücken:

   ```bash
   xattr -dr com.apple.quarantine "/Applications/MH Probe Sandbox.app"
   ```

3. App öffnen. Zwei Minuten lang zwischen ein paar Programmen wechseln (Browser, Finder, Mail …).
4. **„1. Bildschirmaufnahme anfragen“** klicken. macOS fragt nach der Freigabe: in den Systemeinstellungen
   bei „Bildschirm- und Systemaudioaufnahme“ für die App einschalten. Wenn macOS anbietet, die App zu
   beenden und neu zu öffnen: ja.
5. Wieder zwei Minuten zwischen Programmen wechseln. In der Zeile „Mit Bildschirmaufnahme“ sollten jetzt
   Fenstertitel stehen.
6. **„2. Autostart testen“** klicken (macOS meldet vielleicht „Hintergrundobjekt hinzugefügt“; der Test
   schaltet den Autostart gleich wieder aus).
7. **„3. Heutigen Aufruf testen“** klicken. Fragt macOS nach **Bedienungshilfen**: bitte **ablehnen**.
8. **„Bericht kopieren“** klicken und den Text zurückschicken. Dazu: Welche Dialoge hat macOS gezeigt
   (gern als Screenshot)?
9. Dasselbe mit der `normal`-Datei und „MH Probe Normal“ (im Terminal-Befehl den Namen anpassen).

## Danach aufräumen

- Beide Apps in den Papierkorb.
- Systemeinstellungen > Datenschutz & Sicherheit > Bildschirm- und Systemaudioaufnahme (und ggf.
  Bedienungshilfen): die Einträge „MH Probe …“ mit „–“ entfernen.
- Im Finder „Gehe zu Ordner“ (⇧⌘G): `~/Library/Containers/app.missinghours.probe` löschen, falls vorhanden.

## Für Entwickler

Gebaut wird in GitHub Actions (`.github/workflows/mac-sandbox-probe.yml`, nur auf dem Branch
`spike/mac-sandbox`) mit `node build.mjs <sandbox|normal> <arm64|x64>`: `@electron/packager` mit der
Mac-App-Store-Variante von Electron, dann Ad-hoc-Signatur von innen nach außen mit
`entitlements/child.plist` und `entitlements/parent.plist`. Mit `--ci` läuft die App ohne Fenster,
macht ein paar Abfragen und schreibt den Bericht nach stdout. Hintergrund und Fragen:
`docs/MAC-APP-STORE.md`.
