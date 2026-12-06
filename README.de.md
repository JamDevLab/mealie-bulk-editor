<div align="center">

<img src="docs/icon.svg" width="96" alt="">

# Mealie Bulk Editor

### Select many Mealie recipes at once

[English](README.md) · **Deutsch**

[![Release](https://img.shields.io/github/v/release/JamDevLab/mealie-bulk-editor)](https://github.com/JamDevLab/mealie-bulk-editor/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue)](LICENSE)
[![CI](https://github.com/JamDevLab/mealie-bulk-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/JamDevLab/mealie-bulk-editor/actions/workflows/ci.yml)

</div>

Eine Browser-Erweiterung für Chrome und Firefox, die der Rezeptübersicht deines selbst gehosteten [Mealie](https://mealie.io)-Servers eine Mehrfachauswahl gibt. Wähle ein paar oder ein paar hundert Rezepte aus und füge eine Kategorie oder einen Tag hinzu, entferne sie oder lösche die Rezepte, ohne jedes einzeln zu öffnen. Außerdem bekommt das ⋮-Menü jeder Rezeptkachel *Bearbeiten* und *Löschen*, die Mealie in der Übersicht ausblendet.

![Mealies Rezeptübersicht mit drei ausgewählten Rezepten und der Aktionsleiste](docs/screenshots/de/overview.png)

## Funktionen

- **Auswahlmodus**: auf *Auswählen* klicken, dann Kacheln anklicken, oder *Alle geladenen* für alle Kacheln der Seite. Die Auswahl ist eine Liste der Rezepte und bleibt deshalb beim Scrollen und sogar nach dem Neuladen der Seite erhalten. Zusammen mit Mealies eigenen Filtern sind so zum Beispiel alle Rezepte ohne Kategorie in wenigen Klicks verschlagwortet.
- **Tags und Kategorien**: mehrere auf einmal anhaken und für alle gewählten Rezepte hinzufügen oder entfernen; Rezepte, die schon passen, werden übersprungen, Fehler werden mit Namen aufgelistet.
- **Kategorien auf den Kacheln**: beim Auswählen zeigt jede Kachel ihre Kategorien (in Mealies Hauptfarbe neben den Tag-Chips, in einer Zeile, damit alle Kacheln gleich hoch bleiben); auf Wunsch immer.
- **Löschen**: alle gewählten Rezepte nach einer Rückfrage, die sie beim Namen nennt.
- **⋮-Menü**: *Bearbeiten* und *Löschen* auf jeder Rezeptkachel.
- **Selbsttest**: das Popup prüft Verbindung, Token, Mealie-Version und ob die Rezeptkacheln erkannt werden.
- **Gegen Mealie getestet**: die CI testet die Erweiterung gegen ein echtes Mealie in Docker, die festgelegte Version und jede Woche die neueste.
- **Deutsch und Englisch**, je nach Browsersprache.

![Das ⋮-Menü einer Rezeptkachel mit Bearbeiten und Löschen](docs/screenshots/de/menu.png)

## Datenschutz

- Keine Werbung, kein Tracking, keine Statistik. Die Erweiterung spricht nur mit dem Mealie-Server, den du einträgst.
- Sie läuft nur auf der Adresse deines Mealie-Servers und prüft diese Adresse vor jeder Anfrage, der Token geht also nirgendwo anders hin.
- Der API-Token liegt im lokalen Speicher der Erweiterung und wird nicht synchronisiert.

## Schnellstart

1. `mealie-bulk-editor-X.Y.Z.xpi` (Firefox) oder `.zip` (Chrome) vom [neuesten Release](https://github.com/JamDevLab/mealie-bulk-editor/releases/latest) herunterladen.
2. Installieren (siehe unten), Einstellungen der Erweiterung öffnen, Mealie-Adresse und API-Token (Mealie → Profil → API-Tokens) eintragen und den Zugriff auf den Server erlauben.
3. Mealie-Rezeptübersicht neu laden, unten rechts auf *☑ Auswählen* klicken, Rezepte wählen und eine Aktion ausführen.

## Installation

**Firefox** (ab Version 140): die `.xpi`-Datei in Firefox öffnen (ins Fenster ziehen oder *Add-ons → ⚙ → Add-on aus Datei installieren*). Die Datei ist von Mozilla signiert und bleibt deshalb dauerhaft installiert.

**Chrome / Edge / Brave**: die `.zip` entpacken, `chrome://extensions` öffnen, *Entwicklermodus* einschalten, *Entpackte Erweiterung laden* klicken und den entpackten Ordner wählen.

Download prüfen: `sha256sum -c SHA256SUMS.txt` (die Datei hängt an jedem Release).

## Konfiguration

| Einstellung | Bedeutung |
|---|---|
| Mealie-Adresse | z. B. `http://mealie.local:9000`; der Browser fragt einmal nach Zugriff auf diesen Server |
| API-Token | Mealie → Profil → API-Tokens; am besten ein eigener Token nur für diese Erweiterung |
| Kategorien immer anzeigen | zeigt die Kategorie-Chips auf den Kacheln auch außerhalb des Auswahlmodus |

![Popup mit dem Selbsttest](docs/screenshots/de/popup.png)

## Grenzen

- *Alle geladenen* wählt die Kacheln, die Mealie bisher geladen hat; für mehr erst nach unten scrollen.
- Geänderte Tags zeigen die Kacheln nach dem Neuladen der Seite (Kategorien sofort).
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

Version in `manifest.json` und `package.json` erhöhen, beide CHANGELOGs ergänzen, Tag `vX.Y.Z` setzen. Der Release-Workflow führt die Tests aus, baut die ZIP, lässt die XPI auf addons.mozilla.org signieren (ungelistet; braucht die Secrets `AMO_JWT_ISSUER` und `AMO_JWT_SECRET`) und veröffentlicht beides mit Prüfsummen. Nach dem Test einer neuen Mealie-Version `TESTED_VERSION` in `src/bulk.js` anheben.

### Projektstruktur

- `src/bulk.js`: reine Logik (Kachelerkennung, Mealie-URLs, Tag- und Kategorie-Änderungen, Aufgaben-Runner), getestet in `test/`
- `src/content.js`: läuft auf den Mealie-Seiten; Auswahlmodus, Aktionsleiste, ⋮-Menü
- `src/popup.*`: Selbsttest; `src/options.*`: Einstellungen, registriert das Content-Script für die Mealie-Adresse
- `_locales/`: englische und deutsche Texte
- `tools/`: Integrationstest, Smoke-Test und Screenshots, Icons, Social Preview

## Mitwirken

Issues und Pull Requests sind willkommen, siehe [CONTRIBUTING.md](CONTRIBUTING.md) und den [Verhaltenskodex](CODE_OF_CONDUCT.md). Sicherheitsprobleme bitte vertraulich melden, wie in [SECURITY.md](SECURITY.md) beschrieben.

## KI-Unterstützung

Dieses Projekt wurde mit Hilfe von KI-Werkzeugen (Claude von Anthropic) entwickelt. Der Maintainer hat die Anforderungen festgelegt, die Designentscheidungen getroffen und die Ergebnisse geprüft und getestet. Der Code ist durch automatische Tests abgedeckt, wurde aber nicht unabhängig geprüft.

## Lizenz

Mealie Bulk Editor steht unter der [GNU Affero General Public License v3.0](LICENSE) oder später (AGPL-3.0-or-later). Copyright (C) 2026 JamDevLab.

### Marken

Mealie ist ein unabhängiges Open-Source-Projekt. Diese Erweiterung steht in keiner Verbindung zu Mealie und wird von Mealie nicht unterstützt.
