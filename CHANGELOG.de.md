# Changelog

[English](CHANGELOG.md) · **Deutsch**

Alle nennenswerten Änderungen stehen hier. Das Format folgt [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Versionen folgen [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

## [1.2.1] - 2026-12-30

### Behoben

- Die Rückfrage vor dem Löschen nennt alle gewählten Rezepte, nicht nur die ersten fünf. Eine sehr lange Liste kann der Browser trotzdem abschneiden.
- Die Kategorien auf den Karten laden nach einer fehlgeschlagenen Anfrage erneut. Bisher blieben sie bis zum Neuladen der Seite leer.
- Nach dem Löschen bleibt die Meldung über nicht gefundene Rezepte stehen.

### Geändert

- Die Lizenz ist jetzt Apache-2.0 (vorher AGPL-3.0-or-later). Die Beitragsvereinbarung (CLA) entfällt. Frühere Releases bleiben unter ihrer Lizenz.

## [1.2.0] - 2026-12-06

### Hinzugefügt

- Info-Zeile in den Einstellungen: Version, Lizenz, Copyright und Link zum Quellcode.

### Geändert

- Die Einstellungen öffnen sich über das Zahnrad oben rechts im Popup, wie bei den anderen JamDevLab-Add-ons.
- Panel, Auswählen-Knopf und Haken auf gewählten Kacheln nutzen Material-Design-Symbole, wie Mealie selbst, statt Emoji.

## [1.1.0] - 2026-12-06

### Hinzugefügt

- *☑ Auswählen* auch im Popup der Symbolleiste; startet den Auswahlmodus in der offenen Mealie-Übersicht.

## [1.0.1] - 2026-12-06

### Behoben

- Nach einem Update oder Neuladen der Erweiterung zeigt ein offener Mealie-Tab nicht mehr den Fehler „Extension context invalidated“; das veraltete Panel verschwindet.
- Das vorige Ergebnis bleibt nicht mehr stehen, während eine neue Aktion startet.

## [1.0.0] - 2026-12-06

### Hinzugefügt

- Auswahlmodus in Mealies Rezeptübersicht: Rezepte per Klick auf die Kachel auswählen oder alle geladenen auf einmal.
- Mehrere Kategorien und Tags für alle gewählten Rezepte hinzufügen oder entfernen, die Rezepte nach Rückfrage löschen.
- Kategorien und Tags der gewählten Rezepte in die Auswahl übernehmen, um sie auf andere Rezepte zu übertragen.
- Kompaktes Bearbeiten-Panel mit Filter für Kategorien und Tags; es lässt sich verschieben, in der Größe ändern und einklappen und merkt sich sein Layout; der Auswählen-Button sitzt unter Mealies Kopfzeile.
- Kategorie-Chips auf den Rezeptkacheln beim Auswählen, auf Wunsch immer.
- „Bearbeiten“ und „Löschen“ im ⋮-Menü jeder Rezeptkachel.
- Selbsttest im Popup: Verbindung, Token, Mealie-Version und erkannte Rezeptkacheln.
- Englische und deutsche Oberfläche, Chrome und Firefox.

[Unreleased]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/JamDevLab/mealie-bulk-editor/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/JamDevLab/mealie-bulk-editor/releases/tag/v1.0.0
