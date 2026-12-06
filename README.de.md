<div align="center">

<img src="docs/icon.svg" width="96" alt="">

# Mealie Bulk Editor

### Select many Mealie recipes at once

[English](README.md) · **Deutsch**

[![Release](https://img.shields.io/github/v/release/JamDevLab/mealie-bulk-editor)](https://github.com/JamDevLab/mealie-bulk-editor/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue)](LICENSE)
[![CI](https://github.com/JamDevLab/mealie-bulk-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/JamDevLab/mealie-bulk-editor/actions/workflows/ci.yml)

</div>

Eine Browser-Erweiterung für Chrome und Firefox, die der Rezeptübersicht deines selbst gehosteten [Mealie](https://mealie.io)-Servers eine Mehrfachauswahl gibt. Wähle ein paar oder ein paar hundert Rezepte aus und füge Kategorien und Tags hinzu, entferne sie oder lösche die Rezepte, ohne jedes einzeln zu öffnen. Außerdem bekommt das ⋮-Menü jeder Rezeptkachel *Bearbeiten* und *Löschen*, die Mealie in der Übersicht ausblendet.

![Mealies Rezeptübersicht mit drei ausgewählten Rezepten und dem Bearbeiten-Panel](docs/screenshots/de/overview.png)

## Funktionen

- Oben rechts in der Übersicht unter *Abmelden* auf *Auswählen* klicken, dann Kacheln anklicken, oder *Alle geladenen* für alle Kacheln der Seite. Die Auswahl ist eine Liste der Rezept-Slugs. Sie bleibt deshalb erhalten, wenn Mealie die Seite beim Scrollen neu zeichnet, und übersteht sogar ein Neuladen. Zusammen mit Mealies eigenen Filtern bekommen so zum Beispiel alle Rezepte ohne Kategorie mit wenigen Klicks eine.
- Mehrere Kategorien und Tags auf einmal anhaken und bei allen gewählten Rezepten hinzufügen oder entfernen. Rezepte, die schon passen, werden übersprungen, Fehler stehen mit dem Rezeptnamen da. Ein Filterfeld über den Listen findet einen Eintrag schnell, auch bei Hunderten Tags. *Aus gewählten Rezepten übernehmen* markiert die Kategorien und Tags, die die gewählten Rezepte schon haben. So überträgst du sie von einem Rezept (oder mehreren) auf andere. *zurücksetzen* hebt alle Markierungen auf einmal auf.
- Beim Auswählen zeigt jede Kachel unter dem Titel ihre Kategorien, als Chips in der Form der Tags, aber in Grün, damit man sie auseinanderhält. Die Chips stehen in einer einzigen Zeile, alle Kacheln bleiben also gleich hoch. In den Einstellungen lassen sich die Kategorien dauerhaft einblenden.
- Das Panel startet unten links. Du kannst es an der Kopfzeile verschieben, an der rechten unteren Ecke in der Größe ändern und mit *–* einklappen, dann bleibt nur die Kopfzeile mit der Zahl der gewählten Rezepte. Der Browser merkt sich Position, Größe und den eingeklappten Zustand; ein Doppelklick auf die Kopfzeile setzt alles zurück.
- *Löschen* entfernt alle gewählten Rezepte nach einer Rückfrage, die ihre Namen auflistet.
- Das ⋮-Menü jeder Rezeptkachel bekommt *Bearbeiten* und *Löschen*, im Stil von Mealies eigenem Menü.
- Das Popup macht einen Selbsttest: Verbindung, Token, Mealie-Version und wie viele Rezeptkacheln es auf der Seite erkennt.
- Die CI testet die Erweiterung gegen ein echtes Mealie in Docker, die festgelegte Version und jede Woche die neueste.
- Die Texte sind deutsch oder englisch, je nach Browsersprache.

![Das ⋮-Menü einer Rezeptkachel mit Bearbeiten und Löschen](docs/screenshots/de/menu.png)

## Datenschutz

- Keine Werbung, kein Tracking, keine Statistik. Die Erweiterung spricht nur mit dem Mealie-Server, den du einträgst.
- Sie läuft nur auf der Adresse deines Mealie-Servers und prüft diese Adresse vor jeder Anfrage, der Token geht also nirgendwo anders hin.
- Der API-Token bleibt im lokalen Speicher der Erweiterung und wird nicht synchronisiert.

## Schnellstart

1. Erweiterung in Firefox oder Chrome installieren (siehe [Installation](#installation)).
2. In Mealie einen API-Token anlegen und ihn mit der Mealie-Adresse in den Einstellungen der Erweiterung eintragen (siehe [Einrichtung](#einrichtung)).
3. Mealie-Rezeptübersicht neu laden, oben rechts auf *Auswählen* klicken, Rezepte wählen und eine Aktion ausführen.

## Installation

Lade die neueste Version von der [Release-Seite](https://github.com/JamDevLab/mealie-bulk-editor/releases/latest): `mealie-bulk-editor-X.Y.Z.xpi` für Firefox, `mealie-bulk-editor-X.Y.Z.zip` für Chrome, Edge und Brave. Zum Prüfen des Downloads legst du `SHA256SUMS.txt` aus demselben Release daneben und führst `sha256sum -c SHA256SUMS.txt` aus.

### Firefox (ab Version 140)

1. In Firefox `about:addons` öffnen.
2. Auf das Zahnrad klicken, *Add-on aus Datei installieren…* wählen und die `.xpi`-Datei auswählen. Die Datei ins Firefox-Fenster zu ziehen geht auch.
3. Mit *Hinzufügen* bestätigen.
4. Optional: in der Symbolleiste auf das Puzzle-Symbol klicken, dann auf das Zahnrad neben *Mealie Bulk Editor* und *An Symbolleiste anheften* wählen.

Mozilla hat die Datei signiert, deshalb bleibt die Erweiterung auch nach einem Neustart installiert. Für ein Update installierst du die neue `.xpi` genauso. Bei einer neuen Version kommt die `.xpi` manchmal einige Stunden nach dem ZIP, weil sie auf Mozillas Signatur wartet.

### Chrome, Edge und Brave

Chrome installiert Erweiterungen ohne Nachfrage nur aus dem eigenen Store, deshalb wird diese als „entpackte“ Erweiterung geladen:

1. Die `.zip` in einen Ordner entpacken, den du behältst, zum Beispiel `Dokumente/mealie-bulk-editor`. Der Browser lädt die Erweiterung aus diesem Ordner; löschst du ihn, ist sie weg.
2. `chrome://extensions` öffnen (Edge: `edge://extensions`, Brave: `brave://extensions`).
3. Oben rechts den *Entwicklermodus* einschalten.
4. Auf *Entpackte Erweiterung laden* klicken und den entpackten Ordner wählen (den mit der `manifest.json` darin).
5. Optional: in der Symbolleiste auf das Puzzle-Symbol klicken und die Erweiterung anheften.

Für ein Update ersetzt du den Inhalt des Ordners durch die neue `.zip`, klickst in `chrome://extensions` auf der Karte der Erweiterung auf den Pfeil zum Neuladen und öffnest einmal das Popup der Erweiterung. Es richtet die Erweiterung bei Bedarf wieder auf deiner Mealie-Seite ein. Deine Einstellungen bleiben erhalten.

## Einrichtung

1. In Mealie dein Profil öffnen (Klick auf deinen Avatar), zu *API-Tokens* gehen, einen Namen wie `Bulk Editor` eingeben und auf *Generieren* klicken. Den Token gleich kopieren, Mealie zeigt ihn nur einmal. Mit einem eigenen Token für diese Erweiterung kannst du ihn sperren, ohne etwas anderes zu beeinflussen.
2. Auf das Symbol der Erweiterung klicken, dann auf das Zahnrad ⚙ oben rechts (oder in Firefox: `about:addons` → die Erweiterung → *Einstellungen*).
3. Die Mealie-Adresse genau so eintragen, wie sie in der Adressleiste des Browsers steht, zum Beispiel `http://mealie.local:9000`, und den Token einfügen.
4. Auf *Speichern* klicken. Der Browser fragt, ob die Erweiterung auf diese Adresse zugreifen darf. Erlaube es, sonst kann die Erweiterung auf deinen Mealie-Seiten nicht laufen.
5. Die Mealie-Seite neu laden. Oben rechts in der Rezeptübersicht, unter *Abmelden*, erscheint der Button *Auswählen*.

| Einstellung | Bedeutung |
|---|---|
| Mealie-Adresse | z. B. `http://mealie.local:9000` |
| API-Token | aus Mealie → Profil → API-Tokens |
| Kategorien immer anzeigen | zeigt die Kategorie-Chips auf den Kacheln auch außerhalb des Auswahlmodus |

Probier die Erweiterung vor der ersten Sammeländerung an zwei oder drei Testrezepten aus und mach ein Mealie-Backup (Mealie → Admin-Einstellungen → Backups). Gelöschte Rezepte lassen sich über die Erweiterung nicht wiederherstellen.

![Popup mit dem Selbsttest](docs/screenshots/de/popup.png)

## Grenzen

- *Alle geladenen* wählt die Kacheln, die Mealie bisher geladen hat; für mehr erst nach unten scrollen.
- Geänderte Tags zeigen die Kacheln nach dem Neuladen der Seite. Kategorien ändern sich sofort.
- Die Erweiterung hängt an Mealies Rezept-Links (`/g/<gruppe>/r/<rezept>`) und am Aufbau des Menüs. Ein Mealie-Update kann beides ändern; Selbsttest und der wöchentliche CI-Lauf sollen das früh bemerken.

## Entwicklung

Voraussetzungen: Node.js 20 oder neuer (nur für Tests und Skripte, keine npm-Pakete), Google Chrome oder Chromium für den Smoke-Test und die Grafiken.

```sh
npm test               # Unit-Tests für src/bulk.js
npm run screenshots    # Smoke-Test des Content-Scripts auf einer nachgebauten Mealie-Übersicht, schreibt die Screenshots
MEALIE_URL=http://localhost:9000 npm run integration   # nur gegen ein frisches Mealie: legt Rezepte an und löscht sie
```

Den Ordner selbst als entpackte Erweiterung laden (Chrome: *Entpackte Erweiterung laden*, Firefox: `about:debugging` → *Temporäres Add-on laden* → `manifest.json`); es gibt keinen Build-Schritt.

### Grafiken

```sh
npm run icons
npm run screenshots
npm run social
```

### Release

Version in `manifest.json` und `package.json` erhöhen, beide CHANGELOGs ergänzen, Tag `vX.Y.Z` setzen. Der Release-Workflow führt die Tests aus und veröffentlicht die ZIP sofort mit Prüfsummen. Danach reicht `firefox-xpi.yml` dieselben Dateien bei addons.mozilla.org ein (ungelistet; braucht die Secrets `AMO_JWT_ISSUER` und `AMO_JWT_SECRET`), wartet bis knapp sechs Stunden und hängt die signierte XPI an. Dauert es bei Mozilla länger, startest du ihn später erneut: Actions → Firefox XPI → Run workflow, mit dem Tag. Nach dem Test einer neuen Mealie-Version `TESTED_VERSION` in `src/bulk.js` anheben.

### Projektstruktur

- `src/bulk.js`: reine Logik (Kachelerkennung, Mealie-URLs, Tag- und Kategorie-Änderungen, Aufgaben-Runner), getestet in `test/`
- `src/content.js`: läuft auf den Mealie-Seiten; Auswahlmodus, Bearbeiten-Panel, ⋮-Menü
- `src/popup.*`: Selbsttest; `src/options.*`: Einstellungen, registriert das Content-Script für die Mealie-Adresse
- `_locales/`: englische und deutsche Texte
- `tools/`: Integrationstest, Smoke-Test und Screenshots, Icons, Social Preview

## Mitwirken

Issues und Pull Requests sind willkommen, siehe [CONTRIBUTING.md](CONTRIBUTING.md) und den [Verhaltenskodex](CODE_OF_CONDUCT.md). Sicherheitsprobleme bitte vertraulich melden, wie in [SECURITY.md](SECURITY.md) beschrieben.

## KI-Unterstützung

Dieses Projekt wurde mit Hilfe von KI-Werkzeugen (Claude von Anthropic) entwickelt. Der Maintainer hat die Anforderungen festgelegt, die Designentscheidungen getroffen und die Ergebnisse geprüft und getestet. Der Code ist durch automatische Tests abgedeckt (`npm test`), aber nicht unabhängig geprüft. Prüfe ihn selbst oder lass ihn prüfen, bevor du ihn mit deinem Mealie-API-Token nutzt. Fehler bitte als Issue, Sicherheitslücken privat melden (siehe [SECURITY.md](SECURITY.md)).

## Lizenz

Mealie Bulk Editor steht unter der [GNU Affero General Public License v3.0](LICENSE) oder später (AGPL-3.0-or-later). Copyright (C) 2026 JamDevLab.

### Marken

Mealie ist ein unabhängiges Open-Source-Projekt. Diese Erweiterung steht in keiner Verbindung zu Mealie und wird von Mealie nicht unterstützt.
