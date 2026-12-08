# Onboarding-Design (Claude Design)

Das Onboarding kommt **nicht aus Figma**, sondern von einer Claude-Design-Leinwand („Mac-Onboarding
Rechte“, https://claude.ai/code/artifact/b467a314-68a8-4f39-906f-01a4b518c24b, Stand 2026-12-01).
Die Dateien hier sind Kopien davon, als Vorlage für die Umsetzung:

| Datei | Inhalt |
| --- | --- |
| `onboarding-screens.dc.html` | Artboard „Onboarding übersicht“: alle Screens nebeneinander, O1–O3 (alle Plattformen), O4 Autostart je Vertriebsweg (Windows-Download, Microsoft Store, macOS Download und App Store), M1–M3 (nur macOS), M1b (erneute Freigabe, nur macOS), jeweils mit Notiz darunter. Wo eine Notiz und das Bild sich widersprechen, gilt das Bild (O1 hat kein Timeline-Bild mehr, O3 keine Open-Source-Fußnote, M1 kein Icon) |
| `intro-prototype.dc.html` | Artboard „Onboarding · kompletter Ablauf zum Durchklicken (macOS)“: Click-Dummy O1 → O4 → M1–M3 mit Start-Animation von O1 (Logo in der Mitte, wandert nach oben, Texte blenden ein) und Slide-Wechsel |
| `claude-design-tokens.json` | Die Variablen der Leinwand (Namen wie `bg-canvas`, `ink-muted`). Abgelesen aus Figma, aber unter anderen Namen als `src/styles/tokens.css`. Zuordnung: [2026-11-29-mac-app-store-onboarding-design.md (archiviert)](https://github.com/bunterWolf/Missing-Hours/blob/5dfd690/docs/superpowers/specs/2026-11-29-mac-app-store-onboarding-design.md) §6 |

Die Dateien sind „Design Component“-Seiten der Leinwand (`<x-dc>`, `{{…}}`-Platzhalter). Sie laufen
nicht für sich im Browser, man liest sie als HTML/CSS. `/_blob/6fd4a01d…` ist das App-Icon; in der
App ist das `resources/icon.png`.
