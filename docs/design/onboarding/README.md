# Onboarding-Design (Claude Design)

Das Onboarding kommt **nicht aus Figma**, sondern von einer Claude-Design-Leinwand („Mac-Onboarding
Rechte“, https://claude.ai/code/artifact/b467a314-68a8-4f39-906f-01a4b518c24b, Stand 2026-11-29).
Die Dateien hier sind Kopien davon, als Vorlage für die Umsetzung:

| Datei | Inhalt |
| --- | --- |
| `onboarding-screens.dc.html` | Alle Screens nebeneinander: O1–O3 (alle Plattformen), M1–M3 (nur macOS), M1b (erneute Freigabe, nur macOS), jeweils mit Notiz darunter |
| `intro-prototype.dc.html` | Klickbarer Prototyp: Start-Animation von O1 (Icon groß in der Mitte, wandert nach oben links, Texte blenden ein) und Slide-Wechsel |
| `claude-design-tokens.json` | Die Variablen der Leinwand (Namen wie `bg-canvas`, `ink-muted`). Abgelesen aus Figma, aber unter anderen Namen als `src/styles/tokens.css`. Zuordnung: `docs/superpowers/specs/2026-11-29-mac-app-store-onboarding-design.md` §6 |

Die Dateien sind „Design Component“-Seiten der Leinwand (`<x-dc>`, `{{…}}`-Platzhalter). Sie laufen
nicht für sich im Browser, man liest sie als HTML/CSS. `/_blob/6fd4a01d…` ist das App-Icon; in der
App ist das `resources/icon.png`.
