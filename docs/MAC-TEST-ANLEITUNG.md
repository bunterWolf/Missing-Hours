# Missing Hours auf dem Mac testen

Danke, dass du hilfst! Missing Hours zeichnet auf, welches Programm und welches Fenster vorne ist, damit
man später sehen kann, wofür die Zeit am Rechner draufging. Alles bleibt auf deinem Mac, nichts wird
gesendet. Es gibt die App für den Test zweimal:

- **Missing Hours Sandbox-Test**: so, wie die Version aus dem Mac App Store laufen wird (App Sandbox).
- **Missing Hours** („Normal“): so, wie die Version zum Download läuft (ohne Sandbox).

Beide sind noch nicht bei Apple registriert. Deshalb musst du sie einmal im Terminal freischalten
(Schritt 2). Dauer: etwa 20 Minuten für beide.

## Was du brauchst

- Einen Mac mit **macOS 12 Monterey oder neuer** (Apple-Menü  > Über diesen Mac).
- Die passenden Dateien: Steht dort **„Chip: Apple M…“**, nimm die Dateien mit `arm64`. Steht dort
  **„Prozessor: Intel…“**, nimm die mit `x64`.
  - `Missing-Hours-Sandbox-Test-arm64.zip` oder `Missing-Hours-Sandbox-Test-x64.zip`
  - `Missing-Hours-Normal-arm64.zip` oder `Missing-Hours-Normal-x64.zip`
- Falls du Missing Hours schon richtig benutzt: Die „Normal“-Variante ist für macOS dieselbe App und
  nutzt deine echten Einträge und Einstellungen. Teste dann bitte nur die Sandbox-Variante.

## Test 1: Sandbox-Variante

1. `Missing-Hours-Sandbox-Test-….zip` öffnen (Doppelklick) und **Missing Hours Sandbox-Test** in den
   Ordner „Programme“ ziehen.
2. Das Programm **Terminal** öffnen, diese Zeile einfügen und Enter drücken:

   ```bash
   xattr -dr com.apple.quarantine "/Applications/Missing Hours Sandbox-Test.app"
   ```

3. Die App öffnen. Es erscheint die Einführung (drei Seiten). Durchklicken bis „Weiter“ auf der dritten
   Seite.
4. Die App bittet um die Freigabe **Bildschirmaufnahme** („Freigabe öffnen“). Missing Hours braucht sie
   nur, um Fenstertitel zu lesen; es nimmt keine Bilder auf. Klicken. macOS öffnet die
   Systemeinstellungen bei „Bildschirm- & Systemaudioaufnahme“ (macOS 12–14: „Bildschirmaufnahme“).
   **Bitte von jedem Dialog, den macOS zeigt, einen Screenshot machen** (⇧⌘4, dann Leertaste und auf das
   Fenster klicken).
5. Den Schalter bei **Missing Hours Sandbox-Test** einschalten. Fehlt die App in der Liste: in der App
   „App zur Liste hinzufügen“ klicken, oder mit „+“ in der Liste die App aus „Programme“ wählen.
6. macOS bietet „Beenden & erneut öffnen“ an: klicken. Kommt kein Dialog: in der App „Selbst neu starten“.
7. Nach dem Neustart zeigt die App die Zeitleiste. Etwa 5 Minuten normal arbeiten und zwischen ein paar
   Programmen wechseln (Browser, Finder, Mail …).
8. **Prüfen:** Stehen in der Zeitleiste die Programme **und** die Fenstertitel? Screenshot der Zeitleiste
   (wenn dort etwas Privates steht, gern schwärzen, aber erkennbar lassen, ob ein Titel da ist).
9. **Freigabe entziehen:** In den Systemeinstellungen den Schalter bei Missing Hours Sandbox-Test
   wieder ausschalten und etwa 2 Minuten warten. Erwartet: Die App kommt nach vorn und bittet um
   „Freigabe erneuern“. Screenshot davon. Dann den Schalter wieder einschalten und dem Ablauf folgen.
   **Prüfen:** Beim Einschalten darf die App nicht sofort zum nächsten Schritt springen, bevor du den
   Schalter umgelegt hast: Erst wenn der Schalter an ist (oder du zur App zurückkehrst), geht es weiter.
   Springt sie sofort weiter: melden.
10. **Autostart:** In der App die Einstellungen öffnen (Zahnrad), Autostart einschalten. macOS meldet
    vielleicht „Hintergrundobjekt hinzugefügt“: Screenshot. Dann Autostart wieder ausschalten.
11. **Bildschirm gesperrt oder Ruhezustand des Displays:** Den Mac bei laufender App einsperren
    (⌃⌘Q) oder das Display schlafen lassen, mindestens 3 Minuten, dann zurückkehren. Erwartet: Es
    erscheint **kein** „Freigabe erneuern“, und die Zeitleiste zeigt diese Zeit als **inaktiv**, nicht als
    Lücke. Bitte Screenshot der Zeitleiste.
12. Die App beenden (⌘Q).

## Test 2: Normal-Variante

Dieselben Schritte (auch Schritt 11, gesperrter Bildschirm) mit `Missing-Hours-Normal-….zip` und der App **Missing Hours**. Der Befehl im Terminal
heißt dann:

```bash
xattr -dr com.apple.quarantine "/Applications/Missing Hours.app"
```

Fragt macOS nach **Bedienungshilfen**: bitte **ablehnen** und das melden (Missing Hours sollte nicht
danach fragen). Bietet die App ein Update an: bitte ablehnen.

## Test wiederholen

Um eine Variante noch einmal wie neu zu testen, die Freigabe zurücksetzen:

```bash
tccutil reset ScreenCapture com.electron.workmory.sandboxtest   # Sandbox-Variante
tccutil reset ScreenCapture com.electron.workmory               # Normal-Variante
```

und die Daten der App löschen (siehe „Danach aufräumen“).

## Was du zurückschickst

- macOS-Version und Mac (Apple-Menü  > Über diesen Mac, ein Screenshot reicht).
- Die Screenshots der macOS-Dialoge (Freigabe, „Beenden & erneut öffnen“, Hintergrundobjekt) und der
  Zeitleiste, je Variante.
- Was nicht geklappt hat oder komisch war, in ein paar Sätzen: Kam die Freigabe-Frage? Standen danach
  Titel in der Zeitleiste? Kam „Freigabe erneuern“ nach dem Entziehen? Hat die App nach Bedienungshilfen
  gefragt?
- Später, falls es passiert: Fragt macOS nach ein paar Wochen erneut nach der Bildschirmaufnahme? Dann
  bitte Screenshot und Datum.

## Danach aufräumen

- Beide Apps in den Papierkorb.
- Systemeinstellungen > Datenschutz & Sicherheit > Bildschirm- & Systemaudioaufnahme (und ggf.
  Bedienungshilfen): die Einträge der beiden Apps mit „–“ entfernen.
- Im Finder „Gehe zu Ordner“ (⇧⌘G):
  - `~/Library/Containers/com.electron.workmory.sandboxtest` löschen (Daten der Sandbox-Variante).
  - Nur wenn du Missing Hours sonst nicht benutzt: in `~/Library/Application Support` den Ordner
    `missing-hours` löschen (Daten der Normal-Variante).

## Für Entwickler

Gebaut wird von `.github/workflows/mac-test-build.yml` (bei jedem Push auf `feat/mac-app-store` und von
Hand), Artefakt `mac-test-build`: die vier ZIPs und die Ausgaben des Selbsttests. electron-builder packt
(`npm run dist:mac-test` nach `npm run build`, ohne Signatur), `scripts/mac-adhoc-sign.mjs` signiert ad hoc
mit `resources/entitlements.mas.plist` und `resources/entitlements.mas.inherit.plist` (nur Sandbox).
Bundle-IDs: Sandbox-Test `com.electron.workmory.sandboxtest` mit Platzhalter-Team-ID `MHPROBE000`, Normal
die echte `com.electron.workmory`. Der Selbsttest (`--smoke-test`, `src/main/smokeTest.ts`) läuft nur auf dem
CI-Mac: userData in einem temporären Ordner, kein Fenster, keine Aufzeichnung, keine Fenstertitel in der
Ausgabe. Hintergrund: `docs/MAC-APP-STORE.md`.
